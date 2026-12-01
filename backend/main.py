"""The FastAPI app: the routers, the error shapes, and the database set-up on start."""

from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException

from backend import config, db, schemas
from backend.errors import FieldError, NotFound
from backend.routers import (
    activities,
    contacts,
    dashboard,
    deals,
    organizations,
    pipeline,
)


def prepare_database() -> None:
    """Creates the tables, and fills in the sample data when the database is new."""
    is_new = not config.db_path().exists()
    db.create_all()
    if is_new:
        from backend.seed import load_sample_data

        load_sample_data()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    prepare_database()
    yield


app = FastAPI(title="Accountable", lifespan=lifespan)

for module in (organizations, contacts, deals, activities, pipeline, dashboard):
    app.include_router(module.router)


@app.get("/api/health")
def health() -> dict:
    return {"status": "ok"}


def _errors(status: int, errors: list[dict]) -> JSONResponse:
    return JSONResponse(status_code=status, content={"errors": errors})


@app.exception_handler(RequestValidationError)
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


@app.exception_handler(FieldError)
async def field_error(_request: Request, exc: FieldError) -> JSONResponse:
    return _errors(422, [{"field": exc.field, "message": exc.message}])


@app.exception_handler(NotFound)
async def not_found(_request: Request, exc: NotFound) -> JSONResponse:
    return _errors(404, [{"field": None, "message": exc.message}])


@app.exception_handler(HTTPException)
async def http_error(_request: Request, exc: HTTPException) -> JSONResponse:
    message = "Not found" if exc.status_code == 404 else str(exc.detail)
    return _errors(exc.status_code, [{"field": None, "message": message}])
