import time

from fastapi import APIRouter, Depends, HTTPException, Response, UploadFile, status
from fastapi.concurrency import run_in_threadpool
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import get_current_user
from app.db.session import get_db
from app.models.edition import Edition
from app.models.edition_cover import EditionCover
from app.services.covers import CONTENT_TYPE, MAX_UPLOAD_BYTES, InvalidCoverError, process_cover

router = APIRouter(
    prefix="/api/editions/{edition_id}/cover", tags=["covers"], dependencies=[Depends(get_current_user)]
)


def cover_path(edition_id: int) -> str:
    # The version query param changes on every upload, so browsers can cache the image
    # indefinitely yet still pick up a replacement immediately.
    return f"/api/editions/{edition_id}/cover?v={int(time.time())}"


def is_uploaded_cover(edition_id: int, cover_url: str | None) -> bool:
    return bool(cover_url) and cover_url.startswith(f"/api/editions/{edition_id}/cover")


@router.post("")
async def upload_cover(edition_id: int, file: UploadFile, db: AsyncSession = Depends(get_db)) -> dict:
    edition = await db.get(Edition, edition_id)
    if edition is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Edition not found")

    raw = await file.read(MAX_UPLOAD_BYTES + 1)
    if len(raw) > MAX_UPLOAD_BYTES:
        raise HTTPException(status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, "Image is larger than 10 MB")
    try:
        data = await run_in_threadpool(process_cover, raw)
    except InvalidCoverError as exc:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, str(exc)) from exc

    cover = await db.get(EditionCover, edition_id)
    if cover is None:
        db.add(EditionCover(edition_id=edition_id, content_type=CONTENT_TYPE, data=data))
    else:
        cover.content_type = CONTENT_TYPE
        cover.data = data
    edition.cover_url = cover_path(edition_id)
    await db.commit()
    return {"cover_url": edition.cover_url}


@router.get("")
async def get_cover(edition_id: int, db: AsyncSession = Depends(get_db)) -> Response:
    cover = await db.get(EditionCover, edition_id)
    if cover is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No uploaded cover")
    return Response(
        content=cover.data,
        media_type=cover.content_type,
        headers={"Cache-Control": "private, max-age=31536000, immutable"},
    )


@router.delete("", status_code=status.HTTP_204_NO_CONTENT)
async def delete_cover(edition_id: int, db: AsyncSession = Depends(get_db)) -> None:
    edition = await db.get(Edition, edition_id)
    if edition is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Edition not found")
    cover = await db.get(EditionCover, edition_id)
    if cover is not None:
        await db.delete(cover)
    if is_uploaded_cover(edition_id, edition.cover_url):
        edition.cover_url = None
    await db.commit()
