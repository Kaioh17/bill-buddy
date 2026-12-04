import asyncio
from contextlib import asynccontextmanager, suppress

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.auth.session import SESSION_HEADER
from app.core.config import get_settings
from app.core.exception import register_exception_handlers
from app.core.logging import log_requests, setup_logging
from app.core.plaid import get_plaid
from app.core.scheduler import run_periodic, sync_due_accounts
from app.models import (  # noqa: F401  (registers tables on Base.metadata)
    assumed_entries,
    catalog_entries,
    linked_accounts,
    matched_payments,
    merchnant_links,
    reminders,
    subscriptions,
    transactions,
    users,
)
from app.routers import (
    accounts,
    assumed,
    auth,
    catalog,
    dashboard,
    health,
    payments,
    plaid,
    reconciliation,
)
from app.routers import subscriptions as subscriptions_router
from db.database import SessionLocal

SYNC_CHECK_INTERVAL = 15 * 60


def create_app(*, enable_scheduler: bool = True) -> FastAPI:
    settings = get_settings()
    setup_logging(settings.app_env, settings.effective_log_level)

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        if not enable_scheduler:
            yield
            return

        async def sync_job():
            await sync_due_accounts(SessionLocal, get_plaid())

        task = asyncio.create_task(run_periodic(sync_job, SYNC_CHECK_INTERVAL))

        try:
            yield
        finally:
            task.cancel()
            with suppress(asyncio.CancelledError):
                await task

    app = FastAPI(title="Bill Buddy API", lifespan=lifespan)
    register_exception_handlers(app)
    app.include_router(health.router)
    app.include_router(auth.router)
    app.include_router(plaid.router)
    app.include_router(accounts.router)
    app.include_router(subscriptions_router.router)
    app.include_router(catalog.router)
    app.include_router(assumed.router)
    app.include_router(reconciliation.router)
    app.include_router(dashboard.router)
    app.include_router(payments.router)

    # Rate limiting on login and signup is intentionally not here yet.
    # It is out of scope for the school project, add it before any real deployment.
    app.middleware("http")(log_requests)
    # Added last so it is outermost and CORS headers also cover error responses.
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type"],
        expose_headers=[SESSION_HEADER],  # lets browser JS read the renewed token
    )
    return app


app = create_app()
