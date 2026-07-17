from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.security import require_session
from app.db.session import get_db
from app.models.edition import Edition, EditionStatus
from app.models.reading_log import ReadingLog, ReadingStatus
from app.models.work import Work
from app.schemas.reading_list import ReadingListItem

router = APIRouter(prefix="/api/reading-list", tags=["reading-list"], dependencies=[Depends(require_session)])

# want_to_read/reading only — finished/dnf history lives on each book's own detail page.
_ACTIVE_STATUSES = (ReadingStatus.READING, ReadingStatus.WANT_TO_READ)
_SORT_ORDER = {ReadingStatus.READING: 0, ReadingStatus.WANT_TO_READ: 1}


@router.get("", response_model=list[ReadingListItem])
async def get_reading_list(db: AsyncSession = Depends(get_db)) -> list[ReadingListItem]:
    stmt = (
        select(ReadingLog)
        .join(ReadingLog.edition)
        .where(ReadingLog.status.in_(_ACTIVE_STATUSES), Edition.status == EditionStatus.OWNED)
        .options(
            selectinload(ReadingLog.edition).selectinload(Edition.work).selectinload(Work.authors),
            selectinload(ReadingLog.edition).selectinload(Edition.work).selectinload(Work.genres),
        )
    )
    logs = list((await db.execute(stmt)).scalars())
    logs.sort(key=lambda log: _SORT_ORDER[log.status])

    return [
        ReadingListItem.model_validate({"edition": log.edition, "work": log.edition.work, "log": log})
        for log in logs
    ]
