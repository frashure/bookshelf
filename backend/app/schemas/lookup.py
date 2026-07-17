from pydantic import BaseModel

from app.models.edition import EditionFormat, MetadataSource
from app.models.work import BookCategory
from app.schemas.author import AuthorInput


class WorkMatchCandidate(BaseModel):
    work_id: int
    title: str
    match_reason: str  # "open_library_work_id" | "title_author"


class LookupResult(BaseModel):
    isbn13: str | None = None
    isbn10: str | None = None
    title: str
    subtitle: str | None = None
    description: str | None = None
    publisher: str | None = None
    published_date: str | None = None
    page_count: int | None = None
    cover_url: str | None = None
    language: str | None = None
    authors: list[AuthorInput] = []
    suggested_genres: list[str] = []
    category_guess: BookCategory | None = None
    format_guess: EditionFormat = EditionFormat.OTHER
    metadata_source: MetadataSource
    open_library_work_id: str | None = None
    raw_metadata: dict
    candidate_work: WorkMatchCandidate | None = None
