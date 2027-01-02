import os
import tempfile
from datetime import date

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, UploadFile, status
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import FileResponse
from sqlalchemy.ext.asyncio import AsyncSession
from starlette.background import BackgroundTask

from app.core.security import get_current_user
from app.db.session import get_db
from app.schemas.library import ImportSummary
from app.services import library_transfer
from app.services.cover_fetch import localize_all

router = APIRouter(prefix="/api/library", tags=["library"], dependencies=[Depends(get_current_user)])

MAX_IMPORT_BYTES = 200 * 1024 * 1024


@router.get("/export")
async def export_library(db: AsyncSession = Depends(get_db)) -> FileResponse:
    fd, path = tempfile.mkstemp(suffix=".zip")
    try:
        with os.fdopen(fd, "wb") as target:
            await library_transfer.write_export(db, target)
    except BaseException:
        os.unlink(path)
        raise
    return FileResponse(
        path,
        media_type="application/zip",
        filename=f"bookshelf-library-{date.today().isoformat()}.zip",
        background=BackgroundTask(os.unlink, path),
    )


@router.post("/import", response_model=ImportSummary)
async def import_library(
    file: UploadFile, background: BackgroundTasks, db: AsyncSession = Depends(get_db)
) -> ImportSummary:
    if file.size is not None and file.size > MAX_IMPORT_BYTES:
        raise HTTPException(status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, "File is larger than 200 MB")
    try:
        archive, raw_works = await run_in_threadpool(library_transfer.open_archive, file.file)
    except library_transfer.InvalidLibraryFile as exc:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, str(exc)) from exc
    background.add_task(localize_all)  # covers the file only links to
    try:
        return await library_transfer.import_library(db, archive, raw_works)
    finally:
        archive.close()
