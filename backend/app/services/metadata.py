from datetime import datetime, date

import httpx

from app.models.edition import EditionFormat, MetadataSource
from app.models.work import BookCategory
from app.schemas.author import AuthorInput
from app.schemas.lookup import LookupResult
from app.services import google_books, open_library

_OL_NONFICTION_KEYWORDS = (
    "biography",
    "autobiography",
    "history",
    "science",
    "self-help",
    "business",
    "economics",
    "religion",
    "philosophy",
    "psychology",
    "memoir",
    "true crime",
    "essays",
    "textbook",
    "reference",
    "cookbook",
    "travel",
)


def _mentions_nonfiction(lowered_text: str) -> bool:
    return "nonfiction" in lowered_text or "non-fiction" in lowered_text or "non fiction" in lowered_text


def _mentions_fiction(lowered_text: str) -> bool:
    # "fiction" is a substring of "nonfiction" — e.g. Open Library subject tags like
    # "nyt:combined-print-and-e-book-nonfiction=..." would otherwise false-positive as fiction.
    return "fiction" in lowered_text and not _mentions_nonfiction(lowered_text)


async def lookup_isbn(isbn: str) -> LookupResult | None:
    """Google Books first, falling back to Open Library. Returns None if neither has it."""
    # Open Library's /isbn/{isbn}.json redirects to the canonical /books/OL...M.json
    # for that edition, so redirects must be followed.
    async with httpx.AsyncClient(follow_redirects=True) as client:
        try:
            volume = await google_books.fetch_by_isbn(client, isbn)
        except httpx.HTTPError:
            volume = None
        if volume:
            return _normalize_google(volume, isbn)

        try:
            edition_json = await open_library.fetch_edition_by_isbn(client, isbn)
        except httpx.HTTPError:
            edition_json = None
        if edition_json:
            return await _normalize_open_library(client, edition_json, isbn)

    return None


def _normalize_google(volume: dict, isbn: str) -> LookupResult:
    info = volume.get("volumeInfo", {})
    identifiers = {i.get("type"): i.get("identifier") for i in info.get("industryIdentifiers", [])}
    cover_url = None
    image_links = info.get("imageLinks", {})
    if image_links:
        cover_url = image_links.get("thumbnail") or image_links.get("smallThumbnail")
        if cover_url:
            cover_url = cover_url.replace("http://", "https://")

    categories = info.get("categories", [])

    return LookupResult(
        isbn13=identifiers.get("ISBN_13") or (isbn if len(isbn) == 13 else None),
        isbn10=identifiers.get("ISBN_10") or (isbn if len(isbn) == 10 else None),
        title=info.get("title") or "Unknown title",
        subtitle=info.get("subtitle"),
        description=info.get("description"),
        publisher=info.get("publisher"),
        published_date=info.get("publishedDate"),
        page_count=info.get("pageCount"),
        cover_url=cover_url,
        language=info.get("language"),
        authors=[AuthorInput(name=name) for name in info.get("authors", [])],
        suggested_genres=categories,
        category_guess=_classify_from_google_categories(categories),
        format_guess=EditionFormat.OTHER,
        metadata_source=MetadataSource.GOOGLE,
        open_library_work_id=None,
        raw_metadata=volume,
    )


async def _normalize_open_library(client: httpx.AsyncClient, edition_json: dict, isbn: str) -> LookupResult:
    work_key = None
    work_json: dict | None = None
    description = None
    suggested_genres: list[str] = []
    category_guess: BookCategory | None = None
    works = edition_json.get("works") or []
    if works:
        work_key = works[0].get("key")
        work_json = await open_library.fetch_work(client, work_key) if work_key else None
        if work_json:
            description = _extract_text(work_json.get("description"))
            subjects = work_json.get("subjects") or []
            suggested_genres = subjects[:5]
            category_guess = _classify_from_open_library_subjects(subjects)

    # Editions imported from bulk sources (e.g. bwb/idb) often carry no "authors" of
    # their own; Open Library then only links authorship on the parent Work record.
    author_refs = edition_json.get("authors") or (work_json or {}).get("authors") or []

    authors: list[AuthorInput] = []
    for author_ref in author_refs[:5]:
        author_key = author_ref.get("key") or (author_ref.get("author") or {}).get("key")
        if not author_key:
            continue
        author_json = await open_library.fetch_author(client, author_key)
        if author_json:
            authors.append(
                AuthorInput(
                    name=author_json.get("name") or "Unknown",
                    bio=_extract_text(author_json.get("bio")),
                    birth_date=_parse_ol_date(author_json.get("birth_date")),
                )
            )

    covers = edition_json.get("covers") or []
    cover_url = open_library.cover_url_for(covers[0]) if covers else None

    languages = edition_json.get("languages") or []
    language = languages[0]["key"].split("/")[-1] if languages else None

    isbn_13_list = edition_json.get("isbn_13") or []
    isbn_10_list = edition_json.get("isbn_10") or []
    publishers = edition_json.get("publishers") or []

    return LookupResult(
        isbn13=isbn_13_list[0] if isbn_13_list else (isbn if len(isbn) == 13 else None),
        isbn10=isbn_10_list[0] if isbn_10_list else (isbn if len(isbn) == 10 else None),
        title=edition_json.get("title") or "Unknown title",
        subtitle=edition_json.get("subtitle"),
        description=description,
        publisher=publishers[0] if publishers else None,
        published_date=edition_json.get("publish_date"),
        page_count=edition_json.get("number_of_pages"),
        cover_url=cover_url,
        language=language,
        authors=authors,
        suggested_genres=suggested_genres,
        category_guess=category_guess,
        format_guess=_guess_format(edition_json.get("physical_format")),
        metadata_source=MetadataSource.OPEN_LIBRARY,
        open_library_work_id=work_key,
        raw_metadata=edition_json,
    )


def _classify_from_google_categories(categories: list[str]) -> BookCategory | None:
    if not categories:
        return None
    lowered = [c.lower() for c in categories]
    if any(_mentions_fiction(c) for c in lowered):
        return BookCategory.FICTION
    # BISAC top-level codes are exhaustive, so categories that exist but say
    # nothing about fiction are themselves a (weaker) non-fiction signal.
    return BookCategory.NONFICTION


def _classify_from_open_library_subjects(subjects: list[str]) -> BookCategory | None:
    if not subjects:
        return None
    lowered = [s.lower() for s in subjects]
    if any(_mentions_nonfiction(s) for s in lowered):
        return BookCategory.NONFICTION
    if any(_mentions_fiction(s) for s in lowered):
        return BookCategory.FICTION
    if any(keyword in s for s in lowered for keyword in _OL_NONFICTION_KEYWORDS):
        return BookCategory.NONFICTION
    return None


def _guess_format(physical_format: str | None) -> EditionFormat:
    if not physical_format:
        return EditionFormat.OTHER
    normalized = physical_format.strip().lower()
    if "mass market" in normalized:
        return EditionFormat.MASS_MARKET_PAPERBACK
    if "hardcover" in normalized or "hardback" in normalized:
        return EditionFormat.HARDCOVER
    if "paperback" in normalized or "softcover" in normalized:
        return EditionFormat.PAPERBACK
    if "board book" in normalized:
        return EditionFormat.BOARD_BOOK
    return EditionFormat.OTHER


def _extract_text(value: str | dict | None) -> str | None:
    if value is None:
        return None
    if isinstance(value, dict):
        return value.get("value")
    return value


def _parse_ol_date(value: str | None) -> date | None:
    if not value:
        return None
    for fmt in ("%B %d, %Y", "%Y"):
        try:
            return datetime.strptime(value, fmt).date()
        except ValueError:
            continue
    return None
