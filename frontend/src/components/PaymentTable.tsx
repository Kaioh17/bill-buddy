import { ArrowDownIcon, ArrowsDownUpIcon, ArrowUpIcon } from '@phosphor-icons/react'
import { useState } from 'react'
import { formatDate, money } from '../lib/format'
import { sortPayments, type Sort, type SortKey } from '../lib/payments'
import LabelChip from './LabelChip'
import ServiceIcon from './ServiceIcon'

export type PaymentRow = {
  id: string
  name: string
  category: string | null
  date: string
  amount: string
  manual?: boolean
}

type Props = { caption: string; rows: PaymentRow[]; initial: Sort }

/** Date, subscription and amount (FR 5a), sortable by date and amount. */
export default function PaymentTable({ caption, rows, initial }: Props) {
  const [sort, setSort] = useState(initial)

  /** A second press flips the order. A new column starts with the largest or latest. */
  const header = (key: SortKey, label: string, align: string) => {
    const active = sort.key === key
    const Arrow = !active ? ArrowsDownUpIcon : sort.ascending ? ArrowUpIcon : ArrowDownIcon
    return (
      <th scope="col" aria-sort={active ? (sort.ascending ? 'ascending' : 'descending') : undefined} className={align}>
        <button
          type="button"
          onClick={() => setSort({ key, ascending: active && !sort.ascending })}
          className={`inline-flex min-h-11 items-center gap-1.5 rounded-md font-medium hover:text-gray-900 ${active ? 'text-gray-900' : ''}`}
        >
          {label}
          <Arrow size={12} weight="bold" aria-hidden />
        </button>
      </th>
    )
  }

  return (
    <table className="mt-3 w-full table-fixed text-sm">
      <caption className="sr-only">{caption}</caption>
      <thead className="text-xs text-gray-500">
        <tr className="border-b border-gray-200">
          <th scope="col" className="text-left font-medium">
            Subscription
          </th>
          {header('date', 'Date', 'w-[4.5rem] text-left sm:w-40')}
          {header('amount', 'Amount', 'w-[4.75rem] text-right sm:w-32')}
        </tr>
      </thead>
      <tbody>
        {sortPayments(rows, sort).map((r) => (
          <tr key={r.id} className="border-b border-gray-100 last:border-0">
            <th scope="row" className="py-3 pr-3 text-left font-normal">
              <span className="flex items-center gap-3">
                <span className="max-sm:hidden">
                  <ServiceIcon name={r.name} category={r.category} />
                </span>
                <span className="min-w-0">
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="max-w-full truncate">{r.name}</span>
                    {r.manual && <LabelChip kind="manual" />}
                  </span>
                  <span className="block truncate text-xs text-gray-500">{r.category ?? 'Uncategorized'}</span>
                </span>
              </span>
            </th>
            <td className="py-3 pr-2 text-[0.8125rem]">{formatDate(r.date)}</td>
            <td className="py-3 text-right font-semibold tabular-nums">{money(r.amount)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
