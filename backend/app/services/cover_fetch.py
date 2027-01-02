"""Download external covers into our own storage, so browsing the library doesn't send
every viewer's IP address to Google Books / Open Library.

Cover URLs can be pasted by users, so the server must not be usable as a way to reach
things only it can see (the database, other containers, the LAN or tailnet): only public
IPv4 addresses on the standard web ports are contacted, the address that was checked is
the one connected to, and every redirect is checked again.
"""

import asyncio
import ipaddress
import logging
import socket

import httpx
from fastapi.concurrency import run_in_threadpool
from sqlalchemy import select, update

from app.db.session import async_session_factory
from app.models.edition import Edition
from app.models.edition_cover import EditionCover
from app.models.wishlist_item import WishlistItem
from app.services import cover_store
from app.services.covers import MAX_UPLOAD_BYTES, InvalidCoverError, process_cover

logger = logging.getLogger("uvicorn.error")

_MAX_REDIRECTS = 4
_TOTAL_TIMEOUT_SECONDS = 10
_HEADERS = {"User-Agent": "Mozilla/5.0 (compatible; cover-fetcher)", "Accept": "image/*"}
_localize_lock = asyncio.Lock()


class FetchError(Exception):
    pass


async def _public_address(host: str, port: int) -> str:
    try:
        found = await asyncio.get_running_loop().getaddrinfo(
            host, port, family=socket.AF_INET, type=socket.SOCK_STREAM
        )
    except (OSError, UnicodeError) as exc:
        raise FetchError("host not found") from exc
    addresses = [ipaddress.ip_address(entry[4][0]) for entry in found]
    # is_global is False for private, loopback, link-local and 100.64/10 (Tailscale) ranges.
    if not addresses or not all(a.is_global and not a.is_multicast for a in addresses):
        raise FetchError("not a public address")
    return str(addresses[0])


async def _download(raw_url: str) -> bytes:
    try:
        url = httpx.URL(raw_url)
        # trust_env=False: a proxy from the environment would bypass the address check.
        async with httpx.AsyncClient(timeout=_TOTAL_TIMEOUT_SECONDS, trust_env=False) as client:
            for _ in range(_MAX_REDIRECTS + 1):
                if url.scheme not in ("http", "https") or url.port not in (None, 80, 443):
                    raise FetchError("unsupported URL")
                host = url.raw_host.decode("ascii")
                address = await _public_address(host, url.port or (443 if url.scheme == "https" else 80))
                # Connect to the checked address itself (a second DNS lookup could answer
                # differently), while TLS and the Host header still use the real name.
                async with client.stream(
                    "GET",
                    url.copy_with(host=address, username=None, password=None),
                    headers={**_HEADERS, "Host": host},
                    extensions={"sni_hostname": host},
                ) as response:
                    if response.is_redirect:
                        url = url.join(response.headers["location"])
                        continue
                    if response.status_code != 200:
                        raise FetchError(f"HTTP {response.status_code}")
                    body = bytearray()
                    async for chunk in response.aiter_bytes():
                        body += chunk
                        if len(body) > MAX_UPLOAD_BYTES:
                            raise FetchError("too large")
                    return bytes(body)
    except (httpx.HTTPError, httpx.InvalidURL, ValueError) as exc:
        raise FetchError(type(exc).__name__) from exc
    raise FetchError("too many redirects")


def _candidates(url: str) -> list[str]:
    # Google Books hands out 128px thumbnails; the same URL serves larger ones on request.
    if url.startswith("https://books.google.com/books/content") and "fife=" not in url:
        return [f"{url}&fife=w600", url]
    return [url]


async def localize(url: str | None) -> str | None:
    """Store a copy of an external cover and return its local URL. Anything that goes wrong
    returns the URL unchanged: the cover still shows, just from its original host."""
    if not url or not url.startswith(("http://", "https://")) or cover_store.directory() is None:
        return url
    reason: object = None
    try:
        async with asyncio.timeout(_TOTAL_TIMEOUT_SECONDS):
            for candidate in _candidates(url):
                try:
                    jpeg = await run_in_threadpool(process_cover, await _download(candidate), min_size=20)
                    return await run_in_threadpool(cover_store.save, jpeg)
                except (FetchError, InvalidCoverError, OSError) as exc:
                    reason = exc
    except TimeoutError:
        reason = "timed out"
    logger.warning("Could not store cover %r: %s", url[:200], reason)
    return url


async def localize_all() -> None:
    """Store every cover that still points at another site. Failures are retried on the
    next start or import."""
    if cover_store.directory() is None:
        return
    async with _localize_lock:
        stored = 0
        for model in (Edition, WishlistItem):
            async with async_session_factory() as db:
                rows = (await db.execute(select(model.id, model.cover_url).where(model.cover_url.like("http%")))).all()
            for row_id, old_url in rows:
                new_url = await localize(old_url)
                if new_url == old_url:
                    continue
                async with async_session_factory() as db:
                    # Only if it's unchanged: someone may have picked another cover meanwhile.
                    await db.execute(
                        update(model).where(model.id == row_id, model.cover_url == old_url).values(cover_url=new_url)
                    )
                    await db.commit()
                    await cover_store.remove_unused(db, new_url)
                stored += 1
                await asyncio.sleep(0.2)  # be gentle with the cover hosts
        if stored:
            logger.info("Stored %d external covers locally", stored)


async def move_database_covers() -> None:
    """Uploads used to live in the edition_covers table; move them into the volume. Each is
    committed only after its file is safely on disk, so this can be interrupted and rerun."""
    async with async_session_factory() as db:
        ids = list((await db.execute(select(EditionCover.edition_id))).scalars())
        if not ids:
            return
        if cover_store.directory() is None:
            logger.warning("%d uploaded covers are still in the database: COVERS_DIR is not set", len(ids))
            return
        for edition_id in ids:
            cover = await db.get(EditionCover, edition_id)
            edition = await db.get(Edition, edition_id)
            if (edition.cover_url or "").startswith(f"/api/editions/{edition_id}/cover"):
                data = cover.data
                if cover.content_type != "image/jpeg":
                    data = await run_in_threadpool(process_cover, data)
                edition.cover_url = await run_in_threadpool(cover_store.save, data)
            await db.delete(cover)
            await db.commit()
            db.expunge_all()
        logger.info("Moved %d uploaded covers from the database to %s", len(ids), cover_store.directory())
