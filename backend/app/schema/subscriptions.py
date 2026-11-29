"""Schemas for /subscriptions. Money is a Decimal, sent as a string."""

import uuid
from datetime import date
from decimal import Decimal, InvalidOperation
from typing import Any, Literal

from pydantic import BaseModel, field_validator

from app.models.subscriptions import Frequency, SubscriptionKind
from app.schema.general import ORMModel


class SubscriptionOut(ORMModel):
    id: uuid.UUID
    name: str
    label: Literal["actual", "likely", "manual"]
    frequency: Frequency
    kind: SubscriptionKind
    category: str | None
    service_type: str | None
    amount: Decimal
    last_payment_date: date | None
    next_expected_date: date
    likely_reasons: list[str]  # why it is only likely, empty otherwise
    on_assumed_list: bool
    similar_to: list[
        str
    ]  # names of other active subscriptions of the same service type


MAX_AMOUNT = Decimal("9999999.99")  # the column is Numeric(12, 2), this keeps it clear
_CENTS = Decimal("0.01")


class ManualSubscriptionIn(BaseModel):
    """FR 4a. Messages follow validateManualSubscription in the Design Report (TC-12).
    The "not before today" rule needs the clock, so it lives in the service."""

    name: str
    amount: Decimal
    frequency: Frequency
    next_expected_date: date

    @field_validator("name")
    @classmethod
    def _name(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("Name is required")
        if len(v) > 100:
            raise ValueError("Name must be 100 characters or fewer")
        return v

    @field_validator("amount", mode="before")
    @classmethod
    def _amount(cls, v: Any) -> Decimal:
        try:
            d = Decimal(str(v).strip())
        except InvalidOperation:
            raise ValueError("Amount must be a number") from None
        if not d.is_finite():
            raise ValueError("Amount must be a number")
        if d <= 0:
            raise ValueError("Amount must be greater than 0")
        if d > MAX_AMOUNT:
            raise ValueError("Amount is too large")
        if d != d.quantize(_CENTS):
            raise ValueError("Amount can have at most 2 decimals")
        return d.quantize(_CENTS)

    @field_validator("frequency", mode="before")
    @classmethod
    def _frequency(cls, v: Any) -> Frequency:
        try:
            return Frequency(v)
        except ValueError:
            raise ValueError("Choose a billing frequency") from None

    @field_validator("next_expected_date", mode="before")
    @classmethod
    def _date(cls, v: Any) -> date:
        # Strings only: pydantic would also read an int as a unix timestamp.
        try:
            if isinstance(v, str):
                return date.fromisoformat(v)
        except ValueError:
            pass
        raise ValueError("Enter a valid next payment date")
