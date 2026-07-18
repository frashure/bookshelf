import enum
from datetime import date

from sqlalchemy import Date, Enum, ForeignKey, Integer, Numeric, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.db.mixins import TimestampMixin


class ReadingStatus(str, enum.Enum):
    WANT_TO_READ = "want_to_read"
    READING = "reading"
    FINISHED = "finished"
    DNF = "dnf"


class ReadingLog(Base, TimestampMixin):
    __tablename__ = "reading_logs"

    id: Mapped[int] = mapped_column(primary_key=True)
    edition_id: Mapped[int] = mapped_column(ForeignKey("editions.id", ondelete="CASCADE"), index=True)
    # Nullable at the DB level: pre-existing rows predate multi-user and are
    # backfilled by the app startup hook rather than a migration-embedded guess.
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    status: Mapped[ReadingStatus] = mapped_column(
        Enum(ReadingStatus, name="reading_status", native_enum=False),
        default=ReadingStatus.WANT_TO_READ,
    )
    current_page: Mapped[int | None] = mapped_column(Integer)
    started_at: Mapped[date | None] = mapped_column(Date)
    finished_at: Mapped[date | None] = mapped_column(Date)
    # 0.0-5.0 in 0.5 increments; range/step validated at the schema layer.
    rating: Mapped[float | None] = mapped_column(Numeric(2, 1))
    review: Mapped[str | None] = mapped_column(Text)

    edition: Mapped["Edition"] = relationship(back_populates="reading_logs")  # noqa: F821
