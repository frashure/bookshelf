import io
import json
import zipfile
from datetime import datetime, timezone
from typing import IO

from fastapi.concurrency import run_in_threadpool
from PIL import Image, UnidentifiedImageError
from pydantic import ValidationError
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.edition import Edition
from app.models.edition_cover import EditionCover
from app.models.genre import Genre
from app.models.work import Work
from app.schemas.author import AuthorInput
from app.schemas.library import (
    FORMAT_MARKER,
    FORMAT_VERSION,
    ImportProblem,
    ImportSummary,
    LibraryAuthor,
    LibraryEdition,
    LibraryFile,
    LibraryGenre,
    LibraryWork,
)
from app.services import bisac, cover_store
from app.services.catalog import resolve_authors
from app.services.covers import MAX_UPLOAD_BYTES, InvalidCoverError, process_cover
from app.services.work_matching import find_candidate_work, find_existing_edition

MANIFEST_NAME = "library.json"
COVERS_DIR = "covers/"
MAX_MANIFEST_BYTES = 64 * 1024 * 1024
MAX_ARCHIVE_ENTRIES = 20_000


class InvalidLibraryFile(ValueError):
    pass


# ---------------------------------------------------------------- export


async def write_export(db: AsyncSession, target: IO[bytes]) -> int:
    """Write the whole shared library (no per-user data) as a zip: library.json plus one
    image file per stored cover. Covers are read one at a time so the images are
    never all in memory together. Returns the number of works exported."""
    stmt = (
        select(Work)
        .options(selectinload(Work.authors), selectinload(Work.genres), selectinload(Work.editions))
        .order_by(Work.id)
    )
    works = list((await db.execute(stmt)).scalars().unique())

    exported: list[LibraryWork] = []
    with zipfile.ZipFile(target, "w") as archive:
        for work in works:
            editions: list[LibraryEdition] = []
            for edition in sorted(work.editions, key=lambda e: e.id):
                cover_file = None
                if path := cover_store.path_for_url(edition.cover_url):
                    cover_file = f"{COVERS_DIR}{path.name}"
                    if cover_file not in archive.NameToInfo:  # editions can share a cover
                        archive.write(path, cover_file, compress_type=zipfile.ZIP_STORED)  # already compressed
                elif (edition.cover_url or "").startswith("/api/editions/"):  # not moved to files yet
                    data = (
                        await db.execute(select(EditionCover.data).where(EditionCover.edition_id == edition.id))
                    ).scalar_one_or_none()
                    if data is not None:
                        cover_file = f"{COVERS_DIR}{edition.id}.jpg"
                        archive.writestr(cover_file, data, compress_type=zipfile.ZIP_STORED)
                editions.append(
                    LibraryEdition(
                        isbn13=edition.isbn13,
                        isbn10=edition.isbn10,
                        publisher=edition.publisher,
                        published_date=edition.published_date,
                        page_count=edition.page_count,
                        format=edition.format,
                        cover_url=None if (edition.cover_url or "").startswith("/api/") else edition.cover_url,
                        cover_file=cover_file,
                        language=edition.language,
                        metadata_source=edition.metadata_source,
                        raw_metadata=edition.raw_metadata,
                    )
                )
            exported.append(
                LibraryWork(
                    title=work.title,
                    subtitle=work.subtitle,
                    description=work.description,
                    open_library_work_id=work.open_library_work_id,
                    category=work.category,
                    authors=[LibraryAuthor(name=a.name, bio=a.bio, birth_date=a.birth_date) for a in work.authors],
                    genres=[
                        LibraryGenre(code=g.code, heading=g.heading, label=g.label, legacy_name=g.legacy_name)
                        for g in work.genres
                    ],
                    editions=editions,
                )
            )
        manifest = LibraryFile(exported_at=datetime.now(timezone.utc), works=exported)
        archive.writestr(
            MANIFEST_NAME, manifest.model_dump_json(indent=1), compress_type=zipfile.ZIP_DEFLATED
        )
    return len(exported)


# ---------------------------------------------------------------- import


def open_archive(source: IO[bytes]) -> tuple[zipfile.ZipFile, list[dict]]:
    """Open and sanity-check an export archive; returns it with the raw (not yet
    validated) work records."""
    try:
        archive = zipfile.ZipFile(source)
    except zipfile.BadZipFile as exc:
        raise InvalidLibraryFile("That isn't a Bookshelf export (not a zip file)") from exc
    infos = archive.infolist()
    if len(infos) > MAX_ARCHIVE_ENTRIES:
        raise InvalidLibraryFile("Archive has too many files")
    try:
        manifest_info = archive.getinfo(MANIFEST_NAME)
    except KeyError as exc:
        raise InvalidLibraryFile(f"Archive has no {MANIFEST_NAME}") from exc
    if manifest_info.file_size > MAX_MANIFEST_BYTES:
        raise InvalidLibraryFile("library.json is too large")
    try:
        with archive.open(manifest_info) as fh:
            manifest = json.loads(fh.read(MAX_MANIFEST_BYTES + 1))
    except (json.JSONDecodeError, UnicodeDecodeError, zipfile.BadZipFile) as exc:
        raise InvalidLibraryFile("library.json is not valid JSON") from exc
    if not isinstance(manifest, dict) or manifest.get("format") != FORMAT_MARKER:
        raise InvalidLibraryFile("That isn't a Bookshelf export")
    version = manifest.get("version")
    if not isinstance(version, int) or version > FORMAT_VERSION:
        raise InvalidLibraryFile("This export was made by a newer version of Bookshelf")
    works = manifest.get("works")
    if not isinstance(works, list):
        raise InvalidLibraryFile("library.json has no works list")
    return archive, works


async def import_library(db: AsyncSession, archive: zipfile.ZipFile, raw_works: list[dict]) -> ImportSummary:
    """Merge-only import: add what's missing, never modify or delete existing data. Each
    work runs in its own savepoint, so one bad record is reported and skipped without
    losing the rest."""
    summary = ImportSummary()
    for index, raw in enumerate(raw_works, start=1):
        label = raw.get("title") if isinstance(raw, dict) and isinstance(raw.get("title"), str) else f"work #{index}"
        try:
            work = LibraryWork.model_validate(raw)
            label = work.title
            async with db.begin_nested():
                counts = await _import_work(db, archive, work)
        except ValidationError as exc:
            first = exc.errors()[0]
            summary.problems.append(
                ImportProblem(title=label, message=f"{'.'.join(map(str, first['loc']))}: {first['msg']}")
            )
            continue
        except Exception as exc:  # noqa: BLE001 - report and continue with the next work
            summary.problems.append(ImportProblem(title=label, message=f"Could not import ({type(exc).__name__})"))
            continue
        for key, value in counts.items():
            setattr(summary, key, getattr(summary, key) + value)
    await db.commit()
    if cover_store.directory() is None and any(name.startswith(COVERS_DIR) for name in archive.namelist()):
        summary.problems.append(ImportProblem(title="Covers", message=str(cover_store.StoreUnavailableError())))
    return summary


async def _import_work(db: AsyncSession, archive: zipfile.ZipFile, work: LibraryWork) -> dict[str, int]:
    counts = {"works_added": 0, "works_matched": 0, "editions_added": 0, "editions_skipped": 0, "covers_imported": 0}

    # Same recognition order the app uses elsewhere: a known ISBN, then the Open Library
    # work id, then an exact title + first-author match.
    existing_work_id: int | None = None
    for edition in work.editions:
        hit = await find_existing_edition(db, [edition.isbn13, edition.isbn10])
        if hit:
            existing_work_id = hit.work_id
            break
    if existing_work_id is None and work.open_library_work_id:
        existing_work_id = (
            await db.execute(select(Work.id).where(Work.open_library_work_id == work.open_library_work_id))
        ).scalar_one_or_none()
    if existing_work_id is None and work.authors:
        candidate = await find_candidate_work(
            db, open_library_work_id=None, title=work.title, primary_author_name=work.authors[0].name
        )
        existing_work_id = candidate.work_id if candidate else None

    already_existed = existing_work_id is not None
    if already_existed:
        target = await db.get(Work, existing_work_id)
        counts["works_matched"] = 1
    else:
        # Resolve authors/genres first, then build the Work with them and add it in one go:
        # relating persistent Authors to a Work that isn't in the session yet, then running
        # more queries (which autoflush), triggers an SQLAlchemy warning.
        authors = await resolve_authors(
            db, [AuthorInput(name=a.name, bio=a.bio, birth_date=a.birth_date) for a in work.authors]
        )
        genres = await _resolve_genres(db, work.genres)
        target = Work(
            title=work.title,
            subtitle=work.subtitle,
            description=work.description,
            open_library_work_id=work.open_library_work_id,
            category=work.category,
            authors=authors,
            genres=genres,
        )
        db.add(target)
        await db.flush()
        counts["works_added"] = 1

    for edition in work.editions:
        has_isbn = bool(edition.isbn13 or edition.isbn10)
        # An edition without an ISBN can't be told apart from one we already have, so on a
        # work that already exists it's skipped; that keeps re-importing a file harmless.
        if await find_existing_edition(db, [edition.isbn13, edition.isbn10]) or (already_existed and not has_isbn):
            counts["editions_skipped"] += 1
            continue
        row = Edition(
            work_id=target.id,
            isbn13=edition.isbn13,
            isbn10=edition.isbn10,
            publisher=edition.publisher,
            published_date=edition.published_date,
            page_count=edition.page_count,
            format=edition.format,
            cover_url=None if (edition.cover_url or "").startswith("/api/") else edition.cover_url,
            language=edition.language,
            metadata_source=edition.metadata_source,
            raw_metadata=edition.raw_metadata,
        )
        db.add(row)
        await db.flush()
        counts["editions_added"] += 1

        if edition.cover_file and cover_store.directory() is not None:
            cover = await run_in_threadpool(_read_cover, archive, edition.cover_file)
            if cover is not None:
                row.cover_url = await run_in_threadpool(cover_store.save, cover)
                counts["covers_imported"] += 1
    return counts


def _read_cover(archive: zipfile.ZipFile, name: str) -> bytes | None:
    """Return the JPEG bytes of a cover file in the archive, or None if it's
    missing or isn't a genuine, reasonably sized image."""
    if not name.startswith(COVERS_DIR) or ".." in name:
        return None
    try:
        with archive.open(name) as fh:
            data = fh.read(MAX_UPLOAD_BYTES + 1)
    except (KeyError, zipfile.BadZipFile):
        return None
    if len(data) > MAX_UPLOAD_BYTES:
        return None
    try:
        with Image.open(io.BytesIO(data)) as image:
            is_jpeg = image.format == "JPEG"
            image.verify()
        return data if is_jpeg else process_cover(data)
    except (
        InvalidCoverError, UnidentifiedImageError, Image.DecompressionBombError, OSError, SyntaxError, ValueError
    ):
        return None


async def _resolve_genres(db: AsyncSession, genres: list[LibraryGenre]) -> list[Genre]:
    resolved: list[Genre] = []
    for item in genres:
        entry = bisac.get_by_code(item.code) if item.code else None
        if entry:  # trust our own BISAC table over the file's heading/label text
            existing = (await db.execute(select(Genre).where(Genre.code == entry.code))).scalar_one_or_none()
            genre = existing or Genre(code=entry.code, heading=entry.heading, label=entry.label)
        else:
            name = (item.legacy_name or item.label or "").strip()
            if not name:
                continue
            existing = (
                await db.execute(select(Genre).where(Genre.code.is_(None), Genre.legacy_name == name))
            ).scalar_one_or_none()
            genre = existing or Genre(heading="Uncategorized", label=name, legacy_name=name)
        if existing is None:
            db.add(genre)
            await db.flush()
        if genre not in resolved:
            resolved.append(genre)
    return resolved
