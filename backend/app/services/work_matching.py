from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.author import Author
from app.models.edition import Edition
from app.models.work import Work
from app.schemas.lookup import ExistingEdition, WorkMatchCandidate


async def find_existing_edition(db: AsyncSession, isbns: list[str | None]) -> ExistingEdition | None:
    """Edition already in the library under any of these ISBNs (matched against both the
    ISBN-13 and ISBN-10 columns, since a scan may be either form of the same book)."""
    values = [i for i in isbns if i]
    if not values:
        return None
    stmt = (
        select(Edition, Work.title)
        .join(Work, Work.id == Edition.work_id)
        .where(or_(Edition.isbn13.in_(values), Edition.isbn10.in_(values)))
        .limit(1)
    )
    row = (await db.execute(stmt)).first()
    if row is None:
        return None
    edition, title = row
    return ExistingEdition(edition_id=edition.id, work_id=edition.work_id, title=title, cover_url=edition.cover_url)


async def find_candidate_work(
    db: AsyncSession,
    *,
    open_library_work_id: str | None,
    title: str,
    primary_author_name: str | None,
) -> WorkMatchCandidate | None:
    """Best-effort match against an existing Work — used both for the AddBook
    link-confirm step (from a fresh lookup) and when previewing a wishlist item
    for conversion (the shared library may have changed since it was wishlisted).
    """
    if open_library_work_id:
        stmt = select(Work).where(Work.open_library_work_id == open_library_work_id)
        work = (await db.execute(stmt)).scalar_one_or_none()
        if work:
            return WorkMatchCandidate(work_id=work.id, title=work.title, match_reason="open_library_work_id")

    if primary_author_name:
        normalized_author = primary_author_name.strip().lower()
        normalized_title = title.strip().lower()
        stmt = (
            select(Work)
            .join(Work.authors)
            .where(func.lower(func.trim(Work.title)) == normalized_title)
            .where(func.lower(Author.name) == normalized_author)
        )
        work = (await db.execute(stmt)).scalars().first()
        if work:
            return WorkMatchCandidate(work_id=work.id, title=work.title, match_reason="title_author")

    return None
