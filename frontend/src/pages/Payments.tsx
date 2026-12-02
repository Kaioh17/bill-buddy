import { useCallback, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Estimated, LoadError, SectionHeader, Skeleton, textLink } from '../components/dashboard/Section'
import PageHeader from '../components/PageHeader'
import PaymentTable from '../components/PaymentTable'
import { Card } from '../components/ui'
import { getPastPayments, getUpcomingPayments } from '../lib/api'
import { formatDay, formatMonth, money, relativeDay, sumMoney, toDay } from '../lib/format'
import { useApi } from '../lib/useApi'

const tabLink =
  'inline-flex min-h-11 items-center rounded-lg px-4 text-sm font-medium text-gray-500 hover:text-gray-900 aria-[current=page]:bg-secondary-50 aria-[current=page]:font-semibold aria-[current=page]:text-secondary-700'

/** Upcoming and past payments (FR 5a). The tab and month live in the URL, so they can be linked. */
export default function Payments() {
  const [params] = useSearchParams()
  const past = params.get('tab') === 'past'
  const month = params.get('month') ?? undefined

  return (
    <div className="page">
      <title>Payments - Bill Buddy</title>
      <PageHeader title="Payments" lede="What is due next, and what your bank has already paid." />

      <nav aria-label="Payment views" className="mt-6 flex gap-1">
        <Link to="/payments" aria-current={past ? undefined : 'page'} className={tabLink}>
          Upcoming
        </Link>
        <Link to="/payments?tab=past" aria-current={past ? 'page' : undefined} className={tabLink}>
          Past
        </Link>
      </nav>

      <div className="mt-4 grid gap-6">{past ? <Past key={month} month={month} /> : <Upcoming />}</div>
    </div>
  )
}

function Upcoming() {
  const { data, error, retry } = useApi(getUpcomingPayments)
  const [today] = useState(() => toDay(new Date()))

  return (
    <>
      {!!data?.length && (
        <ol aria-label="Next payments" className="grid gap-4 sm:grid-cols-3">
          {data.slice(0, 3).map((p, i) => (
            <li key={`${p.subscription_id} ${p.date}`}>
              <Card className="h-full">
                <p className="text-xs text-gray-500">
                  {i === 0 ? 'Next due' : 'Then'} · {relativeDay(p.date, today)}
                </p>
                <p className="mt-2 text-2xl font-semibold tracking-tight">{money(p.amount)}</p>
                <p className="mt-1 truncate text-sm">
                  {p.name} <span className="text-gray-500">on {formatDay(p.date)}</span>
                </p>
              </Card>
            </li>
          ))}
        </ol>
      )}
      <Card>
        <SectionHeader
          title="Next 30 days"
          lede={data ? `${money(sumMoney(data.map((p) => p.amount)))} expected in total` : 'Loading your schedule'}
          aside={<Estimated />}
        />
        {error ? (
          <LoadError what="upcoming payments" message={error} onRetry={retry} />
        ) : !data ? (
          <Skeleton className="mt-5 h-40 w-full" />
        ) : data.length === 0 ? (
          <p className="py-10 text-center text-sm text-gray-500">Nothing is due in the next 30 days.</p>
        ) : (
          <PaymentTable
            caption="Upcoming payments, estimated"
            initial={{ key: 'date', ascending: true }}
            rows={data.map((p) => ({ ...p, id: `${p.subscription_id} ${p.date}`, manual: p.label === 'manual' }))}
          />
        )}
      </Card>
    </>
  )
}

function Past({ month }: { month?: string }) {
  const load = useCallback(() => getPastPayments(month), [month])
  const { data, error, retry } = useApi(load)

  return (
    <Card>
      <SectionHeader
        title={month ? `Paid in ${formatMonth(month)}` : 'Past 12 months'}
        lede="Confirmed bank payments. Manual entries are not listed here."
        aside={
          month && (
            <Link to="/payments?tab=past" className={textLink}>
              Show all 12 months
            </Link>
          )
        }
      />
      {error ? (
        <LoadError what="your payment history" message={error} onRetry={retry} />
      ) : !data ? (
        <Skeleton className="mt-5 h-40 w-full" />
      ) : data.length === 0 ? (
        <p className="py-10 text-center text-sm text-gray-500">
          No bank payments {month ? 'in this month' : 'yet. They show up after a linked bank syncs'}.
        </p>
      ) : (
        <PaymentTable
          caption="Past payments"
          initial={{ key: 'date', ascending: false }}
          rows={data.map((p) => ({ ...p, id: p.transaction_id }))}
        />
      )}
    </Card>
  )
}
