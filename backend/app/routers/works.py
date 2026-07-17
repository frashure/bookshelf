from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.security import require_session
from app.db.session import get_db
from app.models.edition import Edition
from app.models.genre import Genre
from app.models.reading_log import ReadingStatus
from app.models.work import Work
from app.schemas.work import WorkRead, WorkUpdate
from app.services.catalog import resolve_authors, resolve_genres

router = APIRouter(prefix="/api/works", tags=["works"], dependencies=[Depends(require_session)])

# Currently-reading always wins; otherwise "have I read this" outranks "it's queued".
_STATUS_PRIORITY = [
    ReadingStatus.READING,
    ReadingStatus.FINISHED,
    ReadingStatus.WANT_TO_READ,
    ReadingStatus.DNF,
]


def _work_query():
    return select(Work).options(
        selectinload(Work.authors),
        selectinload(Work.genres),
        selectinload(Work.editions).selectinload(Edition.reading_logs),
    )


def _attach_reading_status(work: Work) -> Work:
    statuses = {log.status for edition in work.editions for log in edition.reading_logs}
    work.reading_status = next((s for s in _STATUS_PRIORITY if s in statuses), None)
    return work


@router.get("", response_model=list[WorkRead])
async def list_works(
    search: str | None = None,
    genre: str | None = None,
    db: AsyncSession = Depends(get_db),
) -> list[Work]:
    stmt = _work_query()
    if search:
        stmt = stmt.where(Work.title.ilike(f"%{search}%"))
    if genre:
        stmt = stmt.join(Work.genres).where(Genre.name == genre)
    result = await db.execute(stmt)
    works = list(result.scalars().unique())
    return [_attach_reading_status(w) for w in works]


@router.get("/{work_id}", response_model=WorkRead)
async def get_work(work_id: int, db: AsyncSession = Depends(get_db)) -> Work:
    return await _get_work_or_404(db, work_id)


@router.patch("/{work_id}", response_model=WorkRead)
async def update_work(work_id: int, payload: WorkUpdate, db: AsyncSession = Depends(get_db)) -> Work:
    work = await _get_work_or_404(db, work_id)
    if payload.title is not None:
        work.title = payload.title
    if payload.subtitle is not None:
        work.subtitle = payload.subtitle
    if payload.description is not None:
        work.description = payload.description
    if payload.genre_names is not None:
        work.genres = await resolve_genres(db, payload.genre_names)
    if payload.authors is not None:
        work.authors = await resolve_authors(db, payload.authors)
    if payload.category is not None:
        work.category = payload.category
    await db.commit()
    return await _get_work_or_404(db, work_id)


@router.delete("/{work_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_work(work_id: int, db: AsyncSession = Depends(get_db)) -> None:
    work = await _get_work_or_404(db, work_id)
    await db.delete(work)
    await db.commit()


async def _get_work_or_404(db: AsyncSession, work_id: int) -> Work:
    stmt = _work_query().where(Work.id == work_id)
    result = await db.execute(stmt)
    work = result.scalars().unique().one_or_none()
    if work is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Work not found")
    return _attach_reading_status(work)
