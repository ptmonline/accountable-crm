def _create(client, **body):
    response = client.post(
        "/api/organizations", json={"name": "Northwind Traders", **body}
    )
    assert response.status_code == 201, response.text
    return response.json()


def test_create_get_update_and_list(client):
    org = _create(
        client,
        website="northwind.example",
        industry="Retail",
        notes="  Long-time customer  ",
    )
    assert org["name"] == "Northwind Traders"
    assert org["notes"] == "Long-time customer"
    assert org["created_at"].count("T") == 1 and len(org["created_at"]) == 19
    assert org["created_by"]["name"] == "Test User"
    assert org["updated_by"] == org["created_by"]

    got = client.get(f"/api/organizations/{org['id']}").json()
    assert got["contacts"] == [] and got["deals"] == []

    updated = client.patch(
        f"/api/organizations/{org['id']}", json={"industry": "Logistics"}
    ).json()
    assert (
        updated["industry"] == "Logistics" and updated["website"] == "northwind.example"
    )

    cleared = client.patch(
        f"/api/organizations/{org['id']}", json={"website": ""}
    ).json()
    assert cleared["website"] is None

    listed = client.get("/api/organizations").json()
    assert [o["name"] for o in listed] == ["Northwind Traders"]
    assert listed[0]["created_by"] == org["created_by"]


def test_list_has_counts_and_open_pipeline(client):
    org = _create(client)
    other = _create(client, name="Contoso")
    client.post("/api/contacts", json={"name": "Ada", "organization_id": org["id"]})
    client.post("/api/contacts", json={"name": "Bob", "organization_id": org["id"]})
    for stage, value in [
        ("New", 1000),
        ("Proposal", 2500),
        ("Won", 9000),
        ("Lost", 400),
    ]:
        client.post(
            "/api/deals",
            json={
                "name": f"{stage} deal",
                "organization_id": org["id"],
                "stage": stage,
                "value": value,
            },
        )
    rows = {o["name"]: o for o in client.get("/api/organizations").json()}
    assert rows["Northwind Traders"]["contact_count"] == 2
    assert rows["Northwind Traders"]["open_deal_count"] == 2
    assert rows["Northwind Traders"]["open_pipeline_value"] == 3500
    assert (
        rows["Contoso"]["contact_count"] == 0
        and rows["Contoso"]["open_pipeline_value"] == 0
    )

    detail = client.get(f"/api/organizations/{org['id']}").json()
    assert {c["name"] for c in detail["contacts"]} == {"Ada", "Bob"}
    assert len(detail["deals"]) == 4
    assert other["id"] != org["id"]


def test_name_is_required(client):
    for body in [{}, {"name": ""}, {"name": "   "}, {"name": None}]:
        response = client.post("/api/organizations", json=body)
        assert response.status_code == 422
        assert response.json() == {
            "errors": [{"field": "name", "message": "Enter a name"}]
        }
    org = _create(client)
    response = client.patch(f"/api/organizations/{org['id']}", json={"name": " "})
    assert response.json()["errors"] == [{"field": "name", "message": "Enter a name"}]


def test_missing_organization_is_404(client):
    for method, path in [
        ("get", "/api/organizations/999"),
        ("patch", "/api/organizations/999"),
        ("get", "/api/organizations/999/delete-impact"),
        ("delete", "/api/organizations/999"),
    ]:
        response = client.request(
            method.upper(), path, json={} if method == "patch" else None
        )
        assert response.status_code == 404
        assert response.json() == {
            "errors": [{"field": None, "message": "Organization not found"}]
        }


def test_delete_impact_and_delete(client):
    org = _create(client)
    contact = client.post(
        "/api/contacts", json={"name": "Ada", "organization_id": org["id"]}
    ).json()
    deal = client.post(
        "/api/deals",
        json={"name": "D", "organization_id": org["id"], "stage": "New", "value": 1},
    ).json()
    client.post(
        "/api/activities",
        json={"type": "note", "description": "x", "deal_id": deal["id"]},
    )
    client.post(
        "/api/activities",
        json={
            "type": "call",
            "description": "y",
            "deal_id": deal["id"],
            "contact_id": contact["id"],
        },
    )

    impact = client.get(f"/api/organizations/{org['id']}/delete-impact").json()
    assert impact == {
        "contacts_kept": 1,
        "deals_deleted": 1,
        "activities_deleted": 1,
        "activities_kept": 1,
    }

    assert client.delete(f"/api/organizations/{org['id']}").status_code == 204
    assert client.get(f"/api/organizations/{org['id']}").status_code == 404
    assert (
        client.get(f"/api/contacts/{contact['id']}").json()["organization_id"] is None
    )
    assert len(client.get(f"/api/contacts/{contact['id']}/timeline").json()) == 1
