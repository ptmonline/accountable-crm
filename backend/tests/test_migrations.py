import pytest
from alembic.autogenerate import compare_metadata
from alembic.migration import MigrationContext
from sqlalchemy import Column, Integer, MetaData, Table, inspect

from backend import db, migrate
from backend.tests.db_fixtures import sqlite_url

TABLES = {
    "users",
    "organizations",
    "contacts",
    "deals",
    "activities",
    "stage_changes",
}


def _schema() -> dict[str, list]:
    inspector = inspect(db.get_engine())
    return {
        name: [
            inspector.get_columns(name),
            inspector.get_foreign_keys(name),
            inspector.get_indexes(name),
            inspector.get_check_constraints(name),
        ]
        for name in inspector.get_table_names()
    }


def _revision() -> str | None:
    with db.get_engine().connect() as connection:
        return MigrationContext.configure(connection).get_current_revision()


def test_the_migrations_make_every_table_on_an_empty_database(tmp_path, monkeypatch):
    monkeypatch.setenv("DATABASE_URL", sqlite_url(tmp_path / "new" / "empty.db"))
    assert migrate.upgrade() is True
    assert set(_schema()) == TABLES | {"alembic_version"}
    assert _revision() == "0001"


def test_a_database_from_before_the_migrations_stops_with_what_to_do(
    tmp_path, monkeypatch
):
    path = tmp_path / "old.db"
    monkeypatch.setenv("DATABASE_URL", sqlite_url(path))
    old = MetaData()
    Table("organizations", old, Column("id", Integer, primary_key=True))
    old.create_all(db.get_engine())
    with pytest.raises(SystemExit, match=f"The database at {path} was made before"):
        migrate.upgrade()
    assert inspect(db.get_engine()).get_table_names() == ["organizations"]


def test_a_second_run_changes_nothing_and_reports_an_existing_database():
    before = repr(_schema())  # the test's database is already migrated
    assert migrate.upgrade() is False
    assert repr(_schema()) == before
    assert _revision() == "0001"


def test_the_migrated_tables_match_what_the_code_queries():
    with db.get_engine().connect() as connection:
        context = MigrationContext.configure(connection)
        assert compare_metadata(context, db.metadata) == []


def test_the_records_can_name_who_added_and_changed_them():
    columns = _schema()
    for table in ("organizations", "contacts", "deals", "activities"):
        links = {
            fk["constrained_columns"][0]: fk["referred_table"]
            for fk in columns[table][1]
        }
        assert links["created_by"] == links["updated_by"] == "users"
    assert {c["name"] for c in columns["users"][0]} == {
        "id",
        "name",
        "email",
        "last_seen_at",
    }
