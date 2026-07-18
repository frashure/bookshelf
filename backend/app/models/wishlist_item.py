from sqlalchemy import Enum, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base
from app.db.mixins import TimestampMixin
from app.models.edition import EditionFormat, MetadataSource
from app.models.work import BookCategory


class WishlistItem(Base, TimestampMixin):
    """A per-user wishlist entry: a denormalized snapshot of lookup data, not tied
    into Work/Edition at all — converting it to a real shared library entry re-runs
    the normal AddBook/create_edition flow rather than promoting this row in place.
    """

    __tablename__ = "wishlist_items"
    __table_args__ = (UniqueConstraint("user_id", "isbn13", name="uq_wishlist_items_user_isbn13"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)

    isbn13: Mapped[str | None] = mapped_column(String(13))
    isbn10: Mapped[str | None] = mapped_column(String(10))
    title: Mapped[str] = mapped_column(String(500))
    subtitle: Mapped[str | None] = mapped_column(String(500))
    description: Mapped[str | None] = mapped_column(Text)
    authors: Mapped[list[str]] = mapped_column(JSONB, default=list)
    publisher: Mapped[str | None] = mapped_column(String(255))
    published_date: Mapped[str | None] = mapped_column(String(20))
    page_count: Mapped[int | None] = mapped_column(Integer)
    format: Mapped[EditionFormat] = mapped_column(
        Enum(EditionFormat, name="edition_format", native_enum=False), default=EditionFormat.OTHER
    )
    category: Mapped[BookCategory | None] = mapped_column(
        Enum(BookCategory, name="book_category", native_enum=False), nullable=True
    )
    cover_url: Mapped[str | None] = mapped_column(String(1000))
    language: Mapped[str | None] = mapped_column(String(10))
    metadata_source: Mapped[MetadataSource] = mapped_column(
        Enum(MetadataSource, name="metadata_source", native_enum=False)
    )
    raw_metadata: Mapped[dict | None] = mapped_column(JSONB)
    open_library_work_id: Mapped[str | None] = mapped_column(String(50))
    genre_names: Mapped[list[str]] = mapped_column(JSONB, default=list)
