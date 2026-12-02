"""Every test gets a fresh migrated database, today fixed at 27 November 2026, and the test
sign-in. `client` is signed in as Test User, `second_client` as Second Tester, and
`anon_client` sends no token."""

from functools import cache

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from backend import test_sign_in as sign_in
from backend.tests.db_fixtures import (  # noqa: F401
    TODAY,
    conn,
    fresh_database,
    migrated_template,
)


@pytest.fixture(autouse=True)
def test_sign_in_on(monkeypatch):
    monkeypatch.setenv("ACCOUNTABLE_TEST_SIGN_IN", "1")


@cache
def _app_with_test_sign_in() -> FastAPI:
    """Made once, after the setting is on, so the test sign-in route is registered."""
    from backend.main import create_app

    return create_app()


@pytest.fixture
def app(test_sign_in_on) -> FastAPI:
    return _app_with_test_sign_in()


def signed_in_as(app: FastAPI, user: sign_in.TestUser) -> TestClient:
    return TestClient(
        app, headers={"Authorization": f"Bearer {sign_in.token_for(user)}"}
    )


@pytest.fixture
def client(app) -> TestClient:
    return signed_in_as(app, sign_in.TEST_USER)


@pytest.fixture
def second_client(app) -> TestClient:
    return signed_in_as(app, sign_in.SECOND_TESTER)


@pytest.fixture
def anon_client(app) -> TestClient:
    return TestClient(app)
