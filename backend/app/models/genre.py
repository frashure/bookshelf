from sqlalchemy import String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base


class Genre(Base):
    __tablename__ = "genres"

    id: Mapped[int] = mapped_column(primary_key=True)
    # BISAC subject code, e.g. "FIC030000". Null only for legacy rows that
    # couldn't be confidently matched to a BISAC heading during migration/lookup
    # (see services/bisac.py) — legacy_name preserves the original free text for
    # those so nothing is silently lost, and they surface under heading="Uncategorized".
    code: Mapped[str | None] = mapped_column(String(9), unique=True, index=True)
    heading: Mapped[str] = mapped_column(String(100), index=True)
    label: Mapped[str] = mapped_column(String(255))
    legacy_name: Mapped[str | None] = mapped_column(String(100), nullable=True)

    works: Mapped[list["Work"]] = relationship(  # noqa: F821
        secondary="work_genres", back_populates="genres"
    )
