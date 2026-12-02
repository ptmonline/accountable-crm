"""GET /api/search: the top bar's search across organizations, contacts and deals."""

import pytest

from backend import db
from backend.tests.factories import make_contact, make_deal, make_org


def add_records(*, orgs=(), contacts=(), deals=()) -> None:
    """Adds organizations by name, contacts and deals as (name, organization name)."""
    with db.transaction() as conn:
        ids = {name: make_org(conn, name, industry="Retail") for name in orgs}
        for name, org in contacts:
            make_contact(conn, name, organization_id=ids.get(org))
        for name, org in deals:
            make_deal(conn, ids[org], name, stage="Proposal")


def search(client, text: str) -> dict:
    response = client.get("/api/search", params={"q": text})
    assert response.status_code == 200, response.text
    return response.json()


def names(results: list[dict]) -> list[str]:
    return [r["name"] for r in results]


def test_finds_each_kind_by_part_of_its_name_in_another_case(client):
    add_records(
        orgs=["Northwind Traders", "Örebro Ölhall"],
        contacts=[("Maria Lopez", "Northwind Traders"), ("Sam Free", None)],
        deals=[("Winter restock", "Northwind Traders")],
    )

    assert search(client, "NORTH")["organizations"] == [
        {"id": 1, "name": "Northwind Traders", "industry": "Retail"}
    ]
    contact = search(client, "lop")["contacts"]
    assert [(c["name"], c["organization_name"]) for c in contact] == [
        ("Maria Lopez", "Northwind Traders")
    ]
    assert search(client, "free")["contacts"][0]["organization_name"] is None
    deal = search(client, "RESTOCK")["deals"]
    assert [(d["name"], d["organization_name"], d["stage"]) for d in deal] == [
        ("Winter restock", "Northwind Traders", "Proposal")
    ]
    assert names(search(client, "ölhALL")["organizations"]) == ["Örebro Ölhall"]
    assert names(search(client, "öREBRO")["organizations"]) == ["Örebro Ölhall"]


def test_names_that_start_with_the_text_come_first_then_alphabetical(client):
    add_records(orgs=["Big Acme", "acme west", "Zed Acme", "Acme East", "Alpha"])

    assert names(search(client, "acme")["organizations"]) == [
        "Acme East",
        "acme west",
        "Big Acme",
        "Zed Acme",
    ]


def test_at_most_five_of_each_kind_and_empty_groups_left_empty(client):
    orgs = [f"Shop {n}" for n in range(7)]
    add_records(orgs=orgs, contacts=[(f"Ann {n}", None) for n in range(3)])

    results = search(client, "shop")
    assert names(results["organizations"]) == orgs[:5]
    assert results["contacts"] == [] and results["deals"] == []


@pytest.mark.parametrize("wildcard", ["%", "_"])
def test_percent_and_underscore_are_taken_literally(client, wildcard):
    add_records(orgs=[f"100{wildcard} Organic", "Plain Goods"])

    assert names(search(client, wildcard)["organizations"]) == [
        f"100{wildcard} Organic"
    ]


def test_spaces_at_either_end_are_ignored(client):
    add_records(orgs=["Northwind Traders"])

    assert names(search(client, "  wind  ")["organizations"]) == ["Northwind Traders"]


@pytest.mark.parametrize("text", ["", "   "])
def test_an_empty_query_answers_three_empty_lists(client, text):
    add_records(orgs=["Northwind Traders"])

    assert search(client, text) == {"organizations": [], "contacts": [], "deals": []}


def test_no_query_at_all_answers_three_empty_lists(client):
    assert client.get("/api/search").json() == {
        "organizations": [],
        "contacts": [],
        "deals": [],
    }


def test_needs_sign_in(anon_client):
    assert anon_client.get("/api/search", params={"q": "a"}).status_code == 401
