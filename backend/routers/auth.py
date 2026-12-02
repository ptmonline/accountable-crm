"""How the sign-in screen signs in, and the test sign-in when it's on (decision 16)."""

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from backend import config, test_sign_in

router = APIRouter(prefix="/api/auth")

# Registered only when the test sign-in is on; without the setting the route doesn't exist.
test_router = APIRouter(prefix="/api/auth")

WRONG_EMAIL_OR_PASSWORD = "That email and password don't match."


@router.get("/config")
def sign_in_config() -> dict:
    if config.test_sign_in():
        return {
            "mode": "test",
            "users": [{"email": u.email, "name": u.name} for u in test_sign_in.USERS],
            "password": test_sign_in.PASSWORD,
        }
    return {
        "mode": "supabase",
        "supabase_url": config.supabase_url(),
        "publishable_key": config.publishable_key(),
    }


class TestSignIn(BaseModel):
    __test__ = False  # not a pytest test class, despite the name

    email: str
    password: str


@test_router.post("/test-sign-in")
def sign_in_as_test_user(body: TestSignIn) -> dict:
    session = test_sign_in.sign_in(body.email, body.password)
    if session is None:
        raise HTTPException(status_code=401, detail=WRONG_EMAIL_OR_PASSWORD)
    return session
