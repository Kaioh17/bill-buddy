"""/payments/past and /payments/upcoming (FR 5a, TC-13, TC-14).
Today is frozen at 2026-11-22, so day 30 is 2026-12-22."""

from datetime import date
from decimal import Decimal

import pytest
from sqlalchemy import delete

from app.models.subscriptions import Frequency, SubscriptionSource, SubscriptionStatus
from app.models.transactions import Transaction
from tests.fakes import ago

pytestmark = pytest.mark.anyio

MANUAL = {"source": SubscriptionSource.MANUAL, "merchant_key": None, "status": None}
LIKELY = {"status": SubscriptionStatus.LIKELY}


async def get(api, auth, path) -> list:
    r = await api.get(path, headers=auth)
    assert r.status_code == 200, r.text
    assert r.json()["meta"]["count"] == len(r.json()["data"])
    return r.json()["data"]


@pytest.mark.parametrize("path", ["/payments/past", "/payments/upcoming"])
async def test_route_needs_a_session(api, path):
    assert (await api.get(path)).status_code == 401


@pytest.mark.parametrize("path", ["/payments/past", "/payments/upcoming"])
async def test_empty_for_a_new_user(api, auth, frozen_now, path):
    assert await get(api, auth, path) == []


# ---- past (TC-13) ----


@pytest.fixture
async def five_payments(make_account, make_sub, add_payment, user_id):
    account = await make_account(user_id)
    sub = await make_sub(user_id, category="Entertainment")
    amounts = ["9.99", "15.99", "50.00", "12.50", "30.00"]
    for day, amount in zip(ago(10, 20, 30, 40, 50), amounts, strict=True):
        await add_payment(account, sub, day, amount)
    return sub


async def test_a_past_row_shows_date_subscription_and_amount(
    api, auth, frozen_now, five_payments
):
    first = (await get(api, auth, "/payments/past"))[0]

    assert first.pop("transaction_id")
    assert first == {
        "subscription_id": str(five_payments.id),
        "name": "Netflix",
        "category": "Entertainment",
        "date": "2026-11-12",
        "amount": "9.99",
    }


@pytest.mark.parametrize(
    ("query", "amounts"),
    [
        ("", ["9.99", "15.99", "50.00", "12.50", "30.00"]),  # newest first
        ("?sort=date&direction=asc", ["30.00", "12.50", "50.00", "15.99", "9.99"]),
        ("?sort=amount&direction=asc", ["9.99", "12.50", "15.99", "30.00", "50.00"]),
        ("?sort=amount&direction=desc", ["50.00", "30.00", "15.99", "12.50", "9.99"]),
        ("?sort=nonsense", ["9.99", "15.99", "50.00", "12.50", "30.00"]),
    ],
)
async def test_past_sorts_by_date_and_amount(
    api, auth, frozen_now, five_payments, query, amounts
):
    rows = await get(api, auth, f"/payments/past{query}")
    assert [r["amount"] for r in rows] == amounts


async def test_past_covers_twelve_months(
    api, auth, frozen_now, make_account, make_sub, add_payment, user_id
):
    account = await make_account(user_id)
    sub = await make_sub(user_id)
    await add_payment(account, sub, date(2025, 11, 22))
    await add_payment(account, sub, date(2025, 11, 21))

    rows = await get(api, auth, "/payments/past")

    assert [r["date"] for r in rows] == ["2025-11-22"]


async def test_past_can_be_limited_to_one_month(
    api, auth, frozen_now, make_account, make_sub, add_payment, user_id
):
    account = await make_account(user_id)
    sub = await make_sub(user_id)
    for day in (date(2026, 9, 30), date(2026, 10, 1), date(2026, 10, 31)):
        await add_payment(account, sub, day)
    await add_payment(account, sub, date(2026, 11, 1))

    rows = await get(api, auth, "/payments/past?month=2026-10")

    assert [r["date"] for r in rows] == ["2026-10-31", "2026-10-01"]


@pytest.mark.parametrize("month", ["2026-13", "2026-1", "october", "0000-01"])
async def test_past_rejects_a_bad_month(api, auth, month):
    r = await api.get(f"/payments/past?month={month}", headers=auth)
    assert r.status_code == 422
    assert r.json()["error"]["details"][0]["field"] == "month"


async def test_past_leaves_out_likely_other_users_and_removed_transactions(
    api,
    auth,
    frozen_now,
    make_account,
    make_sub,
    add_payment,
    sessions,
    user_id,
    other_user_id,
):
    account = await make_account(user_id)
    other = await make_account(other_user_id, plaid_item_id="item-2")
    likely = await make_sub(user_id, merchant_key="likely", **LIKELY)
    theirs = await make_sub(other_user_id)
    mine = await make_sub(user_id, is_active=False)  # stopped, but it was paid
    await add_payment(account, likely, date(2026, 11, 1))
    await add_payment(other, theirs, date(2026, 11, 2))
    removed = await add_payment(account, mine, date(2026, 11, 3))
    await add_payment(account, mine, date(2026, 11, 4))
    async with sessions() as s:
        await s.execute(
            delete(Transaction).where(Transaction.transaction_id == removed)
        )
        await s.commit()

    rows = await get(api, auth, "/payments/past")

    assert [r["date"] for r in rows] == ["2026-11-04"]


# ---- upcoming (TC-14) ----


async def test_upcoming_includes_day_30_and_not_day_31(
    api, auth, frozen_now, make_sub, user_id
):
    for name, day in (("A", 21), ("B", 22), ("C", 23)):  # 29, 30 and 31 days out
        await make_sub(
            user_id,
            name=name,
            merchant_key=name,
            frequency=Frequency.YEARLY,
            next_expected_date=date(2026, 12, day),
        )

    rows = await get(api, auth, "/payments/upcoming")

    assert [r["name"] for r in rows] == ["A", "B"]
    assert rows[0] == {
        "subscription_id": rows[0]["subscription_id"],
        "name": "A",
        "category": None,
        "date": "2026-12-21",
        "amount": "15.99",
        "label": "actual",
        "estimated": True,
    }


async def test_upcoming_window_can_be_widened(api, auth, frozen_now, make_sub, user_id):
    await make_sub(user_id, next_expected_date=date(2026, 12, 1))

    rows = await get(api, auth, "/payments/upcoming?days=90")

    assert [r["date"] for r in rows] == ["2026-12-01", "2027-01-01", "2027-02-01"]
    for bad in (0, 366):
        r = await api.get(f"/payments/upcoming?days={bad}", headers=auth)
        assert r.status_code == 422


async def test_upcoming_repeats_weekly_and_sorts_by_date(
    api, auth, frozen_now, make_sub, user_id
):
    await make_sub(
        user_id,
        name="Box",
        frequency=Frequency.WEEKLY,
        next_expected_date=date(2026, 11, 22),
        **MANUAL,
    )
    await make_sub(user_id, next_expected_date=date(2026, 11, 25))

    rows = await get(api, auth, "/payments/upcoming")

    assert [(r["date"], r["label"]) for r in rows] == [
        ("2026-11-22", "manual"),
        ("2026-11-25", "actual"),
        ("2026-11-29", "manual"),
        ("2026-12-06", "manual"),
        ("2026-12-13", "manual"),
        ("2026-12-20", "manual"),
    ]


async def test_upcoming_rolls_a_passed_date_forward_without_drifting(
    api, auth, frozen_now, make_sub, user_id
):
    # Saved for 31 August. Stepping from the previous result would give 30 November
    # then 30 December, stepping from the saved date keeps the 31st.
    sub = await make_sub(user_id, next_expected_date=date(2026, 8, 31), **MANUAL)

    rows = await get(api, auth, "/payments/upcoming")

    assert [r["date"] for r in rows] == ["2026-11-30"]
    assert rows[0]["subscription_id"] == str(sub.id)


async def test_upcoming_leaves_out_likely_stopped_and_other_users(
    api, auth, frozen_now, make_sub, user_id, other_user_id
):
    soon = {"next_expected_date": date(2026, 12, 1)}
    await make_sub(user_id, merchant_key="likely", **LIKELY, **soon)
    await make_sub(user_id, merchant_key="stopped", is_active=False, **soon)
    await make_sub(other_user_id, **soon)
    await make_sub(user_id, name="Mine", amount=Decimal("5.00"), **soon)

    rows = await get(api, auth, "/payments/upcoming")

    assert [r["name"] for r in rows] == ["Mine"]
