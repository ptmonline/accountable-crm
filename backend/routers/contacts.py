from fastapi import APIRouter, Response

from backend import db, schemas
from backend.auth import CurrentUser
from backend.services import contacts as service
from backend.services import deletes, timeline

router = APIRouter(prefix="/api/contacts", tags=["contacts"])


@router.get("", response_model=list[schemas.Contact])
def list_contacts():
    with db.transaction() as conn:
        return service.list_contacts(conn)


@router.post("", response_model=schemas.Contact, status_code=201)
def create_contact(body: schemas.ContactCreate, user: CurrentUser):
    with db.transaction() as conn:
        return service.create_contact(conn, body.model_dump(), user.id)


@router.get("/{contact_id}", response_model=schemas.ContactDetail)
def get_contact(contact_id: int):
    with db.transaction() as conn:
        return service.get_contact(conn, contact_id)


@router.patch("/{contact_id}", response_model=schemas.Contact)
def update_contact(contact_id: int, body: schemas.ContactPatch, user: CurrentUser):
    with db.transaction() as conn:
        return service.update_contact(conn, contact_id, body.changes(), user.id)


@router.get("/{contact_id}/timeline", response_model=list[schemas.TimelineItem])
def contact_timeline(contact_id: int):
    with db.transaction() as conn:
        return timeline.contact_timeline(conn, contact_id)


@router.get("/{contact_id}/delete-impact")
def contact_delete_impact(contact_id: int):
    with db.transaction() as conn:
        service.get_contact(conn, contact_id, with_links=False)
        return deletes.contact_impact(conn, contact_id)


@router.delete("/{contact_id}", status_code=204)
def delete_contact(contact_id: int, user: CurrentUser):
    with db.transaction() as conn:
        service.get_contact(conn, contact_id, with_links=False)
        deletes.delete_contact(conn, contact_id, user.id)
    return Response(status_code=204)
