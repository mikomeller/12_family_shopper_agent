# Author:    mikomeller
# Version:   0.1.1
# Filename:  test_content_filter.py
# Pathname:  tests/test_content_filter.py
# Purpose:   Task 16 parent content filter: age rating, blocked categories, defaults, roles, old-db migration
from __future__ import annotations

import sqlite3

from conftest import ORDER, FakeResolver, dump

from family_shopper.wallet.db import connect, init_db
from family_shopper.wallet.identity import Member
from family_shopper.wallet.service import WalletService

GAME = {**ORDER, "product_name": "GTA 6", "content_category": "game"}
STEP = " A parent can step in."


def _order(svc, cents=1994, **over):
    return dump(svc.place_order(price_cents=cents, **{**GAME, **over}))


def _blocked(r, reason):
    assert r["ok"] is False and r["error_code"] == "CONTENT_BLOCKED"
    assert r["reason"] == reason


def test_teen_game_18_is_blocked_and_nothing_written(teen, ledger):
    r = _order(teen, age_rating=18)
    _blocked(r, "Blocked by a parent setting: age 18 games. A parent can step in.")
    assert ledger.state() == (0, 0, 0)


def test_child_alcohol_is_blocked(child, ledger):
    r = _order(child, 500, product_name="Whisky", content_category="alcohol", age_rating=None)
    _blocked(r, "Blocked by a parent setting: alcohol. A parent can step in.")
    assert ledger.state() == (0, 0, 0)


def test_teen_game_without_age_rating_is_blocked(teen, ledger):
    r = _order(teen, age_rating=None)
    _blocked(r, "Blocked by a parent setting: games without an age rating." + STEP)
    assert ledger.orders() == 0


def test_teen_without_category_is_unknown(teen, ledger):
    r = dump(
        teen.place_order(price_cents=1000, product_name="x", shop="s.test", deep_link="https://s.test/1")
    )
    assert r["ok"] is False and r["error_code"] == "CONTENT_UNKNOWN"
    assert ledger.state() == (0, 0, 0)


def test_teen_normal_item_and_game_16_are_ordered(teen, ledger):
    assert _order(teen, 1000, content_category="other", age_rating=None)["ok"] is True
    assert _order(teen, 1000, age_rating=16)["ok"] is True
    assert ledger.orders() == 2


def test_parent_is_never_content_filtered(parent, ledger):
    assert _order(parent, 1000, age_rating=18)["ok"] is True
    assert _order(parent, 1000, content_category="alcohol")["ok"] is True
    r = dump(
        parent.place_order(price_cents=1000, product_name="x", shop="s.test", deep_link="https://s.test/1")
    )
    assert r["ok"] is True
    assert ledger.orders() == 3


def test_content_check_runs_before_caps(teen, ledger):
    r = _order(teen, 6000, age_rating=18)  # teen budget is 5000
    assert r["error_code"] == "CONTENT_BLOCKED"
    assert ledger.state() == (0, 0, 0)


def test_teen_request_for_blocked_item_is_stored_and_parent_can_approve(teen, parent, ledger):
    reason = "Blocked by a parent setting: age 18 games." + STEP
    r = dump(teen.request_approval(price_cents=1994, age_rating=18, **GAME))
    assert r["ok"] is True
    rid = r["request_id"]
    reqs = dump(parent.list_requests())["requests"]
    assert len(reqs) == 1
    assert reqs[0]["request_id"] == rid
    assert reqs[0]["content_category"] == "game"
    assert reqs[0]["age_rating"] == 18
    assert reqs[0]["block_reason"] == reason
    ok = dump(parent.approve_request(rid))
    assert ok["ok"] is True and ok["member_id"] == "teen" and ok["approved_by"] == "parent"
    assert ledger.orders() == 1


def test_teen_request_for_allowed_item_has_no_block_reason(teen, parent):
    dump(teen.request_approval(price_cents=1000, **ORDER))
    row = dump(parent.list_requests())["requests"][0]
    assert row["block_reason"] is None and row["content_category"] == "other"


def test_set_content_filter_role_and_input_errors(teen, parent, ledger, raw):
    r = dump(teen.set_content_filter("teen", 18, []))
    assert r["ok"] is False and r["error_code"] == "NOT_A_PARENT"
    assert dump(parent.set_content_filter("parent", 18, []))["error_code"] == "NOT_FILTERED_ROLE"
    assert dump(parent.set_content_filter("ghost", 18, []))["error_code"] == "MEMBER_NOT_FOUND"
    bad = [(22, []), (True, []), ("18", []), (-1, []), (16, ["drugs"]), (16, "alcohol"), (16, [1])]
    for age, cats in bad:
        r = dump(parent.set_content_filter("teen", age, cats))
        assert r["ok"] is False and r["error_code"] == "INVALID_INPUT", (age, cats, r)
    row = raw.execute("SELECT max_age_rating, blocked_categories FROM members WHERE id='teen'").fetchone()
    assert tuple(row) == (16, "alcohol,tobacco,adult")  # seeded values, unchanged


def test_parent_can_loosen_and_reset_the_filter(teen, parent):
    r = dump(parent.set_content_filter("teen", 18, []))
    assert r["ok"] is True and r["max_age_rating"] == 18 and r["blocked_categories"] == []
    assert _order(teen, 1000, age_rating=18)["ok"] is True
    assert _order(teen, 1000, content_category="alcohol")["ok"] is True
    r = dump(parent.set_content_filter("teen", None, None))
    assert r["max_age_rating"] == 16 and r["blocked_categories"] == ["alcohol", "tobacco", "adult"]
    chk = dump(teen.check_budget())
    assert chk["max_age_rating"] == 16
    assert chk["blocked_categories"] == ["alcohol", "tobacco", "adult"]
    _blocked(_order(teen, 1000, age_rating=18), "Blocked by a parent setting: age 18 games." + STEP)


def test_check_budget_shows_the_filter_per_role(teen, parent, child):
    t = dump(teen.check_budget())
    assert t["max_age_rating"] == 16 and t["blocked_categories"] == ["alcohol", "tobacco", "adult"]
    p = dump(parent.check_budget())
    assert p["max_age_rating"] is None and p["blocked_categories"] == []
    assert dump(child.check_budget())["max_age_rating"] == 12


def test_unknown_member_is_refused_and_nothing_written(db_path, clock, ledger):
    ghost = WalletService(db_path, FakeResolver(Member(id="ghost", role="parent")), clock)
    r = _order(ghost, 1000, age_rating=None)
    assert r["ok"] is False and r["error_code"] == "IDENTITY_INVALID"
    r = dump(ghost.set_content_filter("teen", 21, []))
    assert r["ok"] is False and r["error_code"] == "IDENTITY_INVALID"
    assert ledger.state() == (0, 0, 0)


def test_forged_role_does_not_grant_parent_rights(db_path, clock, raw):
    """The resolver claims 'parent' for the teen id; the role comes from the db."""
    fake = WalletService(db_path, FakeResolver(Member(id="teen", role="parent")), clock)
    r = dump(fake.set_content_filter("teen", 21, []))
    assert r["ok"] is False and r["error_code"] == "NOT_A_PARENT"
    _blocked(_order(fake, 1000, age_rating=18), "Blocked by a parent setting: age 18 games." + STEP)
    row = raw.execute("SELECT max_age_rating FROM members WHERE id='teen'").fetchone()
    assert row[0] == 16  # seeded value, unchanged


OLD_SCHEMA = """
CREATE TABLE family (
  id               INTEGER PRIMARY KEY CHECK (id = 1),
  family_cap_cents INTEGER NOT NULL CHECK (family_cap_cents >= 0));
CREATE TABLE members (
  id                 TEXT PRIMARY KEY CHECK (id GLOB '[a-z0-9_-]*' AND length(id) BETWEEN 1 AND 32),
  role               TEXT NOT NULL CHECK (role IN ('parent','teen','child')),
  personal_cap_cents INTEGER CHECK (personal_cap_cents IS NULL OR personal_cap_cents >= 0));
CREATE TABLE approval_requests (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  member_id    TEXT NOT NULL REFERENCES members(id),
  product_name TEXT NOT NULL, shop TEXT NOT NULL, deep_link TEXT NOT NULL,
  price_cents  INTEGER NOT NULL CHECK (typeof(price_cents) = 'integer' AND price_cents > 0),
  status       TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','approved','rejected')),
  created_at   TEXT NOT NULL, decided_at TEXT, decided_by TEXT REFERENCES members(id));
CREATE TABLE orders (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  member_id    TEXT NOT NULL REFERENCES members(id),
  placed_by    TEXT NOT NULL REFERENCES members(id),
  request_id   INTEGER UNIQUE REFERENCES approval_requests(id),
  product_name TEXT NOT NULL, shop TEXT NOT NULL, deep_link TEXT NOT NULL,
  price_cents  INTEGER NOT NULL CHECK (typeof(price_cents) = 'integer' AND price_cents > 0),
  month        TEXT NOT NULL CHECK (month GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]'),
  created_at   TEXT NOT NULL);
"""


def test_old_db_is_migrated_and_teen_gets_defaults(tmp_path, clock):
    path = tmp_path / "old.sqlite"
    old = sqlite3.connect(path)
    old.executescript(OLD_SCHEMA)
    old.execute("INSERT INTO family VALUES (1, 40000)")
    old.execute("INSERT INTO members VALUES ('teen', 'teen', 5000)")
    old.execute(
        "INSERT INTO approval_requests (member_id, product_name, shop, deep_link, price_cents, created_at)"
        " VALUES ('teen', 'old', 's', 'https://s.test/o', 100, '2026-11-01T00:00:00+00:00')"
    )
    old.commit()
    old.close()

    for _ in range(2):  # second run must be a no-op, not an error
        conn = connect(path)
        try:
            init_db(conn)
        finally:
            conn.close()

    chk = sqlite3.connect(path)
    chk.row_factory = sqlite3.Row
    cols = {r["name"] for r in chk.execute("PRAGMA table_info(members)")}
    assert {"max_age_rating", "blocked_categories"} <= cols
    cols = {r["name"] for r in chk.execute("PRAGMA table_info(approval_requests)")}
    assert {"content_category", "age_rating", "block_reason"} <= cols
    m = chk.execute("SELECT max_age_rating, blocked_categories FROM members WHERE id='teen'").fetchone()
    assert tuple(m) == (None, None)
    r = chk.execute("SELECT content_category, age_rating, block_reason FROM approval_requests").fetchone()
    assert tuple(r) == (None, None, None)
    chk.close()

    svc = WalletService(path, FakeResolver(Member(id="teen", role="teen")), clock)
    _blocked(_order(svc, 1000, age_rating=18), "Blocked by a parent setting: age 18 games." + STEP)
    assert dump(svc.check_budget())["max_age_rating"] == 16
    assert _order(svc, 1000, age_rating=12)["ok"] is True


def test_filter_survives_forged_token_end_to_end(db_path, clock, monkeypatch, ledger):
    from family_shopper.wallet.identity import TokenResolver, mint_token

    monkeypatch.setenv("WALLET_TOKEN_SECRET", "test-secret-not-real")
    good = mint_token("teen", 3600, "test-secret-not-real", clock)
    member, expiry, sig = good.split(".")
    monkeypatch.setenv("WALLET_MEMBER_TOKEN", f"parent.{expiry}.{sig}")
    svc = WalletService(db_path, TokenResolver(db_path, clock), clock)
    r = dump(svc.set_content_filter("teen", 21, []))
    assert r["ok"] is False and r["error_code"] == "IDENTITY_INVALID"
    assert _order(svc, 1000, age_rating=18)["error_code"] == "IDENTITY_INVALID"
    assert ledger.state() == (0, 0, 0)
