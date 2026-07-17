from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.author import Author
from app.models.genre import Genre
from app.schemas.author import AuthorInput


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


async def resolve_genres(db: AsyncSession, genre_names: list[str]) -> list[Genre]:
    resolved: list[Genre] = []
    for raw_name in genre_names:
        name = raw_name.strip()
        if not name:
            continue
        stmt = select(Genre).where(func.lower(Genre.name) == name.lower())
        existing = (await db.execute(stmt)).scalar_one_or_none()
        if existing:
            resolved.append(existing)
        else:
            new_genre = Genre(name=name)
            db.add(new_genre)
            await db.flush()
            resolved.append(new_genre)
    return resolved
