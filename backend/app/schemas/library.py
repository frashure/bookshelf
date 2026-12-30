from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, Field

from app.models.edition import EditionFormat, MetadataSource
from app.models.work import BookCategory

FORMAT_MARKER = "bookshelf-library"
FORMAT_VERSION = 1


class LibraryAuthor(BaseModel):
    name: str = Field(min_length=1, max_length=255)
    bio: str | None = None
    birth_date: date | None = None


class LibraryGenre(BaseModel):
    code: str | None = Field(default=None, max_length=9)
    heading: str | None = Field(default=None, max_length=100)
    label: str | None = Field(default=None, max_length=255)
    legacy_name: str | None = Field(default=None, max_length=100)


class LibraryEdition(BaseModel):
    isbn13: str | None = Field(default=None, max_length=13)
    isbn10: str | None = Field(default=None, max_length=10)
    publisher: str | None = Field(default=None, max_length=255)
    published_date: str | None = Field(default=None, max_length=20)
    page_count: int | None = None
    format: EditionFormat = EditionFormat.OTHER
    # External cover URL only; an uploaded cover travels as an image file in the archive.
    cover_url: str | None = Field(default=None, max_length=1000)
    cover_file: str | None = None
    language: str | None = Field(default=None, max_length=10)
    metadata_source: MetadataSource = MetadataSource.MANUAL
    raw_metadata: dict | None = None


class LibraryWork(BaseModel):
    title: str = Field(min_length=1, max_length=500)
    subtitle: str | None = Field(default=None, max_length=500)
    description: str | None = None
    open_library_work_id: str | None = Field(default=None, max_length=50)
    category: BookCategory | None = None
    authors: list[LibraryAuthor] = []
    genres: list[LibraryGenre] = []
    editions: list[LibraryEdition] = []


class LibraryFile(BaseModel):
    format: Literal["bookshelf-library"] = FORMAT_MARKER
    version: int = FORMAT_VERSION
    exported_at: datetime
    works: list[LibraryWork]


class ImportProblem(BaseModel):
    title: str
    message: str


class ImportSummary(BaseModel):
    works_added: int = 0
    works_matched: int = 0  # already in the library; left untouched
    editions_added: int = 0
    editions_skipped: int = 0
    covers_imported: int = 0
    problems: list[ImportProblem] = []
