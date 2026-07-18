from datetime import datetime

from pydantic import BaseModel, ConfigDict, model_validator

from app.models.edition import EditionFormat, MetadataSource
from app.models.work import BookCategory
from app.schemas.author import AuthorInput, AuthorRead
from app.schemas.genre import GenreRead
from app.schemas.reading_log import ReadingLogRead


class EditionSummary(BaseModel):
    """Lightweight edition shape used in Work listings and sibling-edition lists."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    isbn13: str | None = None
    isbn10: str | None = None
    publisher: str | None = None
    published_date: str | None = None
    format: EditionFormat
    cover_url: str | None = None
    page_count: int | None = None


class WorkRef(BaseModel):
    """Work-level fields embedded in an Edition detail response."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    subtitle: str | None = None
    description: str | None = None
    authors: list[AuthorRead] = []
    genres: list[GenreRead] = []
    category: BookCategory | None = None


class EditionRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    work: WorkRef
    isbn13: str | None = None
    isbn10: str | None = None
    publisher: str | None = None
    published_date: str | None = None
    page_count: int | None = None
    format: EditionFormat
    cover_url: str | None = None
    language: str | None = None
    metadata_source: MetadataSource
    created_at: datetime
    updated_at: datetime
    reading_logs: list[ReadingLogRead] = []
    sibling_editions: list[EditionSummary] = []


class EditionUpdate(BaseModel):
    publisher: str | None = None
    published_date: str | None = None
    page_count: int | None = None
    format: EditionFormat | None = None
    cover_url: str | None = None
    language: str | None = None


class EditionCreate(BaseModel):
    isbn13: str | None = None
    isbn10: str | None = None
    publisher: str | None = None
    published_date: str | None = None
    page_count: int | None = None
    format: EditionFormat = EditionFormat.OTHER
    cover_url: str | None = None
    language: str | None = None
    metadata_source: MetadataSource
    raw_metadata: dict | None = None
    open_library_work_id: str | None = None

    # Exactly one of these drives which Work the new Edition attaches to.
    link_to_work_id: int | None = None
    title: str | None = None
    subtitle: str | None = None
    description: str | None = None
    authors: list[AuthorInput] = []
    genre_names: list[str] = []
    category: BookCategory | None = None

    # When set, the wishlist item this edition was converted from is deleted in the
    # same transaction (ownership of the item is verified against the current user).
    source_wishlist_item_id: int | None = None

    @model_validator(mode="after")
    def _check_work_target(self) -> "EditionCreate":
        if self.link_to_work_id is None and not self.title:
            raise ValueError("title is required when not linking to an existing work")
        return self
