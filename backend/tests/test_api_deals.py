from backend.tests.conftest import TODAY


def _org(client, name="Northwind"):
    return client.post("/api/organizations", json={"name": name}).json()


def _deal(client, org_id, **body):
    response = client.post(
        "/api/deals",
        json={
            "name": "Renewal",
            "organization_id": org_id,
            "stage": "New",
            "value": 48_500,
            **body,
        },
    )
    assert response.status_code == 201, response.text
    return response.json()


def test_create_takes_the_stages_probability_and_goes_to_the_bottom(client):
    org = _org(client)
    first = _deal(client, org["id"], stage="Proposal")
    second = _deal(client, org["id"], stage="Proposal", probability=60)
    assert first["probability"] == 50 and second["probability"] == 60
    assert second["position"] > first["position"]
    assert first["organization_name"] == "Northwind"
    assert first["expected_revenue"] == 24_250
    assert first["created_by"]["name"] == first["updated_by"]["name"] == "Test User"
    # Creating a deal isn't a move.
    assert client.get(f"/api/deals/{first['id']}/timeline").json() == []


def test_list_and_get_include_names_expected_revenue_and_late(client):
    org = _org(client)
    ada = client.post(
        "/api/contacts", json={"name": "Ada", "organization_id": org["id"]}
    ).json()
    late = _deal(
        client,
        org["id"],
        name="Late one",
        close_date="2026-11-26",
        main_contact_id=ada["id"],
    )
    due_today = _deal(client, org["id"], name="Due today", close_date=TODAY.isoformat())
    won_long_ago = _deal(
        client, org["id"], name="Won", stage="Won", close_date="2026-01-10"
    )
    rows = {d["name"]: d for d in client.get("/api/deals").json()}
    assert rows["Late one"]["is_late"] is True
    assert rows["Late one"]["main_contact_name"] == "Ada"
    assert rows["Due today"]["is_late"] is False
    assert rows["Won"]["is_late"] is False
    assert client.get(f"/api/deals/{late['id']}").json()["is_late"] is True
    assert {due_today["id"], won_long_ago["id"]} <= {d["id"] for d in rows.values()}


def test_update_stage_only_takes_the_usual_probability_and_writes_one_entry(client):
    org = _org(client)
    deal = _deal(client, org["id"], stage="Qualified", probability=30)
    updated = client.patch(
        f"/api/deals/{deal['id']}",
        json={"stage": "Negotiation", "name": "Renewal 2027"},
    ).json()
    assert (
        updated["stage"] == "Negotiation"
        and updated["probability"] == 75
        and updated["name"] == "Renewal 2027"
    )
    timeline = client.get(f"/api/deals/{deal['id']}/timeline").json()
    assert [(i["from_stage"], i["to_stage"]) for i in timeline] == [
        ("Qualified", "Negotiation")
    ]


def test_update_stage_and_probability_together_keeps_the_typed_probability(client):
    org = _org(client)
    deal = _deal(client, org["id"])
    updated = client.patch(
        f"/api/deals/{deal['id']}", json={"stage": "Proposal", "probability": 65}
    ).json()
    assert updated["probability"] == 65


def test_update_without_a_stage_change_writes_no_entry(client):
    org = _org(client)
    deal = _deal(client, org["id"], stage="Proposal")
    client.patch(
        f"/api/deals/{deal['id']}",
        json={"value": 1, "stage": "Proposal", "probability": 5},
    )
    assert client.get(f"/api/deals/{deal['id']}/timeline").json() == []


def test_won_sets_the_close_date_and_a_stage_change_goes_to_the_bottom(client):
    org = _org(client)
    already_won = _deal(client, org["id"], stage="Won", close_date="2026-10-01")
    deal = _deal(client, org["id"], stage="Negotiation", close_date="2027-01-31")
    won = client.patch(f"/api/deals/{deal['id']}", json={"stage": "Won"}).json()
    assert won["close_date"] == TODAY.isoformat() and won["probability"] == 100
    assert won["position"] > already_won["position"]


def test_validation(client):
    org = _org(client)
    cases = [
        ({}, {"name", "organization_id", "stage", "value"}),
        (
            {"name": "D", "organization_id": org["id"], "stage": "New", "value": -1},
            {"value"},
        ),
        (
            {
                "name": "D",
                "organization_id": org["id"],
                "stage": "New",
                "value": 10,
                "probability": 101,
            },
            {"probability"},
        ),
        (
            {
                "name": "D",
                "organization_id": org["id"],
                "stage": "New",
                "value": 10,
                "probability": -5,
            },
            {"probability"},
        ),
        (
            {"name": "D", "organization_id": org["id"], "stage": "Maybe", "value": 10},
            {"stage"},
        ),
        (
            {"name": "D", "organization_id": 999, "stage": "New", "value": 10},
            {"organization_id"},
        ),
    ]
    for body, fields in cases:
        response = client.post("/api/deals", json=body)
        assert response.status_code == 422, body
        assert {e["field"] for e in response.json()["errors"]} == fields
    messages = {
        e["field"]: e["message"]
        for e in client.post("/api/deals", json={}).json()["errors"]
    }
    assert messages == {
        "name": "Enter a name",
        "organization_id": "Choose an organization",
        "stage": "Choose a stage",
        "value": "Enter a value",
    }
    deal = _deal(client, org["id"])
    response = client.patch(f"/api/deals/{deal['id']}", json={"value": None})
    assert response.json()["errors"] == [{"field": "value", "message": "Enter a value"}]


def test_a_main_contact_from_another_organization_is_refused(client):
    org, other = _org(client), _org(client, "Contoso")
    outsider = client.post(
        "/api/contacts", json={"name": "Carl", "organization_id": other["id"]}
    ).json()
    response = client.post(
        "/api/deals",
        json={
            "name": "D",
            "organization_id": org["id"],
            "stage": "New",
            "value": 1,
            "main_contact_id": outsider["id"],
        },
    )
    assert response.status_code == 422
    assert response.json()["errors"] == [
        {
            "field": "main_contact_id",
            "message": "Choose a contact at the deal's organization",
        }
    ]
    deal = _deal(client, org["id"])
    assert (
        client.patch(
            f"/api/deals/{deal['id']}", json={"main_contact_id": outsider["id"]}
        ).status_code
        == 422
    )


def test_changing_organization_clears_a_main_contact_who_does_not_belong(client):
    org, other = _org(client), _org(client, "Contoso")
    ada = client.post(
        "/api/contacts", json={"name": "Ada", "organization_id": org["id"]}
    ).json()
    deal = _deal(client, org["id"], main_contact_id=ada["id"])
    moved = client.patch(
        f"/api/deals/{deal['id']}", json={"organization_id": other["id"]}
    ).json()
    assert moved["organization_id"] == other["id"] and moved["main_contact_id"] is None


def test_delete_impact_and_delete(client):
    org = _org(client)
    ada = client.post(
        "/api/contacts", json={"name": "Ada", "organization_id": org["id"]}
    ).json()
    deal = _deal(client, org["id"])
    client.patch(f"/api/deals/{deal['id']}", json={"stage": "Proposal"})
    client.post(
        "/api/activities",
        json={"type": "note", "description": "deal only", "deal_id": deal["id"]},
    )
    client.post(
        "/api/activities",
        json={
            "type": "call",
            "description": "both",
            "deal_id": deal["id"],
            "contact_id": ada["id"],
        },
    )
    assert client.get(f"/api/deals/{deal['id']}/delete-impact").json() == {
        "activities_deleted": 1,
        "activities_kept": 1,
        "stage_changes_deleted": 1,
    }
    assert client.delete(f"/api/deals/{deal['id']}").status_code == 204
    assert client.get(f"/api/deals/{deal['id']}").json() == {
        "errors": [{"field": None, "message": "Deal not found"}]
    }
    assert [
        i["description"]
        for i in client.get(f"/api/contacts/{ada['id']}/timeline").json()
    ] == ["both"]


def test_a_deal_created_won_or_lost_without_a_date_closes_today_and_counts_on_the_dashboard(
    client,
):
    org = _org(client)
    before = client.get("/api/dashboard").json()["headline"]
    won = _deal(client, org["id"], stage="Won", value=50_000)
    lost = _deal(client, org["id"], stage="Lost")
    dated = _deal(client, org["id"], stage="Won", close_date="2026-10-02")
    open_deal = _deal(client, org["id"], stage="Proposal")
    assert won["close_date"] == TODAY.isoformat() and won["probability"] == 100
    assert lost["close_date"] == TODAY.isoformat()
    assert dated["close_date"] == "2026-10-02"
    assert open_deal["close_date"] is None
    after = client.get("/api/dashboard").json()["headline"]
    assert after["revenue_this_month"] == before["revenue_this_month"] + 50_000
    assert after["lost_12m"] == before["lost_12m"] + 1
