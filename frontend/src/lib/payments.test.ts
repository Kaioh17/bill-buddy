import { describe, expect, it } from 'vitest'
import type { PastPayment } from './api'
import { dueWithin, inMonth, parseMonth, parseWindow, sortPayments } from './payments'

// The Test Plan's TC-13 data.
const rows: PastPayment[] = [
  ['A', '2026-06-03', '9.99'],
  ['B', '2026-09-14', '15.99'],
  ['C', '2026-07-21', '50.00'],
  ['D', '2026-08-09', '12.50'],
  ['E', '2026-10-01', '30.00'],
].map(([name, date, amount]) => ({ transaction_id: name, subscription_id: name, name, category: null, date, amount }))

const names = (r: PastPayment[]) => r.map((p) => p.name).join('')

describe('past payments table', () => {
  it('sorts by date, both ways (TC-13)', () => {
    expect(names(sortPayments(rows, { key: 'date', dir: 'asc' }))).toBe('ACDBE')
    expect(names(sortPayments(rows, { key: 'date', dir: 'desc' }))).toBe('EBDCA')
  })

  it('sorts by amount as a number, not as text (TC-13)', () => {
    expect(names(sortPayments(rows, { key: 'amount', dir: 'asc' }))).toBe('ADBEC')
    expect(names(sortPayments(rows, { key: 'amount', dir: 'desc' }))).toBe('CEBDA')
  })

  it('breaks ties by the newest date, then the name, in both directions', () => {
    const tied = [
      { ...rows[0], transaction_id: 'x', name: 'Old', date: '2026-01-01' },
      { ...rows[0], transaction_id: 'y', name: 'New', date: '2026-02-01' },
      { ...rows[0], transaction_id: 'z', name: 'Also new', date: '2026-02-01' },
    ]
    expect(sortPayments(tied, { key: 'amount', dir: 'asc' }).map((p) => p.name)).toEqual(['Also new', 'New', 'Old'])
    expect(sortPayments(tied, { key: 'amount', dir: 'desc' }).map((p) => p.name)).toEqual(['Also new', 'New', 'Old'])
  })

  it('leaves the original list alone', () => {
    sortPayments(rows, { key: 'amount', dir: 'asc' })
    expect(names(rows)).toBe('ABCDE')
  })

  it('filters to one month', () => {
    expect(names(inMonth(rows, '2026-09'))).toBe('B')
    expect(inMonth(rows, '2026-11')).toEqual([])
    expect(inMonth(rows, undefined)).toBe(rows)
  })

  it.each([
    ['2026-09', '2026-09'],
    ['2026-13', undefined],
    ['2026-9', undefined],
    ['september', undefined],
    [null, undefined],
  ])('reads the month %s from the URL', (value, month) => {
    expect(parseMonth(value)).toBe(month)
  })
})

describe('upcoming window', () => {
  it('keeps the last day and drops the one after', () => {
    const due = ['2027-01-04', '2027-01-05'].map((date) => ({ subscription_id: date, name: 'x', category: null, date, amount: '1', label: 'manual' as const }))
    expect(dueWithin(due, '2026-12-05', 30).map((p) => p.date)).toEqual(['2027-01-04'])
    expect(dueWithin(due, '2026-12-05', 90)).toHaveLength(2)
  })

  it.each([
    ['90', 90],
    ['365', 365],
    ['45', 30],
    [null, 30],
  ])('reads the window %s from the URL', (value, days) => {
    expect(parseWindow(value).days).toBe(days)
  })
})
