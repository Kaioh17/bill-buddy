"""Background scheduling for account synchronization."""

import asyncio
import logging
import uuid
from collections.abc import Awaitable, Callable
from datetime import UTC

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.core import clock
from app.core.exception import (
    ReconnectRequiredError,
    SyncFailedError,
    SyncInProgressError,
)
from app.core.plaid import PlaidClient
from app.models.linked_accounts import LinkedAccount, LinkStatus
from app.services.importer import import_account

logger = logging.getLogger(__name__)


async def due_account_ids(session: AsyncSession) -> list[uuid.UUID]:
    stmt = select(LinkedAccount.id).where(
        LinkedAccount.status == LinkStatus.ACTIVE,
        LinkedAccount.next_sync.is_not(None),
        LinkedAccount.next_sync <= clock.now(),
    )

    result = await session.execute(stmt)
    return list(result.scalars().all())


async def sync_due_accounts(
    sessions: async_sessionmaker[AsyncSession],
    plaid: PlaidClient,
) -> None:
    async with sessions() as session:
        account_ids = await due_account_ids(session)

    for account_id in account_ids:
        async with sessions() as session:
            try:
                account = await session.get(LinkedAccount, account_id)

                if account is None:
                    continue

                if account.status != LinkStatus.ACTIVE:
                    continue

                if account.next_sync is None:
                    continue

                next_sync = account.next_sync

                if next_sync.tzinfo is None:
                    next_sync = next_sync.replace(tzinfo=UTC)

                if next_sync > clock.now():
                    continue

                await import_account(session, plaid, account)

            except SyncInProgressError:
                logger.info(
                    "scheduled_sync_skipped",
                    extra={"account_id": str(account_id)},
                )

            except (SyncFailedError, ReconnectRequiredError):
                logger.warning(
                    "scheduled_sync_failed",
                    extra={"account_id": str(account_id)},
                )

            except Exception:
                await session.rollback()
                logger.exception(
                    "scheduled_sync_error",
                    extra={"account_id": str(account_id)},
                )


async def run_periodic(
    job: Callable[[], Awaitable[None]],
    interval_seconds: float,
) -> None:
    """Run a background job nonstop until cancelled."""
    while True:
        try:
            await job()
        except asyncio.CancelledError:
            raise
        except Exception:
            logger.exception("periodic_job_failed")

        await asyncio.sleep(interval_seconds)
