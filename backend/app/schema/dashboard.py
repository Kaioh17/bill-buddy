"""Response schema for /dashboard (FR 5b). Money is a Decimal, sent as a string."""

from decimal import Decimal

from pydantic import BaseModel


class MonthOut(BaseModel):
    month: str  # YYYY-MM
    confirmed: Decimal  # bank payments
    manual: Decimal  # its own segment (FR 4b)


class CategoryOut(BaseModel):
    category: str | None
    amount: Decimal  # projected for a year


class DashboardOut(BaseModel):
    months: list[MonthOut]
    total_monthly_spend: Decimal
    yearly_by_category: list[CategoryOut]
    active_count: int
