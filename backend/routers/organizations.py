from fastapi import APIRouter, Response

from backend import db, schemas
from backend.auth import CurrentUser
from backend.services import deletes
from backend.services import organizations as service

router = APIRouter(prefix="/api/organizations", tags=["organizations"])


@router.get("", response_model=list[schemas.Organization])
def list_organizations():
    with db.transaction() as conn:
        return service.list_organizations(conn)


@router.post("", response_model=schemas.Organization, status_code=201)
def create_organization(body: schemas.OrganizationCreate, user: CurrentUser):
    with db.transaction() as conn:
        return service.create_organization(conn, body.model_dump(), user.id)


@router.get("/{organization_id}", response_model=schemas.OrganizationDetail)
def get_organization(organization_id: int):
    with db.transaction() as conn:
        return service.get_organization(conn, organization_id)


@router.patch("/{organization_id}", response_model=schemas.Organization)
def update_organization(
    organization_id: int, body: schemas.OrganizationPatch, user: CurrentUser
):
    with db.transaction() as conn:
        return service.update_organization(
            conn, organization_id, body.changes(), user.id
        )


@router.get("/{organization_id}/delete-impact")
def organization_delete_impact(organization_id: int):
    with db.transaction() as conn:
        service.get_organization(conn, organization_id, with_links=False)
        return deletes.organization_impact(conn, organization_id)


@router.delete("/{organization_id}", status_code=204)
def delete_organization(organization_id: int, user: CurrentUser):
    with db.transaction() as conn:
        service.get_organization(conn, organization_id, with_links=False)
        deletes.delete_organization(conn, organization_id, user.id)
    return Response(status_code=204)
