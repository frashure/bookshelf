import httpx

from app.core.config import get_settings

_ENDPOINT = "https://www.googleapis.com/books/v1/volumes"


async def fetch_by_isbn(client: httpx.AsyncClient, isbn: str) -> dict | None:
    """Return the raw Google Books 'volume' dict for an ISBN, or None if not found."""
    settings = get_settings()
    params = {"q": f"isbn:{isbn}"}
    if settings.google_books_api_key:
        params["key"] = settings.google_books_api_key
    resp = await client.get(_ENDPOINT, params=params, timeout=10.0)
    resp.raise_for_status()
    items = resp.json().get("items") or []
    return items[0] if items else None
