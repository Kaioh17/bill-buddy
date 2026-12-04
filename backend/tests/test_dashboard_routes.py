"""/dashboard (FR 5b, TC-11 totals, TC-15). Today is frozen at 2026-11-22."""

from datetime import date
from decimal import Decimal

import pytest

from app.models.subscriptions import Frequency, SubscriptionSource, SubscriptionStatus

pytestmark = pytest.mark.anyio

MANUAL = {"source": SubscriptionSource.MANUAL, "merchant_key": None, "status": None}


async def dashboard(api, auth, start="2026-09", end="2026-11") -> dict:
    r = await api.get(f"/dashboard?from={start}&to={end}", headers=auth)
    assert r.status_code == 200, r.text
    return r.json()["data"]


async def test_route_needs_a_session(api):
    assert (await api.get("/dashboard?from=2026-09&to=2026-11")).status_code == 401


async def test_a_new_user_sees_zeros(api, auth, frozen_now):
    zero = {"confirmed": "0.00", "manual": "0.00"}
    assert await dashboard(api, auth) == {
        "months": [{"month": f"2026-{m}", **zero} for m in ("09", "10", "11")],
        "total_monthly_spend": "0.00",
        "yearly_by_category": [],
        "active_count": 0,
    }


async def test_months_cross_a_year_end(api, auth, frozen_now):
    data = await dashboard(api, auth, "2025-12", "2026-01")
    assert [m["month"] for m in data["months"]] == ["2025-12", "2026-01"]


async def test_confirmed_is_the_bank_payments_of_each_month(
    api, auth, frozen_now, make_account, make_sub, add_payment, user_id, other_user_id
):
    account = await make_account(user_id)
    other = await make_account(other_user_id, plaid_item_id="item-2")
    sub = await make_sub(user_id)
    likely = await make_sub(
        user_id, merchant_key="likely", status=SubscriptionStatus.LIKELY
    )
    await add_payment(account, sub, date(2026, 8, 31), "100.00")  # before the period
    await add_payment(account, sub, date(2026, 9, 1), "10.10")
    await add_payment(account, sub, date(2026, 9, 30), "20.20")
    await add_payment(account, sub, date(2026, 11, 5), "15.99")
    await add_payment(account, likely, date(2026, 10, 5), "50.00")
    await add_payment(other, await make_sub(other_user_id), date(2026, 10, 6))

    data = await dashboard(api, auth)

    assert [m["confirmed"] for m in data["months"]] == ["30.30", "0.00", "15.99"]


async def test_totals_use_the_monthly_cost_of_each_frequency(
    api, auth, frozen_now, make_sub, user_id, other_user_id
):
    await make_sub(user_id, amount=Decimal("15.99"), category="Entertainment")
    await make_sub(
        user_id,
        merchant_key="prime",
        amount=Decimal("120.00"),
        frequency=Frequency.YEARLY,
        category="Entertainment",
    )
    await make_sub(
        user_id, amount=Decimal("10.00"), frequency=Frequency.WEEKLY, **MANUAL
    )
    # None of these count.
    await make_sub(user_id, merchant_key="l", status=SubscriptionStatus.LIKELY)
    await make_sub(user_id, merchant_key="old", is_active=False)
    await make_sub(other_user_id)

    data = await dashboard(api, auth)

    assert data["active_count"] == 3
    assert data["total_monthly_spend"] == "69.32"  # 15.99 + 10 + 43.333...
    assert data["yearly_by_category"] == [
        {"category": None, "amount": "520.00"},  # 10 x 52
        {"category": "Entertainment", "amount": "311.88"},  # 15.99 x 12 + 120
    ]
    # Manual entries are their own segment in every month (FR 4b).
    assert {m["manual"] for m in data["months"]} == {"43.33"}
    assert {m["confirmed"] for m in data["months"]} == {"0.00"}


@pytest.mark.parametrize(
    ("query", "field"),
    [
        ("to=2026-11", "from"),
        ("from=2026-11", "to"),
        ("from=2026-9&to=2026-11", "from"),
        ("from=2026-09&to=2026-13", "to"),
        ("from=2026-11&to=2026-09", "to"),  # backwards
        ("from=2020-01&to=2026-11", "from"),  # longer than the app keeps
    ],
)
async def test_a_bad_period_is_rejected(api, auth, query, field):
    r = await api.get(f"/dashboard?{query}", headers=auth)
    assert r.status_code == 422
    assert r.json()["error"]["details"][0]["field"] == field
