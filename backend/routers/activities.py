from fastapi import APIRouter, Response

from backend import db, schemas
from backend.auth import CurrentUser
from backend.services import activities as service
from backend.services import deletes

router = APIRouter(prefix="/api/activities", tags=["activities"])


@router.post("", response_model=schemas.Activity, status_code=201)
def create_activity(body: schemas.ActivityCreate, user: CurrentUser):
    with db.transaction() as conn:
        return service.create_activity(conn, body.changes(), user.id)


@router.get("/{activity_id}", response_model=schemas.Activity)
def get_activity(activity_id: int):
    with db.transaction() as conn:
        return service.get_activity(conn, activity_id)


@router.patch("/{activity_id}", response_model=schemas.Activity)
def update_activity(activity_id: int, body: schemas.ActivityPatch, user: CurrentUser):
    with db.transaction() as conn:
        return service.update_activity(conn, activity_id, body.changes(), user.id)


@router.delete("/{activity_id}", status_code=204)
def delete_activity(activity_id: int):
    with db.transaction() as conn:
        service.get_activity(conn, activity_id)
        deletes.delete_activity(conn, activity_id)
    return Response(status_code=204)
