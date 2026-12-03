import {
  ShieldCheckIcon,
  DatabaseIcon,
  LockKeyIcon,
  BankIcon,
  UserCircleIcon,
  ClockIcon,
  InfoIcon,
} from '@phosphor-icons/react'
import PageHeader from '../components/PageHeader'
import { ButtonLink, Card } from '../components/ui'

const privacySections = [
  {
    icon: DatabaseIcon,
    title: 'Information we collect',
    description:
      'Bill Buddy uses your name, email address, subscription details, and imported bank transactions to provide its services.',
    items: [
      'Account registration information',
      'Subscription names, amounts, and billing frequencies',
      'Imported bank transaction information',
      'Payment history and upcoming payment estimates',
    ],
  },
  {
    icon: LockKeyIcon,
    title: 'How we protect your data',
    description:
      'Bill Buddy implements security measures to help protect your account and financial information.',
    items: [
      'Account passwords are hashed using Argon2id.',
      'Plaid access tokens are encrypted before storage.',
      'Financial records are restricted to the associated user.',
      'Authenticated sessions are required for protected features.',
    ],
  },
  {
    icon: BankIcon,
    title: 'Bank connections',
    description:
      'Bill Buddy uses Plaid to support bank connections and identify recurring financial transactions.',
    items: [
      'Bank connections are handled through Plaid.',
      'Imported transactions help identify recurring payments.',
      'Bill Buddy does not directly collect bank login passwords.',
      'The backend supports disconnecting linked accounts.',
    ],
  },
  {
    icon: UserCircleIcon,
    title: 'Your information and choices',
    description:
      'You can review and manage subscription information through your Bill Buddy account.',
    items: [
      'Add, edit, or delete manual subscriptions.',
      'Review detected recurring subscriptions.',
      'Confirm or dismiss likely subscriptions.',
      'Review payment history and spending information.',
    ],
  },
  {
    icon: ClockIcon,
    title: 'Data retention',
    description:
      'Bill Buddy imports eligible transactions from the previous 12 months for subscription detection and reporting.',
    items: [
      'Transaction history supports spending analysis.',
      'The backend supports transaction deletion when disconnecting an account.',
      'A complete production data retention policy is still under development.',
    ],
  },
  {
    icon: ShieldCheckIcon,
    title: 'Account security tips',
    description:
      'You can take additional steps to help protect your financial information.',
    items: [
      'Use a strong and unique account password.',
      'Never share your account credentials.',
      'Log out when using a shared computer.',
      'Review your subscription and payment records regularly.',
    ],
  },
]

export default function Privacy() {
  return (
    <div className="page">
      <title>Privacy & Security - Bill Buddy</title>

      <PageHeader
        title="Privacy & Security"
        lede="Understand how Bill Buddy handles and protects your information."
      />

      <Card className="mt-7 bg-secondary-50">
        <div className="flex items-start gap-4">
          <ShieldCheckIcon
            size={40}
            weight="duotone"
            className="shrink-0 text-secondary-600"
            aria-hidden
          />

          <div>
            <h2 className="text-xl font-semibold">
              Your financial privacy
            </h2>

            <p className="mt-2 text-sm leading-relaxed text-gray-600">
              Financial information is personal. Bill Buddy uses
              account and transaction information to help you
              understand recurring expenses, manage subscriptions,
              and review your spending.
            </p>
          </div>
        </div>
      </Card>

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        {privacySections.map((section) => {
          const SectionIcon = section.icon

          return (
            <Card key={section.title}>
              <div className="flex items-center gap-3">
                <div className="grid size-11 shrink-0 place-items-center rounded-lg bg-secondary-50">
                  <SectionIcon
                    size={24}
                    weight="duotone"
                    className="text-secondary-600"
                    aria-hidden
                  />
                </div>

                <h2 className="text-lg font-semibold">
                  {section.title}
                </h2>
              </div>

              <p className="mt-4 text-sm leading-relaxed text-gray-500">
                {section.description}
              </p>

              <ul className="mt-4 space-y-3">
                {section.items.map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-2 text-sm text-gray-600"
                  >
                    <span
                      className="mt-2 size-1.5 shrink-0 rounded-full bg-secondary-600"
                      aria-hidden
                    />

                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )
        })}
      </div>

      <Card className="mt-6">
        <div className="flex items-start gap-3">
          <InfoIcon
            size={26}
            className="shrink-0 text-secondary-600"
            aria-hidden
          />

          <div>
            <h2 className="font-semibold">
              About this prototype
            </h2>

            <p className="mt-2 text-sm leading-relaxed text-gray-500">
              Bill Buddy is a student software engineering project.
              Mock mode uses sample financial information.
              Production security, privacy, and data retention
              requirements are still under development.
            </p>

            <p className="mt-2 text-sm leading-relaxed text-gray-500">
              This page describes the prototype's current
              functionality and is not a finalized legal
              privacy policy.
            </p>
          </div>
        </div>
      </Card>

      <div className="mt-6 flex flex-wrap gap-3">
        <ButtonLink to="/dashboard" arrow>
          Return to dashboard
        </ButtonLink>

        <ButtonLink to="/help" variant="soft">
          Help & Support
        </ButtonLink>
      </div>
    </div>
  )
}