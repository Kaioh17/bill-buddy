import type { ManualInput } from './api'
import type { Errors } from './form'

const MAX_AMOUNT = 9_999_999.99

/**
 * Mirrors the backend rules for a manual subscription (FR 4a, TC-12), with the same messages.
 * The server stays the authority. `savedDate` is the date already stored when editing: it may
 * be kept even after it has passed, so an old entry's amount can still be fixed.
 */
export function validateManual(input: ManualInput, today: string, savedDate?: string): Errors {
  const errors: Errors = {}
  if (!input.name.trim()) errors.name = 'Name is required'
  else if (input.name.trim().length > 100) errors.name = 'Name must be 100 characters or fewer'

  const amount = input.amount.trim()
  if (!amount || !Number.isFinite(Number(amount))) errors.amount = 'Amount must be a number'
  else if (Number(amount) <= 0) errors.amount = 'Amount must be greater than 0'
  else if (Number(amount) > MAX_AMOUNT) errors.amount = 'Amount is too large'
  else if (/\.\d{3,}/.test(amount)) errors.amount = 'Amount can have at most 2 decimals'

  if (!['WEEKLY', 'MONTHLY', 'YEARLY'].includes(input.frequency)) errors.frequency = 'Choose a billing frequency'

  const date = input.next_expected_date
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || (date < today && date !== savedDate))
    errors.next_expected_date = 'Enter a valid next payment date'
  return errors
}
