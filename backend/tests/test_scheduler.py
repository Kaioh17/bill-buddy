import asyncio
from datetime import timedelta
from unittest.mock import AsyncMock

import pytest

from app.core.scheduler import (
    due_account_ids,
    run_periodic,
    sync_due_accounts,
)
from app.main import create_app
from app.models.linked_accounts import LinkedAccount, LinkStatus
from tests.fakes import as_utc, page

pytestmark = pytest.mark.anyio


@pytest.mark.parametrize(
    "status, offset_minutes, expected",
    [
        (LinkStatus.ACTIVE, -15, True),
        (LinkStatus.ACTIVE, 0, True),
        (LinkStatus.ACTIVE, 15, False),
        (LinkStatus.NEEDS, -15, False),
        (LinkStatus.DISCONNECTED, -15, False),
    ],
)
async def test_due_accounts(
    session,
    make_account,
    user_id,
    frozen_now,
    status,
    offset_minutes,
    expected,
):
    account = await make_account(
        user_id,
        status=status,
        next_sync=frozen_now + timedelta(minutes=offset_minutes),
    )

    ids = await due_account_ids(session)

    assert (account.id in ids) is expected


async def test_sync_due_account(
    sessions, fake_plaid, make_account, user_id, frozen_now, fetch
):
    account = await make_account(
        user_id,
        next_sync=frozen_now - timedelta(minutes=15),
    )

    fake_plaid.pages = [page()]

    await sync_due_accounts(sessions, fake_plaid)

    updated = await fetch(LinkedAccount, account.id)

    assert len(fake_plaid.sync_calls) == 1
    assert as_utc(updated.last_sync_at) == frozen_now
    assert as_utc(updated.next_sync) == (frozen_now + timedelta(hours=24))


async def test_skip_future_account(
    sessions, fake_plaid, make_account, user_id, frozen_now
):
    await make_account(
        user_id,
        next_sync=frozen_now + timedelta(minutes=15),
    )

    await sync_due_accounts(sessions, fake_plaid)

    assert fake_plaid.sync_calls == []


async def test_skip_unscheduled_account(
    sessions, fake_plaid, make_account, user_id, frozen_now
):
    await make_account(user_id, next_sync=None)

    await sync_due_accounts(sessions, fake_plaid)

    assert fake_plaid.sync_calls == []


async def test_locked_account_does_not_stop_other_accounts(
    sessions, fake_plaid, make_account, user_id, frozen_now, fetch
):
    await make_account(
        user_id,
        next_sync=frozen_now,
        sync_locked_at=frozen_now,
    )

    available = await make_account(
        user_id,
        plaid_item_id="item-2",
        next_sync=frozen_now,
    )

    await sync_due_accounts(sessions, fake_plaid)

    updated = await fetch(LinkedAccount, available.id)

    assert len(fake_plaid.sync_calls) == 1
    assert as_utc(updated.last_sync_at) == frozen_now


async def test_periodic_job_runs_and_waits(monkeypatch):
    job = AsyncMock()
    sleep = AsyncMock(side_effect=asyncio.CancelledError())

    monkeypatch.setattr(asyncio, "sleep", sleep)

    with pytest.raises(asyncio.CancelledError):
        await run_periodic(job, 900)

    job.assert_awaited_once()
    sleep.assert_awaited_once_with(900)


async def test_periodic_job_recovers_from_failure(monkeypatch):
    job = AsyncMock(side_effect=[RuntimeError("test failure"), None])
    sleep = AsyncMock(side_effect=[None, asyncio.CancelledError()])

    monkeypatch.setattr(asyncio, "sleep", sleep)

    with pytest.raises(asyncio.CancelledError):
        await run_periodic(job, 900)

    assert job.await_count == 2
    assert sleep.await_count == 2


async def test_scheduler_lifespan(monkeypatch):
    started = asyncio.Event()
    stopped = asyncio.Event()

    async def fake_periodic(job, interval_seconds):
        assert interval_seconds == 900
        started.set()

        try:
            await asyncio.Event().wait()
        finally:
            stopped.set()

    monkeypatch.setattr("app.main.run_periodic", fake_periodic)

    app = create_app(enable_scheduler=True)

    async with app.router.lifespan_context(app):
        await asyncio.wait_for(started.wait(), timeout=1)
        assert not stopped.is_set()

    assert stopped.is_set()


async def test_scheduler_can_be_disabled(monkeypatch):
    periodic = AsyncMock()

    monkeypatch.setattr("app.main.run_periodic", periodic)

    app = create_app(enable_scheduler=False)

    async with app.router.lifespan_context(app):
        await asyncio.sleep(0)

    periodic.assert_not_called()


async def test_skip_account_synced_after_selection(
    sessions,
    fake_plaid,
    make_account,
    user_id,
    frozen_now,
    monkeypatch,
):
    account = await make_account(
        user_id,
        next_sync=frozen_now + timedelta(hours=24),
    )

    monkeypatch.setattr(
        "app.core.scheduler.due_account_ids",
        AsyncMock(return_value=[account.id]),
    )

    await sync_due_accounts(sessions, fake_plaid)

    assert fake_plaid.sync_calls == []
