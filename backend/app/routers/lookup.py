from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import get_current_user
from app.db.session import get_db
from app.models.edition import MetadataSource
from app.schemas.lookup import ExistingEdition, LookupResult
from app.services.metadata import lookup_isbn
from app.services.work_matching import find_candidate_work, find_existing_edition

router = APIRouter(prefix="/api/lookup", tags=["lookup"], dependencies=[Depends(get_current_user)])


@router.get("/{isbn}", response_model=LookupResult)
async def lookup(isbn: str, db: AsyncSession = Depends(get_db)) -> LookupResult:
    cleaned = isbn.strip().replace("-", "").replace(" ", "")

    # Check the library first: it's a cheap DB query, and a duplicate needs no external
    # metadata fetch at all.
    existing = await find_existing_edition(db, [cleaned])
    if existing:
        return _already_in_library(cleaned, existing)

    result = await lookup_isbn(cleaned)
    if result is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No metadata found for this ISBN")

    # The scanned ISBN may be the other form (ISBN-10 vs 13) of one already stored.
    existing = await find_existing_edition(db, [result.isbn13, result.isbn10])
    if existing:
        result.existing_edition = existing
        return result
    result.candidate_work = await find_candidate_work(
        db,
        open_library_work_id=result.open_library_work_id,
        title=result.title,
        primary_author_name=result.authors[0].name if result.authors else None,
    )
    return result


def _already_in_library(isbn: str, existing: ExistingEdition) -> LookupResult:
    return LookupResult(
        isbn13=isbn if len(isbn) == 13 else None,
        isbn10=isbn if len(isbn) == 10 else None,
        title=existing.title,
        cover_url=existing.cover_url,
        metadata_source=MetadataSource.MANUAL,
        raw_metadata={},
        existing_edition=existing,
    )
