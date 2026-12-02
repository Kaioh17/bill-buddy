import { describe, expect, it } from 'vitest'
import { sortPayments, type SortKey } from './payments'

// The TC-13 amounts.
const rows = ['9.99', '15.99', '50.00', '12.50', '30.00'].map((amount, i) => ({ date: `2026-10-0${5 - i}`, amount }))

describe('sortPayments (TC-13)', () => {
  const amounts = (key: SortKey, ascending: boolean) => sortPayments(rows, { key, ascending }).map((r) => r.amount)

  it('sorts by date both ways', () => {
    expect(amounts('date', true)).toEqual(['30.00', '12.50', '50.00', '15.99', '9.99'])
    expect(amounts('date', false)).toEqual(['9.99', '15.99', '50.00', '12.50', '30.00'])
  })

  it('sorts amounts as numbers, not text', () => {
    expect(amounts('amount', true)).toEqual(['9.99', '12.50', '15.99', '30.00', '50.00'])
    expect(amounts('amount', false)).toEqual(['50.00', '30.00', '15.99', '12.50', '9.99'])
  })
})
