"""The first migration: today's six tables, with who added and last changed each record.

Revision ID: 0001
Revises: none
"""

import sqlalchemy as sa
from alembic import op

revision = "0001"
down_revision = None
branch_labels = None
depends_on = None


def _timestamps() -> list[sa.Column]:
    return [
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("updated_at", sa.DateTime(), nullable=False),
        sa.Column("created_by", sa.String(), sa.ForeignKey("users.id")),
        sa.Column("updated_by", sa.String(), sa.ForeignKey("users.id")),
    ]


def upgrade() -> None:
    _create_users()
    _create_organizations()
    _create_contacts()
    _create_deals()
    _create_activities()
    _create_stage_changes()


def downgrade() -> None:
    for table in (
        "stage_changes",
        "activities",
        "deals",
        "contacts",
        "organizations",
        "users",
    ):
        op.drop_table(table)


def _create_users() -> None:
    op.create_table(
        "users",
        sa.Column("id", sa.String(), primary_key=True),
        sa.Column("name", sa.String()),
        sa.Column("email", sa.String(), nullable=False),
        sa.Column("last_seen_at", sa.DateTime(), nullable=False),
    )


def _create_organizations() -> None:
    op.create_table(
        "organizations",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("name", sa.String(), nullable=False),
        sa.Column("website", sa.String()),
        sa.Column("industry", sa.String()),
        sa.Column("notes", sa.Text()),
        *_timestamps(),
    )


def _create_contacts() -> None:
    op.create_table(
        "contacts",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("name", sa.String(), nullable=False),
        sa.Column("email", sa.String()),
        sa.Column("phone", sa.String()),
        sa.Column("job_title", sa.String()),
        sa.Column("organization_id", sa.Integer(), sa.ForeignKey("organizations.id")),
        sa.Column("status", sa.String(), nullable=False, server_default="lead"),
        *_timestamps(),
        sa.CheckConstraint(
            "status IN ('lead', 'qualified', 'customer')", name="contact_status"
        ),
    )
    op.create_index("ix_contacts_organization_id", "contacts", ["organization_id"])


def _create_deals() -> None:
    op.create_table(
        "deals",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("name", sa.String(), nullable=False),
        sa.Column(
            "organization_id",
            sa.Integer(),
            sa.ForeignKey("organizations.id"),
            nullable=False,
        ),
        sa.Column("main_contact_id", sa.Integer(), sa.ForeignKey("contacts.id")),
        sa.Column("stage", sa.String(), nullable=False),
        sa.Column("value", sa.Integer(), nullable=False),
        sa.Column("probability", sa.Integer(), nullable=False),
        sa.Column("close_date", sa.Date()),
        sa.Column("position", sa.Float(), nullable=False),
        *_timestamps(),
        sa.CheckConstraint("value >= 0", name="deal_value"),
        sa.CheckConstraint("probability BETWEEN 0 AND 100", name="deal_probability"),
        sa.CheckConstraint(
            "stage IN ('New', 'Qualified', 'Proposal', 'Negotiation', 'Won', 'Lost')",
            name="deal_stage",
        ),
    )
    op.create_index("ix_deals_organization_id", "deals", ["organization_id"])
    op.create_index("ix_deals_main_contact_id", "deals", ["main_contact_id"])
    op.create_index("ix_deals_stage_position", "deals", ["stage", "position"])


def _create_activities() -> None:
    op.create_table(
        "activities",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("type", sa.String(), nullable=False),
        sa.Column("contact_id", sa.Integer(), sa.ForeignKey("contacts.id")),
        sa.Column("deal_id", sa.Integer(), sa.ForeignKey("deals.id")),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("occurred_at", sa.DateTime(), nullable=False),
        sa.Column("follow_up_date", sa.Date()),
        sa.Column("done", sa.Boolean(), nullable=False, server_default=sa.false()),
        *_timestamps(),
        sa.CheckConstraint("type IN ('note', 'call', 'email')", name="activity_type"),
        sa.CheckConstraint(
            "contact_id IS NOT NULL OR deal_id IS NOT NULL", name="activity_link"
        ),
    )
    op.create_index("ix_activities_contact_id", "activities", ["contact_id"])
    op.create_index("ix_activities_deal_id", "activities", ["deal_id"])


def _create_stage_changes() -> None:
    op.create_table(
        "stage_changes",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("deal_id", sa.Integer(), sa.ForeignKey("deals.id"), nullable=False),
        sa.Column("from_stage", sa.String(), nullable=False),
        sa.Column("to_stage", sa.String(), nullable=False),
        sa.Column("changed_at", sa.DateTime(), nullable=False),
    )
    op.create_index("ix_stage_changes_deal_id", "stage_changes", ["deal_id"])
