"""The app's own copy of each user: added on their first request, updated when it changes."""

import shutil

from sqlalchemy import select

from backend import db
from backend import test_sign_in as sign_in


def bearer(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


def stored_users() -> dict[str, dict]:
    with db.transaction() as conn:
        rows = conn.execute(select(db.users)).mappings().all()
    return {row["id"]: dict(row) for row in rows}


def test_a_users_row_is_added_on_their_first_request(client, second_client):
    assert stored_users() == {}
    client.get("/api/organizations")
    second_client.get("/api/organizations")
    users = stored_users()
    assert users[sign_in.TEST_USER.id]["name"] == "Test User"
    assert users[sign_in.TEST_USER.id]["email"] == "test@example.com"
    assert users[sign_in.SECOND_TESTER.id]["name"] == "Second Tester"
    assert (
        users[sign_in.TEST_USER.id]["last_seen_at"].date().isoformat() == "2026-11-27"
    )


def test_a_user_with_no_display_name_is_stored_with_their_email(anon_client):
    token = sign_in.token_for(sign_in.NO_NAME_USER)
    anon_client.get("/api/organizations", headers=bearer(token))
    row = stored_users()[sign_in.NO_NAME_USER.id]
    assert row["name"] is None and row["email"] == "noname@example.com"


def test_a_changed_name_or_email_in_the_token_updates_the_row(anon_client):
    user = sign_in.TEST_USER
    anon_client.get("/api/organizations", headers=bearer(sign_in.token_for(user)))
    renamed = sign_in.token_for(user, user_metadata={"display_name": "Tess User"})
    anon_client.get("/api/organizations", headers=bearer(renamed))
    assert stored_users()[user.id]["name"] == "Tess User"
    moved = sign_in.token_for(user, email="tess@example.com")
    anon_client.get("/api/organizations", headers=bearer(moved))
    assert stored_users()[user.id]["email"] == "tess@example.com"
    assert len(stored_users()) == 1


def test_an_unchanged_user_is_not_written_again(client, monkeypatch):
    client.get("/api/organizations")
    first_seen = stored_users()[sign_in.TEST_USER.id]["last_seen_at"]
    monkeypatch.setenv("ACCOUNTABLE_TODAY", "2026-12-01")
    client.get("/api/organizations")
    assert stored_users()[sign_in.TEST_USER.id]["last_seen_at"] == first_seen


def test_a_refused_request_stores_no_one(anon_client):
    anon_client.get("/api/organizations")
    anon_client.get("/api/organizations", headers=bearer("not-a-token"))
    assert stored_users() == {}


def test_a_database_replaced_at_the_same_address_gets_the_row_again(
    client, fresh_database, migrated_template
):
    client.get("/api/organizations")
    assert sign_in.TEST_USER.id in stored_users()
    db.dispose_engines()
    shutil.copyfile(migrated_template, fresh_database)  # a new, empty database file
    created = client.post("/api/organizations", json={"name": "After the swap"})
    assert created.status_code == 201
    assert sign_in.TEST_USER.id in stored_users()
