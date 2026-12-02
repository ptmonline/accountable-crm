"""Every route refuses a request with no token, except the two the signed-out app needs.

The list comes from the app's own description of its routes (its OpenAPI schema), so a new
route can't be missed.
"""

import re

OPEN = {
    ("GET", "/api/health"),
    ("GET", "/api/auth/config"),
    # Signing in is how a token is got, so it can't need one (test sign-in only).
    ("POST", "/api/auth/test-sign-in"),
}


def api_routes(app) -> list[tuple[str, str]]:
    return [
        (method.upper(), path)
        for path, operations in app.openapi()["paths"].items()
        for method in operations
    ]


def with_ids(path: str) -> str:
    return re.sub(r"\{[^}]+\}", "1", path)


def test_every_route_but_the_open_ones_needs_a_token(app, anon_client):
    routes = api_routes(app)
    assert len(routes) > 20  # the list really comes from the app
    for method, path in routes:
        if (method, path) in OPEN:
            continue
        answer = anon_client.request(method, with_ids(path), json={})
        assert answer.status_code == 401, f"{method} {path}"
        assert answer.json() == {
            "errors": [{"field": None, "message": "Sign in to continue"}]
        }


def test_the_open_routes_answer_without_a_token(app, anon_client):
    assert OPEN <= set(api_routes(app))
    assert anon_client.get("/api/health").json() == {"status": "ok"}
    assert anon_client.get("/api/auth/config").status_code == 200


def test_an_unknown_api_address_needs_a_token_and_then_is_not_found(
    client, anon_client
):
    assert anon_client.get("/api/unknown").status_code == 401
    answer = client.get("/api/unknown")
    assert answer.status_code == 404
    assert answer.json() == {"errors": [{"field": None, "message": "Not found"}]}
