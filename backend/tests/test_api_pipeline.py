from backend.tests.conftest import TODAY


def _setup(client):
    org = client.post("/api/organizations", json={"name": "Northwind"}).json()

    def deal(name, stage, value, **body):
        return client.post(
            "/api/deals",
            json={
                "name": name,
                "organization_id": org["id"],
                "stage": stage,
                "value": value,
                **body,
            },
        ).json()

    return {
        "a": deal("A", "Proposal", 10_000),
        "b": deal("B", "Proposal", 5_001),
        "c": deal("C", "Proposal", 3),
        "n": deal("N", "New", 20_000),
        "w": deal("W", "Won", 7_000, close_date="2026-11-02"),
        "l": deal("L", "Lost", 9_000, close_date="2026-11-03"),
    }


def test_deals_grouped_and_ordered_with_totals(client):
    _setup(client)
    body = client.get("/api/pipeline").json()
    assert body["today"] == TODAY.isoformat()
    assert [c["stage"] for c in body["columns"]] == [
        "New",
        "Qualified",
        "Proposal",
        "Negotiation",
        "Won",
        "Lost",
    ]
    proposal = body["columns"][2]
    assert [d["name"] for d in proposal["deals"]] == ["A", "B", "C"]
    assert (proposal["count"], proposal["value"]) == (3, 15_004)
    assert proposal["expected"] == 5_000 + 2_501 + 2  # each deal rounded, then summed
    assert body["columns"][1] == {
        "stage": "Qualified",
        "count": 0,
        "value": 0,
        "expected": 0,
        "deals": [],
    }
    assert body["columns"][4]["value"] == 7_000
    # The board's totals count open deals only.
    assert body["board"] == {"count": 4, "value": 35_004, "expected": 2_000 + 7_503}


def test_move_to_another_column(client):
    deals = _setup(client)
    moved = client.post(
        f"/api/deals/{deals['n']['id']}/move",
        json={
            "stage": "Proposal",
            "before_id": deals["a"]["id"],
            "after_id": deals["b"]["id"],
        },
    ).json()
    assert moved["stage"] == "Proposal" and moved["probability"] == 50
    assert moved["updated_by"]["name"] == "Test User"
    proposal = client.get("/api/pipeline").json()["columns"][2]
    assert [d["name"] for d in proposal["deals"]] == ["A", "N", "B", "C"]
    timeline = client.get(f"/api/deals/{deals['n']['id']}/timeline").json()
    assert [(i["from_stage"], i["to_stage"]) for i in timeline] == [("New", "Proposal")]


def test_move_to_won_sets_close_date_and_probability(client):
    deals = _setup(client)
    moved = client.post(
        f"/api/deals/{deals['a']['id']}/move",
        json={"stage": "Won", "before_id": None, "after_id": deals["w"]["id"]},
    ).json()
    assert (moved["stage"], moved["probability"], moved["close_date"]) == (
        "Won",
        100,
        TODAY.isoformat(),
    )
    won = client.get("/api/pipeline").json()["columns"][4]
    assert [d["name"] for d in won["deals"]] == ["A", "W"]


def test_move_within_a_column_changes_only_the_position(client):
    deals = _setup(client)
    client.patch(f"/api/deals/{deals['c']['id']}", json={"probability": 33})
    moved = client.post(
        f"/api/deals/{deals['c']['id']}/move",
        json={"stage": "Proposal", "before_id": None, "after_id": deals["a"]["id"]},
    ).json()
    assert moved["probability"] == 33
    proposal = client.get("/api/pipeline").json()["columns"][2]
    assert [d["name"] for d in proposal["deals"]] == ["C", "A", "B"]
    assert client.get(f"/api/deals/{deals['c']['id']}/timeline").json() == []


def test_move_into_an_empty_column_and_bad_moves(client):
    deals = _setup(client)
    moved = client.post(
        f"/api/deals/{deals['b']['id']}/move",
        json={"stage": "Qualified", "before_id": None, "after_id": None},
    ).json()
    assert moved["stage"] == "Qualified" and moved["probability"] == 25
    assert (
        client.post(
            f"/api/deals/{deals['a']['id']}/move",
            json={"stage": "Proposal", "before_id": deals["n"]["id"]},
        ).status_code
        == 422
    )
    assert (
        client.post(
            f"/api/deals/{deals['a']['id']}/move", json={"stage": "Nowhere"}
        ).status_code
        == 422
    )
    assert client.post("/api/deals/999/move", json={"stage": "New"}).status_code == 404
