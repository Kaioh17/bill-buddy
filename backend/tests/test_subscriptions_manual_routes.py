"""/subscriptions/manual routes: add, edit, delete (FR 4a, TC-11, TC-12), and the rule
that the bank sync never touches a manual row. Today is frozen at 2026-11-22."""

import uuid
from datetime import date
from decimal import Decimal

import pytest

from app.models.subscriptions import (
    Frequency,
    Subscription,
    SubscriptionSource,
    SubscriptionStatus,
)
from app.services import detection
from tests.fakes import ago

pytestmark = pytest.mark.anyio

MANUAL = {"source": SubscriptionSource.MANUAL, "merchant_key": None, "status": None}
BAD_DATE = "Enter a valid next payment date"
GOOD = {
    "name": "Local Gym",
    "amount": "30.00",
    "frequency": "MONTHLY",
    "next_expected_date": "2026-12-01",
}


@pytest.fixture(autouse=True)
def _today(frozen_now):
    """Every test here depends on the date rule, so today is always frozen."""


@pytest.mark.parametrize(
    ("method", "path"),
    [
        ("POST", "/subscriptions/manual"),
        ("PUT", f"/subscriptions/manual/{uuid.uuid4()}"),
        ("DELETE", f"/subscriptions/manual/{uuid.uuid4()}"),
    ],
)
async def test_routes_need_a_session(api, method, path):
    r = await api.request(method, path, json=GOOD)
    assert r.status_code == 401


# ---- add ----


async def test_add_saves_a_manual_row_and_returns_it(api, auth, all_rows, user_id):
    r = await api.post("/subscriptions/manual", json=GOOD, headers=auth)

    assert r.status_code == 201
    data = r.json()["data"]
    assert data["name"] == "Local Gym"
    assert data["label"] == "manual"
    assert data["amount"] == "30.00"
    assert data["frequency"] == "MONTHLY"
    assert data["next_expected_date"] == "2026-12-01"
    assert data["kind"] == "SUBSCRIPTION"
    assert data["on_assumed_list"] is False
    assert data["similar_to"] == []
    [row] = await all_rows(Subscription)
    assert row.user_id == user_id
    assert row.source == SubscriptionSource.MANUAL
    assert row.merchant_key is None
    assert row.status is None
    assert row.is_active is True


async def test_an_added_entry_shows_up_in_the_list_as_manual(api, auth):
    await api.post("/subscriptions/manual", json=GOOD, headers=auth)

    r = await api.get("/subscriptions", headers=auth)

    [item] = r.json()["data"]
    assert (item["name"], item["label"]) == ("Local Gym", "manual")


async def test_add_trims_the_name_and_shows_two_decimals(api, auth):
    body = GOOD | {"name": "  Local Gym  ", "amount": "30"}
    r = await api.post("/subscriptions/manual", json=body, headers=auth)
    assert r.json()["data"]["name"] == "Local Gym"
    assert r.json()["data"]["amount"] == "30.00"


async def test_add_accepts_a_json_number_for_the_amount(api, auth):
    r = await api.post(
        "/subscriptions/manual", json=GOOD | {"amount": 9.5}, headers=auth
    )
    assert r.status_code == 201
    assert r.json()["data"]["amount"] == "9.50"


async def test_today_is_a_valid_next_date_and_yesterday_is_not(api, auth):
    ok = await api.post(
        "/subscriptions/manual",
        json=GOOD | {"next_expected_date": "2026-11-22"},
        headers=auth,
    )
    late = await api.post(
        "/subscriptions/manual",
        json=GOOD | {"next_expected_date": "2026-11-21"},
        headers=auth,
    )
    assert ok.status_code == 201
    assert late.status_code == 422


# TC-12: each invalid input on its own, nothing is saved, the message names the field.
@pytest.mark.parametrize(
    ("change", "field", "message"),
    [
        ({"name": ""}, "name", "Name is required"),
        ({"name": "   "}, "name", "Name is required"),
        ({"name": "x" * 101}, "name", "Name must be 100 characters or fewer"),
        ({"amount": "-5.00"}, "amount", "Amount must be greater than 0"),
        ({"amount": "0"}, "amount", "Amount must be greater than 0"),
        ({"amount": "abc"}, "amount", "Amount must be a number"),
        ({"amount": ""}, "amount", "Amount must be a number"),
        ({"amount": None}, "amount", "Amount must be a number"),
        ({"amount": "NaN"}, "amount", "Amount must be a number"),
        ({"amount": "Infinity"}, "amount", "Amount must be a number"),
        ({"amount": "1.234"}, "amount", "Amount can have at most 2 decimals"),
        ({"amount": "10000000"}, "amount", "Amount is too large"),
        ({"frequency": "DAILY"}, "frequency", "Choose a billing frequency"),
        ({"frequency": ""}, "frequency", "Choose a billing frequency"),
        ({"next_expected_date": "not-a-date"}, "next_expected_date", BAD_DATE),
        ({"next_expected_date": 20261201}, "next_expected_date", BAD_DATE),
        ({"next_expected_date": "2026-02-30"}, "next_expected_date", BAD_DATE),
        ({"next_expected_date": "2026-11-21"}, "next_expected_date", BAD_DATE),
    ],
)  # fmt: skip
async def test_add_rejects_invalid_input(api, auth, all_rows, change, field, message):
    r = await api.post("/subscriptions/manual", json=GOOD | change, headers=auth)

    assert r.status_code == 422
    error = r.json()["error"]
    assert error["code"] == "validation_error"
    assert {"field": field, "message": message} in error["details"]
    assert await all_rows(Subscription) == []


@pytest.mark.parametrize("missing", list(GOOD))
async def test_add_needs_every_field(api, auth, all_rows, missing):
    body = {k: v for k, v in GOOD.items() if k != missing}
    r = await api.post("/subscriptions/manual", json=body, headers=auth)
    assert r.status_code == 422
    assert r.json()["error"]["details"][0]["field"] == missing
    assert await all_rows(Subscription) == []


async def test_add_ignores_fields_that_are_not_the_clients_to_set(
    api, auth, all_rows, user_id, other_user_id
):
    body = GOOD | {
        "user_id": str(other_user_id),
        "source": "DETECTED",
        "status": "ACTUAL",
        "merchant_key": "x",
    }
    r = await api.post("/subscriptions/manual", json=body, headers=auth)

    assert r.status_code == 201
    [row] = await all_rows(Subscription)
    assert row.user_id == user_id
    assert row.source == SubscriptionSource.MANUAL
    assert row.status is None
    assert row.merchant_key is None


# ---- edit ----


async def test_edit_changes_every_field(api, auth, make_sub, user_id, fetch):
    sub = await make_sub(user_id, name="Gym", amount=Decimal("30.00"), **MANUAL)
    body = {
        "name": "Big Gym",
        "amount": "35.00",
        "frequency": "YEARLY",
        "next_expected_date": "2027-01-15",
    }

    r = await api.put(f"/subscriptions/manual/{sub.id}", json=body, headers=auth)

    assert r.status_code == 200
    assert r.json()["data"]["id"] == str(sub.id)
    assert r.json()["data"]["amount"] == "35.00"
    assert r.json()["data"]["label"] == "manual"
    row = await fetch(Subscription, sub.id)
    assert (row.name, row.amount, row.frequency) == (
        "Big Gym",
        Decimal("35.00"),
        Frequency.YEARLY,
    )
    assert str(row.next_expected_date) == "2027-01-15"
    assert row.source == SubscriptionSource.MANUAL


async def test_edit_rejects_invalid_input_and_changes_nothing(
    api, auth, make_sub, user_id, fetch
):
    sub = await make_sub(user_id, name="Gym", **MANUAL)

    r = await api.put(
        f"/subscriptions/manual/{sub.id}", json=GOOD | {"amount": "-5"}, headers=auth
    )

    assert r.status_code == 422
    assert (await fetch(Subscription, sub.id)).name == "Gym"


async def test_edit_cannot_move_the_date_into_the_past(api, auth, make_sub, user_id):
    sub = await make_sub(user_id, **MANUAL)
    r = await api.put(
        f"/subscriptions/manual/{sub.id}",
        json=GOOD | {"next_expected_date": "2026-11-01"},
        headers=auth,
    )
    assert r.status_code == 422
    assert r.json()["error"]["details"][0]["field"] == "next_expected_date"


async def test_edit_may_keep_a_date_that_has_since_passed(
    api, auth, make_sub, user_id, fetch
):
    # Otherwise an old entry could never be fixed without inventing a date.
    sub = await make_sub(user_id, next_expected_date=date(2026, 11, 1), **MANUAL)
    body = GOOD | {"amount": "35.00", "next_expected_date": "2026-11-01"}

    r = await api.put(f"/subscriptions/manual/{sub.id}", json=body, headers=auth)

    assert r.status_code == 200
    assert (await fetch(Subscription, sub.id)).amount == Decimal("35.00")


async def test_edit_of_a_missing_or_foreign_row_is_a_404(
    api, auth, make_sub, other_user_id
):
    theirs = await make_sub(other_user_id, **MANUAL)
    for sub_id in (theirs.id, uuid.uuid4()):
        r = await api.put(f"/subscriptions/manual/{sub_id}", json=GOOD, headers=auth)
        assert r.status_code == 404
        assert r.json()["error"]["code"] == "not_found"


async def test_a_foreign_row_is_not_changed(api, auth, make_sub, other_user_id, fetch):
    theirs = await make_sub(other_user_id, name="Theirs", **MANUAL)
    await api.put(f"/subscriptions/manual/{theirs.id}", json=GOOD, headers=auth)
    assert (await fetch(Subscription, theirs.id)).name == "Theirs"


async def test_a_detected_row_cannot_be_edited_here(
    api, auth, make_sub, user_id, fetch
):
    sub = await make_sub(user_id, name="Netflix")
    r = await api.put(f"/subscriptions/manual/{sub.id}", json=GOOD, headers=auth)
    assert r.status_code == 404
    assert (await fetch(Subscription, sub.id)).name == "Netflix"


# ---- delete ----


async def test_delete_removes_the_row_and_its_share_of_the_list(
    api, auth, make_sub, user_id, fetch
):
    sub = await make_sub(user_id, **MANUAL)

    r = await api.delete(f"/subscriptions/manual/{sub.id}", headers=auth)

    assert r.status_code == 204
    assert await fetch(Subscription, sub.id) is None
    assert (await api.get("/subscriptions", headers=auth)).json()["data"] == []


async def test_delete_of_a_missing_or_foreign_row_is_a_404(
    api, auth, make_sub, other_user_id, fetch
):
    theirs = await make_sub(other_user_id, **MANUAL)
    for sub_id in (theirs.id, uuid.uuid4()):
        r = await api.delete(f"/subscriptions/manual/{sub_id}", headers=auth)
        assert r.status_code == 404
    assert await fetch(Subscription, theirs.id) is not None


async def test_a_detected_row_cannot_be_deleted_here(
    api, auth, make_sub, user_id, fetch
):
    sub = await make_sub(user_id)
    r = await api.delete(f"/subscriptions/manual/{sub.id}", headers=auth)
    assert r.status_code == 404
    assert await fetch(Subscription, sub.id) is not None


# ---- the sync never touches a manual row ----


async def test_detection_leaves_manual_rows_alone(
    session, make_account, add_series, make_sub, user_id, all_rows
):
    # Same name and a long-past date: detection must neither update nor deactivate it,
    # and must still create its own detected row beside it.
    manual = await make_sub(
        user_id,
        name="Netflix",
        amount=Decimal("5.00"),
        frequency=Frequency.WEEKLY,
        next_expected_date=ago(400)[0],
        **MANUAL,
    )
    account = await make_account(user_id)
    await add_series(account, "Netflix", ago(70, 40, 10))

    await detection.detect_subscriptions(session, user_id)

    rows = {r.id: r for r in await all_rows(Subscription)}
    kept = rows.pop(manual.id)
    assert (kept.amount, kept.frequency, kept.is_active) == (
        Decimal("5.00"),
        Frequency.WEEKLY,
        True,
    )
    assert kept.status is None
    [detected] = rows.values()
    assert detected.source == SubscriptionSource.DETECTED
    assert detected.status == SubscriptionStatus.ACTUAL
