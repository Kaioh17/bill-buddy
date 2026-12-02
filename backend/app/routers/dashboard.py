from typing import Annotated

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth.oauth2 import UserId
from app.schema.dashboard import DashboardOut
from app.schema.general import ApiResponse
from app.schema.payments import MONTH_PATTERN
from app.services import dashboard as service
from db.database import get_db

router = APIRouter(prefix="/dashboard", tags=["dashboard"])

DB = Annotated[AsyncSession, Depends(get_db)]
Month = Annotated[str, Query(pattern=MONTH_PATTERN)]


@router.get("")
async def dashboard(
    user_id: UserId,
    db: DB,
    start: Annotated[Month, Query(alias="from")],
    end: Annotated[Month, Query(alias="to")],
) -> ApiResponse[DashboardOut]:
    return ApiResponse(data=await service.get_dashboard(db, user_id, start, end))
