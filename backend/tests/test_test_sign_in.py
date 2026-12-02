"""The test sign-in (decision 16) and how the sign-in screen learns how to sign in."""

import pytest
from fastapi.testclient import TestClient

from backend import test_sign_in as sign_in
from backend.main import create_app


def sign_in_as(client, email, password=sign_in.PASSWORD):
    return client.post(
        "/api/auth/test-sign-in", json={"email": email, "password": password}
    )


@pytest.mark.parametrize("user", sign_in.USERS, ids=lambda user: user.email)
def test_each_made_up_user_signs_in_with_the_made_up_password(anon_client, user):
    answer = sign_in_as(anon_client, user.email)
    assert answer.status_code == 200
    session = answer.json()
    assert session["user"] == {"id": user.id, "name": user.name, "email": user.email}
    assert session["expires_at"] > 0
    token = session["access_token"]
    signed_in = anon_client.get(
        "/api/organizations", headers={"Authorization": f"Bearer {token}"}
    )
    assert signed_in.status_code == 200


def test_the_email_is_matched_whatever_its_case(anon_client):
    assert sign_in_as(anon_client, " Test@Example.com").status_code == 200


@pytest.mark.parametrize(
    ("email", "password"),
    [("test@example.com", "wrong-password"), ("nobody@example.com", "test-password")],
    ids=["wrong password", "unknown email"],
)
def test_a_wrong_email_or_password_is_refused(anon_client, email, password):
    answer = sign_in_as(anon_client, email, password)
    assert answer.status_code == 401
    assert answer.json() == {
        "errors": [{"field": None, "message": "That email and password don't match."}]
    }


def test_the_config_lists_the_made_up_users_in_test_mode(anon_client):
    assert anon_client.get("/api/auth/config").json() == {
        "mode": "test",
        "users": [
            {"email": "test@example.com", "name": "Test User"},
            {"email": "second@example.com", "name": "Second Tester"},
            {"email": "noname@example.com", "name": None},
        ],
        "password": "test-password",
    }


@pytest.fixture
def without_test_sign_in(monkeypatch):
    monkeypatch.delenv("ACCOUNTABLE_TEST_SIGN_IN")
    monkeypatch.setenv("SUPABASE_URL", "https://project.supabase.co/")
    monkeypatch.setenv("SUPABASE_PUBLISHABLE_KEY", "sb_publishable_example")


def test_the_config_gives_supabases_address_and_key_without_it(without_test_sign_in):
    answer = TestClient(create_app()).get("/api/auth/config")
    assert answer.json() == {
        "mode": "supabase",
        "supabase_url": "https://project.supabase.co",
        "publishable_key": "sb_publishable_example",
    }


def test_the_test_sign_in_does_not_exist_without_the_setting(without_test_sign_in):
    app = create_app()
    assert "/api/auth/test-sign-in" not in app.openapi()["paths"]
    answer = sign_in_as(TestClient(app), "test@example.com")
    assert "access_token" not in answer.json()
    assert answer.status_code in (401, 404)


def test_the_backend_wont_start_with_the_test_sign_in_and_postgres(monkeypatch):
    monkeypatch.setenv("DATABASE_URL", "postgresql://user:secret@db.example.com/app")
    with pytest.raises(SystemExit, match="only with a SQLite database"):
        create_app()


def test_the_backend_starts_with_postgres_when_the_test_sign_in_is_off(monkeypatch):
    monkeypatch.delenv("ACCOUNTABLE_TEST_SIGN_IN")
    monkeypatch.setenv("DATABASE_URL", "postgresql://user:secret@db.example.com/app")
    sign_in.check_allowed()  # no stop
