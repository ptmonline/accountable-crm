"""The test sign-in (decision 16): made-up users, signed in without Supabase.

Turned on by ACCOUNTABLE_TEST_SIGN_IN, and only ever with a SQLite database. The signing key
is made in memory once per process, so no secret is stored anywhere and a token from one
run means nothing to the next.
"""

import time
from dataclasses import dataclass
from functools import cache

import jwt
from cryptography.hazmat.primitives.asymmetric import ec

from backend import config

ISSUER = "accountable-test-sign-in"
AUDIENCE = "authenticated"
ALGORITHM = "ES256"
PASSWORD = "test-password"
TOKEN_LIFETIME_SECONDS = 3600


@dataclass(frozen=True)
class TestUser:
    __test__ = False  # not a pytest test class, despite the name

    id: str
    email: str
    name: str | None


TEST_USER = TestUser(
    "00000000-0000-4000-8000-000000000001", "test@example.com", "Test User"
)
SECOND_TESTER = TestUser(
    "00000000-0000-4000-8000-000000000002", "second@example.com", "Second Tester"
)
# No display name, so the app has to name this one by their email.
NO_NAME_USER = TestUser(
    "00000000-0000-4000-8000-000000000003", "noname@example.com", None
)

USERS = (TEST_USER, SECOND_TESTER, NO_NAME_USER)


class NotAllowed(SystemExit):
    """Stops the backend with a message, without a traceback."""


def check_allowed() -> None:
    """Refuses to start with the test sign-in on and a database that isn't SQLite."""
    if config.test_sign_in() and not config.is_sqlite():
        raise NotAllowed(
            "The test sign-in works only with a SQLite database. "
            "Turn ACCOUNTABLE_TEST_SIGN_IN off to use this database."
        )


@cache
def signing_key() -> ec.EllipticCurvePrivateKey:
    return ec.generate_private_key(ec.SECP256R1())


def verification_key() -> ec.EllipticCurvePublicKey:
    return signing_key().public_key()


def sign_in(email: str, password: str) -> dict | None:
    """A session for a made-up user, or None when the email and password don't match."""
    user = next((u for u in USERS if u.email == email.strip().lower()), None)
    if user is None or password != PASSWORD:
        return None
    expires_at = int(time.time()) + TOKEN_LIFETIME_SECONDS
    return {
        "access_token": token_for(user, exp=expires_at),
        "expires_at": expires_at,
        "user": {"id": user.id, "name": user.name, "email": user.email},
    }


def token_for(user: TestUser, **claims) -> str:
    """A token shaped like Supabase's; `claims` override any field, for the tests."""
    now = int(time.time())
    metadata = {"display_name": user.name} if user.name else {}
    payload = {
        "sub": user.id,
        "email": user.email,
        "user_metadata": metadata,
        "iss": ISSUER,
        "aud": AUDIENCE,
        "iat": now,
        "exp": now + TOKEN_LIFETIME_SECONDS,
        "role": "authenticated",
        **claims,
    }
    return jwt.encode(payload, signing_key(), algorithm=ALGORITHM)
