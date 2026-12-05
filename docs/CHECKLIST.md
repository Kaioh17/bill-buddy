# Bill Buddy - Build Checklist

Source: Analysis Report, Design Report, Test Plan (docs/).
FR = functional requirement, NFR = non-functional requirement, TC = test case.

## Backend and logic

### Foundation
- [x] FastAPI app, health route, uv/ruff/pytest setup
- [x] Async SQLAlchemy engine and session (`db/database.py`)
- [x] Models for all 9 tables plus enums (`app/models/`)
- [x] Register `matched_payments` in `app/main.py` model imports
- [ ] Rename `merchnant_links.py` typo
- [ ] Add migrations (Alembic is not installed yet)
- [ ] Add notification preference storage on users (design says users hold it, model has none)
- [x] Config module: Plaid keys, encryption key, session timeout (15 min), detection thresholds (gap ranges, amount change, date drift)
  - Detection thresholds are constants at the top of `app/services/detection.py` (`RULES`, `AMOUNT_TOLERANCE`), not environment settings.
- [x] Seed script for `catalog_entries` (about 20 services, a few sharing a service_type)
  - `db/seed_catalog.py`, 22 services, safe to re-run, also run by `db.init_db`. Plaid merchant entity IDs are empty until real ones are known.
- [x] Test database and a way to fake "today" (needed for 59/60/61 and day 30/31 tests)

### Auth and security (NFR 1)
- [x] Register and login with bcrypt or argon2 password hashing
- [x] Session token on every request, 15 min inactivity expiry (TC-16)
- [x] `current_user` dependency, every query filtered by the session user ID, never a request ID (TC-17)
- [x] Encrypt Plaid access token before saving
- [x] Verify signature on every Plaid webhook
- [ ] HTTPS only, secrets from env or secret store

### Plaid integration (FR 1)
- [x] One Plaid module that wraps all calls, API version pinned in config
- [x] Create link token (transactions product, 24 months requested)
- [x] Exchange public token, save linked account with encrypted token (FR 1a, TC-01)
- [ ] Handle cancelled link: nothing saved, clear message (TC-04)
  - Backend saves nothing until `/plaid/exchange` is called. The message is a frontend task.
- [x] `importAccount`: fetch changes by cursor, one DB transaction, skip pending and older than 12 months, skip duplicates by `transaction_id`, apply modified and removed, save cursor last (FR 1b, TC-02, TC-18)
- [x] Rollback on error, keep old data and old cursor (TC-19)
- [ ] Retry temporary errors 3 times (15 min, 1 hr, 4 hr) via `next_sync`, then notify user and retry in 24 hr
  - Backoff and 24 hr retry are done, the user notice waits for in-app notifications.
- [ ] Do not retry permanent errors (expired login): set `needs_reauth`, ask user to reconnect
  - `needs_reauth` is set and sync is refused. The reconnect flow (Plaid update mode) is not built yet.
- [x] Per-account lock so two imports never run at once
- [x] Scheduled sync: asyncio scheduler checks every 15 minutes for active accounts where `next_sync` is due (FR 1c).
  - Automatically starts and stops with the FastAPI application.
  - Reuses the existing importer, retry logic, and synchronization locks.
  - Revalidates account eligibility before importing.
  - Tested with 14 automated scheduler tests.
- [x] "Sync now" endpoint, returns last sync time (TC-03)
- [x] Webhook endpoint that triggers an import
- [x] Disconnect account: revoke token, delete that account's transactions on request (NFR 2)

### Subscription detection (FR 2)
- [x] `detectSubscriptions` after each import for WEEKLY and MONTHLY (3 charges minimum, TC-05, TC-06)
- [ ] Yearly detection as a one-time background job per account, 2 charges gives LIKELY, resumable via `yearly_check_status`
  - The scoring is done and `detect_subscriptions` accepts `YEARLY`.
  - The job is not built: it must pull 24 months from Plaid, and the importer stores only 12.
- [x] `scoreSeries`: ACTUAL, LIKELY (one unmet rule, with `likely_reasons`), or none
- [x] Only eligible charges: money out, not pending, not an excluded category
  - Excluded Plaid categories: `TRANSFER_IN`, `TRANSFER_OUT`, `INCOME`, `BANK_FEES`.
- [x] Save matched payments on detection, no duplicates (FR 4c)
  - A payment whose transaction Plaid later removes is kept, there is no FK on purpose.
    Reporting hides it from past payments and the chart.
- [x] Confirm and dismiss LIKELY items, use `dismissed_subscriptions` so they are not suggested again
  - A confirmed item is never demoted back to LIKELY by a later detection run.
- [x] Assumed list: save catalog selection, ignore unknown IDs (FR 2b, TC-07)
- [ ] Merchant to catalog matching: user link, then Plaid entity ID, then alias in name
  - Entity ID then alias is done (`app/services/catalog.py`), and an entity ID match beats an alias match.
  - The user link step waits for the merchant links route, which is cut for the prototype.
- [ ] Manual link of an unmatched merchant to an assumed item, remembered in `merchant_links`
- [x] Flag 2 or more active subscriptions with the same `service_type` (FR 2c, TC-08)
  - Only ACTUAL items count. Returned as `similar_to` on each subscription.

### Reconciliation (FR 3)
- [x] Unexpected: ACTUAL and active, matches nothing on assumed list (TC-09)
  - Needs `subscriptions.catalog_entry_id`, set at detection time. A detected service with no catalog match is always unexpected.
- [x] Unconfirmed: assumed item with no matching bank payment in last 60 days, exactly 60 counts as paid, 61 does not (TC-10)
- [x] Each item returns service name, last payment date, amount

### Manual subscriptions (FR 4)
- [x] Validation: name required, amount greater than 0, frequency in WEEKLY/MONTHLY/YEARLY, next date today or later (TC-12)
  - Schema `ManualSubscriptionIn` in `app/schema/subscriptions.py`, messages follow the Design Report pseudocode.
  - Also rejects more than 2 decimals, NaN or infinity, an amount over 9,999,999.99 and a name over 100 characters.
  - The date rule needs the clock, so it lives in the service and raises `InvalidFieldError`, which looks like a schema error to the client.
  - An edit may keep a saved date that has since passed, only a new date is checked.
  - Otherwise the amount of an old entry could never be fixed without inventing a date.
  - "Today" is the UTC date, there is no per-user time zone yet (`# ponytail:` in the service).
- [x] Add, edit, delete endpoints scoped to the user (TC-11)
  - `POST`, `PUT` and `DELETE` on `/subscriptions/manual`, someone else's, a detected and a missing row are all the same 404.
  - Only name, amount, frequency and next date are accepted, as FR 4a lists them. There is no category or kind input, so a manual row shows as "Uncategorized".
  - Reminders are not scheduled or cancelled yet, they wait for the reminders group (the delete cascades to `reminders` in the database).
- [x] Sync never touches manual rows
  - Detection only reads and writes `DETECTED` rows, covered by a test with a same-named, long-overdue manual row.
- [x] Manual rows carry a "manual" label through to tables and totals
  - The label is on `GET /subscriptions`, the create and update responses, upcoming payments, and the manual segment of the dashboard chart.
  - Past payments never list manual rows, they have no bank payment.

### Reporting (FR 5)
- [x] Past payments: last 12 months, confirmed only, sort by date or amount (TC-13)
- [x] Upcoming payments: next 30 days, day 30 included and day 31 not, marked "estimated" (TC-14)
- [x] Dashboard: monthly bar chart data for a chosen period with manual as its own segment, total monthly spend, projected yearly spend per category, active count (TC-15 for the empty case)
- [x] `monthlyCost`: weekly x 52 / 12, monthly as is, yearly / 12
- [x] Sum totals in SQL with an index on user and date, money as Decimal (TC-21)
  - Bank payments are summed in SQL per month. The projections add the user's active subscriptions in Python.
  - The 3 second load with about 1,000 transactions is not measured yet (see Quality).
- [x] LIKELY items excluded from all counts and totals until confirmed

### Reminders and notifications (NFR 7)
- [ ] Create or update reminders when a subscription is saved or its date changes, cancel on delete
- [ ] Unique key of subscription, due date and lead days so each is sent once
- [ ] User sets one or more lead times (for example 1, 3, 7 days)
- [ ] Scheduler runs every minute, hands due reminders to the delivery service, sets `sent_at` (TC-20)
- [ ] Pick a delivery channel (email is the simplest, the docs do not say)
- [ ] Notify user when sync fails or data may be stale
- [ ] Log failed deliveries so they can be retried without duplicates

### Cross-cutting
- [ ] Pydantic schemas in `app/schema/`
  - Done for auth, plaid, accounts, subscriptions (including manual input), catalog, reconciliation and the shared envelope. The rest come with their routes.
- [x] Logging of sync failures and errors with user ID, account ID, error
  - Covers imports (`sync_failed`, `import_crashed`), Plaid calls (`plaid_error`) and detection (`detection_ok`, `detection_failed`). Add the same for reminders when they exist.
- [x] In-process background scheduler for account synchronization using asyncio.
  - Single-worker prototype implementation.
  - Interrupted imports rely on the existing lock expiration mechanism.
  - Yearly detection and reminder generation are deferred to future implementations/more time.
- [ ] Daily DB backups with point-in-time recovery, restore tested before launch (infra)
- [ ] Pytest for every TC that can be automated, Plaid sandbox only, mocked Plaid for load tests
  - Plaid onboarding, detection, reconciliation, manual subscriptions, reporting and synchronization are covered (373 tests, FakePlaid, in-memory SQLite).

## Frontend

### Setup
- [x] Choose framework and set up the project
  - React 19, TypeScript, Vite, Tailwind 4, React Router, in `frontend/`.
- [x] API client with session handling, redirect to login on 401 or timeout (TC-16)
  - `lib/api.ts` and `lib/auth.tsx`. The login page says when a session expired.
- [x] Shared components, one date and currency format everywhere
  - Components in `components/ui.tsx`, formats in `lib/format.ts`. Days are local `YYYY-MM-DD`, money is summed in cents.
- [x] Label chip component: actual, assumed, unconfirmed, likely, manual (text plus color)
  - `components/LabelChip.tsx`.
- [x] Mock mode for building screens before their endpoints exist
  - `VITE_USE_MOCKS=true` in `.env.local` (see `.env.example` and the README). Dev builds only, never in a production bundle.
  - The sign-in email picks the scenario: `empty...`, `error...`, `slow...`, anything else gets sample data.
- [ ] Error and warning messages that say what happened and what to do, for example "Sync failed. Your data may be out of date. Try sync now."
  - Done for loading errors: each dashboard section says what failed and has "Try again".
  - Sync and stale-data warnings wait for the linked accounts screen.

### Screens
- [x] Register and login
- [x] Nav bar with Dashboard, Subscriptions, Payments, reachable from every page
  - `components/AppShell.tsx`, with an account menu and Log out. On phones the nav is a floating bottom bar with a "+" button that opens the add subscription form.
  - Help is still a "coming soon" page.
- [ ] Link bank account: Plaid Link, cancel message with retry (TC-01, TC-04)
  - Not built. In `npm run dev` only, the empty Subscriptions page has a button that links Plaid's sandbox bank and syncs once.
  - Plaid's sandbox sends one month on the first pull and the rest on the second, so a single sync finds no recurring payments.
- [ ] Linked accounts list with institution, last sync time, "Sync now", disconnect, reconnect when `needs_reauth`
- [ ] Privacy info: what is collected, why, how long kept
- [x] Dashboard: total monthly spend, active count, upcoming payments, interactive bar chart with period picker, click a bar to list that month, projected yearly spend per category, empty state with $0.00 (TC-15)
  - `pages/Dashboard.tsx`, `components/dashboard/`: month picker, total with change vs. last month, active count, next 3 upcoming payments marked estimated, bar chart with 3 / 6 / 12 month picker and manual as a hatched segment, projected yearly spend per category, empty state, loading and error states.
  - Clicking a past month's bar shows "See October bank payments", which opens Payments > Past for that month. The bar includes manual entries, the list does not (they have no bank record).
  - No route returns the signed-in user's name yet, so the avatar shows a person icon instead of initials.
- [x] Subscriptions page: list with labels, warnings, similar-subscription flags, confirm or dismiss LIKELY items, add and edit entry points
  - `pages/Subscriptions.tsx`. "Add subscription" opens the form, and each manual row has an "Edit" link.
  - Bank rows say "From your bank" where Edit sits, since only manual entries can be edited (FR 4a). The list ends with a monthly total.
- [x] Assumed list picker from the catalog
  - `pages/AssumedList.tsx` at `/subscriptions/assumed`, grouped by service type.
- [x] Unexpected and unconfirmed report with name, last payment date, amount
  - Shown at the bottom of the Subscriptions page.
- [x] Add and edit manual subscription form with inline validation errors, save and cancel (TC-11, TC-12)
  - `pages/ManualSubscription.tsx` at `/subscriptions/new` and `/subscriptions/:id/edit`, rules in `lib/manual.ts` (same messages as the backend, the server stays the authority).
  - Delete is on the edit screen, behind an inline confirm.
  - The edit screen finds its row in `GET /subscriptions`, there is no single-item route.
  - Verified end to end in a browser against the real backend: invalid input, add, edit, delete.
- [x] Payments page: Upcoming (30 days, "estimated") and Past tabs, sortable by date and amount (TC-13, TC-14)
  - `pages/Payments.tsx`, `components/payments/`, sorting in `lib/payments.ts`: next 3 total, next payment due, the 30-day window, then the two tabs.
  - Upcoming lists manual entries with the Manual label. Past lists confirmed bank payments only, as the Design Report's `getPastPayments` says.
  - Past sorts in the browser by date or amount, both directions, and filters by month. The tab and month are in the URL (`/payments?tab=past&month=2026-10`). The API also accepts `sort`, `direction` and `month`, the page does not use them.
- [ ] Notification preferences: lead times, multiple reminders

### Quality
- [ ] WCAG 2.1 AA: keyboard-only navigation, visible focus, text alternative for charts, contrast (TC-22)
  - Dashboard checked: keyboard only, visible focus, skip link, a hidden data table for the chart, axe at 0 violations at 1440, 768, 390 and 320 px.
  - Payments (both tabs, arrow keys between tabs, `aria-sort` on sortable columns) and Subscriptions: axe at 0 violations at the same widths.
  - Assumed list and the manual subscription form have not been checked yet.
- [ ] Dashboard under 3 s, tables under 2 s (TC-21)
- [ ] Works on current Chrome, Firefox, Brave, desktop and mobile
- [ ] Playwright tests for main flows, keyboard nav, and session timeout

## Doc inconsistencies to settle
- Design report, Notification Delivery Failure: says Bill Buddy "will not record" failures in logs, which contradicts NFR 9 and the logging section.
- Analysis says import 12 months, design requests 24 months from Plaid and stores 12.
That is intentional (24 for yearly detection, 12 stored), but the Analysis wording should match.
- Notification channel is never named.
- Manual subscriptions: the Design Report says the next date must be "from today on", which blocks editing an old entry after its date passes.
  The code lets an edit keep the saved date and checks only a changed one.
  The stored date stays, and upcoming payments roll it forward when read, as the Design Report pseudocode does.
  The Subscriptions page still shows the stored date, so it can show a past "Expected" date for a manual row.
- Design Report `getDashboard` adds today's manual entries to every month of the chart, including months before they were added.
  The code follows it, so past manual segments are not a record of what was paid.
- FR 2c in the Design Report says "same category", but the pseudocode groups by `serviceType` ("Music streaming", not "Entertainment").
  The code follows the pseudocode, and the catalog gives each entry both fields.
