def test_create_with_defaults_and_joined_organization_name(client):
    org = client.post("/api/organizations", json={"name": "Northwind"}).json()
    contact = client.post(
        "/api/contacts",
        json={
            "name": "Ada Lovelace",
            "email": "ada@northwind.example",
            "job_title": "CTO",
            "organization_id": org["id"],
        },
    )
    assert contact.status_code == 201
    body = contact.json()
    assert body["status"] == "lead"
    assert body["organization_name"] == "Northwind"
    assert body["created_by"]["name"] == body["updated_by"]["name"] == "Test User"

    listed = client.get("/api/contacts").json()
    assert listed[0]["organization_name"] == "Northwind"

    customer = client.post(
        "/api/contacts", json={"name": "Bob", "status": "customer"}
    ).json()
    assert customer["status"] == "customer" and customer["organization_name"] is None


def test_get_has_deals_as_main_contact_and_update(client):
    org = client.post("/api/organizations", json={"name": "Northwind"}).json()
    ada = client.post(
        "/api/contacts", json={"name": "Ada", "organization_id": org["id"]}
    ).json()
    client.post(
        "/api/deals",
        json={
            "name": "D1",
            "organization_id": org["id"],
            "stage": "New",
            "value": 5,
            "main_contact_id": ada["id"],
        },
    )
    detail = client.get(f"/api/contacts/{ada['id']}").json()
    assert [d["name"] for d in detail["deals"]] == ["D1"]

    updated = client.patch(
        f"/api/contacts/{ada['id']}",
        json={"status": "qualified", "phone": "+1 555 0100"},
    ).json()
    assert (
        updated["status"] == "qualified"
        and updated["phone"] == "+1 555 0100"
        and updated["name"] == "Ada"
    )

    moved = client.patch(
        f"/api/contacts/{ada['id']}", json={"organization_id": None}
    ).json()
    assert moved["organization_id"] is None


def test_validation(client):
    cases = [
        ({}, "name", "Enter a name"),
        ({"name": ""}, "name", "Enter a name"),
        (
            {"name": "Ada", "email": "not-an-email"},
            "email",
            "Enter a valid email address",
        ),
        (
            {"name": "Ada", "email": "ada@nowhere"},
            "email",
            "Enter a valid email address",
        ),
        ({"name": "Ada", "status": "vip"}, "status", "Choose a status"),
        (
            {"name": "Ada", "organization_id": 999},
            "organization_id",
            "That organization doesn't exist",
        ),
    ]
    for body, field, message in cases:
        response = client.post("/api/contacts", json=body)
        assert response.status_code == 422, body
        assert {"field": field, "message": message} in response.json()["errors"]
    # A blank email is fine: it's optional.
    assert (
        client.post("/api/contacts", json={"name": "Ada", "email": ""}).json()["email"]
        is None
    )


def test_missing_contact_is_404(client):
    assert client.get("/api/contacts/42").json() == {
        "errors": [{"field": None, "message": "Contact not found"}]
    }
    assert client.get("/api/contacts/42/timeline").status_code == 404
    assert client.delete("/api/contacts/42").status_code == 404


def test_delete_impact_and_delete(client):
    org = client.post("/api/organizations", json={"name": "Northwind"}).json()
    ada = client.post(
        "/api/contacts", json={"name": "Ada", "organization_id": org["id"]}
    ).json()
    deal = client.post(
        "/api/deals",
        json={
            "name": "D",
            "organization_id": org["id"],
            "stage": "New",
            "value": 1,
            "main_contact_id": ada["id"],
        },
    ).json()
    client.post(
        "/api/activities",
        json={"type": "note", "description": "only ada", "contact_id": ada["id"]},
    )
    client.post(
        "/api/activities",
        json={
            "type": "email",
            "description": "both",
            "contact_id": ada["id"],
            "deal_id": deal["id"],
        },
    )
    assert client.get(f"/api/contacts/{ada['id']}/delete-impact").json() == {
        "deals_kept": 1,
        "activities_deleted": 1,
        "activities_kept": 1,
    }
    assert client.delete(f"/api/contacts/{ada['id']}").status_code == 204
    assert client.get(f"/api/deals/{deal['id']}").json()["main_contact_id"] is None
    timeline = client.get(f"/api/deals/{deal['id']}/timeline").json()
    assert [(i["description"], i["contact_id"]) for i in timeline] == [("both", None)]


def test_moving_a_contact_clears_them_as_main_contact_on_other_organizations_deals(
    client,
):
    """Decision 6 holds when the contact moves, not only when the deal does."""
    northwind = client.post("/api/organizations", json={"name": "Northwind"}).json()
    contoso = client.post("/api/organizations", json={"name": "Contoso"}).json()
    ada = client.post(
        "/api/contacts", json={"name": "Ada", "organization_id": northwind["id"]}
    ).json()
    deal = client.post(
        "/api/deals",
        json={
            "name": "D1",
            "organization_id": northwind["id"],
            "stage": "New",
            "value": 5,
            "main_contact_id": ada["id"],
        },
    ).json()

    # Saving the contact without moving them keeps them on the deal.
    client.patch(
        f"/api/contacts/{ada['id']}",
        json={"organization_id": northwind["id"], "phone": "1"},
    )
    assert client.get(f"/api/deals/{deal['id']}").json()["main_contact_id"] == ada["id"]

    client.patch(f"/api/contacts/{ada['id']}", json={"organization_id": contoso["id"]})
    assert client.get(f"/api/deals/{deal['id']}").json()["main_contact_id"] is None
    assert client.get(f"/api/contacts/{ada['id']}").json()["deals"] == []


def test_leaving_every_organization_clears_them_as_main_contact(client):
    org = client.post("/api/organizations", json={"name": "Northwind"}).json()
    ada = client.post(
        "/api/contacts", json={"name": "Ada", "organization_id": org["id"]}
    ).json()
    deal = client.post(
        "/api/deals",
        json={
            "name": "D1",
            "organization_id": org["id"],
            "stage": "New",
            "value": 5,
            "main_contact_id": ada["id"],
        },
    ).json()
    client.patch(f"/api/contacts/{ada['id']}", json={"organization_id": None})
    assert client.get(f"/api/deals/{deal['id']}").json()["main_contact_id"] is None
