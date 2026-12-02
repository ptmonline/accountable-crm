import pytest

from backend import config


def test_supabase_postgres_url_gets_the_psycopg_driver(monkeypatch):
    url = "postgresql://postgres.abc:secret@aws-0-eu.pooler.supabase.com:5432/postgres"
    monkeypatch.setenv("DATABASE_URL", url)
    assert config.database_url() == (
        "postgresql+psycopg://postgres.abc:secret@aws-0-eu.pooler.supabase.com:5432/postgres"
    )
    assert not config.is_sqlite()


def test_a_url_that_already_names_its_driver_is_kept(monkeypatch):
    monkeypatch.setenv("DATABASE_URL", "postgresql+psycopg://u:p@host/db")
    assert config.database_url() == "postgresql+psycopg://u:p@host/db"


def test_a_relative_sqlite_path_is_taken_from_the_repo_root(monkeypatch, tmp_path):
    monkeypatch.setenv("DATABASE_URL", "sqlite:///data/test.db")
    assert config.database_url() == f"sqlite:///{config.ROOT / 'data' / 'test.db'}"
    assert config.is_sqlite()
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{tmp_path / 'x.db'}")
    assert config.database_url() == f"sqlite:///{tmp_path / 'x.db'}"


@pytest.mark.parametrize("value", [None, "", "   "])
def test_a_missing_database_url_stops_with_its_name(monkeypatch, value):
    if value is None:
        monkeypatch.delenv("DATABASE_URL", raising=False)
    else:
        monkeypatch.setenv("DATABASE_URL", value)
    with pytest.raises(SystemExit, match="^DATABASE_URL isn't set. Add it to .env.$"):
        config.database_url()


def test_the_supabase_settings(monkeypatch):
    monkeypatch.setenv("SUPABASE_URL", "https://abc.supabase.co/")
    monkeypatch.setenv("SUPABASE_PUBLISHABLE_KEY", "sb_publishable_x")
    assert config.supabase_url() == "https://abc.supabase.co"
    assert config.publishable_key() == "sb_publishable_x"
    monkeypatch.delenv("SUPABASE_PUBLISHABLE_KEY")
    with pytest.raises(SystemExit, match="SUPABASE_PUBLISHABLE_KEY isn't set"):
        config.publishable_key()


@pytest.mark.parametrize(
    ("value", "on"), [(None, False), ("", False), ("0", False), ("1", True)]
)
def test_the_test_sign_in_is_on_only_when_asked_for(monkeypatch, value, on):
    if value is None:
        monkeypatch.delenv("ACCOUNTABLE_TEST_SIGN_IN", raising=False)
    else:
        monkeypatch.setenv("ACCOUNTABLE_TEST_SIGN_IN", value)
    assert config.test_sign_in() is on
