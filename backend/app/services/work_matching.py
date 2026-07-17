from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.author import Author
from app.models.work import Work
from app.schemas.lookup import LookupResult, WorkMatchCandidate


async def find_candidate_work(db: AsyncSession, lookup_result: LookupResult) -> WorkMatchCandidate | None:
    """Best-effort match against an existing Work, for the AddBook link-confirm step."""
    if lookup_result.open_library_work_id:
        stmt = select(Work).where(Work.open_library_work_id == lookup_result.open_library_work_id)
        work = (await db.execute(stmt)).scalar_one_or_none()
        if work:
            return WorkMatchCandidate(work_id=work.id, title=work.title, match_reason="open_library_work_id")

    if lookup_result.authors:
        primary_author = lookup_result.authors[0].name.strip().lower()
        normalized_title = lookup_result.title.strip().lower()
        stmt = (
            select(Work)
            .join(Work.authors)
            .where(func.lower(func.trim(Work.title)) == normalized_title)
            .where(func.lower(Author.name) == primary_author)
        )
        work = (await db.execute(stmt)).scalars().first()
        if work:
            return WorkMatchCandidate(work_id=work.id, title=work.title, match_reason="title_author")

    return None
