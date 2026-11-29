import { describe, expect, it } from 'vitest'
import type { ManualInput } from './api'
import { validateManual } from './manual'

const TODAY = '2026-11-22'
const good: ManualInput = { name: 'Local Gym', amount: '30.00', frequency: 'MONTHLY', next_expected_date: '2026-12-01' }

describe('validateManual (TC-12)', () => {
  it('accepts a good entry, and today as the date', () => {
    expect(validateManual(good, TODAY)).toEqual({})
    expect(validateManual({ ...good, next_expected_date: TODAY }, TODAY)).toEqual({})
  })

  it.each([
    [{ name: '  ' }, 'name', 'Name is required'],
    [{ amount: '-5.00' }, 'amount', 'Amount must be greater than 0'],
    [{ amount: '0' }, 'amount', 'Amount must be greater than 0'],
    [{ amount: 'abc' }, 'amount', 'Amount must be a number'],
    [{ amount: '' }, 'amount', 'Amount must be a number'],
    [{ amount: '1.234' }, 'amount', 'Amount can have at most 2 decimals'],
    [{ amount: '10000000' }, 'amount', 'Amount is too large'],
    [{ next_expected_date: '2026-11-21' }, 'next_expected_date', 'Enter a valid next payment date'],
    [{ next_expected_date: '' }, 'next_expected_date', 'Enter a valid next payment date'],
  ])('rejects %j', (change, field, message) => {
    expect(validateManual({ ...good, ...change }, TODAY)).toEqual({ [field]: message })
  })

  it('lets an edit keep a saved date that has passed, but not pick a new past one', () => {
    const old = { ...good, next_expected_date: '2026-11-01' }
    expect(validateManual(old, TODAY, '2026-11-01')).toEqual({})
    expect(validateManual({ ...old, next_expected_date: '2026-11-02' }, TODAY, '2026-11-01')).toHaveProperty(
      'next_expected_date',
    )
  })
})
