"""add death fields to person

Revision ID: 202602150002
Revises: 202602140001
Create Date: 2026-02-15 00:00:00.000000
"""

from __future__ import annotations

from alembic import op
import sqlalchemy as sa


revision = "202602150002"
down_revision = "202602140001"
branch_labels = None
depends_on = None


death_disposition_enum = sa.Enum("unknown", "burial", "cremation", name="death_disposition")


def upgrade() -> None:
    bind = op.get_bind()
    death_disposition_enum.create(bind, checkfirst=True)

    op.add_column(
        "persons",
        sa.Column(
            "death_disposition",
            death_disposition_enum,
            nullable=False,
            server_default="unknown",
        ),
    )
    op.add_column("persons", sa.Column("burial_place", sa.String(length=255), nullable=True))


def downgrade() -> None:
    op.drop_column("persons", "burial_place")
    op.drop_column("persons", "death_disposition")
    bind = op.get_bind()
    death_disposition_enum.drop(bind, checkfirst=True)
