"""multi-user: users, per-user wishlist_items, reading_logs.user_id, drop editions.status

Revision ID: 0004
Revises: 0003
Create Date: 2026-07-17

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0004"
down_revision: Union[str, None] = "0003"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "users",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("username", sa.String(length=50), nullable=False),
        sa.Column("password_hash", sa.String(length=255), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.UniqueConstraint("username"),
    )
    op.create_index("ix_users_username", "users", ["username"])

    op.create_table(
        "wishlist_items",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("isbn13", sa.String(length=13), nullable=True),
        sa.Column("isbn10", sa.String(length=10), nullable=True),
        sa.Column("title", sa.String(length=500), nullable=False),
        sa.Column("subtitle", sa.String(length=500), nullable=True),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("authors", postgresql.JSONB(), nullable=False, server_default="[]"),
        sa.Column("publisher", sa.String(length=255), nullable=True),
        sa.Column("published_date", sa.String(length=20), nullable=True),
        sa.Column("page_count", sa.Integer(), nullable=True),
        sa.Column("format", sa.String(length=30), nullable=False),
        sa.Column("category", sa.String(length=20), nullable=True),
        sa.Column("cover_url", sa.String(length=1000), nullable=True),
        sa.Column("language", sa.String(length=10), nullable=True),
        sa.Column("metadata_source", sa.String(length=20), nullable=False),
        sa.Column("raw_metadata", postgresql.JSONB(), nullable=True),
        sa.Column("open_library_work_id", sa.String(length=50), nullable=True),
        sa.Column("genre_names", postgresql.JSONB(), nullable=False, server_default="[]"),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.UniqueConstraint("user_id", "isbn13", name="uq_wishlist_items_user_isbn13"),
    )
    op.create_index("ix_wishlist_items_user_id", "wishlist_items", ["user_id"])

    # Nullable: pre-existing reading_logs rows predate multi-user and are backfilled
    # by the app startup hook (after it seeds the first user), not by this migration —
    # the migration has no way to know which user to attribute them to.
    op.add_column(
        "reading_logs",
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=True),
    )
    op.create_index("ix_reading_logs_user_id", "reading_logs", ["user_id"])

    op.drop_column("editions", "status")


def downgrade() -> None:
    op.add_column(
        "editions",
        sa.Column("status", sa.String(length=20), nullable=False, server_default="OWNED"),
    )
    op.drop_index("ix_reading_logs_user_id", table_name="reading_logs")
    op.drop_column("reading_logs", "user_id")
    op.drop_index("ix_wishlist_items_user_id", table_name="wishlist_items")
    op.drop_table("wishlist_items")
    op.drop_index("ix_users_username", table_name="users")
    op.drop_table("users")
