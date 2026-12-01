import type { Frequency } from './api'

export const FREQUENCY_UNIT: Record<Frequency, string> = { WEEKLY: 'week', MONTHLY: 'month', YEARLY: 'year' }

export const FREQUENCY_NAME: Record<Frequency, string> = { WEEKLY: 'Weekly', MONTHLY: 'Monthly', YEARLY: 'Yearly' }

/** What one payment costs per month, as the Design Report's monthlyCost: weekly x 52 / 12, yearly / 12. */
export function monthlyCost(amount: string | number, frequency: Frequency): number {
  const n = Number(amount)
  if (frequency === 'WEEKLY') return (n * 52) / 12
  return frequency === 'YEARLY' ? n / 12 : n
}
