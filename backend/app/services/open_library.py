import httpx

_BASE = "https://openlibrary.org"
_COVERS_BASE = "https://covers.openlibrary.org/b/id"


async def fetch_edition_by_isbn(client: httpx.AsyncClient, isbn: str) -> dict | None:
    """Return the raw Open Library edition record for an ISBN, or None if not found.

    Uses the Editions API (not jscmd=data) specifically because it exposes the
    edition's `works` key and `physical_format`, which the friendlier data API doesn't.
    """
    resp = await client.get(f"{_BASE}/isbn/{isbn}.json", timeout=10.0)
    if resp.status_code == 404:
        return None
    resp.raise_for_status()
    return resp.json()


async def fetch_work(client: httpx.AsyncClient, work_key: str) -> dict | None:
    resp = await client.get(f"{_BASE}{work_key}.json", timeout=10.0)
    if resp.status_code == 404:
        return None
    resp.raise_for_status()
    return resp.json()


async def fetch_author(client: httpx.AsyncClient, author_key: str) -> dict | None:
    resp = await client.get(f"{_BASE}{author_key}.json", timeout=10.0)
    if resp.status_code == 404:
        return None
    resp.raise_for_status()
    return resp.json()


def cover_url_for(cover_id: int) -> str:
    return f"{_COVERS_BASE}/{cover_id}-L.jpg"
