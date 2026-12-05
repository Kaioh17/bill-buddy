import { CalendarBlankIcon, ClockIcon, ListChecksIcon } from '@phosphor-icons/react'
import type { UpcomingPayment } from '../../lib/api'
import { addDays, formatDate, formatDay, money, relativeDay, sumMoney } from '../../lib/format'
import { dueWithin, MAX_WINDOW, type Window } from '../../lib/payments'
import { Estimated, LoadError } from '../dashboard/Section'
import { Stat } from '../dashboard/StatCards'
import { Card } from '../ui'

const NEXT = 3

type Props = {
  /** Everything due in the furthest window, soonest first. */
  payments?: UpcomingPayment[]
  ahead: Window
  today: string
  error?: string
  onRetry: () => void
}

/** The three figures above the tables. The first two look past the window, the third names it. */
export default function Summary({ payments, ahead, today, error, onRetry }: Props) {
  if (error)
    return (
      <Card>
        <h2 className="text-sm font-medium text-gray-500">Overview</h2>
        <LoadError what="your upcoming payments" message={error} onRetry={onRetry} />
      </Card>
    )

  const next = payments?.slice(0, NEXT)
  const first = payments?.[0]
  const last = next?.at(-1)
  const count = next?.length || NEXT // fewer only when a whole year holds fewer
  const nothing = `Nothing is due in the next ${MAX_WINDOW.label}`
  const inWindow = payments && dueWithin(payments, today, ahead.days).length
  const day = ahead === MAX_WINDOW ? formatDate : formatDay

  return (
    <div className="grid gap-6 md:grid-cols-3">
      <Stat
        label={count === 1 ? 'Next payment' : `Next ${count} payments`}
        icon={<ListChecksIcon size={20} aria-hidden />}
        value={next && money(sumMoney(next.map((p) => p.amount)))}
        caption={last ? `Through ${formatDate(last.date)}` : nothing}
        aside={!!last && <Estimated />}
      />
      <Stat
        label="Next payment due"
        icon={<CalendarBlankIcon size={20} aria-hidden />}
        value={payments && (first ? formatDay(first.date) : 'None')}
        caption={
          first
            ? `${first.name} · ${money(first.amount)} · ${relativeDay(first.date, today)}`
            : nothing
        }
        aside={first && <Estimated />}
      />
      <Stat
        label="Schedule window"
        icon={<ClockIcon size={20} aria-hidden />}
        value={ahead.label}
        caption={`${day(today)} to ${day(addDays(today, ahead.days))} · ${inWindow ?? '…'} due`}
      />
    </div>
  )
}
