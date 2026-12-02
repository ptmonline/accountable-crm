"""GET /api/search: the top bar's search. Its response models live here, with the route."""

from fastapi import APIRouter
from pydantic import BaseModel

from backend import db
from backend.schemas import Stage
from backend.services import search as service

router = APIRouter(prefix="/api/search", tags=["search"])


class OrganizationResult(BaseModel):
    id: int
    name: str
    industry: str | None


class ContactResult(BaseModel):
    id: int
    name: str
    organization_name: str | None


class DealResult(BaseModel):
    id: int
    name: str
    organization_name: str
    stage: Stage


class SearchResults(BaseModel):
    organizations: list[OrganizationResult]
    contacts: list[ContactResult]
    deals: list[DealResult]


@router.get("", response_model=SearchResults)
def search(q: str = ""):
    with db.transaction() as conn:
        return service.search(conn, q)
