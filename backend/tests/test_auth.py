"""Checking tokens: a good one is accepted, and anything else is a 401 "Sign in to continue"."""

import time

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import ec
from fastapi import FastAPI
from fastapi.testclient import TestClient
from jwt.algorithms import ECAlgorithm

from backend import auth
from backend import test_sign_in as sign_in

REFUSED = {"errors": [{"field": None, "message": "Sign in to continue"}]}


@pytest.fixture
def whoami(app) -> TestClient:
    """A route that answers with the signed-in user, with the app's error answers."""
    probe = FastAPI()
    probe.exception_handlers.update(app.exception_handlers)

    @probe.get("/whoami")
    def who(user: auth.CurrentUser) -> dict:
        return {"id": user.id, "name": user.name, "email": user.email}

    return TestClient(probe)


def bearer(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


def test_a_good_token_gives_the_user_from_its_claims(whoami):
    answer = whoami.get("/whoami", headers=bearer(sign_in.token_for(sign_in.TEST_USER)))
    assert answer.status_code == 200
    assert answer.json() == {
        "id": sign_in.TEST_USER.id,
        "name": "Test User",
        "email": "test@example.com",
    }


def test_a_user_with_no_display_name_has_no_name(whoami):
    token = sign_in.token_for(sign_in.NO_NAME_USER)
    assert whoami.get("/whoami", headers=bearer(token)).json()["name"] is None


def _signed_by_another_key() -> str:
    payload = jwt.decode(
        sign_in.token_for(sign_in.TEST_USER), options={"verify_signature": False}
    )
    other_key = ec.generate_private_key(ec.SECP256R1())
    return jwt.encode(payload, other_key, algorithm="ES256")


@pytest.mark.parametrize(
    "headers",
    [
        {},
        {"Authorization": "Basic dGVzdDp0ZXN0"},
        {"Authorization": sign_in.token_for(sign_in.TEST_USER)},
        bearer("not-a-token"),
        bearer(sign_in.token_for(sign_in.TEST_USER, exp=int(time.time()) - 60)),
        bearer(_signed_by_another_key()),
        bearer(sign_in.token_for(sign_in.TEST_USER, iss="https://elsewhere")),
        bearer(sign_in.token_for(sign_in.TEST_USER, aud="anon")),
        bearer(sign_in.token_for(sign_in.TEST_USER, sub=None)),
    ],
    ids=[
        "no header",
        "not bearer",
        "no scheme",
        "malformed",
        "expired",
        "another key",
        "wrong issuer",
        "wrong audience",
        "no user",
    ],
)
def test_these_are_refused(whoami, headers):
    answer = whoami.get("/whoami", headers=headers)
    assert answer.status_code == 401
    assert answer.json() == REFUSED


class FakeJwksClient:
    """Stands in for Supabase's published keys, so no test reaches the network."""

    def __init__(self, public_key):
        self.public_key = public_key

    def get_signing_key_from_jwt(self, token):
        jwt.get_unverified_header(
            token
        )  # a malformed token fails here, as with the real one
        return jwt.PyJWK(ECAlgorithm.to_jwk(self.public_key, as_dict=True), "ES256")


SUPABASE_URL = "https://project.supabase.co"
SUPABASE_ISSUER = f"{SUPABASE_URL}/auth/v1"


@pytest.fixture
def supabase(monkeypatch):
    """Supabase mode, with the project's keys faked; yields the project's signing key."""
    monkeypatch.delenv("ACCOUNTABLE_TEST_SIGN_IN")
    monkeypatch.setenv("SUPABASE_URL", SUPABASE_URL + "/")
    key = ec.generate_private_key(ec.SECP256R1())
    asked_for = []

    def fake_client(issuer):
        asked_for.append(issuer)
        return FakeJwksClient(key.public_key())

    monkeypatch.setattr(auth, "jwks_client", fake_client)
    yield key
    assert set(asked_for) <= {SUPABASE_ISSUER}


def _supabase_token(key, **claims) -> str:
    now = int(time.time())
    payload = {
        "sub": "supabase-user-1",
        "email": "maria@example.com",
        "user_metadata": {"display_name": "Maria Lopez"},
        "iss": SUPABASE_ISSUER,
        "aud": "authenticated",
        "exp": now + 3600,
        **claims,
    }
    return jwt.encode(payload, key, algorithm="ES256", headers={"kid": "key-1"})


def test_a_supabase_token_signed_by_the_projects_key_is_accepted(whoami, supabase):
    answer = whoami.get("/whoami", headers=bearer(_supabase_token(supabase)))
    assert answer.json() == {
        "id": "supabase-user-1",
        "name": "Maria Lopez",
        "email": "maria@example.com",
    }


def test_a_test_sign_in_token_is_refused_in_supabase_mode(whoami, supabase):
    token = sign_in.token_for(sign_in.TEST_USER)
    assert whoami.get("/whoami", headers=bearer(token)).status_code == 401


@pytest.mark.parametrize(
    "claims",
    [
        {"iss": "https://other.supabase.co/auth/v1"},
        {"aud": "anon"},
        {"exp": int(time.time()) - 60},
    ],
    ids=["wrong issuer", "wrong audience", "expired"],
)
def test_supabase_tokens_are_checked_too(whoami, supabase, claims):
    answer = whoami.get("/whoami", headers=bearer(_supabase_token(supabase, **claims)))
    assert answer.status_code == 401 and answer.json() == REFUSED


def test_supabase_keys_come_from_the_projects_jwks_address():
    client = auth.jwks_client(SUPABASE_ISSUER)
    assert client.uri == f"{SUPABASE_ISSUER}/.well-known/jwks.json"
    assert (
        auth.jwks_client(SUPABASE_ISSUER) is client
    )  # one client, so its keys are cached
