import type { UpcomingPayment } from '../../lib/api'
import { formatDay, money, relativeDay, sumMoney } from '../../lib/format'
import { MAX_WINDOW, WINDOWS, parseWindow, type Window } from '../../lib/payments'
import { LoadError } from '../dashboard/Section'
import Select from '../Select'
import { Button, ButtonLink } from '../ui'
import { cell, EmptyTable, headCell, SkeletonRows, SubscriptionCell, TableFooter } from './Table'

type Props = {
  payments?: UpcomingPayment[]
  today: string
  ahead: Window
  onWindowChange: (ahead: Window) => void
  error?: string
  onRetry: () => void
}

/** Every payment expected in the window, last day included. 30 days by default (FR 5a ii, TC-14). */
export default function UpcomingTable({ payments, today, ahead, onWindowChange, error, onRetry }: Props) {
  if (error)
    return (
      <div className="px-4 pb-6 sm:px-6">
        <LoadError what="upcoming payments" message={error} onRetry={onRetry} />
      </div>
    )

  const picker = (
    <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
      <p className="text-xs text-gray-500">Dates and amounts are estimated from your past payments and manual entries.</p>
      <Select compact label="Show upcoming" value={ahead.days} onChange={(e) => onWindowChange(parseWindow(e.target.value))}>
        {WINDOWS.map((w) => (
          <option key={w.days} value={w.days}>
            Next {w.label}
          </option>
        ))}
      </Select>
    </div>
  )

  if (payments?.length === 0)
    return (
      <>
        {picker}
        <EmptyTable>
          <p className="max-w-sm">Nothing is due in the next {ahead.label}.</p>
          <div className="flex flex-wrap justify-center gap-3">
            {ahead !== MAX_WINDOW && (
              <Button variant="soft" onClick={() => onWindowChange(MAX_WINDOW)}>
                Show next {MAX_WINDOW.label}
              </Button>
            )}
            <ButtonLink to="/subscriptions/new" variant="soft">
              Add a subscription
            </ButtonLink>
          </div>
        </EmptyTable>
      </>
    )

  return (
    <>
      {picker}
      <table className="w-full">
        <caption className="sr-only">Upcoming payments in the next {ahead.label}. Amounts are estimates.</caption>
        <thead>
          <tr>
            <th scope="col" className={headCell}>
              Expected date
            </th>
            <th scope="col" className={headCell}>
              Subscription
            </th>
            <th scope="col" className={`${headCell} text-right`}>
              {/* Shortened on phones to fit. The note above the table still says estimated. */}
              <span className="max-sm:hidden">Estimated </span>Amount
            </th>
          </tr>
        </thead>
        <tbody aria-busy={!payments}>
          {payments ? (
            payments.map((p) => (
              <tr key={`${p.subscription_id} ${p.date}`} className="border-t border-gray-100">
                <td className={`${cell} whitespace-nowrap`}>
                  <span className="rounded-md bg-secondary-50 px-2 py-1 text-xs font-medium text-secondary-700">{formatDay(p.date)}</span>
                  <span className={`mt-1.5 block text-[0.6875rem] ${p.date === today ? 'text-secondary-600' : 'text-gray-500'}`}>
                    {relativeDay(p.date, today)}
                  </span>
                  {/* A year ahead needs the year. On its own line so phones keep three columns. */}
                  {ahead === MAX_WINDOW && <span className="mt-0.5 block text-[0.6875rem] text-gray-500">{p.date.slice(0, 4)}</span>}
                </td>
                <td className={cell}>
                  <SubscriptionCell
                    name={p.name}
                    category={p.category}
                    detail={p.category ?? 'Uncategorized'}
                    manual={p.label === 'manual'}
                  />
                </td>
                <td className={`${cell} text-right text-sm font-semibold tabular-nums`}>{money(p.amount)}</td>
              </tr>
            ))
          ) : (
            <SkeletonRows columns={3} />
          )}
        </tbody>
      </table>
      {!!payments && (
        <TableFooter
          count={`${payments.length} upcoming ${payments.length === 1 ? 'payment' : 'payments'}`}
          total={
            <p className="flex items-baseline gap-2">
              Total for the next {ahead.label}
              <span className="text-sm font-semibold text-secondary-700 tabular-nums">{money(sumMoney(payments.map((p) => p.amount)))}</span>
            </p>
          }
        />
      )}
    </>
  )
}
