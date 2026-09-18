"""add bisac columns to genres

Revision ID: 0005
Revises: 0004
Create Date: 2026-07-26

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "0005"
down_revision: Union[str, None] = "0004"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Columns start nullable with no unique constraint yet — scripts/migrate_genres_to_bisac.py
    # must run and be verified (backfilling every existing row) before 0006 can safely drop
    # `name` and tighten these to their final constraints.
    op.add_column("genres", sa.Column("code", sa.String(length=9), nullable=True))
    op.add_column("genres", sa.Column("heading", sa.String(length=100), nullable=True))
    op.add_column("genres", sa.Column("label", sa.String(length=255), nullable=True))
    op.add_column("genres", sa.Column("legacy_name", sa.String(length=100), nullable=True))


def downgrade() -> None:
    op.drop_column("genres", "legacy_name")
    op.drop_column("genres", "label")
    op.drop_column("genres", "heading")
    op.drop_column("genres", "code")
