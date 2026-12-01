import type { ReactNode } from 'react'
import { Skeleton } from '../dashboard/Section'
import LabelChip from '../LabelChip'
import ServiceIcon from '../ServiceIcon'

/** Cell padding shared by both tables. Tight on phones so three columns fit at 320px. */
export const cell = 'px-3 py-3.5 first:pl-4 last:pr-4 sm:px-4 sm:first:pl-6 sm:last:pr-6'
export const headCell = `${cell} py-3 text-left text-[0.6875rem] font-medium tracking-wide text-gray-500 uppercase`

/** Icon, name and a muted second line. The icon is dropped on phones to make room. */
export function SubscriptionCell({ name, category, detail, manual }: { name: string; category: string | null; detail: string; manual?: boolean }) {
  return (
    <span className="flex items-center gap-3">
      <span className="max-sm:hidden">
        <ServiceIcon name={name} category={category} />
      </span>
      <span className="min-w-0">
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-sm font-medium">{name}</span>
          {manual && <LabelChip kind="manual" />}
        </span>
        <span className="mt-0.5 block text-xs text-gray-500">{detail}</span>
      </span>
    </span>
  )
}

export function SkeletonRows({ columns }: { columns: number }) {
  return Array.from({ length: 4 }, (_, i) => (
    <tr key={i} className="border-t border-gray-100">
      <td colSpan={columns} className={cell}>
        <Skeleton className="h-9 w-full" />
      </td>
    </tr>
  ))
}

/** Count on the left, total on the right. */
export function TableFooter({ count, total }: { count: string; total: ReactNode }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-t border-gray-200 bg-gray-50 px-4 py-4 text-xs text-gray-500 sm:px-6">
      <p>{count}</p>
      {total}
    </div>
  )
}

/** Centered message in place of an empty table. */
export function EmptyTable({ children }: { children: ReactNode }) {
  return <div className="grid justify-items-center gap-4 border-t border-gray-100 px-6 py-12 text-center text-sm text-gray-500">{children}</div>
}
