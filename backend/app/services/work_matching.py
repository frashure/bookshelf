from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.author import Author
from app.models.work import Work
from app.schemas.lookup import WorkMatchCandidate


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
