from datetime import datetime, date

import httpx

from app.models.edition import EditionFormat, MetadataSource
from app.models.work import BookCategory
from app.schemas.author import AuthorInput
from app.schemas.lookup import LookupResult, SuggestedGenre
from app.services import bisac, google_books, open_library

# Headings whose books are fiction; every other BISAC heading (Science, Cooking,
# Biography & Autobiography, etc.) is treated as non-fiction. Juvenile/Young Adult
# each split into their own Fiction/Nonfiction headings in BISAC, same as adult Fiction.
_FICTION_HEADINGS = {"Fiction", "Juvenile Fiction", "Young Adult Fiction"}


def _classify_from_bisac_heading(heading: str | None) -> BookCategory | None:
    if heading is None:
        return None
    return BookCategory.FICTION if heading in _FICTION_HEADINGS else BookCategory.NONFICTION


def _resolve_bisac_entries(raw_texts: list[str]) -> list[bisac.BisacEntry]:
    resolved: list[bisac.BisacEntry] = []
    seen_codes: set[str] = set()
    for text in raw_texts:
        entry = bisac.match_heading(text) or bisac.fuzzy_match(text)
        if entry and entry.code not in seen_codes:
            seen_codes.add(entry.code)
            resolved.append(entry)
    return resolved


def _suggested_genres(entries: list[bisac.BisacEntry], confidence: str) -> list[SuggestedGenre]:
    return [SuggestedGenre(code=e.code, label=e.label, confidence=confidence) for e in entries]


def _category_from_entries(entries: list[bisac.BisacEntry]) -> BookCategory | None:
    if not entries:
        return None
    if any(_classify_from_bisac_heading(e.heading) == BookCategory.FICTION for e in entries):
        return BookCategory.FICTION
    return BookCategory.NONFICTION


async def lookup_isbn(isbn: str) -> LookupResult | None:
    """Google Books first, falling back to Open Library (for the whole record, or just
    for genres/cover that Google lacks). Returns None if neither has it."""
    # Open Library's /isbn/{isbn}.json redirects to the canonical /books/OL...M.json
    # for that edition, so redirects must be followed.
    async with httpx.AsyncClient(follow_redirects=True) as client:
        try:
            volume = await google_books.fetch_by_isbn(client, isbn)
        except httpx.HTTPError:
            volume = None
        google_result = _normalize_google(volume, isbn) if volume else None
        if google_result and google_result.suggested_genres and google_result.cover_url:
            return google_result

        try:
            edition_json = await open_library.fetch_edition_by_isbn(client, isbn)
            fallback = await _normalize_open_library(client, edition_json, isbn) if edition_json else None
        except httpx.HTTPError:
            fallback = None

    if not google_result:
        return fallback
    if fallback:
        if not google_result.suggested_genres:
            google_result.suggested_genres = fallback.suggested_genres
            google_result.category_guess = fallback.category_guess
        google_result.cover_url = google_result.cover_url or fallback.cover_url
    return google_result


def _normalize_google(volume: dict, isbn: str) -> LookupResult:
    info = volume.get("volumeInfo", {})
    identifiers = {i.get("type"): i.get("identifier") for i in info.get("industryIdentifiers", [])}
    cover_url = None
    image_links = info.get("imageLinks", {})
    if image_links:
        cover_url = image_links.get("thumbnail") or image_links.get("smallThumbnail")
        if cover_url:
            cover_url = cover_url.replace("http://", "https://")

    categories = info.get("categories", [])
    # Google's categories are already close to verbatim BISAC labels, so this is the
    # high-confidence genre-suggestion source.
    entries = _resolve_bisac_entries(categories)

    return LookupResult(
        isbn13=identifiers.get("ISBN_13") or (isbn if len(isbn) == 13 else None),
        isbn10=identifiers.get("ISBN_10") or (isbn if len(isbn) == 10 else None),
        title=info.get("title") or "Unknown title",
        subtitle=info.get("subtitle"),
        description=info.get("description"),
        publisher=info.get("publisher"),
        published_date=info.get("publishedDate"),
        page_count=info.get("pageCount"),
        cover_url=cover_url,
        language=info.get("language"),
        authors=[AuthorInput(name=name) for name in info.get("authors", [])],
        suggested_genres=_suggested_genres(entries, "high"),
        category_guess=_category_from_entries(entries),
        format_guess=EditionFormat.OTHER,
        metadata_source=MetadataSource.GOOGLE,
        open_library_work_id=None,
        raw_metadata=volume,
    )


async def _normalize_open_library(client: httpx.AsyncClient, edition_json: dict, isbn: str) -> LookupResult:
    work_key = None
    work_json: dict | None = None
    description = None
    suggested_genres: list[SuggestedGenre] = []
    category_guess: BookCategory | None = None
    works = edition_json.get("works") or []
    if works:
        work_key = works[0].get("key")
        work_json = await open_library.fetch_work(client, work_key) if work_key else None
        if work_json:
            description = _extract_text(work_json.get("description"))
            subjects = work_json.get("subjects") or []
            # Open Library subjects are folksonomy tags, not BISAC-compatible — only a
            # fuzzy match against the BISAC list is attempted, and only the first 5
            # (arbitrary cap, mirrors the previous behavior) are worth the fuzzy-match cost.
            entries = _resolve_bisac_entries(subjects[:5])
            suggested_genres = _suggested_genres(entries, "low")
            category_guess = _category_from_entries(entries)

    # Editions imported from bulk sources (e.g. bwb/idb) often carry no "authors" of
    # their own; Open Library then only links authorship on the parent Work record.
    author_refs = edition_json.get("authors") or (work_json or {}).get("authors") or []

    authors: list[AuthorInput] = []
    for author_ref in author_refs[:5]:
        author_key = author_ref.get("key") or (author_ref.get("author") or {}).get("key")
        if not author_key:
            continue
        author_json = await open_library.fetch_author(client, author_key)
        if author_json:
            authors.append(
                AuthorInput(
                    name=author_json.get("name") or "Unknown",
                    bio=_extract_text(author_json.get("bio")),
                    birth_date=_parse_ol_date(author_json.get("birth_date")),
                )
            )

    # Same gap as authors: fall back to the Work's cover (possibly another edition's art)
    # when this edition has none. Open Library uses -1 as an "empty" cover id.
    covers = [c for c in edition_json.get("covers") or [] if c and c > 0] or [
        c for c in (work_json or {}).get("covers") or [] if c and c > 0
    ]
    cover_url = open_library.cover_url_for(covers[0]) if covers else None

    languages = edition_json.get("languages") or []
    language = languages[0]["key"].split("/")[-1] if languages else None

    isbn_13_list = edition_json.get("isbn_13") or []
    isbn_10_list = edition_json.get("isbn_10") or []
    publishers = edition_json.get("publishers") or []

    return LookupResult(
        isbn13=isbn_13_list[0] if isbn_13_list else (isbn if len(isbn) == 13 else None),
        isbn10=isbn_10_list[0] if isbn_10_list else (isbn if len(isbn) == 10 else None),
        title=edition_json.get("title") or "Unknown title",
        subtitle=edition_json.get("subtitle"),
        description=description,
        publisher=publishers[0] if publishers else None,
        published_date=edition_json.get("publish_date"),
        page_count=edition_json.get("number_of_pages"),
        cover_url=cover_url,
        language=language,
        authors=authors,
        suggested_genres=suggested_genres,
        category_guess=category_guess,
        format_guess=_guess_format(edition_json.get("physical_format")),
        metadata_source=MetadataSource.OPEN_LIBRARY,
        open_library_work_id=work_key,
        raw_metadata=edition_json,
    )


def _guess_format(physical_format: str | None) -> EditionFormat:
    if not physical_format:
        return EditionFormat.OTHER
    normalized = physical_format.strip().lower()
    if "mass market" in normalized:
        return EditionFormat.MASS_MARKET_PAPERBACK
    if "hardcover" in normalized or "hardback" in normalized:
        return EditionFormat.HARDCOVER
    if "paperback" in normalized or "softcover" in normalized:
        return EditionFormat.PAPERBACK
    if "board book" in normalized:
        return EditionFormat.BOARD_BOOK
    return EditionFormat.OTHER


def _extract_text(value: str | dict | None) -> str | None:
    if value is None:
        return None
    if isinstance(value, dict):
        return value.get("value")
    return value


def _parse_ol_date(value: str | None) -> date | None:
    if not value:
        return None
    for fmt in ("%B %d, %Y", "%Y"):
        try:
            return datetime.strptime(value, fmt).date()
        except ValueError:
            continue
    return None
