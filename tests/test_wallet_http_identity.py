# Author:    rhaveen-sa
# Version:   0.1.0
# Filename:  test_wallet_http_identity.py
# Pathname:  tests/test_wallet_http_identity.py
# Purpose:   Wallet HTTP mode (TrustBoris Agent Gateway path): the signed member token comes from
#            the request _meta and fails closed
from __future__ import annotations

import pytest
from conftest import ORDER, dump

from family_shopper.wallet import server
from family_shopper.wallet.identity import (
    MEMBER_TOKEN_META_KEY,
    BorisResolver,
    TokenResolver,
    mint_token,
    request_meta,
)
from family_shopper.wallet.service import WalletService

SECRET = "test-secret-for-http-mode"


@pytest.fixture(autouse=True)
def _secret(monkeypatch):
    monkeypatch.setenv("WALLET_TOKEN_SECRET", SECRET)
    monkeypatch.delenv("WALLET_MEMBER_TOKEN", raising=False)


@pytest.fixture
def http_service(db_path, clock):
    return WalletService(db_path, TokenResolver(db_path, clock, from_meta=True), clock)


def token(member_id, clock, secret=SECRET, ttl=3600):
    return mint_token(member_id, ttl, secret, clock)


def test_token_in_meta_resolves_member(http_service, clock):
    with request_meta({MEMBER_TOKEN_META_KEY: token("teen", clock)}):
        r = dump(http_service.check_budget())
    assert r["ok"] is True and r["member_id"] == "teen"


def test_missing_meta_token_fails_closed(http_service, ledger):
    r = dump(http_service.place_order(price_cents=100, **ORDER))
    assert r["ok"] is False and r["error_code"] == "IDENTITY_MISSING"
    assert ledger.state() == (0, 0, 0)


def test_forged_token_fails_closed(http_service, clock, ledger):
    with request_meta({MEMBER_TOKEN_META_KEY: token("parent", clock, secret="someone-else")}):
        r = dump(http_service.place_order(price_cents=100, **ORDER))
    assert r["ok"] is False and r["error_code"] == "IDENTITY_INVALID"
    assert ledger.state() == (0, 0, 0)


def test_expired_token_fails_closed(http_service, clock):
    with request_meta({MEMBER_TOKEN_META_KEY: token("teen", clock, ttl=-1)}):
        r = dump(http_service.check_budget())
    assert r["ok"] is False and r["error_code"] == "IDENTITY_INVALID"


def test_env_token_is_ignored_in_http_mode(http_service, clock, monkeypatch):
    # One HTTP process serves every member, so a token left in the environment must never act as the caller.
    monkeypatch.setenv("WALLET_MEMBER_TOKEN", token("parent", clock))
    r = dump(http_service.check_budget())
    assert r["ok"] is False and r["error_code"] == "IDENTITY_MISSING"


def test_non_string_token_fails_closed(http_service):
    with request_meta({MEMBER_TOKEN_META_KEY: {"sub": "parent"}}):
        r = dump(http_service.check_budget())
    assert r["ok"] is False and r["error_code"] == "IDENTITY_MISSING"


def test_teen_cannot_set_budget_over_http(http_service, clock):
    with request_meta({MEMBER_TOKEN_META_KEY: token("teen", clock)}):
        r = dump(http_service.set_budget("family", 999_00))
    assert r["ok"] is False and r["error_code"] == "NOT_A_PARENT"


def test_child_above_own_budget_refused_over_http(http_service, clock, ledger):
    with request_meta({MEMBER_TOKEN_META_KEY: token("child", clock)}):
        r = dump(http_service.place_order(price_cents=25_00, **ORDER))
    assert r["ok"] is False
    assert ledger.orders() == 0


def test_server_picks_resolver_by_transport(monkeypatch, tmp_path):
    db = tmp_path / "w.sqlite"
    monkeypatch.delenv("WALLET_IDENTITY_RESOLVER", raising=False)
    monkeypatch.setenv("WALLET_TRANSPORT", "streamable-http")
    assert server._resolver(db)._from_meta is True
    monkeypatch.setenv("WALLET_TRANSPORT", "stdio")
    assert server._resolver(db)._from_meta is False
    monkeypatch.setenv("WALLET_IDENTITY_RESOLVER", "boris")
    assert isinstance(server._resolver(db), BorisResolver)


def test_unknown_transport_refuses_to_start(monkeypatch):
    monkeypatch.setenv("WALLET_TRANSPORT", "tcp")
    with pytest.raises(SystemExit):
        server.main()
