"""Who added and last changed each record, through the API.

`client` is signed in as Test User and `second_client` as Second Tester.
"""

import pytest

from backend import db
from backend import test_sign_in as sign_in
from backend.db import deals, insert_row, users
from backend.tests.conftest import signed_in_as
from backend.tests.factories import (
    STAMP,
    make_activity,
    make_contact,
    make_deal,
    make_org,
    row,
)

TEST_USER = "Test User"
SECOND_TESTER = "Second Tester"


def _org(client, name="Northwind"):
    return client.post("/api/organizations", json={"name": name}).json()


def _deal(client, org_id, name="Renewal", stage="New", **body):
    response = client.post(
        "/api/deals",
        json={
            "name": name,
            "organization_id": org_id,
            "stage": stage,
            "value": 10,
            **body,
        },
    )
    assert response.status_code == 201, response.text
    return response.json()


def _contact(client, org_id=None, name="Ada"):
    return client.post(
        "/api/contacts", json={"name": name, "organization_id": org_id}
    ).json()


# Each kind of record: its path, how to make one (given the client), and an edit.
def _new_organization(client):
    return "/api/organizations", {"name": "Northwind"}


def _new_contact(client):
    return "/api/contacts", {"name": "Ada"}


def _new_deal(client):
    org = _org(client)
    return "/api/deals", {
        "name": "Renewal",
        "organization_id": org["id"],
        "stage": "New",
        "value": 10,
    }


def _new_activity(client):
    contact = _contact(client)
    return "/api/activities", {
        "type": "note",
        "description": "Spoke about the renewal",
        "contact_id": contact["id"],
    }


KINDS = {
    "organization": (_new_organization, {"notes": "Changed"}),
    "contact": (_new_contact, {"job_title": "CTO"}),
    "deal": (_new_deal, {"value": 20}),
    "activity": (_new_activity, {"description": "Changed"}),
}


@pytest.mark.parametrize("kind", KINDS)
def test_creating_sets_both_to_the_user_and_another_users_edit_changes_only_updated_by(
    kind, client, second_client
):
    new, edit = KINDS[kind]
    path, body = new(client)
    created = client.post(path, json=body).json()
    assert created["created_by"]["name"] == TEST_USER
    assert created["updated_by"] == created["created_by"]

    edited = second_client.patch(f"{path}/{created['id']}", json=edit)
    assert edited.status_code == 200, edited.text
    assert edited.json()["created_by"] == created["created_by"]
    assert edited.json()["updated_by"]["name"] == SECOND_TESTER
    assert edited.json()["updated_by"]["id"] != created["created_by"]["id"]

    got = client.get(f"{path}/{created['id']}").json()
    assert (got["created_by"]["name"], got["updated_by"]["name"]) == (
        TEST_USER,
        SECOND_TESTER,
    )


@pytest.mark.parametrize("kind", KINDS)
def test_who_added_it_cant_be_set_in_the_body(kind, client):
    new, edit = KINDS[kind]
    path, body = new(client)
    someone_else = {"id": "someone-else", "name": "Someone Else"}
    sneaky = {"created_by": someone_else, "updated_by": someone_else}
    created = client.post(path, json={**body, **sneaky}).json()
    assert created["created_by"]["name"] == TEST_USER
    edited = client.patch(f"{path}/{created['id']}", json={**edit, **sneaky}).json()
    assert edited["created_by"]["name"] == TEST_USER
    assert edited["updated_by"]["name"] == TEST_USER


def test_records_with_no_user_answer_null(client):
    with db.transaction() as conn:
        org = make_org(conn)
        contact = make_contact(conn, organization_id=org)
        deal = make_deal(conn, org, main_contact_id=contact)
        activity = make_activity(conn, contact_id=contact)
    answers = [
        client.get(f"/api/organizations/{org}").json(),
        client.get(f"/api/contacts/{contact}").json(),
        client.get(f"/api/deals/{deal}").json(),
        client.get(f"/api/activities/{activity}").json(),
        client.get("/api/organizations").json()[0],
        client.get("/api/contacts").json()[0],
        client.get("/api/deals").json()[0],
        client.get(f"/api/contacts/{contact}/timeline").json()[0],
        client.get(f"/api/organizations/{org}").json()["deals"][0],
        client.get(f"/api/organizations/{org}").json()["contacts"][0],
        client.get(f"/api/contacts/{contact}").json()["deals"][0],
    ]
    for answer in answers:
        assert (answer["created_by"], answer["updated_by"]) == (None, None)


def test_lists_and_linked_records_name_who_added_them(client):
    org = _org(client)
    contact = _contact(client, org["id"])
    _deal(client, org["id"], main_contact_id=contact["id"])
    client.post(
        "/api/activities",
        json={"type": "call", "description": "x", "contact_id": contact["id"]},
    )
    answers = [
        client.get("/api/organizations").json()[0],
        client.get("/api/contacts").json()[0],
        client.get("/api/deals").json()[0],
        client.get(f"/api/contacts/{contact['id']}/timeline").json()[0],
        client.get(f"/api/organizations/{org['id']}").json()["deals"][0],
        client.get(f"/api/organizations/{org['id']}").json()["contacts"][0],
        client.get("/api/pipeline").json()["columns"][0]["deals"][0],
    ]
    for answer in answers:
        assert answer["created_by"]["name"] == TEST_USER


def test_moving_a_deal_on_the_board_sets_updated_by(client, second_client):
    org = _org(client)
    deal = _deal(client, org["id"])
    moved = second_client.post(
        f"/api/deals/{deal['id']}/move", json={"stage": "Proposal"}
    ).json()
    assert moved["created_by"]["name"] == TEST_USER
    assert moved["updated_by"]["name"] == SECOND_TESTER


def test_marking_a_follow_up_done_sets_updated_by(client, second_client):
    contact = _contact(client)
    activity = client.post(
        "/api/activities",
        json={
            "type": "call",
            "description": "Call back",
            "contact_id": contact["id"],
            "follow_up_date": "2026-12-01",
        },
    ).json()
    done = second_client.patch(
        f"/api/activities/{activity['id']}", json={"done": True}
    ).json()
    assert done["done"] is True
    assert done["updated_by"]["name"] == SECOND_TESTER


def test_a_contact_moving_organization_sets_updated_by_on_the_deals_it_clears(
    client, second_client
):
    org = _org(client)
    other = _org(client, "Contoso")
    contact = _contact(client, org["id"])
    cleared = _deal(client, org["id"], main_contact_id=contact["id"])
    untouched = _deal(client, org["id"], name="Untouched")

    second_client.patch(
        f"/api/contacts/{contact['id']}", json={"organization_id": other["id"]}
    )

    after = client.get(f"/api/deals/{cleared['id']}").json()
    assert after["main_contact_id"] is None
    assert after["updated_by"]["name"] == SECOND_TESTER
    assert after["updated_at"] >= cleared["updated_at"]
    still = client.get(f"/api/deals/{untouched['id']}").json()
    assert still["updated_by"]["name"] == TEST_USER


def test_deleting_an_organization_sets_who_and_when_on_the_contacts_it_clears(
    client, second_client
):
    with db.transaction() as conn:
        org = make_org(conn)
        contact = make_contact(conn, organization_id=org)
    assert second_client.delete(f"/api/organizations/{org}").status_code == 204
    after = client.get(f"/api/contacts/{contact}").json()
    assert after["organization_id"] is None
    assert after["created_by"] is None
    assert after["updated_by"]["name"] == SECOND_TESTER
    assert after["updated_at"] > STAMP.isoformat()


def test_renumbering_a_column_leaves_updated_by_alone(second_client):
    with db.transaction() as conn:
        org = make_org(conn)
        above = make_deal(conn, org, "Above", stage="Proposal", position=1.0)
        below = make_deal(conn, org, "Below", stage="Proposal", position=1.0005)
        moving = make_deal(conn, org, "Moving", stage="New")
    moved = second_client.post(
        f"/api/deals/{moving}/move",
        json={"stage": "Proposal", "before_id": above, "after_id": below},
    )
    assert moved.status_code == 200, moved.text
    assert moved.json()["updated_by"]["name"] == SECOND_TESTER
    with db.transaction() as conn:
        renumbered = [row(conn, deals, deal_id) for deal_id in [above, below]]
    assert [deal.position for deal in renumbered] == [1024.0, 2048.0]
    for deal in renumbered:
        assert (deal.updated_by, deal.updated_at) == (None, STAMP)


@pytest.mark.parametrize("name", [None, "", "   "])
def test_a_user_with_no_display_name_is_named_by_their_email(client, name):
    with db.transaction() as conn:
        insert_row(
            conn,
            users,
            {
                "id": "no-name",
                "name": name,
                "email": "noname@example.com",
                "last_seen_at": STAMP,
            },
        )
        org = make_org(conn, created_by="no-name", updated_by="no-name")
    got = client.get(f"/api/organizations/{org}").json()
    assert got["created_by"] == {"id": "no-name", "name": "noname@example.com"}


def test_a_signed_in_user_with_no_display_name_adds_records_under_their_email(app):
    no_name = signed_in_as(app, sign_in.NO_NAME_USER)
    created = no_name.post("/api/organizations", json={"name": "Northwind"}).json()
    assert created["created_by"]["name"] == "noname@example.com"
