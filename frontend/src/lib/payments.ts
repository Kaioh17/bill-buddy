/** Payments page logic, kept out of the components so it can be tested. */
import type { PastPayment, UpcomingPayment } from './api'
import { addDays } from './format'

export type SortKey = 'date' | 'amount'
export type Direction = 'asc' | 'desc'
export type Sort = { key: SortKey; dir: Direction }

/** Newest first, the order people expect from a statement. */
export const DEFAULT_SORT: Sort = { key: 'date', dir: 'desc' }

/**
 * Sorted copy for the past payments table (TC-13). Ties fall back to the newest date, then the
 * name, so equal rows never swap places between clicks.
 */
export function sortPayments(rows: PastPayment[], { key, dir }: Sort): PastPayment[] {
  const sign = dir === 'asc' ? 1 : -1
  return rows.toSorted(
    (a, b) =>
      sign * (key === 'amount' ? Number(a.amount) - Number(b.amount) : a.date.localeCompare(b.date)) ||
      b.date.localeCompare(a.date) ||
      a.name.localeCompare(b.name),
  )
}

/** Payments in a `YYYY-MM` month, or all of them without one. */
export const inMonth = (rows: PastPayment[], month?: string) => (month ? rows.filter((p) => p.date.startsWith(month)) : rows)

/** A `YYYY-MM` value from the URL, or undefined when it is missing or malformed. */
export const parseMonth = (value: string | null) => (value && /^\d{4}-(0[1-9]|1[0-2])$/.test(value) ? value : undefined)

/** How far ahead the schedule can look. The first is the default, the last is all that gets loaded. */
export const WINDOWS = [
  { days: 30, label: '30 days' },
  { days: 90, label: '90 days' },
  { days: 365, label: '12 months' },
] as const

export type Window = (typeof WINDOWS)[number]

export const MAX_WINDOW = WINDOWS[WINDOWS.length - 1]

/** The window named by the URL, or the default when it is missing or unknown. */
export const parseWindow = (value: string | null): Window => WINDOWS.find((w) => String(w.days) === value) ?? WINDOWS[0]

/** Payments due from today to the window's last day, which counts. */
export const dueWithin = (rows: UpcomingPayment[], today: string, days: number) => {
  const end = addDays(today, days)
  return rows.filter((p) => p.date <= end)
}
