/** Payments page logic, kept out of the components so it can be tested. */
import type { PastPayment } from './api'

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
