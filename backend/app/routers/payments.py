from typing import Annotated

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth.oauth2 import UserId
from app.schema.general import ApiResponse, list_response
from app.schema.payments import MONTH_PATTERN, PastPaymentOut, UpcomingPaymentOut
from app.services import payments as service
from db.database import get_db

router = APIRouter(prefix="/payments", tags=["payments"])

DB = Annotated[AsyncSession, Depends(get_db)]


@router.get("/past")
async def past(
    user_id: UserId,
    db: DB,
    sort: str = "date",
    direction: str = "desc",
    month: Annotated[str | None, Query(pattern=MONTH_PATTERN)] = None,
) -> ApiResponse[list[PastPaymentOut]]:
    return list_response(
        await service.past_payments(db, user_id, sort, direction, month)
    )


@router.get("/upcoming")
async def upcoming(
    user_id: UserId,
    db: DB,
    days: Annotated[int, Query(ge=1, le=365)] = service.UPCOMING_DAYS,
) -> ApiResponse[list[UpcomingPaymentOut]]:
    return list_response(await service.upcoming_payments(db, user_id, days))
