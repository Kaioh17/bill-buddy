import { CalendarCheckIcon, ClockCounterClockwiseIcon } from '@phosphor-icons/react'
import { useState, type KeyboardEvent } from 'react'
import { useSearchParams } from 'react-router'
import PageHeader from '../components/PageHeader'
import PastTable from '../components/payments/PastTable'
import Summary, { WINDOW_DAYS } from '../components/payments/Summary'
import UpcomingTable from '../components/payments/UpcomingTable'
import { getPastPayments, getUpcomingPayments } from '../lib/api'
import { toDay } from '../lib/format'
import { parseMonth } from '../lib/payments'
import { useApi } from '../lib/useApi'

const TABS = [
  { id: 'upcoming', label: 'Upcoming', more: ` (${WINDOW_DAYS} days)`, Icon: CalendarCheckIcon },
  { id: 'past', label: 'Past', more: ' payments', Icon: ClockCounterClockwiseIcon },
] as const

type Tab = (typeof TABS)[number]['id']

export default function Payments() {
  const upcoming = useApi(getUpcomingPayments)
  const past = useApi(getPastPayments)
  const [today] = useState(() => toDay(new Date()))

  // The tab and month live in the URL, so the dashboard can link to one month's payments.
  const [params, setParams] = useSearchParams()
  const tab: Tab = params.get('tab') === 'past' ? 'past' : 'upcoming'
  const month = parseMonth(params.get('month'))

  function show(next: Tab, nextMonth = next === 'past' ? month : undefined) {
    const p = new URLSearchParams()
    if (next === 'past') p.set('tab', 'past')
    if (nextMonth) p.set('month', nextMonth)
    setParams(p, { replace: true })
  }

  // Arrow keys move between tabs, as the ARIA tabs pattern expects.
  function onTabKey(e: KeyboardEvent) {
    const i = TABS.findIndex((t) => t.id === tab)
    const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: TABS.length - 1 }[e.key]
    if (to === undefined) return
    e.preventDefault()
    const next = TABS[(to + TABS.length) % TABS.length].id
    show(next)
    document.getElementById(`tab-${next}`)?.focus()
  }

  return (
    <div className="page">
      <title>Payments - Bill Buddy</title>
      <PageHeader title="Payment Schedule" lede="Track upcoming and past payments across all your subscriptions." />

      <div className="mt-7">
        <Summary payments={upcoming.data} today={today} error={upcoming.error} onRetry={upcoming.retry} />
      </div>

      <section aria-label="Payment tables" className="mt-6 overflow-hidden rounded-xl border border-gray-200 bg-primary">
        <div role="tablist" aria-label="Payments" className="flex gap-2 px-2 sm:px-4" onKeyDown={onTabKey}>
          {TABS.map(({ id, label, more, Icon }) => {
            const selected = tab === id
            return (
              <button
                key={id}
                id={`tab-${id}`}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-controls={`panel-${id}`}
                tabIndex={selected ? 0 : -1}
                onClick={() => show(id)}
                className={`-mb-px inline-flex min-h-12 items-center gap-2 border-b-2 px-2 text-sm font-medium sm:px-3 ${
                  selected ? 'border-secondary-600 text-secondary-700' : 'border-transparent text-gray-500 hover:text-gray-900'
                }`}
              >
                <Icon size={16} aria-hidden />
                <span className="whitespace-nowrap">
                  {label}
                  {/* Shortened on small phones so the tab labels stay on one line. */}
                  <span className="max-[400px]:hidden">{more}</span>
                </span>
              </button>
            )
          })}
        </div>

        <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} tabIndex={0} className="border-t border-gray-200">
          {tab === 'upcoming' ? (
            <UpcomingTable payments={upcoming.data} today={today} error={upcoming.error} onRetry={upcoming.retry} />
          ) : (
            <PastTable
              payments={past.data}
              today={today}
              month={month}
              onMonthChange={(m) => show('past', m)}
              error={past.error}
              onRetry={past.retry}
            />
          )}
        </div>
      </section>
    </div>
  )
}
