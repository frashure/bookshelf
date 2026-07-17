from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, field_validator

from app.models.reading_log import ReadingStatus


def _validate_rating(value: float | None) -> float | None:
    if value is None:
        return value
    if not (0 <= value <= 5):
        raise ValueError("rating must be between 0 and 5")
    if round(value * 2) != value * 2:
        raise ValueError("rating must be in increments of 0.5")
    return value


class ReadingLogBase(BaseModel):
    status: ReadingStatus = ReadingStatus.WANT_TO_READ
    current_page: int | None = None
    started_at: date | None = None
    finished_at: date | None = None
    rating: float | None = None
    review: str | None = None

    @field_validator("rating")
    @classmethod
    def check_rating(cls, value: float | None) -> float | None:
        return _validate_rating(value)


class ReadingLogCreate(ReadingLogBase):
    pass


class ReadingLogUpdate(BaseModel):
    status: ReadingStatus | None = None
    current_page: int | None = None
    started_at: date | None = None
    finished_at: date | None = None
    rating: float | None = None
    review: str | None = None

    @field_validator("rating")
    @classmethod
    def check_rating(cls, value: float | None) -> float | None:
        return _validate_rating(value)


class ReadingLogRead(ReadingLogBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    edition_id: int
    created_at: datetime
    updated_at: datetime
