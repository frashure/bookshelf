from pydantic import BaseModel, ConfigDict

from app.models.reading_log import ReadingStatus
from app.models.work import BookCategory
from app.schemas.author import AuthorInput, AuthorRead
from app.schemas.edition import EditionSummary
from app.schemas.genre import GenreRead


class WorkRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    subtitle: str | None = None
    description: str | None = None
    open_library_work_id: str | None = None
    authors: list[AuthorRead] = []
    genres: list[GenreRead] = []
    editions: list[EditionSummary] = []
    reading_status: ReadingStatus | None = None
    category: BookCategory | None = None


class WorkUpdate(BaseModel):
    title: str | None = None
    subtitle: str | None = None
    description: str | None = None
    authors: list[AuthorInput] | None = None
    genre_names: list[str] | None = None
    category: BookCategory | None = None
