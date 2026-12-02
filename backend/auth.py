"""Who is signed in: checks the request's token and keeps the app's copy of each user.

The token is Supabase's access token, checked against the project's public signing keys
(decision 14), or the test sign-in's token when that's on (decision 16).
"""

from dataclasses import dataclass
from functools import cache
from typing import Annotated, Any
from weakref import WeakKeyDictionary

import jwt
from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import Connection, Engine
from sqlalchemy.dialects import postgresql, sqlite

from backend import clock, config, db, test_sign_in

AUDIENCE = "authenticated"
SUPABASE_ALGORITHMS = ["ES256", "RS256"]
SIGN_IN_TO_CONTINUE = "Sign in to continue"


@dataclass(frozen=True)
class User:
    id: str
    name: str | None  # the display name, if Supabase has one
    email: str


class NotSignedIn(HTTPException):
    def __init__(self) -> None:
        super().__init__(status_code=401, detail=SIGN_IN_TO_CONTINUE)


_bearer = HTTPBearer(auto_error=False)


def current_user(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(_bearer)],
) -> User:
    """The user the request's token names, or a 401 "Sign in to continue"."""
    if credentials is None:
        raise NotSignedIn()
    try:
        claims = verify(credentials.credentials)
    except jwt.PyJWTError as error:
        raise NotSignedIn() from error
    user = _user_from(claims)
    remember(user)
    return user


def verify(token: str) -> dict[str, Any]:
    """The token's claims, once its signature, issuer, audience and expiry are checked."""
    if config.test_sign_in():
        key, issuer = test_sign_in.verification_key(), test_sign_in.ISSUER
        algorithms = [test_sign_in.ALGORITHM]
    else:
        issuer = f"{config.supabase_url()}/auth/v1"
        key = jwks_client(issuer).get_signing_key_from_jwt(token).key
        algorithms = SUPABASE_ALGORITHMS
    return jwt.decode(
        token,
        key,
        algorithms=algorithms,
        audience=AUDIENCE,
        issuer=issuer,
        options={"require": ["sub", "exp", "iss", "aud"]},
    )


@cache
def jwks_client(issuer: str) -> jwt.PyJWKClient:
    """Supabase's public keys, cached; a key id it hasn't seen makes it fetch them again."""
    return jwt.PyJWKClient(f"{issuer}/.well-known/jwks.json")


# A route takes `user: CurrentUser` to get the signed-in user.
CurrentUser = Annotated[User, Depends(current_user)]


def _user_from(claims: dict[str, Any]) -> User:
    metadata = claims.get("user_metadata")
    name = metadata.get("display_name") if isinstance(metadata, dict) else None
    if not isinstance(name, str) or not name.strip():
        name = None
    return User(id=str(claims["sub"]), name=name, email=str(claims.get("email") or ""))


# The copy of each user last written, per engine, so a request writes only on a change.
# Keyed by the engine rather than the URL: once db.dispose_engines() drops an engine, the
# next one starts with no copies, so a database replaced at the same URL gets its rows again.
_stored: WeakKeyDictionary[Engine, dict[str, User]] = WeakKeyDictionary()


def remember(user: User) -> None:
    """Adds or updates the user's row when their id, name or email differs from the copy."""
    stored = _stored.setdefault(db.get_engine(), {})
    if stored.get(user.id) == user:
        return
    with db.transaction() as conn:
        _upsert(conn, user)
    stored[user.id] = user


def _upsert(conn: Connection, user: User) -> None:
    values = {
        "id": user.id,
        "name": user.name,
        "email": user.email,
        "last_seen_at": clock.now(),
    }
    dialect = postgresql if conn.dialect.name == "postgresql" else sqlite
    statement = dialect.insert(db.users).values(**values)
    conn.execute(
        statement.on_conflict_do_update(
            index_elements=[db.users.c.id],
            set_={k: statement.excluded[k] for k in ("name", "email", "last_seen_at")},
        )
    )
