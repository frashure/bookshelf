from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import get_current_user
from app.db.session import get_db
from app.models.user import User
from app.models.wishlist_item import WishlistItem
from app.schemas.wishlist_item import WishlistItemCreate, WishlistItemRead
from app.services import cover_store
from app.services.cover_fetch import localize
from app.services.work_matching import find_candidate_work

router = APIRouter(prefix="/api/wishlist", tags=["wishlist"], dependencies=[Depends(get_current_user)])


@router.get("", response_model=list[WishlistItemRead])
async def list_wishlist(
    current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
) -> list[WishlistItem]:
    stmt = select(WishlistItem).where(WishlistItem.user_id == current_user.id).order_by(WishlistItem.title)
    return list((await db.execute(stmt)).scalars())


@router.get("/{item_id}", response_model=WishlistItemRead)
async def get_wishlist_item(
    item_id: int, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
) -> WishlistItemRead:
    item = await _get_owned_item_or_404(db, item_id, current_user.id)
    result = WishlistItemRead.model_validate(item)
    # Recomputed fresh, not stored — the shared library may have changed since this
    # item was wishlisted.
    result.candidate_work = await find_candidate_work(
        db,
        open_library_work_id=item.open_library_work_id,
        title=item.title,
        primary_author_name=item.authors[0] if item.authors else None,
    )
    return result


@router.post("", response_model=WishlistItemRead, status_code=status.HTTP_201_CREATED)
async def create_wishlist_item(
    payload: WishlistItemCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> WishlistItem:
    fields = payload.model_dump()
    fields["cover_url"] = await localize(payload.cover_url)
    item = WishlistItem(user_id=current_user.id, **fields)
    db.add(item)
    await db.commit()
    await db.refresh(item)
    return item


@router.delete("/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_wishlist_item(
    item_id: int, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
) -> None:
    item = await _get_owned_item_or_404(db, item_id, current_user.id)
    await db.delete(item)
    await db.commit()
    await cover_store.remove_unused(db, item.cover_url)


async def _get_owned_item_or_404(db: AsyncSession, item_id: int, user_id: int) -> WishlistItem:
    stmt = select(WishlistItem).where(WishlistItem.id == item_id, WishlistItem.user_id == user_id)
    item = (await db.execute(stmt)).scalar_one_or_none()
    if item is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Wishlist item not found")
    return item
