"""Serving the built frontend: its files, and index.html for the app's own addresses."""

import pytest
from fastapi.testclient import TestClient

from backend import test_sign_in as sign_in
from backend.main import create_app

PAGE = "<!doctype html><title>Accountable</title>"


@pytest.fixture
def dist(tmp_path):
    folder = tmp_path / "dist"
    (folder / "assets").mkdir(parents=True)
    (folder / "index.html").write_text(PAGE)
    (folder / "assets" / "app.js").write_text("console.log('app')")
    (tmp_path / "secret.txt").write_text("not for the browser")
    return folder


@pytest.fixture
def served(dist) -> TestClient:
    return TestClient(create_app(frontend_dist=dist))


@pytest.mark.parametrize("address", ["/", "/deals/3", "/organizations/new"])
def test_the_apps_addresses_get_index_html(served, address):
    answer = served.get(address)
    assert answer.status_code == 200
    assert answer.text == PAGE
    assert answer.headers["content-type"].startswith("text/html")


def test_a_built_file_is_served(served):
    answer = served.get("/assets/app.js")
    assert answer.status_code == 200 and answer.text == "console.log('app')"


def test_nothing_outside_the_built_folder_is_served(served):
    answer = served.get("/assets/..%2F..%2Fsecret.txt")
    assert "not for the browser" not in answer.text


def test_api_addresses_still_answer_as_the_api(served):
    assert served.get("/api/health").json() == {"status": "ok"}
    assert served.get("/api").status_code == 404
    assert served.get("/api/unknown").status_code == 401
    token = sign_in.token_for(sign_in.TEST_USER)
    answer = served.get("/api/unknown", headers={"Authorization": f"Bearer {token}"})
    assert answer.status_code == 404
    assert answer.json() == {"errors": [{"field": None, "message": "Not found"}]}


def test_without_a_built_frontend_only_the_api_answers(tmp_path):
    app = TestClient(create_app(frontend_dist=tmp_path / "missing"))
    assert app.get("/deals/3").status_code == 404
