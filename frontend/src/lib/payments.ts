export type SortKey = 'date' | 'amount'
export type Sort = { key: SortKey; ascending: boolean }

/** A sorted copy. Equal amounts keep the newer date first. */
export function sortPayments<T extends { date: string; amount: string }>(rows: T[], { key, ascending }: Sort): T[] {
  const direction = ascending ? 1 : -1
  return rows.toSorted(
    (a, b) =>
      direction * (key === 'date' ? a.date.localeCompare(b.date) : Number(a.amount) - Number(b.amount)) ||
      b.date.localeCompare(a.date),
  )
}
