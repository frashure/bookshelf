from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.security import require_session
from app.db.session import get_db
from app.models.edition import Edition, EditionStatus
from app.models.work import Work
from app.schemas.wishlist import WishlistItem

router = APIRouter(prefix="/api/wishlist", tags=["wishlist"], dependencies=[Depends(require_session)])


@router.get("", response_model=list[WishlistItem])
async def list_wishlist(db: AsyncSession = Depends(get_db)) -> list[WishlistItem]:
    stmt = (
        select(Edition)
        .where(Edition.status == EditionStatus.WISHLIST)
        .options(
            selectinload(Edition.work).selectinload(Work.authors),
            selectinload(Edition.work).selectinload(Work.genres),
        )
    )
    editions = (await db.execute(stmt)).scalars().all()
    return [WishlistItem.model_validate({"edition": e, "work": e.work}) for e in editions]
