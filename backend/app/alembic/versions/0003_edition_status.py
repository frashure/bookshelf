"""add edition status

Revision ID: 0003
Revises: 0002
Create Date: 2026-07-17

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "0003"
down_revision: Union[str, None] = "0002"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # server_default is the enum MEMBER NAME ("OWNED"), not its .value ("owned"):
    # SQLAlchemy's Enum(..., native_enum=False) reads/writes DB strings by name, not
    # value, by default — every other enum column in this app has the same behavior,
    # it just hasn't been exercised by a real backfill on a populated table before now.
    op.add_column(
        "editions",
        sa.Column("status", sa.String(length=20), nullable=False, server_default="OWNED"),
    )


def downgrade() -> None:
    op.drop_column("editions", "status")
