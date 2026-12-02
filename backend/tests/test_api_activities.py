from backend.tests.conftest import TODAY


def _records(client):
    org = client.post("/api/organizations", json={"name": "Northwind"}).json()
    ada = client.post(
        "/api/contacts", json={"name": "Ada", "organization_id": org["id"]}
    ).json()
    deal = client.post(
        "/api/deals",
        json={
            "name": "Renewal",
            "organization_id": org["id"],
            "stage": "New",
            "value": 10,
        },
    ).json()
    return ada, deal


def test_create_update_mark_done_and_delete(client):
    ada, deal = _records(client)
    response = client.post(
        "/api/activities",
        json={
            "type": "call",
            "description": "Discussed pricing",
            "contact_id": ada["id"],
            "deal_id": deal["id"],
            "occurred_at": "2026-11-27T10:15",
            "follow_up_date": "2026-12-01",
        },
    )
    assert response.status_code == 201, response.text
    activity = response.json()
    assert activity["occurred_at"] == "2026-11-27T10:15:00"
    assert activity["contact_name"] == "Ada" and activity["deal_name"] == "Renewal"
    assert activity["follow_up_state"] == "coming_up" and activity["done"] is False
    assert activity["created_by"]["name"] == "Test User"
    assert activity["updated_by"] == activity["created_by"]

    done = client.patch(f"/api/activities/{activity['id']}", json={"done": True}).json()
    assert done["done"] is True and done["follow_up_state"] == "done"

    edited = client.patch(
        f"/api/activities/{activity['id']}",
        json={"description": "Pricing agreed", "deal_id": None},
    ).json()
    assert edited["description"] == "Pricing agreed" and edited["deal_id"] is None

    assert client.delete(f"/api/activities/{activity['id']}").status_code == 204
    assert client.get(f"/api/activities/{activity['id']}").status_code == 404


def test_occurred_at_defaults_to_now(client):
    ada, _ = _records(client)
    activity = client.post(
        "/api/activities",
        json={"type": "note", "description": "x", "contact_id": ada["id"]},
    ).json()
    assert activity["occurred_at"].startswith(TODAY.isoformat())


def test_validation(client):
    ada, deal = _records(client)
    cases = [
        ({"description": "x", "contact_id": ada["id"]}, "type", "Choose a type"),
        (
            {"type": "fax", "description": "x", "contact_id": ada["id"]},
            "type",
            "Choose note, call or email",
        ),
        (
            {"type": "note", "contact_id": ada["id"]},
            "description",
            "Enter a description",
        ),
        (
            {"type": "note", "description": "  ", "contact_id": ada["id"]},
            "description",
            "Enter a description",
        ),
        (
            {"type": "note", "description": "x"},
            "contact_id",
            "Choose a contact or a deal",
        ),
        (
            {
                "type": "note",
                "description": "x",
                "contact_id": ada["id"],
                "follow_up_date": "soon",
            },
            "follow_up_date",
            "Enter a valid date",
        ),
        (
            {"type": "note", "description": "x", "deal_id": 999},
            "deal_id",
            "That deal doesn't exist",
        ),
    ]
    for body, field, message in cases:
        response = client.post("/api/activities", json=body)
        assert response.status_code == 422, body
        assert {"field": field, "message": message} in response.json()["errors"], (
            response.json()
        )
    activity = client.post(
        "/api/activities",
        json={"type": "note", "description": "x", "deal_id": deal["id"]},
    ).json()
    response = client.patch(f"/api/activities/{activity['id']}", json={"deal_id": None})
    assert response.json()["errors"] == [
        {"field": "contact_id", "message": "Choose a contact or a deal"}
    ]
