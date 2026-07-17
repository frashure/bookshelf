from sqlalchemy import Column, ForeignKey, String, Table, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.db.mixins import TimestampMixin

work_authors = Table(
    "work_authors",
    Base.metadata,
    Column("work_id", ForeignKey("works.id", ondelete="CASCADE"), primary_key=True),
    Column("author_id", ForeignKey("authors.id", ondelete="CASCADE"), primary_key=True),
)

work_genres = Table(
    "work_genres",
    Base.metadata,
    Column("work_id", ForeignKey("works.id", ondelete="CASCADE"), primary_key=True),
    Column("genre_id", ForeignKey("genres.id", ondelete="CASCADE"), primary_key=True),
)


class Work(Base, TimestampMixin):
    __tablename__ = "works"

    id: Mapped[int] = mapped_column(primary_key=True)
    title: Mapped[str] = mapped_column(String(500), index=True)
    subtitle: Mapped[str | None] = mapped_column(String(500))
    description: Mapped[str | None] = mapped_column(Text)
    # Open Library "work" key (e.g. "/works/OL45804W"), used to recognize that two
    # different ISBNs are editions of the same underlying book.
    open_library_work_id: Mapped[str | None] = mapped_column(String(50), unique=True, index=True)

    editions: Mapped[list["Edition"]] = relationship(  # noqa: F821
        back_populates="work", cascade="all, delete-orphan"
    )
    authors: Mapped[list["Author"]] = relationship(  # noqa: F821
        secondary=work_authors, back_populates="works"
    )
    genres: Mapped[list["Genre"]] = relationship(  # noqa: F821
        secondary=work_genres, back_populates="works"
    )
