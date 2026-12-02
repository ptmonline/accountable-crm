from sqlalchemy import inspect

from backend import db
from backend.tests.db_fixtures import sqlite_url


def test_a_change_survives_closing_and_reopening_the_database(client):
    created = client.post("/api/organizations", json={"name": "Survivor Ltd"}).json()
    db.dispose_engines()  # close every connection, as a restart would
    got = client.get(f"/api/organizations/{created['id']}")
    assert got.status_code == 200 and got.json()["name"] == "Survivor Ltd"


def test_a_new_database_is_migrated_and_seeded_on_start_up(
    client, tmp_path, monkeypatch
):
    path = tmp_path / "fresh" / "accountable.db"
    monkeypatch.setenv("DATABASE_URL", sqlite_url(path))
    assert not path.exists()
    with client:  # runs start-up
        assert "alembic_version" in inspect(db.get_engine()).get_table_names()
        assert len(client.get("/api/organizations").json()) >= 10
        org = client.post("/api/organizations", json={"name": "Kept on restart"}).json()
    db.dispose_engines()
    with client:  # a database with tables isn't reseeded
        names = [o["name"] for o in client.get("/api/organizations").json()]
        assert "Kept on restart" in names and org["id"]


def test_an_existing_database_without_records_is_not_seeded_on_start_up(client):
    with client:  # the test's database is migrated, so it has tables but no records
        assert client.get("/api/organizations").json() == []


def test_health(client):
    assert client.get("/api/health").json() == {"status": "ok"}
