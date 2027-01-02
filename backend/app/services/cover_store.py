"""Cover images on disk, in the directory named by COVERS_DIR (a Docker volume).

Files are named by the SHA-256 of their content and referenced from `cover_url` as
`/api/covers/<hash>.jpg`. A file therefore never changes (browsers can cache it forever)
and may be shared by several editions or wishlist items, so it's only removed once
nothing refers to it any more.
"""

import hashlib
import os
import re
import tempfile
from pathlib import Path

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.models.edition import Edition
from app.models.wishlist_item import WishlistItem

URL_PREFIX = "/api/covers/"
_NAME = re.compile(r"[0-9a-f]{64}\.jpg")


class StoreUnavailableError(RuntimeError):
    def __init__(self) -> None:
        super().__init__("Cover storage isn't set up on the server (COVERS_DIR and its volume are missing)")


def directory() -> Path | None:
    configured = get_settings().covers_dir
    return Path(configured) if configured else None


def path_for(name: str) -> Path | None:
    """The file for a stored cover's name, or None if it isn't one. The strict pattern is
    what keeps a request from reaching anything else on disk."""
    base = directory()
    if base is None or not _NAME.fullmatch(name):
        return None
    path = base / name
    return path if path.is_file() else None


def path_for_url(url: str | None) -> Path | None:
    return path_for(url.removeprefix(URL_PREFIX)) if url and url.startswith(URL_PREFIX) else None


def save(jpeg: bytes) -> str:
    """Store JPEG bytes and return the URL they're served from."""
    base = directory()
    if base is None:
        raise StoreUnavailableError
    name = f"{hashlib.sha256(jpeg).hexdigest()}.jpg"
    target = base / name
    if not target.exists():
        base.mkdir(parents=True, exist_ok=True)
        # Write then rename, so a crash can't leave a half-written file under the real name.
        fd, tmp = tempfile.mkstemp(dir=base, suffix=".tmp")
        try:
            with os.fdopen(fd, "wb") as fh:
                fh.write(jpeg)
                fh.flush()
                os.fsync(fh.fileno())
            os.replace(tmp, target)
        except BaseException:
            os.unlink(tmp)
            raise
    return URL_PREFIX + name


async def remove_unused(db: AsyncSession, *urls: str | None) -> None:
    """Delete the files behind these URLs unless something still uses them. Call it after
    the commit that dropped the reference."""
    for url in set(urls):
        path = path_for_url(url)
        if path is None:
            continue
        for model in (Edition, WishlistItem):
            if (await db.execute(select(model.id).where(model.cover_url == url).limit(1))).first():
                break
        else:
            path.unlink(missing_ok=True)
