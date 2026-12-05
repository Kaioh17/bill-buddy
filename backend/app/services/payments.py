"""Past and upcoming payments (FR 5a), scoped to the user."""

import uuid
from datetime import date, timedelta

from sqlalchemy import Select, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core import clock
from app.models.matched_payments import MatchedPayment
from app.models.subscriptions import (
    Frequency,
    Subscription,
    SubscriptionSource,
    SubscriptionStatus,
)
from app.models.transactions import Transaction
from app.schema.payments import PastPaymentOut, UpcomingPaymentOut
from app.services.detection import add_interval
from app.services.importer import twelve_months_ago
from app.services.subscriptions import active_recurring

UPCOMING_DAYS = 30  # the default window (FR 5a ii)


def confirmed_payments(user_id: uuid.UUID, *columns) -> Select:
    """Bank payments of ACTUAL subscriptions. A payment whose transaction is gone
    (removed by Plaid, or deleted with a disconnected account) is left out."""
    return (
        select(*columns)
        .select_from(MatchedPayment)
        .join(Subscription, Subscription.id == MatchedPayment.subscription_id)
        .join(Transaction, Transaction.transaction_id == MatchedPayment.transaction_id)
        .where(
            MatchedPayment.user_id == user_id,
            Subscription.status == SubscriptionStatus.ACTUAL,
        )
    )


async def past_payments(
    db: AsyncSession,
    user_id: uuid.UUID,
    sort: str = "date",
    direction: str = "desc",
    month: str | None = None,
) -> list[PastPaymentOut]:
    """The last 12 months, or one `YYYY-MM` inside them. An unknown sort means date."""
    column = MatchedPayment.amount if sort == "amount" else MatchedPayment.date
    stmt = confirmed_payments(
        user_id,
        MatchedPayment.transaction_id,
        MatchedPayment.subscription_id,
        Subscription.name,
        Subscription.category,
        MatchedPayment.date,
        MatchedPayment.amount,
    ).where(MatchedPayment.date >= twelve_months_ago(clock.now().date()))
    if month:
        first = date.fromisoformat(f"{month}-01")
        stmt = stmt.where(
            MatchedPayment.date >= first,
            MatchedPayment.date < add_interval(first, Frequency.MONTHLY),
        )
    stmt = stmt.order_by(
        column.asc() if direction == "asc" else column.desc(),
        MatchedPayment.date.desc(),
        Subscription.name,
    )
    return [PastPaymentOut(**row._mapping) for row in await db.execute(stmt)]


async def upcoming_payments(
    db: AsyncSession, user_id: uuid.UUID, days: int = UPCOMING_DAYS
) -> list[UpcomingPaymentOut]:
    """Every expected payment from today to day `days`, inclusive, soonest first. A
    saved date that has passed is rolled forward here, the stored row is not changed."""
    # ponytail: today is the UTC date, there is no per-user time zone yet.
    today = clock.now().date()
    end = today + timedelta(days=days)
    out = []
    for s in await active_recurring(db, user_id):
        # Always counted from the saved date, so a 31st does not drift to the 28th.
        # ponytail: one step per period since that date, fine unless it is decades old.
        count, day = 0, s.next_expected_date
        while day <= end:
            if day >= today:
                out.append(
                    UpcomingPaymentOut(
                        subscription_id=s.id,
                        name=s.name,
                        category=s.category,
                        date=day,
                        amount=s.amount,
                        label="manual"
                        if s.source == SubscriptionSource.MANUAL
                        else "actual",
                    )
                )
            count += 1
            day = add_interval(s.next_expected_date, s.frequency, count)
    return sorted(out, key=lambda p: (p.date, p.name))
