from datetime import datetime
from typing import cast

import pytest
from sqlalchemy import Connection, func, insert, select
from sqlalchemy.dialects import postgresql

from backend import db, seed

SUPABASE_URL = "postgresql://postgres.abc:secret-password@aws-0-eu.pooler.supabase.com:5432/postgres"


def _never_asked(_question: str) -> str:
    raise AssertionError("asked")


def test_a_sqlite_database_resets_without_asking():
    assert seed.confirmed(_never_asked) is True


@pytest.mark.parametrize("answer", ["yes", " yes\n"])
def test_postgres_asks_and_goes_on_after_yes(monkeypatch, capsys, answer):
    monkeypatch.setenv("DATABASE_URL", SUPABASE_URL)
    questions = []

    def ask(question: str) -> str:
        questions.append(question)
        return answer

    assert seed.confirmed(ask) is True
    assert questions == [
        "Reset it to the sample data for everyone? Type yes to go on. "
    ]
    shown = capsys.readouterr().out
    assert "aws-0-eu.pooler.supabase.com" in shown
    assert "secret-password" not in shown


@pytest.mark.parametrize("answer", ["no", "", "y", "YES", "yes please"])
def test_postgres_stops_on_anything_but_yes(monkeypatch, answer):
    monkeypatch.setenv("DATABASE_URL", SUPABASE_URL)
    assert seed.confirmed(lambda _q: answer) is False


def test_postgres_stops_when_there_is_no_one_to_answer(monkeypatch):
    monkeypatch.setenv("DATABASE_URL", SUPABASE_URL)

    def closed_input(_question: str) -> str:
        raise EOFError

    assert seed.confirmed(closed_input) is False


def test_stopping_changes_nothing(monkeypatch, capsys):
    monkeypatch.setenv("DATABASE_URL", SUPABASE_URL)
    monkeypatch.setattr("builtins.input", lambda _q: "no")
    monkeypatch.setattr(seed.migrate, "upgrade", _never_asked)
    monkeypatch.setattr(seed, "load_sample_data", _never_asked)
    seed.main()
    assert "Stopped. Nothing was changed." in capsys.readouterr().out


def test_the_seed_command_fills_a_sqlite_database(fresh_database, capsys):
    seed.main()
    shown = capsys.readouterr().out
    assert shown.startswith(f"Reset {fresh_database} to the sample data: ")
    with db.transaction() as conn:
        assert conn.execute(select(func.count()).select_from(db.deals)).scalar()


def test_the_seed_keeps_the_users():
    now = datetime(2026, 11, 27, 9, 0)
    user = {"id": "user-1", "name": "Maria Lopez", "email": "maria@example.com"}
    with db.transaction() as conn:
        conn.execute(insert(db.users).values(**user, last_seen_at=now))
        conn.execute(
            insert(db.organizations).values(
                name="Hers", created_at=now, updated_at=now, created_by="user-1"
            )
        )
    seed.load_sample_data()
    with db.transaction() as check:
        users = [dict(row._mapping) for row in check.execute(select(db.users))]
        created_by = check.execute(select(db.organizations.c.created_by)).scalars()
        assert users == [{**user, "last_seen_at": now}]
        assert set(created_by) == {None}


def test_on_postgres_the_id_sequences_move_past_the_sample_data():
    """The first record added after a seed mustn't reuse a sample id (checked for real by hand)."""
    executed = []

    class Recorder:
        def execute(self, statement):
            compiled = statement.compile(dialect=postgresql.dialect())
            executed.append((str(compiled), list(compiled.params.values())))

    rows = {table.name: [{"id": 3}, {"id": 7}] for table in db.ALL_TABLES}
    rows["stage_changes"] = []
    seed._move_id_sequences(cast(Connection, Recorder()), rows)
    assert [params for _sql, params in executed] == [
        [name, "id", 7] for name in ("organizations", "contacts", "deals", "activities")
    ]
    assert all("setval(pg_get_serial_sequence(" in sql for sql, _params in executed)
