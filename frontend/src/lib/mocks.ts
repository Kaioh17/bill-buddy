/**
 * Sample data for `npm run dev` with VITE_USE_MOCKS=true (see .env.example). Never bundled
 * in a production build. Dates are relative to today, so the dashboard always looks current.
 */
import {
  ApiError,
  session,
  type CatalogEntry,
  type CurrentUser,
  type Dashboard,
  type ManualInput,
  type PastPayment,
  type Reconciliation,
  type Subscription,
  type UpcomingPayment,
} from './api'
import { addDays, addMonths, parseDay, sumMoney, toDay } from './format'
import { monthlyCost } from './subscriptions'

export type MockSubscription = {
  id: string
  name: string
  category: string | null
  amount: string
  frequency: 'WEEKLY' | 'MONTHLY' | 'YEARLY'
  next: string
  label: UpcomingPayment['label']
}

// name, category, amount, days until the next payment, label
const ROWS: [string, string, string, number, UpcomingPayment['label']][] = [
  ['Netflix', 'Entertainment', '15.99', 0, 'actual'],
  ['Gym', 'Health & fitness', '30.00', 3, 'manual'],
  ['Phone', 'Utilities', '45.00', 6, 'actual'],
  ['Spotify', 'Entertainment', '9.99', 9, 'actual'],
  ['Internet', 'Utilities', '49.99', 13, 'actual'],
  ['Electricity', 'Utilities', '66.04', 16, 'actual'],
  ['Apple TV+', 'Entertainment', '7.99', 21, 'actual'],
  ['Notion', 'Productivity', '20.00', 25, 'actual'],
]

/** Electricity bills 1 to 11 months ago. Last month's is $10 over, so spend is down 3.9% this month. */
const ELECTRICITY = ['76.04', '58.40', '61.12', '72.85', '88.30', '94.17', '81.66', '63.25', '55.90', '59.48', '64.73']
/** How many months ago a subscription began, when it is less than a year. */
const STARTED: Record<string, number> = { Notion: 6, 'Apple TV+': 3 }

/** What a subscription charged in a past month, or null before it began. */
function pastAmount(s: MockSubscription, monthsAgo: number): string | null {
  if (monthsAgo > (STARTED[s.name] ?? Infinity)) return null
  if (monthsAgo === 0) return s.amount
  if (s.name === 'Electricity') return ELECTRICITY[monthsAgo - 1]
  if (s.name === 'Netflix' && monthsAgo >= 4) return '13.99' // the price went up
  return s.amount
}

const monthIndex = (day: string) => Number(day.slice(0, 4)) * 12 + Number(day.slice(5, 7))

const cost = (s: MockSubscription) => monthlyCost(s.amount, s.frequency)

export const subscriptions = (today: string): MockSubscription[] =>
  ROWS.map(([name, category, amount, inDays, label], i) => ({
    id: `mock-${i}`,
    name,
    category,
    amount,
    frequency: 'MONTHLY',
    next: addDays(today, inDays),
    label,
  }))

/** The nth payment after `first`. Month ends clamp: Jan 31 is followed by Feb 28. */
function nthPayment(first: string, frequency: MockSubscription['frequency'], n: number): string {
  if (frequency === 'WEEKLY') return addDays(first, 7 * n)
  const start = parseDay(first)
  const months = frequency === 'YEARLY' ? 12 * n : n
  const date = new Date(start.getFullYear(), start.getMonth() + months + 1, 0) // last day of that month
  date.setDate(Math.min(start.getDate(), date.getDate()))
  return toDay(date)
}

/** Same rule as the Design Report's getUpcomingPayments: day 30 is in, day 31 is not. */
export function upcomingPayments(subs: MockSubscription[], today: string, days = 30): UpcomingPayment[] {
  const end = addDays(today, days)
  const out: UpcomingPayment[] = []
  for (const s of subs) {
    for (let n = 0, date = s.next; date <= end; date = nthPayment(s.next, s.frequency, ++n)) {
      if (date >= today)
        out.push({
          subscription_id: s.id,
          name: s.name,
          category: s.category,
          date,
          amount: s.amount,
          label: s.label,
        })
    }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date))
}

/** Bank payments from the first day of the month a year back until yesterday, newest first. */
export function pastPayments(subs: MockSubscription[], today: string): PastPayment[] {
  const start = `${addMonths(today.slice(0, 7), -11)}-01`
  const out: PastPayment[] = []
  for (const s of subs) {
    if (s.label !== 'actual') continue // manual entries are never matched to a bank payment
    for (let n = -1, date = nthPayment(s.next, s.frequency, n); date >= start; date = nthPayment(s.next, s.frequency, --n)) {
      const amount = date < today && pastAmount(s, monthIndex(today) - monthIndex(date))
      if (amount)
        out.push({ transaction_id: `${s.id}:${date}`, subscription_id: s.id, name: s.name, category: s.category, date, amount })
    }
  }
  return out.sort((a, b) => b.date.localeCompare(a.date))
}

/** Bars add up the past payments, so a month's bar and its payments list agree. */
export function dashboard(subs: MockSubscription[], from: string, to: string, today: string): Dashboard {
  const manual = sumMoney(subs.filter((s) => s.label === 'manual').map(cost))
  const bank = new Map<string, number[]>()
  for (const p of pastPayments(subs, today)) bank.set(p.date.slice(0, 7), [...(bank.get(p.date.slice(0, 7)) ?? []), Number(p.amount)])
  // Some of this month's payments are still to come, so it is projected from today's prices.
  bank.set(today.slice(0, 7), subs.filter((s) => s.label === 'actual').map(cost))

  const months: Dashboard['months'] = []
  for (let month = from; month <= to; month = addMonths(month, 1)) {
    const confirmed = sumMoney(bank.get(month) ?? [])
    months.push({ month, confirmed: confirmed.toFixed(2), manual: (confirmed ? manual : 0).toFixed(2) })
  }

  const yearly = new Map<string | null, number[]>()
  for (const s of subs) yearly.set(s.category, [...(yearly.get(s.category) ?? []), cost(s) * 12])

  return {
    months,
    total_monthly_spend: sumMoney(subs.map(cost)).toFixed(2),
    yearly_by_category: [...yearly].map(([category, costs]) => ({ category, amount: sumMoney(costs).toFixed(2) })),
    active_count: subs.length,
  }
}

// ---- stand-ins for the API calls ----

/** A token the session store can read. The email rides along to pick the scenario. */
export function token(email: string): string {
  const payload = { sub: encodeURIComponent(email), exp: Math.floor(Date.now() / 1000) + 12 * 3600 }
  return `mock.${btoa(JSON.stringify(payload))}.mock`
}

/** Applies the scenario picked by the sign-in email, then returns that user's subscriptions. */
async function load(): Promise<{ subs: MockSubscription[]; today: string }> {
  const signedIn = session.get()
  const email: string = signedIn ? JSON.parse(atob(signedIn.split('.')[1])).sub : ''
  await new Promise((done) => setTimeout(done, email.startsWith('slow') ? 4000 : 250))
  if (email.startsWith('error'))
    throw new ApiError(0, 'network_error', 'Cannot reach the server. Check your connection and try again.')
  const today = toDay(new Date())
  return { subs: email.startsWith('empty') ? [] : subscriptions(today), today }
}

export async function getDashboard(from: string, to: string): Promise<Dashboard> {
  const { subs, today } = await load()
  return dashboard(subs, from, to, today)
}

/** Follows the Subscriptions list, so a manual entry added or edited there shows up here too. */
export async function getUpcomingPayments(days = 30): Promise<UpcomingPayment[]> {
  const { subs, today } = await load()
  const active = liveSubscriptions(subs, today)
    .filter((s) => s.label !== 'likely')
    .map((s) => ({
      id: s.id,
      name: s.name,
      category: s.category,
      amount: s.amount,
      frequency: s.frequency,
      next: s.next_expected_date,
      label: s.label === 'manual' ? ('manual' as const) : ('actual' as const),
    }))
  return upcomingPayments(active, today, days)
}

export async function getPastPayments(): Promise<PastPayment[]> {
  const { subs, today } = await load()
  return pastPayments(subs, today)
}

export const currentUser: CurrentUser = { first_name: 'Jordan', last_name: 'Lee' }

// ---- subscriptions: stateful, so confirm, dismiss and the picker behave like the real thing ----

const CATALOG: [name: string, type: string, category: string][] = [
  ['Netflix', 'Video streaming', 'Entertainment'],
  ['Hulu', 'Video streaming', 'Entertainment'],
  ['Spotify', 'Music streaming', 'Entertainment'],
  ['Apple Music', 'Music streaming', 'Entertainment'],
  ['Dropbox', 'Cloud storage', 'Productivity'],
  ['Planet Fitness', 'Gym', 'Health & fitness'],
]

const resolved = new Set<string>() // likely items already confirmed or dismissed, manual ones deleted
const added: Subscription[] = [] // manual entries added in this session
const edited = new Map<string, Partial<Subscription>>() // manual entries changed in this session
let assumed = new Set(['Netflix', 'Spotify', 'Hulu'])

export async function getAccounts() {
  const { subs, today } = await load()
  return subs.length ? [{ id: 'mock-bank', last_sync_at: today }] : []
}

export async function getSubscriptions(): Promise<Subscription[]> {
  const { subs, today } = await load()
  return liveSubscriptions(subs, today)
}

/** The sample list with this session's confirms, dismissals and manual changes applied. */
function liveSubscriptions(subs: MockSubscription[], today: string): Subscription[] {
  const out: Subscription[] = subs.map((s) => ({
    id: s.id,
    name: s.name,
    label: s.label,
    frequency: s.frequency,
    kind: 'SUBSCRIPTION',
    category: s.category,
    service_type: s.name === 'Spotify' ? 'Music streaming' : null,
    amount: s.amount,
    last_payment_date: addDays(s.next, -30),
    next_expected_date: s.next,
    likely_reasons: [],
    on_assumed_list: assumed.has(s.name),
    similar_to: s.name === 'Spotify' ? ['Apple Music'] : [],
  }))
  if (!subs.length) return added.filter((s) => !resolved.has(s.id))
  out.push(
    {
      ...out[0],
      id: 'mock-apple-music',
      name: 'Apple Music',
      service_type: 'Music streaming',
      amount: '10.99',
      on_assumed_list: false,
      similar_to: ['Spotify'],
      next_expected_date: addDays(today, 11),
    },
    {
      ...out[0],
      id: 'mock-likely',
      name: 'Cloud Backup Co',
      label: 'likely',
      category: 'Productivity',
      amount: '14.99',
      likely_reasons: ['amount changed, maybe a plan change'],
      on_assumed_list: false,
      similar_to: [],
      next_expected_date: addDays(today, 8),
    },
  )
  return [...out, ...added]
    .filter((s) => !resolved.has(s.id))
    .map((s) => ({ ...s, ...edited.get(s.id) }))
}

const manualRow = (id: string, input: ManualInput): Subscription => ({
  id,
  label: 'manual',
  kind: 'SUBSCRIPTION',
  category: null,
  service_type: null,
  last_payment_date: null,
  likely_reasons: [],
  on_assumed_list: false,
  similar_to: [],
  ...input,
  amount: Number(input.amount).toFixed(2),
})

export async function addManualSubscription(input: ManualInput): Promise<Subscription> {
  await load()
  const row = manualRow(`mock-manual-${added.length}`, input)
  added.push(row)
  return row
}

export async function editManualSubscription(id: string, input: ManualInput): Promise<Subscription> {
  await load()
  const row = manualRow(id, input)
  edited.set(id, { name: row.name, amount: row.amount, frequency: row.frequency, next_expected_date: row.next_expected_date })
  return row
}

export async function deleteManualSubscription(id: string) {
  await load()
  resolved.add(id)
}

export async function confirmSubscription(id: string) {
  resolved.add(id)
}

export async function dismissSubscription(id: string) {
  resolved.add(id)
}

export async function getCatalog(): Promise<CatalogEntry[]> {
  await load()
  return CATALOG.map(([name, service_type, category]) => ({
    id: name,
    name,
    service_type,
    category,
    selected: assumed.has(name),
  }))
}

export async function saveAssumed(ids: string[]) {
  assumed = new Set(ids)
}

export async function getReconciliation(): Promise<Reconciliation> {
  const { subs, today } = await load()
  if (!subs.length) return { unexpected: [], unconfirmed: [] }
  return {
    unexpected: [{ subscription_id: 'mock-apple-music', name: 'Apple Music', last_payment_date: addDays(today, -19), amount: '10.99' }]
      .filter(() => !assumed.has('Apple Music')),
    unconfirmed: [...assumed]
      .filter((name) => !['Netflix', 'Spotify'].includes(name))
      .map((name) => ({ catalog_entry_id: name, name, last_payment_date: null, amount: null })),
  }
}

export async function linkSandboxBank() {
  await load() // sample data is always "linked", this only simulates the wait
}
