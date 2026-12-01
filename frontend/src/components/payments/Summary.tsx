import { CalendarBlankIcon, ClockIcon, ListChecksIcon } from '@phosphor-icons/react'
import type { UpcomingPayment } from '../../lib/api'
import { addDays, formatDay, money, relativeDay, sumMoney } from '../../lib/format'
import { Estimated, LoadError } from '../dashboard/Section'
import { Stat } from '../dashboard/StatCards'
import { Card } from '../ui'

export const WINDOW_DAYS = 30
const NEXT = 3

type Props = { payments?: UpcomingPayment[]; today: string; error?: string; onRetry: () => void }

/** The three figures above the tables: the next few payments, the next one due, and the window. */
export default function Summary({ payments, today, error, onRetry }: Props) {
  if (error)
    return (
      <Card>
        <h2 className="text-sm font-medium text-gray-500">Overview</h2>
        <LoadError what="your upcoming payments" message={error} onRetry={onRetry} />
      </Card>
    )

  const next = payments?.slice(0, NEXT)
  const first = payments?.[0]

  return (
    <div className="grid gap-6 md:grid-cols-3">
      <Stat
        label={`Next ${NEXT} payments`}
        icon={<ListChecksIcon size={20} aria-hidden />}
        value={next && money(sumMoney(next.map((p) => p.amount)))}
        caption={
          next?.length === 0
            ? `Nothing is due in the next ${WINDOW_DAYS} days`
            : next && next.length < NEXT
              ? `Only ${next.length} due in the next ${WINDOW_DAYS} days`
              : `Within the next ${WINDOW_DAYS} days`
        }
        aside={!!next?.length && <Estimated />}
      />
      <Stat
        label="Next payment due"
        icon={<CalendarBlankIcon size={20} aria-hidden />}
        value={payments && (first ? formatDay(first.date) : 'None')}
        caption={
          first
            ? `${first.name} · ${money(first.amount)} · ${relativeDay(first.date, today)}`
            : `Nothing is due in the next ${WINDOW_DAYS} days`
        }
        aside={first && <Estimated />}
      />
      <Stat
        label="Schedule window"
        icon={<ClockIcon size={20} aria-hidden />}
        value={`${WINDOW_DAYS} days`}
        caption={`${formatDay(today)} to ${formatDay(addDays(today, WINDOW_DAYS))}, both days included`}
      />
    </div>
  )
}
