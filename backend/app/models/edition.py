import enum

from sqlalchemy import Enum, ForeignKey, Integer, String
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.db.mixins import TimestampMixin


class EditionFormat(str, enum.Enum):
    HARDCOVER = "hardcover"
    PAPERBACK = "paperback"
    MASS_MARKET_PAPERBACK = "mass_market_paperback"
    BOARD_BOOK = "board_book"
    OTHER = "other"


class MetadataSource(str, enum.Enum):
    GOOGLE = "google"
    OPEN_LIBRARY = "open_library"
    MANUAL = "manual"


class EditionStatus(str, enum.Enum):
    OWNED = "owned"
    WISHLIST = "wishlist"


class Edition(Base, TimestampMixin):
    __tablename__ = "editions"

    id: Mapped[int] = mapped_column(primary_key=True)
    work_id: Mapped[int] = mapped_column(ForeignKey("works.id", ondelete="CASCADE"), index=True)

    isbn13: Mapped[str | None] = mapped_column(String(13), unique=True, index=True)
    isbn10: Mapped[str | None] = mapped_column(String(10), index=True)
    publisher: Mapped[str | None] = mapped_column(String(255))
    # Stored as a raw string rather than Date: source APIs report varying granularity
    # ("1998", "1998-05", or a full date), which a Date column can't represent.
    published_date: Mapped[str | None] = mapped_column(String(20))
    page_count: Mapped[int | None] = mapped_column(Integer)
    format: Mapped[EditionFormat] = mapped_column(
        Enum(EditionFormat, name="edition_format", native_enum=False), default=EditionFormat.OTHER
    )
    cover_url: Mapped[str | None] = mapped_column(String(1000))
    language: Mapped[str | None] = mapped_column(String(10))
    metadata_source: Mapped[MetadataSource] = mapped_column(
        Enum(MetadataSource, name="metadata_source", native_enum=False)
    )
    raw_metadata: Mapped[dict | None] = mapped_column(JSONB)
    status: Mapped[EditionStatus] = mapped_column(
        Enum(EditionStatus, name="edition_status", native_enum=False),
        default=EditionStatus.OWNED,
        server_default="owned",
        nullable=False,
    )

    work: Mapped["Work"] = relationship(back_populates="editions")  # noqa: F821
    reading_logs: Mapped[list["ReadingLog"]] = relationship(  # noqa: F821
        back_populates="edition",
        cascade="all, delete-orphan",
        order_by="ReadingLog.started_at",
    )
