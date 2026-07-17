from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import require_session
from app.db.session import get_db
from app.schemas.lookup import LookupResult
from app.services.metadata import lookup_isbn
from app.services.work_matching import find_candidate_work

router = APIRouter(prefix="/api/lookup", tags=["lookup"], dependencies=[Depends(require_session)])


@router.get("/{isbn}", response_model=LookupResult)
async def lookup(isbn: str, db: AsyncSession = Depends(get_db)) -> LookupResult:
    cleaned = isbn.strip().replace("-", "").replace(" ", "")
    result = await lookup_isbn(cleaned)
    if result is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No metadata found for this ISBN")
    result.candidate_work = await find_candidate_work(db, result)
    return result
