import { BankIcon, PlusIcon } from '@phosphor-icons/react'
import { useState } from 'react'
import { ApiError, linkSandboxBank } from '../../lib/api'
import { GENERIC_ERROR } from '../../lib/form'
import PageHeader from '../PageHeader'
import { Alert, Button, ButtonLink, Card } from '../ui'

/** What a new user sees in place of the dashboard. */
export default function Welcome({ onLinked }: { onLinked: () => void }) {
  const [linking, setLinking] = useState(false)
  const [error, setError] = useState<string>()
  // TODO: Plaid Link. Until then only dev can link a bank (the sandbox one).
  const canLink = import.meta.env.DEV

  async function link() {
    setLinking(true)
    setError(undefined)
    try {
      await linkSandboxBank()
      onLinked()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : GENERIC_ERROR)
      setLinking(false)
    }
  }

  return (
    <div className="page">
      <title>Dashboard - Bill Buddy</title>
      <PageHeader title="Welcome to Bill Buddy" lede="One step before your numbers show up." />
      <Card className="mt-7">
        <div className="mx-auto grid max-w-md justify-items-center py-8 text-center sm:py-12">
          <span className="grid size-14 place-items-center rounded-xl bg-secondary-50 text-secondary-600">
            <BankIcon size={28} aria-hidden />
          </span>
          <h2 className="mt-5 text-lg font-semibold tracking-tight">
            {canLink ? 'Connect your bank to get started' : 'Add your first subscription'}
          </h2>
          <p className="mt-2 text-sm text-gray-500">
            {canLink
              ? 'We look for payments that repeat, then show your subscriptions, monthly spend and what is due next.'
              : 'Bank linking is not available in this version yet. Add a subscription yourself to see your monthly spend and what is due next.'}
          </p>
          {error && (
            <div className="mt-5">
              <Alert tone="error">{error}</Alert>
            </div>
          )}
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            {canLink && (
              <Button disabled={linking} onClick={link}>
                <BankIcon size={16} aria-hidden />
                {linking ? 'Linking...' : 'Link the sandbox bank'}
              </Button>
            )}
            <ButtonLink to="/subscriptions/new" variant={canLink ? 'soft' : 'solid'}>
              <PlusIcon size={16} aria-hidden />
              Add one manually
            </ButtonLink>
          </div>
          {linking && (
            <p role="status" className="mt-4 text-xs text-gray-500">
              Fetching your transactions. This can take up to a minute.
            </p>
          )}
        </div>
      </Card>
    </div>
  )
}
