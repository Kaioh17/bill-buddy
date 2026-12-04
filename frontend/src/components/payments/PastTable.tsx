import { CaretDownIcon, CaretUpDownIcon, CaretUpIcon, XIcon } from '@phosphor-icons/react'
import { useState } from 'react'
import type { PastPayment } from '../../lib/api'
import { addMonths, formatDay, formatMonth, money, parseDay, sumMoney } from '../../lib/format'
import { DEFAULT_SORT, inMonth, sortPayments, type Sort, type SortKey } from '../../lib/payments'
import { LoadError } from '../dashboard/Section'
import Select from '../Select'
import { Button } from '../ui'
import { cell, EmptyTable, headCell, SkeletonRows, SubscriptionCell, TableFooter } from './Table'

const HISTORY_MONTHS = 12
const year = new Intl.DateTimeFormat('en-US', { year: 'numeric' })

type Props = {
  payments?: PastPayment[]
  today: string
  month?: string
  onMonthChange: (month?: string) => void
  error?: string
  onRetry: () => void
}

/** Confirmed bank payments from the last 12 months, sortable by date and amount (FR 5a i, TC-13). */
export default function PastTable({ payments, today, month, onMonthChange, error, onRetry }: Props) {
  const [sort, setSort] = useState<Sort>(DEFAULT_SORT)
  const rows = payments && sortPayments(inMonth(payments, month), sort)
  const currentMonth = today.slice(0, 7)

  // A new column starts with the biggest or newest first, a second click flips it.
  const sortBy = (key: SortKey) =>
    setSort((s) => (s.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'desc' }))

  if (error)
    return (
      <div className="px-4 pb-6 sm:px-6">
        <LoadError what="your payment history" message={error} onRetry={onRetry} />
      </div>
    )

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 px-4 py-3 sm:px-6">
        <p className="text-xs text-gray-500">Bank payments matched to your subscriptions. Manual entries have no bank record, so they are not listed.</p>
        <Select compact label="Show month" value={month ?? ''} onChange={(e) => onMonthChange(e.target.value || undefined)}>
          <option value="">All of the last {HISTORY_MONTHS} months</option>
          {Array.from({ length: HISTORY_MONTHS }, (_, ago) => addMonths(currentMonth, -ago)).map((m) => (
            <option key={m} value={m}>
              {formatMonth(m)}
            </option>
          ))}
        </Select>
      </div>

      {rows?.length === 0 ? (
        <EmptyTable>
          {month ? (
            <>
              <p>No bank payments in {formatMonth(month)}.</p>
              <Button variant="soft" onClick={() => onMonthChange(undefined)}>
                Show all months
              </Button>
            </>
          ) : (
            <p className="max-w-sm">No bank payments yet. Once your bank is linked, payments we match to a subscription appear here.</p>
          )}
        </EmptyTable>
      ) : (
        <table className="w-full">
          <caption className="sr-only">
            Past payments{month ? ` in ${formatMonth(month)}` : ''}, sorted by {sort.key},{' '}
            {sort.key === 'date' ? (sort.dir === 'desc' ? 'newest' : 'oldest') : sort.dir === 'desc' ? 'highest' : 'lowest'} first
          </caption>
          <thead>
            <tr>
              <SortHeader label="Date" column="date" sort={sort} onSort={sortBy} />
              <th scope="col" className={headCell}>
                Subscription
              </th>
              <SortHeader label="Amount" column="amount" sort={sort} onSort={sortBy} alignRight />
            </tr>
          </thead>
          <tbody aria-busy={!rows}>
            {rows ? (
              rows.map((p) => (
                <tr key={p.transaction_id} className="border-t border-gray-100">
                  <td className={`${cell} text-sm whitespace-nowrap`}>
                    {formatDay(p.date)}
                    <span className="mt-0.5 block text-[0.6875rem] text-gray-500">{year.format(parseDay(p.date))}</span>
                  </td>
                  <td className={cell}>
                    <SubscriptionCell name={p.name} category={p.category} detail={p.category ?? 'Uncategorized'} />
                  </td>
                  <td className={`${cell} text-right text-sm font-semibold tabular-nums`}>{money(p.amount)}</td>
                </tr>
              ))
            ) : (
              <SkeletonRows columns={3} />
            )}
          </tbody>
        </table>
      )}

      {!!rows?.length && (
        <TableFooter
          count={`${rows.length} ${rows.length === 1 ? 'payment' : 'payments'}`}
          total={
            <p className="flex items-baseline gap-2">
              {month ? `Total for ${formatMonth(month)}` : 'Total'}
              <span className="text-sm font-semibold text-secondary-700 tabular-nums">{money(sumMoney(rows.map((p) => p.amount)))}</span>
              {month && (
                <button
                  type="button"
                  onClick={() => onMonthChange(undefined)}
                  className="ml-2 inline-flex min-h-6 items-center gap-1 rounded-md bg-primary px-2 text-xs font-medium text-gray-600 ring-1 ring-gray-200 hover:bg-gray-100"
                >
                  <XIcon size={12} aria-hidden /> Clear month
                </button>
              )}
            </p>
          }
        />
      )}
    </>
  )
}

type SortHeaderProps = { label: string; column: SortKey; sort: Sort; onSort: (key: SortKey) => void; alignRight?: boolean }

function SortHeader({ label, column, sort, onSort, alignRight }: SortHeaderProps) {
  const active = sort.key === column
  const Icon = !active ? CaretUpDownIcon : sort.dir === 'asc' ? CaretUpIcon : CaretDownIcon
  return (
    <th
      scope="col"
      aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
      className={`${headCell} ${alignRight ? 'text-right' : ''}`}
    >
      <button
        type="button"
        onClick={() => onSort(column)}
        className={`-mx-1.5 inline-flex min-h-8 items-center gap-1 rounded-md px-1.5 uppercase hover:bg-gray-100 hover:text-gray-900 ${
          active ? 'text-gray-900' : ''
        }`}
      >
        {label}
        <Icon size={12} weight="bold" aria-hidden />
      </button>
    </th>
  )
}
