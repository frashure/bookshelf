from fastapi import APIRouter, Depends, HTTPException, Response, UploadFile, status
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import FileResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import get_current_user
from app.db.session import get_db
from app.models.edition import Edition
from app.models.edition_cover import EditionCover
from app.services import cover_store
from app.services.covers import CONTENT_TYPE, MAX_UPLOAD_BYTES, InvalidCoverError, process_cover

router = APIRouter(tags=["covers"], dependencies=[Depends(get_current_user)])

_CACHE_FOREVER = {"Cache-Control": "private, max-age=31536000, immutable"}


@router.get("/api/covers/{name}")
def get_stored_cover(name: str) -> FileResponse:
    path = cover_store.path_for(name)
    if path is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No such cover")
    return FileResponse(path, media_type=CONTENT_TYPE, headers=_CACHE_FOREVER)


@router.post("/api/editions/{edition_id}/cover")
async def upload_cover(edition_id: int, file: UploadFile, db: AsyncSession = Depends(get_db)) -> dict:
    edition = await db.get(Edition, edition_id)
    if edition is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Edition not found")

    raw = await file.read(MAX_UPLOAD_BYTES + 1)
    if len(raw) > MAX_UPLOAD_BYTES:
        raise HTTPException(status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, "Image is larger than 10 MB")
    try:
        data = await run_in_threadpool(process_cover, raw)
        url = await run_in_threadpool(cover_store.save, data)
    except InvalidCoverError as exc:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, str(exc)) from exc
    except cover_store.StoreUnavailableError as exc:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, str(exc)) from exc

    await set_cover_url(db, edition, url)
    return {"cover_url": url}


@router.delete("/api/editions/{edition_id}/cover", status_code=status.HTTP_204_NO_CONTENT)
async def delete_cover(edition_id: int, db: AsyncSession = Depends(get_db)) -> None:
    edition = await db.get(Edition, edition_id)
    if edition is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Edition not found")
    if (edition.cover_url or "").startswith("/api/"):
        await set_cover_url(db, edition, None)


@router.get("/api/editions/{edition_id}/cover")
async def get_database_cover(edition_id: int, db: AsyncSession = Depends(get_db)) -> Response:
    """Uploads from before covers moved to files; only reachable until COVERS_DIR is set."""
    cover = await db.get(EditionCover, edition_id)
    if cover is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No uploaded cover")
    return Response(content=cover.data, media_type=cover.content_type, headers=_CACHE_FOREVER)


async def set_cover_url(db: AsyncSession, edition: Edition, url: str | None) -> None:
    """Point an edition at a cover, commit, and clean up whatever the old one left behind."""
    old_url = edition.cover_url
    if url != old_url:
        edition.cover_url = url
        database_cover = await db.get(EditionCover, edition.id)
        if database_cover is not None:
            await db.delete(database_cover)
    await db.commit()
    if url != old_url:
        await cover_store.remove_unused(db, old_url)
