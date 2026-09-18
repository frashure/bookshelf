from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.author import Author
from app.models.genre import Genre
from app.schemas.author import AuthorInput
from app.services import bisac


async def resolve_authors(db: AsyncSession, authors: list[AuthorInput]) -> list[Author]:
    """Match authors by case-insensitive name, creating new rows as needed.

    When an existing Author is matched, opportunistically fills in bio/birth_date
    if we now have them and didn't before (e.g. an Open Library lookup enriching
    an author first created from a Google Books result).
    """
    resolved: list[Author] = []
    for author_input in authors:
        name = author_input.name.strip()
        stmt = select(Author).where(func.lower(Author.name) == name.lower())
        existing = (await db.execute(stmt)).scalar_one_or_none()
        if existing:
            if author_input.bio and not existing.bio:
                existing.bio = author_input.bio
            if author_input.birth_date and not existing.birth_date:
                existing.birth_date = author_input.birth_date
            resolved.append(existing)
        else:
            new_author = Author(name=name, bio=author_input.bio, birth_date=author_input.birth_date)
            db.add(new_author)
            await db.flush()
            resolved.append(new_author)
    return resolved


async def resolve_genres(db: AsyncSession, genre_texts: list[str]) -> list[Genre]:
    """Match free-text genre strings to canonical BISAC Genre rows, get-or-create by
    code. Text that doesn't confidently match any BISAC heading falls back to a
    legacy-name row (get-or-create by that text) rather than being discarded —
    surfaced as "Uncategorized" for later manual reclassification.
    """
    resolved: list[Genre] = []
    for raw_text in genre_texts:
        text = raw_text.strip()
        if not text:
            continue
        entry = bisac.match_heading(text) or bisac.fuzzy_match(text)
        if entry:
            stmt = select(Genre).where(Genre.code == entry.code)
            existing = (await db.execute(stmt)).scalar_one_or_none()
            if existing:
                resolved.append(existing)
            else:
                new_genre = Genre(code=entry.code, heading=entry.heading, label=entry.label)
                db.add(new_genre)
                await db.flush()
                resolved.append(new_genre)
        else:
            stmt = select(Genre).where(
                Genre.code.is_(None), func.lower(Genre.legacy_name) == text.lower()
            )
            existing = (await db.execute(stmt)).scalar_one_or_none()
            if existing:
                resolved.append(existing)
            else:
                new_genre = Genre(heading="Uncategorized", label=text, legacy_name=text)
                db.add(new_genre)
                await db.flush()
                resolved.append(new_genre)
    return resolved
