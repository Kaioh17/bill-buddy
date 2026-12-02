"""Subscriptions list, confirm and dismiss of LIKELY detections, scoped to the user."""

import logging
import uuid
from collections import defaultdict
from datetime import date

from sqlalchemy import delete, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core import clock
from app.core.exception import InvalidFieldError, NotFoundError, NotLikelyError
from app.models.matched_payments import MatchedPayment
from app.models.subscriptions import (
    DismissedSubscription,
    Subscription,
    SubscriptionSource,
    SubscriptionStatus,
)
from app.schema.subscriptions import ManualSubscriptionIn, SubscriptionOut
from app.services.catalog import assumed_ids

logger = logging.getLogger(__name__)


async def active_recurring(db: AsyncSession, user_id: uuid.UUID) -> list[Subscription]:
    """What counts in totals and upcoming payments: active ACTUAL and manual items.
    LIKELY ones are left out until the user confirms them."""
    return list(
        await db.scalars(
            select(Subscription).where(
                Subscription.user_id == user_id,
                Subscription.is_active.is_(True),
                or_(
                    Subscription.source == SubscriptionSource.MANUAL,
                    Subscription.status == SubscriptionStatus.ACTUAL,
                ),
            )
        )
    )


async def list_subscriptions(
    db: AsyncSession, user_id: uuid.UUID
) -> list[SubscriptionOut]:
    """Active items, LIKELY ones included, soonest payment first."""
    rows = list(
        await db.scalars(
            select(Subscription)
            .where(Subscription.user_id == user_id, Subscription.is_active.is_(True))
            .order_by(Subscription.next_expected_date, Subscription.name)
        )
    )
    assumed = await assumed_ids(db, user_id)

    # FR 2c: two or more ACTUAL subscriptions of one specific service type.
    groups: dict[str, list[str]] = defaultdict(list)
    for s in rows:
        if s.status == SubscriptionStatus.ACTUAL and s.service_type:
            groups[s.service_type].append(s.name)

    def similar(s: Subscription) -> list[str]:
        if s.status != SubscriptionStatus.ACTUAL or not s.service_type:
            return []
        return (
            [n for n in groups[s.service_type] if n != s.name]
            if len(groups[s.service_type]) > 1
            else []
        )

    return [
        SubscriptionOut(
            **{c: getattr(s, c) for c in _COPIED},
            label=_label(s),
            on_assumed_list=s.catalog_entry_id in assumed,
            similar_to=similar(s),
        )
        for s in rows
    ]


_COPIED = (
    "id", "name", "frequency", "kind", "category", "service_type", "amount",
    "last_payment_date", "next_expected_date", "likely_reasons",
)  # fmt: skip


def _label(s: Subscription) -> str:
    if s.source == SubscriptionSource.MANUAL:
        return "manual"
    return s.status.value.lower()


async def _get_likely(
    db: AsyncSession, user_id: uuid.UUID, sub_id: uuid.UUID
) -> Subscription:
    """Someone else's, a manual one and a missing one are all the same 404."""
    sub = await db.scalar(
        select(Subscription).where(
            Subscription.id == sub_id,
            Subscription.user_id == user_id,
            Subscription.source == SubscriptionSource.DETECTED,
        )
    )
    if sub is None:
        raise NotFoundError("Subscription not found")
    if sub.status != SubscriptionStatus.LIKELY:
        raise NotLikelyError()
    return sub


async def confirm(db: AsyncSession, user_id: uuid.UUID, sub_id: uuid.UUID) -> None:
    sub = await _get_likely(db, user_id, sub_id)
    sub.status = SubscriptionStatus.ACTUAL
    sub.likely_reasons = []
    await db.commit()


async def dismiss(db: AsyncSession, user_id: uuid.UUID, sub_id: uuid.UUID) -> None:
    """Delete it and remember the rejection so detection never suggests it again."""
    sub = await _get_likely(db, user_id, sub_id)
    db.add(
        DismissedSubscription(
            user_id=user_id, merchant_key=sub.merchant_key, frequency=sub.frequency
        )
    )
    # Explicit, so it also works where the database does not enforce the cascade.
    await db.execute(
        delete(MatchedPayment).where(MatchedPayment.subscription_id == sub.id)
    )
    await db.delete(sub)
    await db.commit()


# ---- manual subscriptions (FR 4a). The sync never reads or writes these rows. ----


def _check_date(next_date: date) -> None:
    # ponytail: today is the UTC date, there is no per-user time zone yet. Someone far
    # behind UTC late in the evening may be told today is already past.
    if next_date < clock.now().date():
        raise InvalidFieldError("next_expected_date", "Enter a valid next payment date")


def _manual_out(s: Subscription) -> SubscriptionOut:
    # Only ACTUAL detections are compared or matched, so both are empty here.
    return SubscriptionOut(
        **{c: getattr(s, c) for c in _COPIED},
        label="manual",
        on_assumed_list=False,
        similar_to=[],
    )


async def _get_manual(
    db: AsyncSession, user_id: uuid.UUID, sub_id: uuid.UUID
) -> Subscription:
    """Someone else's, a detected one and a missing one are all the same 404."""
    sub = await db.scalar(
        select(Subscription).where(
            Subscription.id == sub_id,
            Subscription.user_id == user_id,
            Subscription.source == SubscriptionSource.MANUAL,
        )
    )
    if sub is None:
        raise NotFoundError("Subscription not found")
    return sub


async def add_manual(
    db: AsyncSession, user_id: uuid.UUID, data: ManualSubscriptionIn
) -> SubscriptionOut:
    _check_date(data.next_expected_date)
    sub = Subscription(
        user_id=user_id,
        source=SubscriptionSource.MANUAL,
        name=data.name,
        amount=data.amount,
        frequency=data.frequency,
        next_expected_date=data.next_expected_date,
    )
    db.add(sub)
    await db.commit()
    await db.refresh(sub)  # picks up the server defaults (kind, created_at)
    logger.info(
        "manual_subscription_added",
        extra={"user_id": str(user_id), "subscription_id": str(sub.id)},
    )
    return _manual_out(sub)


async def edit_manual(
    db: AsyncSession,
    user_id: uuid.UUID,
    sub_id: uuid.UUID,
    data: ManualSubscriptionIn,
) -> SubscriptionOut:
    sub = await _get_manual(db, user_id, sub_id)
    # An unchanged date may have passed since it was saved. Only a new date is checked,
    # so fixing the amount of an old entry does not force the user to invent a date.
    if data.next_expected_date != sub.next_expected_date:
        _check_date(data.next_expected_date)
    sub.name = data.name
    sub.amount = data.amount
    sub.frequency = data.frequency
    sub.next_expected_date = data.next_expected_date
    await db.commit()
    logger.info(
        "manual_subscription_edited",
        extra={"user_id": str(user_id), "subscription_id": str(sub.id)},
    )
    return _manual_out(sub)


async def delete_manual(
    db: AsyncSession, user_id: uuid.UUID, sub_id: uuid.UUID
) -> None:
    sub = await _get_manual(db, user_id, sub_id)
    # Reminders go with it through the database cascade.
    await db.delete(sub)
    await db.commit()
    logger.info(
        "manual_subscription_deleted",
        extra={"user_id": str(user_id), "subscription_id": str(sub_id)},
    )
