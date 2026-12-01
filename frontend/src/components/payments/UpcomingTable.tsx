import type { UpcomingPayment } from '../../lib/api'
import { formatDay, money, relativeDay, sumMoney } from '../../lib/format'
import { FREQUENCY_NAME } from '../../lib/subscriptions'
import { LoadError } from '../dashboard/Section'
import { ButtonLink } from '../ui'
import { WINDOW_DAYS } from './Summary'
import { cell, EmptyTable, headCell, SkeletonRows, SubscriptionCell, TableFooter } from './Table'

type Props = { payments?: UpcomingPayment[]; today: string; error?: string; onRetry: () => void }

/** Every payment expected in the next 30 days, day 30 included (FR 5a ii, TC-14). */
export default function UpcomingTable({ payments, today, error, onRetry }: Props) {
  if (error)
    return (
      <div className="px-4 pb-6 sm:px-6">
        <LoadError what="upcoming payments" message={error} onRetry={onRetry} />
      </div>
    )

  if (payments?.length === 0)
    return (
      <EmptyTable>
        <p className="max-w-sm">Nothing is due in the next {WINDOW_DAYS} days. Payments show up here once you have subscriptions.</p>
        <ButtonLink to="/subscriptions/new" variant="soft">
          Add a subscription
        </ButtonLink>
      </EmptyTable>
    )

  return (
    <>
      <table className="w-full">
        <caption className="sr-only">Upcoming payments in the next {WINDOW_DAYS} days. Amounts are estimates.</caption>
        <thead>
          <tr>
            <th scope="col" className={headCell}>
              Expected date
            </th>
            <th scope="col" className={headCell}>
              Subscription
            </th>
            <th scope="col" className={`${headCell} text-right`}>
              Estimated amount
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
                </td>
                <td className={cell}>
                  <SubscriptionCell
                    name={p.name}
                    category={p.category}
                    detail={`${p.category ?? 'Uncategorized'} · ${FREQUENCY_NAME[p.frequency]}`}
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
          count={`${payments.length} upcoming ${payments.length === 1 ? 'payment' : 'payments'} · amounts are estimates`}
          total={
            <p className="flex items-baseline gap-2">
              Total for the next {WINDOW_DAYS} days
              <span className="text-sm font-semibold text-secondary-700 tabular-nums">{money(sumMoney(payments.map((p) => p.amount)))}</span>
            </p>
          }
        />
      )}
    </>
  )
}
