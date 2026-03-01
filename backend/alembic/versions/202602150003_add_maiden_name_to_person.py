"""add maiden_name to person

Revision ID: 202602150003
Revises: 202602150002
Create Date: 2026-02-15 10:20:00.000000
"""

from __future__ import annotations

from alembic import op
import sqlalchemy as sa


revision = "202602150003"
down_revision = "202602150002"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("persons", sa.Column("maiden_name", sa.String(length=150), nullable=True))


def downgrade() -> None:
    op.drop_column("persons", "maiden_name")

