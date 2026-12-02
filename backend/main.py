"""The FastAPI app: start-up, the routers behind sign-in, the error shapes, and the built frontend."""

from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import APIRouter, Depends, FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse, JSONResponse
from starlette.exceptions import HTTPException

from backend import config, migrate, schemas, test_sign_in
from backend.auth import current_user
from backend.errors import FieldError, NotFound
from backend.routers import (
    activities,
    auth,
    contacts,
    dashboard,
    deals,
    organizations,
    pipeline,
    search,
)

FRONTEND_DIST = config.ROOT / "frontend" / "dist"
SIGNED_IN = [Depends(current_user)]


def prepare_database() -> None:
    """Applies the migrations, and fills in the sample data when the database had no tables."""
    if migrate.upgrade():
        from backend.seed import load_sample_data

        load_sample_data()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    prepare_database()
    yield


def create_app(frontend_dist: Path = FRONTEND_DIST) -> FastAPI:
    """The app, with the test sign-in route only when the setting is on.

    The test sign-in's check runs here, as the app is made, so a refusal stops uvicorn
    before it starts, with the message and no traceback.
    """
    test_sign_in.check_allowed()
    app = FastAPI(title="Accountable", lifespan=lifespan)
    for error, handler in ERROR_HANDLERS:
        app.exception_handler(error)(handler)
    app.get("/api/health")(health)
    app.include_router(auth.router)
    if config.test_sign_in():
        app.include_router(auth.test_router)
    for module in (
        organizations,
        contacts,
        deals,
        activities,
        pipeline,
        dashboard,
        search,
    ):
        app.include_router(module.router, dependencies=SIGNED_IN)
    app.include_router(_unknown_api, dependencies=SIGNED_IN)
    if frontend_dist.is_dir():
        app.include_router(_frontend(frontend_dist))
    return app


def health() -> dict:
    return {"status": "ok"}


# Any other address under /api is a 404, but only to someone signed in.
_unknown_api = APIRouter()


@_unknown_api.api_route(
    "/api/{rest:path}",
    methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
    include_in_schema=False,
)
def unknown_api() -> None:
    raise HTTPException(status_code=404)


def _frontend(dist: Path) -> APIRouter:
    """Serves the built frontend's files, and index.html for the app's own addresses."""
    router = APIRouter()
    root = dist.resolve()

    @router.get("/{path:path}", include_in_schema=False)
    def frontend_file(path: str) -> FileResponse:
        if path.split("/")[0] == "api":
            raise HTTPException(status_code=404)
        file = (root / path).resolve()
        if path and file.is_file() and file.is_relative_to(root):
            return FileResponse(file)
        # The app's own addresses get the page, which must never be cached across deploys.
        return FileResponse(root / "index.html", headers={"Cache-Control": "no-cache"})

    return router


def _errors(status: int, errors: list[dict]) -> JSONResponse:
    return JSONResponse(status_code=status, content={"errors": errors})


async def validation_error(
    _request: Request, exc: RequestValidationError
) -> JSONResponse:
    errors, seen = [], set()
    for error in exc.errors():
        loc = error.get("loc", ())
        field = str(loc[-1]) if len(loc) > 1 and loc[0] == "body" else None
        if loc and loc[0] == "path":
            return _errors(404, [{"field": None, "message": "Not found"}])
        kind = error.get("type")
        if kind == "value_error":
            message = str(error.get("ctx", {}).get("error", "Check this field"))
        elif kind == "missing" and field in schemas.MISSING_MESSAGES:
            message = schemas.MISSING_MESSAGES[field]
        elif field in schemas.INVALID_MESSAGES:
            message = schemas.INVALID_MESSAGES[field]
        elif field in schemas.MISSING_MESSAGES:
            message = schemas.MISSING_MESSAGES[field]
        elif field is None:
            message = "Send the record as JSON"
        else:
            message = "Check this field"
        if field not in seen:
            seen.add(field)
            errors.append({"field": field, "message": message})
    return _errors(422, errors)


async def field_error(_request: Request, exc: FieldError) -> JSONResponse:
    return _errors(422, [{"field": exc.field, "message": exc.message}])


async def not_found(_request: Request, exc: NotFound) -> JSONResponse:
    return _errors(404, [{"field": None, "message": exc.message}])


async def http_error(_request: Request, exc: HTTPException) -> JSONResponse:
    message = "Not found" if exc.status_code == 404 else str(exc.detail)
    return _errors(exc.status_code, [{"field": None, "message": message}])


ERROR_HANDLERS = [
    (RequestValidationError, validation_error),
    (FieldError, field_error),
    (NotFound, not_found),
    (HTTPException, http_error),
]


app = create_app()
