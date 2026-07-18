from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import get_current_user
from app.db.session import get_db
from app.models.edition import Edition
from app.models.reading_log import ReadingLog
from app.models.user import User
from app.schemas.reading_log import ReadingLogCreate, ReadingLogRead, ReadingLogUpdate

router = APIRouter(
    prefix="/api/editions/{edition_id}/reading-logs",
    tags=["reading"],
    dependencies=[Depends(get_current_user)],
)


@router.get("", response_model=list[ReadingLogRead])
async def list_reading_logs(
    edition_id: int, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
) -> list[ReadingLog]:
    await _get_edition_or_404(db, edition_id)
    stmt = (
        select(ReadingLog)
        .where(ReadingLog.edition_id == edition_id, ReadingLog.user_id == current_user.id)
        .order_by(ReadingLog.started_at)
    )
    return list((await db.execute(stmt)).scalars())


@router.post("", response_model=ReadingLogRead, status_code=status.HTTP_201_CREATED)
async def create_reading_log(
    edition_id: int,
    payload: ReadingLogCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ReadingLog:
    await _get_edition_or_404(db, edition_id)
    log = ReadingLog(edition_id=edition_id, user_id=current_user.id, **payload.model_dump())
    db.add(log)
    await db.commit()
    await db.refresh(log)
    return log


@router.patch("/{log_id}", response_model=ReadingLogRead)
async def update_reading_log(
    edition_id: int,
    log_id: int,
    payload: ReadingLogUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ReadingLog:
    log = await _get_log_or_404(db, edition_id, log_id, current_user.id)
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(log, field, value)
    await db.commit()
    await db.refresh(log)
    return log


@router.delete("/{log_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_reading_log(
    edition_id: int,
    log_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> None:
    log = await _get_log_or_404(db, edition_id, log_id, current_user.id)
    await db.delete(log)
    await db.commit()


async def _get_edition_or_404(db: AsyncSession, edition_id: int) -> Edition:
    edition = await db.get(Edition, edition_id)
    if edition is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Edition not found")
    return edition


async def _get_log_or_404(db: AsyncSession, edition_id: int, log_id: int, user_id: int) -> ReadingLog:
    stmt = select(ReadingLog).where(
        ReadingLog.id == log_id, ReadingLog.edition_id == edition_id, ReadingLog.user_id == user_id
    )
    log = (await db.execute(stmt)).scalar_one_or_none()
    if log is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Reading log not found")
    return log
