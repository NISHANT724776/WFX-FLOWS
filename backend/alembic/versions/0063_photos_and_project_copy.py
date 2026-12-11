"""Photos for people and customers; copying a project into an unsaved draft

Revision ID: 0063
Revises: 0062
Create Date: 2026-12-10 22:00:00.000000
"""
import sqlalchemy as sa
from alembic import op

revision = "0063"
down_revision = "0062"
branch_labels = None
depends_on = None


def _cols(t):
    return {c["name"] for c in sa.inspect(op.get_bind()).get_columns(t)}


def upgrade() -> None:
    for t in ("users", "customers"):
        if "photo" not in _cols(t):
            with op.batch_alter_table(t) as b:
                b.add_column(sa.Column("photo", sa.String(80)))
    have = _cols("projects")
    with op.batch_alter_table("projects") as b:
        if "copy_pending" not in have:
            b.add_column(sa.Column("copy_pending", sa.Boolean(), nullable=False, server_default="0"))
        if "copied_from_id" not in have:
            b.add_column(sa.Column("copied_from_id", sa.Uuid()))


def downgrade() -> None:
    with op.batch_alter_table("projects") as b:
        b.drop_column("copied_from_id")
        b.drop_column("copy_pending")
    for t in ("users", "customers"):
        with op.batch_alter_table(t) as b:
            b.drop_column("photo")
