from datetime import datetime

from pydantic import BaseModel, ConfigDict

from app.models.edition import EditionFormat, MetadataSource
from app.models.work import BookCategory
from app.schemas.lookup import WorkMatchCandidate


class WishlistItemCreate(BaseModel):
    isbn13: str | None = None
    isbn10: str | None = None
    title: str
    subtitle: str | None = None
    description: str | None = None
    authors: list[str] = []
    publisher: str | None = None
    published_date: str | None = None
    page_count: int | None = None
    format: EditionFormat = EditionFormat.OTHER
    category: BookCategory | None = None
    cover_url: str | None = None
    language: str | None = None
    metadata_source: MetadataSource
    raw_metadata: dict | None = None
    open_library_work_id: str | None = None
    genre_names: list[str] = []


class WishlistItemRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    isbn13: str | None = None
    isbn10: str | None = None
    title: str
    subtitle: str | None = None
    description: str | None = None
    authors: list[str] = []
    publisher: str | None = None
    published_date: str | None = None
    page_count: int | None = None
    format: EditionFormat
    category: BookCategory | None = None
    cover_url: str | None = None
    language: str | None = None
    metadata_source: MetadataSource
    raw_metadata: dict | None = None
    open_library_work_id: str | None = None
    genre_names: list[str] = []
    created_at: datetime
    candidate_work: WorkMatchCandidate | None = None
