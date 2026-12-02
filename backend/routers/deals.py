from fastapi import APIRouter, Response

from backend import db, schemas
from backend.auth import CurrentUser
from backend.services import deals as service
from backend.services import deletes, timeline

router = APIRouter(prefix="/api/deals", tags=["deals"])


@router.get("", response_model=list[schemas.Deal])
def list_deals():
    with db.transaction() as conn:
        return service.list_deals(conn)


@router.post("", response_model=schemas.Deal, status_code=201)
def create_deal(body: schemas.DealCreate, user: CurrentUser):
    with db.transaction() as conn:
        return service.create_deal(conn, body.model_dump(), user.id)


@router.get("/{deal_id}", response_model=schemas.Deal)
def get_deal(deal_id: int):
    with db.transaction() as conn:
        return service.get_deal(conn, deal_id)


@router.patch("/{deal_id}", response_model=schemas.Deal)
def update_deal(deal_id: int, body: schemas.DealPatch, user: CurrentUser):
    with db.transaction() as conn:
        return service.update_deal(conn, deal_id, body.changes(), user.id)


@router.post("/{deal_id}/move", response_model=schemas.Deal)
def move_deal(deal_id: int, body: schemas.DealMove, user: CurrentUser):
    with db.transaction() as conn:
        return service.move_deal(
            conn, deal_id, body.stage, body.before_id, body.after_id, user.id
        )


@router.get("/{deal_id}/timeline", response_model=list[schemas.TimelineItem])
def deal_timeline(deal_id: int):
    with db.transaction() as conn:
        return timeline.deal_timeline(conn, deal_id)


@router.get("/{deal_id}/delete-impact")
def deal_delete_impact(deal_id: int):
    with db.transaction() as conn:
        service.get_deal(conn, deal_id)
        return deletes.deal_impact(conn, deal_id)


@router.delete("/{deal_id}", status_code=204)
def delete_deal(deal_id: int, user: CurrentUser):
    with db.transaction() as conn:
        service.get_deal(conn, deal_id)
        deletes.delete_deal(conn, deal_id, user.id)
    return Response(status_code=204)
