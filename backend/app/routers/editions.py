from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.security import get_current_user
from app.db.session import get_db
from app.models.edition import Edition
from app.models.edition_cover import EditionCover
from app.models.user import User
from app.models.wishlist_item import WishlistItem
from app.models.work import Work
from app.routers.covers import is_uploaded_cover
from app.schemas.edition import EditionCreate, EditionRead, EditionUpdate
from app.services.catalog import resolve_authors, resolve_genres

router = APIRouter(prefix="/api/editions", tags=["editions"], dependencies=[Depends(get_current_user)])


def _edition_query():
    return select(Edition).options(
        selectinload(Edition.work).selectinload(Work.authors),
        selectinload(Edition.work).selectinload(Work.genres),
        selectinload(Edition.reading_logs),
    )


@router.post("", response_model=EditionRead, status_code=status.HTTP_201_CREATED)
async def create_edition(
    payload: EditionCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> EditionRead:
    if payload.isbn13:
        existing_stmt = select(Edition).where(Edition.isbn13 == payload.isbn13)
        existing = (await db.execute(existing_stmt)).scalar_one_or_none()
        if existing:
            raise HTTPException(status.HTTP_409_CONFLICT, "This edition is already in your library")

    if payload.link_to_work_id is not None:
        work = await db.get(Work, payload.link_to_work_id, options=[selectinload(Work.genres)])
        if work is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Work to link to not found")
        if payload.genre_names:
            new_genres = await resolve_genres(db, payload.genre_names)
            existing_ids = {g.id for g in work.genres}
            work.genres.extend(g for g in new_genres if g.id not in existing_ids)
    else:
        work = Work(
            title=payload.title,
            subtitle=payload.subtitle,
            description=payload.description,
            open_library_work_id=payload.open_library_work_id,
            category=payload.category,
        )
        work.authors = await resolve_authors(db, payload.authors)
        work.genres = await resolve_genres(db, payload.genre_names)
        db.add(work)
        await db.flush()

    edition = Edition(
        work_id=work.id,
        isbn13=payload.isbn13,
        isbn10=payload.isbn10,
        publisher=payload.publisher,
        published_date=payload.published_date,
        page_count=payload.page_count,
        format=payload.format,
        cover_url=payload.cover_url,
        language=payload.language,
        metadata_source=payload.metadata_source,
        raw_metadata=payload.raw_metadata,
    )
    db.add(edition)

    if payload.source_wishlist_item_id is not None:
        wishlist_item = await db.get(WishlistItem, payload.source_wishlist_item_id)
        if wishlist_item is not None and wishlist_item.user_id == current_user.id:
            await db.delete(wishlist_item)

    await db.commit()
    return await _get_edition_read(db, edition.id, current_user.id)


@router.get("/{edition_id}", response_model=EditionRead)
async def get_edition(
    edition_id: int, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
) -> EditionRead:
    return await _get_edition_read(db, edition_id, current_user.id)


@router.patch("/{edition_id}", response_model=EditionRead)
async def update_edition(
    edition_id: int,
    payload: EditionUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> EditionRead:
    edition = await db.get(Edition, edition_id)
    if edition is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Edition not found")
    changes = payload.model_dump(exclude_unset=True)
    if "cover_url" in changes:
        changes["cover_url"] = changes["cover_url"] or None  # "" clears the cover
        # Pointing at an external URL (or clearing) supersedes any uploaded image.
        if changes["cover_url"] != edition.cover_url and not is_uploaded_cover(edition_id, changes["cover_url"]):
            uploaded = await db.get(EditionCover, edition_id)
            if uploaded is not None:
                await db.delete(uploaded)
    for field, value in changes.items():
        setattr(edition, field, value)
    await db.commit()
    return await _get_edition_read(db, edition_id, current_user.id)


@router.delete("/{edition_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_edition(edition_id: int, db: AsyncSession = Depends(get_db)) -> None:
    edition = await db.get(Edition, edition_id)
    if edition is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Edition not found")
    work_id = edition.work_id
    await db.delete(edition)
    await db.flush()

    remaining_stmt = select(Edition.id).where(Edition.work_id == work_id)
    remaining = (await db.execute(remaining_stmt)).first()
    if remaining is None:
        work = await db.get(Work, work_id)
        if work is not None:
            await db.delete(work)

    await db.commit()


async def _get_edition_read(db: AsyncSession, edition_id: int, current_user_id: int) -> EditionRead:
    stmt = _edition_query().where(Edition.id == edition_id)
    edition = (await db.execute(stmt)).scalar_one_or_none()
    if edition is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Edition not found")

    siblings_stmt = select(Edition).where(Edition.work_id == edition.work_id, Edition.id != edition.id)
    siblings = (await db.execute(siblings_stmt)).scalars().all()

    # Reading logs are per-user — other users' logs are also loaded on this shared
    # edition (via the selectinload above), but must never leak into this response.
    own_logs = [log for log in edition.reading_logs if log.user_id == current_user_id]

    data = {
        "id": edition.id,
        "work": edition.work,
        "isbn13": edition.isbn13,
        "isbn10": edition.isbn10,
        "publisher": edition.publisher,
        "published_date": edition.published_date,
        "page_count": edition.page_count,
        "format": edition.format,
        "cover_url": edition.cover_url,
        "language": edition.language,
        "metadata_source": edition.metadata_source,
        "created_at": edition.created_at,
        "updated_at": edition.updated_at,
        "reading_logs": own_logs,
        "sibling_editions": list(siblings),
    }
    return EditionRead.model_validate(data)
