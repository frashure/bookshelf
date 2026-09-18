from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import get_current_user
from app.db.session import get_db
from app.models.genre import Genre
from app.schemas.genre import GenreRead

router = APIRouter(prefix="/api/genres", tags=["genres"], dependencies=[Depends(get_current_user)])


@router.get("", response_model=list[GenreRead])
async def list_genres(db: AsyncSession = Depends(get_db)) -> list[Genre]:
    stmt = select(Genre).order_by(Genre.heading, Genre.label)
    return list((await db.execute(stmt)).scalars())
