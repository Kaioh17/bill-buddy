import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { LoadError } from '../components/dashboard/Section'
import PageHeader from '../components/PageHeader'
import { Alert, Button, ButtonLink, Card, Field, SelectField } from '../components/ui'
import {
  ApiError,
  addManualSubscription,
  deleteManualSubscription,
  editManualSubscription,
  getSubscriptions,
  type Frequency,
  type ManualInput,
  type Subscription,
} from '../lib/api'
import { focusFirstError, GENERIC_ERROR, type Errors } from '../lib/form'
import { toDay } from '../lib/format'
import { validateManual } from '../lib/manual'
import { useApi } from '../lib/useApi'

/** Add (`/subscriptions/new`) or edit (`/subscriptions/:id/edit`) a manual subscription (FR 4a). */
export default function ManualSubscription() {
  const { id } = useParams()
  return id ? <Edit id={id} /> : <Screen />
}

/** Loads the list and picks the entry, there is no single-item route. Detected rows are not editable. */
function Edit({ id }: { id: string }) {
  const { data, error, retry } = useApi(getSubscriptions)
  const existing = data?.find((s) => s.id === id && s.label === 'manual')

  if (existing) return <Screen existing={existing} />
  return (
    <div className="page">
      <title>Edit subscription - Bill Buddy</title>
      <PageHeader title="Edit subscription" lede="Change the details of a subscription you added." />
      <Card className="mt-7">
        {error ? (
          <LoadError what="this subscription" message={error} onRetry={retry} />
        ) : data ? (
          <>
            <p className="text-sm text-gray-500">We could not find that subscription. It may have been deleted.</p>
            <ButtonLink to="/subscriptions" className="mt-6">
              Back to subscriptions
            </ButtonLink>
          </>
        ) : (
          <p className="text-sm text-gray-500" role="status">
            Loading...
          </p>
        )}
      </Card>
    </div>
  )
}

const FIELDS = ['name', 'amount', 'frequency', 'next_expected_date'] as const

function Screen({ existing }: { existing?: Subscription }) {
  const navigate = useNavigate()
  const [errors, setErrors] = useState<Errors>({})
  const [formError, setFormError] = useState<string>()
  const [busy, setBusy] = useState(false)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [today] = useState(() => toDay(new Date()))
  const heading = existing ? 'Edit subscription' : 'Add subscription'

  /** Runs a save or delete, then goes back to the list. Server messages land on their field. */
  async function submit(form: HTMLFormElement | null, action: () => Promise<unknown>) {
    setBusy(true)
    try {
      await action()
      navigate('/subscriptions')
    } catch (err) {
      const apiErr = err instanceof ApiError ? err : null
      const fields = { ...apiErr?.fields }
      setErrors(fields)
      if (form && Object.keys(fields).length) focusFirstError(form, fields)
      else setFormError(apiErr?.message ?? GENERIC_ERROR)
      setBusy(false)
    }
  }

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const data = new FormData(form)
    const [name, amount, frequency, next_expected_date] = FIELDS.map((f) => String(data.get(f) ?? ''))
    const input: ManualInput = { name: name.trim(), amount: amount.trim(), frequency: frequency as Frequency, next_expected_date }

    const next = validateManual(input, today, existing?.next_expected_date)
    setErrors(next)
    setFormError(undefined)
    if (Object.keys(next).length) return focusFirstError(form, next)

    void submit(form, () => (existing ? editManualSubscription(existing.id, input) : addManualSubscription(input)))
  }

  return (
    <div className="page">
      <title>{`${heading} - Bill Buddy`}</title>
      <PageHeader
        title={heading}
        lede="Track a payment we cannot see in your bank. It is labeled manual and counts in your totals."
      />
      <Card className="mt-7 max-w-2xl">
        <form noValidate onSubmit={onSubmit} className="grid gap-5 sm:grid-cols-2">
          {formError && (
            <div className="sm:col-span-2">
              <Alert tone="error">{formError}</Alert>
            </div>
          )}
          <Field
            label="Name"
            name="name"
            defaultValue={existing?.name}
            maxLength={100}
            autoComplete="off"
            placeholder="Local Gym"
            error={errors.name}
            className="sm:col-span-2"
          />
          <Field
            label="Amount (USD)"
            name="amount"
            defaultValue={existing?.amount}
            inputMode="decimal"
            autoComplete="off"
            placeholder="30.00"
            error={errors.amount}
          />
          <SelectField label="Billing frequency" name="frequency" defaultValue={existing?.frequency ?? 'MONTHLY'} error={errors.frequency}>
            <option value="WEEKLY">Weekly</option>
            <option value="MONTHLY">Monthly</option>
            <option value="YEARLY">Yearly</option>
          </SelectField>
          <Field
            label="Next payment date"
            name="next_expected_date"
            type="date"
            defaultValue={existing?.next_expected_date}
            min={existing && existing.next_expected_date < today ? existing.next_expected_date : today}
            error={errors.next_expected_date}
            className="sm:col-span-2"
          />

          <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
            <Button type="submit" disabled={busy} aria-busy={busy}>
              {busy ? 'Saving...' : 'Save'}
            </Button>
            <ButtonLink to="/subscriptions" variant="soft">
              Cancel
            </ButtonLink>
            {existing && !confirmingDelete && (
              <Button type="button" variant="danger" disabled={busy} onClick={() => setConfirmingDelete(true)} className="sm:ml-auto">
                Delete
              </Button>
            )}
          </div>

          {existing && confirmingDelete && (
            <div role="alertdialog" aria-label="Confirm delete" className="grid gap-3 rounded-lg bg-red-50 p-4 sm:col-span-2">
              <p className="text-sm text-red-800">
                Delete {existing.name}? It is removed from your list and your totals. This cannot be undone.
              </p>
              <div className="flex flex-wrap gap-3">
                <Button
                  type="button"
                  variant="danger"
                  disabled={busy}
                  autoFocus
                  onClick={() => void submit(null, () => deleteManualSubscription(existing.id))}
                >
                  {busy ? 'Deleting...' : 'Yes, delete'}
                </Button>
                <Button type="button" variant="soft" disabled={busy} onClick={() => setConfirmingDelete(false)}>
                  Keep it
                </Button>
              </div>
            </div>
          )}
        </form>
        <p className="mt-6 text-sm text-gray-500">
          Detected subscriptions come from your bank and cannot be edited here.{' '}
          <Link to="/subscriptions" className="font-medium text-secondary-600 underline underline-offset-4 hover:text-secondary-700">
            Back to the list
          </Link>
        </p>
      </Card>
    </div>
  )
}
