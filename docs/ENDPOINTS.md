# Bill Buddy - Prototype Endpoint Plan

Source: docs/CHECKLIST.md.
Scope: prototype only.
Focus is overall functionality: Plaid sandbox onboarding, subscription detection, manual entry, reporting, then reminders and in-app notifications last.

## Summary

27 endpoints for the prototype (merchant links and the month payments route are cut).
23 are built and tested: 4 auth and health, 7 Plaid onboarding, 6 detection, 3 manual, 3 reporting.
4 are still open, all notifications.

## Already built (4)

| Method | Path |
|---|---|
| POST | `/auth/signup` |
| POST | `/auth/login` |
| GET | `/health/` |
| GET | `/health/me` |

## Plaid sandbox onboarding (7) [done]

| Method | Path | Purpose |
|---|---|---|
| POST | `/plaid/link-token` | Create the link token |
| POST | `/plaid/exchange` | Exchange the public token, save the account, run the first import |
| GET | `/accounts` | List linked accounts with last sync and `needs_reauth` |
| POST | `/accounts/{id}/sync` | Sync now, returns last sync time |
| DELETE | `/accounts/{id}` | Disconnect, optionally delete its transactions |
| POST | `/plaid/webhook` | Webhook that triggers an import, signature verified |
| POST | `/plaid/sandbox-link` | Dev only, 404 outside the sandbox: links Plaid's test bank with no Link UI |

All 7 are built with tests written first.
`/plaid/sandbox-link` was added so the flow can be tested from Swagger or postman without the frontend.
The sandbox test user is set in `SANDBOX_USER` in `app/core/plaid.py`.
The 15-minute sync scheduler is implemented using an asyncio loop in the FastAPI app lifespan.

Not built yet: the reconnect flow for `needs_reauth` (Plaid update mode) and the user notice when retries run out.

## Subscription detection and the assumed list (6) [done]

| Method | Path | Purpose |
|---|---|---|
| GET | `/subscriptions` | Active items, LIKELY included, with `label`, `likely_reasons`, `on_assumed_list` and `similar_to` |
| POST | `/subscriptions/{id}/confirm` | Confirm a LIKELY item, 204 |
| POST | `/subscriptions/{id}/dismiss` | Dismiss a LIKELY item, writes to `dismissed_subscriptions`, 204 |
| GET | `/catalog` | Catalog entries for the picker, each with `selected` for the current user |
| PUT | `/assumed` | Replace the catalog selection, unknown IDs are dropped |
| GET | `/reconciliation` | Unexpected and unconfirmed in one response |

All 6 are built with tests written first.
Detection itself has no endpoint, it runs inside `import_account` after each import, so exchange, sync now and the webhook all trigger it.
A detection failure is logged and never fails the sync.
Confirm and dismiss return 204 on purpose, the frontend reloads the list, which also refreshes the similar flags.
`GET /subscriptions` already returns manual rows (label `manual`) once the manual group exists.
Not built: the yearly detection job, because it needs 24 months of history and only 12 are stored.
`detect_subscriptions` already accepts `YEARLY`, only the job that feeds it is missing.

## Manual subscriptions (3) [done]

| Method | Path | Purpose |
|---|---|---|
| POST | `/subscriptions/manual` | Add one, 201 with the new item |
| PUT | `/subscriptions/manual/{id}` | Replace name, amount, frequency and next date, 200 with the item |
| DELETE | `/subscriptions/manual/{id}` | Delete it, 204 |

All 3 are built with tests written first.
They share the `GET /subscriptions` list, where manual rows carry the `manual` label.
Create and update return the same `SubscriptionOut` shape as the list.
Body: `name`, `amount` (greater than 0, at most 2 decimals), `frequency` (`WEEKLY`, `MONTHLY`, `YEARLY`), `next_expected_date` (today or later).
Invalid input is a 422 with `details` naming the field, and nothing is saved.
Someone else's row, a detected row and a missing row are all a 404 here.
An edit may keep a saved date that has passed, only a changed date must be today or later.
Not built: reminders for manual rows, they wait for the notifications group.

## Reporting (3) [done]

| Method | Path | Purpose |
|---|---|---|
| GET | `/dashboard?from=&to=` | Monthly bars with a manual segment, total monthly spend, yearly projection per category, active count |
| GET | `/payments/past?sort=&direction=&month=` | Confirmed bank payments of the last 12 months, or of one month inside them |
| GET | `/payments/upcoming` | Next 30 days, or `?days=` 1 to 365, each row `estimated: true` |

All 3 are built with tests written first.
`from` and `to` are `YYYY-MM`, both required, both included, at most 24 months.
`sort` is `date` (default) or `amount`, `direction` is `desc` (default) or `asc`.
LIKELY items are left out of all three.
`GET /payments/month/{yyyy-mm}` is cut: `/payments/past?month=` covers it.
A saved next date that has passed is rolled forward when read, the stored row does not change.
A payment whose transaction no longer exists (removed by Plaid, or deleted with a disconnected account) is hidden.
The frontend is the Dashboard and the Payments page.
The Payments page fetches the last 12 months once and sorts and filters them in the browser, so it does not send `sort`, `direction` or `month`.

## In-app notifications, built last (4) [open]

| Method | Path | Purpose |
|---|---|---|
| GET | `/notifications` | List, including sync-failure and stale-data notices |
| POST | `/notifications/{id}/read` | Mark one as read |
| GET | `/preferences/reminders` | Read lead times |
| PUT | `/preferences/reminders` | Set lead times, such as 1, 3, 7 days |


## we will need
- The yearly detection job, which is internal.
- Reminder generation, which writes rows into the notifications table.

## Suggested cuts since this is a prototype
- The yearly detection job, which is internal (Defer to Future Implementation)
- Reminder Generation, which writes rows into the notifications table. (Defer to Future Implementation).

- **Merchant links [cut]:** `POST /merchant-links` is not built, it is an edge case.
  Alias matching plus a Plaid entity ID is enough to demo detection.
  The `merchant_links` table stays, and matching has no "user link" step until the route exists.

