"""Schemas for /payments. Money is a Decimal, sent as a string."""

import uuid
from datetime import date
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel

# A `YYYY-MM` query value, years 1900 to 2099.
MONTH_PATTERN = r"^(19|20)\d{2}-(0[1-9]|1[0-2])$"


class PastPaymentOut(BaseModel):
    """A confirmed bank payment (FR 5a i)."""

    transaction_id: str
    subscription_id: uuid.UUID
    name: str
    category: str | None
    date: date
    amount: Decimal


class UpcomingPaymentOut(BaseModel):
    """A projected payment, never a confirmed bill (FR 5a ii)."""

    subscription_id: uuid.UUID
    name: str
    category: str | None
    date: date
    amount: Decimal
    label: Literal["actual", "manual"]
    estimated: Literal[True] = True
