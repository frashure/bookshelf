from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.security import get_current_user
from app.db.session import get_db
from app.models.author import Author
from app.models.edition import Edition
from app.models.genre import Genre
from app.models.reading_log import ReadingStatus
from app.models.user import User
from app.models.work import Work
from app.schemas.work import WorkRead, WorkUpdate
from app.services import cover_store
from app.services.catalog import resolve_authors, resolve_genres

router = APIRouter(prefix="/api/works", tags=["works"], dependencies=[Depends(get_current_user)])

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


def _work_to_read(work: Work, current_user_id: int) -> WorkRead:
    # Reading status must be scoped to the requesting user's own logs — the shared
    # library means other users' reading logs on the same edition are also loaded
    # here, but they must never drive what this user's card badge shows.
    statuses = {
        log.status
        for edition in work.editions
        for log in edition.reading_logs
        if log.user_id == current_user_id
    }
    reading_status = next((s for s in _STATUS_PRIORITY if s in statuses), None)

    return WorkRead.model_validate(
        {
            "id": work.id,
            "title": work.title,
            "subtitle": work.subtitle,
            "description": work.description,
            "open_library_work_id": work.open_library_work_id,
            "authors": work.authors,
            "genres": work.genres,
            "editions": work.editions,
            "reading_status": reading_status,
            "category": work.category,
        }
    )


@router.get("", response_model=list[WorkRead])
async def list_works(
    search: str | None = None,
    genre_id: int | None = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> list[WorkRead]:
    stmt = _work_query()
    # Every word must match the title or at least one author, so "hoyer blood" finds
    # "Blood and Iron" by Katja Hoyer. `any()` (an EXISTS subquery) keeps each work's full
    # author list intact and avoids duplicate rows.
    for term in (search or "").split():
        stmt = stmt.where(
            or_(
                Work.title.icontains(term, autoescape=True),
                Work.authors.any(Author.name.icontains(term, autoescape=True)),
            )
        )
    if genre_id:
        stmt = stmt.join(Work.genres).where(Genre.id == genre_id)
    result = await db.execute(stmt)
    works = list(result.scalars().unique())
    return [_work_to_read(w, current_user.id) for w in works]


@router.get("/{work_id}", response_model=WorkRead)
async def get_work(
    work_id: int, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
) -> WorkRead:
    return _work_to_read(await _get_work_or_404(db, work_id), current_user.id)


@router.patch("/{work_id}", response_model=WorkRead)
async def update_work(
    work_id: int,
    payload: WorkUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> WorkRead:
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
    return _work_to_read(await _get_work_or_404(db, work_id), current_user.id)


@router.delete("/{work_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_work(work_id: int, db: AsyncSession = Depends(get_db)) -> None:
    work = await _get_work_or_404(db, work_id)
    cover_urls = [edition.cover_url for edition in work.editions]
    await db.delete(work)
    await db.commit()
    await cover_store.remove_unused(db, *cover_urls)


async def _get_work_or_404(db: AsyncSession, work_id: int) -> Work:
    stmt = _work_query().where(Work.id == work_id)
    result = await db.execute(stmt)
    work = result.scalars().unique().one_or_none()
    if work is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Work not found")
    return work
