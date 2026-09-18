"""drop genres.name, finalize bisac columns

Revision ID: 0006
Revises: 0005
Create Date: 2026-07-26

Run scripts/migrate_genres_to_bisac.py --apply against 0005 first and verify its
output before running this migration — it depends on every genres row already
having heading/label populated (either a resolved BISAC match, or the
"Uncategorized"/legacy_name fallback), and on any duplicate BISAC codes produced
by the backfill having already been merged (see the script's de-dup pass).
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "0006"
down_revision: Union[str, None] = "0005"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.drop_constraint("genres_name_key", "genres", type_="unique")
    op.drop_index("ix_genres_name", table_name="genres")
    op.drop_column("genres", "name")

    op.alter_column("genres", "heading", nullable=False)
    op.alter_column("genres", "label", nullable=False)
    op.create_index("ix_genres_code", "genres", ["code"], unique=True)
    op.create_index("ix_genres_heading", "genres", ["heading"])


def downgrade() -> None:
    op.drop_index("ix_genres_heading", table_name="genres")
    op.drop_index("ix_genres_code", table_name="genres")
    op.alter_column("genres", "label", nullable=True)
    op.alter_column("genres", "heading", nullable=True)

    # Structural-only downgrade — original free-text names are gone, not recoverable.
    op.add_column("genres", sa.Column("name", sa.String(length=100), nullable=True))
    op.create_index("ix_genres_name", "genres", ["name"])
    op.create_unique_constraint("genres_name_key", "genres", ["name"])
