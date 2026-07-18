from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import get_current_user
from app.db.session import get_db
from app.schemas.lookup import LookupResult
from app.services.metadata import lookup_isbn
from app.services.work_matching import find_candidate_work

router = APIRouter(prefix="/api/lookup", tags=["lookup"], dependencies=[Depends(get_current_user)])


@router.get("/{isbn}", response_model=LookupResult)
async def lookup(isbn: str, db: AsyncSession = Depends(get_db)) -> LookupResult:
    cleaned = isbn.strip().replace("-", "").replace(" ", "")
    result = await lookup_isbn(cleaned)
    if result is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No metadata found for this ISBN")
    result.candidate_work = await find_candidate_work(
        db,
        open_library_work_id=result.open_library_work_id,
        title=result.title,
        primary_author_name=result.authors[0].name if result.authors else None,
    )
    return result
