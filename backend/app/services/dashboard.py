"""getDashboard (FR 5b): monthly bars, totals and the yearly projection."""

import uuid
from collections import defaultdict
from datetime import date
from decimal import ROUND_HALF_UP, Decimal

from sqlalchemy import extract, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exception import InvalidFieldError
from app.models.matched_payments import MatchedPayment
from app.models.subscriptions import Frequency, Subscription, SubscriptionSource
from app.schema.dashboard import CategoryOut, DashboardOut, MonthOut
from app.services.detection import add_interval
from app.services.payments import confirmed_payments
from app.services.subscriptions import active_recurring

MAX_MONTHS = 24  # 12 are stored, this only stops a huge response


def monthly_cost(s: Subscription) -> Decimal:
    """Unrounded, so totals are rounded once."""
    if s.frequency == Frequency.WEEKLY:
        return s.amount * 52 / 12
    if s.frequency == Frequency.YEARLY:
        return s.amount / 12
    return s.amount


def _cents(value: Decimal | int) -> Decimal:
    return Decimal(value).quantize(Decimal("0.01"), ROUND_HALF_UP)


def _months(start: str, end: str) -> list[date]:
    """The first day of each month from `start` to `end`, both included."""
    first, last = (date.fromisoformat(f"{m}-01") for m in (start, end))
    count = (last.year - first.year) * 12 + last.month - first.month + 1
    if count < 1:
        raise InvalidFieldError("to", "The end month is before the start month")
    if count > MAX_MONTHS:
        raise InvalidFieldError("from", f"Choose at most {MAX_MONTHS} months")
    return [add_interval(first, Frequency.MONTHLY, i) for i in range(count)]


async def get_dashboard(
    db: AsyncSession, user_id: uuid.UUID, start: str, end: str
) -> DashboardOut:
    months = _months(start, end)
    year, month = (
        extract("year", MatchedPayment.date),
        extract("month", MatchedPayment.date),
    )
    sums = await db.execute(
        confirmed_payments(user_id, year, month, func.sum(MatchedPayment.amount))
        .where(
            MatchedPayment.date >= months[0],
            MatchedPayment.date < add_interval(months[-1], Frequency.MONTHLY),
        )
        .group_by(year, month)
    )
    confirmed = {(int(y), int(m)): total for y, m, total in sums}

    items = await active_recurring(db, user_id)
    # The Design Report counts today's manual entries in every month of the chart.
    manual = sum(
        monthly_cost(s) for s in items if s.source == SubscriptionSource.MANUAL
    )
    categories: dict[str | None, Decimal] = defaultdict(Decimal)
    for s in items:
        categories[s.category] += monthly_cost(s)

    return DashboardOut(
        months=[
            MonthOut(
                month=f"{m:%Y-%m}",
                confirmed=_cents(confirmed.get((m.year, m.month), 0)),
                manual=_cents(manual),
            )
            for m in months
        ],
        total_monthly_spend=_cents(sum(monthly_cost(s) for s in items)),
        yearly_by_category=[
            CategoryOut(category=name, amount=_cents(cost * 12))
            for name, cost in sorted(categories.items(), key=lambda c: -c[1])
        ],
        active_count=len(items),
    )
