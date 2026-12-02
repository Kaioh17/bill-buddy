import { useState } from 'react'
import PageHeader from '../components/PageHeader'
import { ButtonLink, Card } from '../components/ui'

const faqs = [
  {
    category: 'Getting started',
    question: 'What is Bill Buddy?',
    answer:
      'Bill Buddy helps you track recurring payments, manage subscriptions, and understand your monthly spending.',
  },
  {
    category: 'Subscriptions',
    question: 'How do I add a subscription?',
    answer:
      'Go to the Subscriptions page and select Add subscription. Enter your subscription details and save.',
  },
  {
    category: 'Subscriptions',
    question: 'How are recurring payments detected?',
    answer:
      'Bill Buddy looks for repeating payments in your imported bank transactions to identify possible subscriptions.',
  },
  {
    category: 'Subscriptions',
    question: 'What is a likely subscription?',
    answer:
      'A likely subscription is a recurring payment that Bill Buddy has identified for you to review, confirm, or dismiss.',
  },
  {
    category: 'Payments',
    question: 'Where can I view upcoming payments?',
    answer:
      'Visit the Payments page to review your payment schedule and payment history.',
  },
  {
    category: 'Privacy & security',
    question: 'Does Bill Buddy store my banking password?',
    answer:
      'Bill Buddy uses Plaid for bank integration rather than collecting your banking password directly.',
  },
  {
    category: 'Privacy & security',
    question: 'Is my demo account using real bank data?',
    answer:
      'No. In mock mode, Bill Buddy displays sample data for development and testing.',
  },
]

export default function Help() {
  const [search, setSearch] = useState('')

  const filteredFaqs = faqs.filter((faq) =>
    `${faq.category} ${faq.question} ${faq.answer}`
      .toLowerCase()
      .includes(search.trim().toLowerCase()),
  )

  return (
    <div className="page">
      <title>Help & Support - Bill Buddy</title>

      <PageHeader
        title="Help & Support"
        lede="Find answers and get the most out of Bill Buddy."
      />

      <Card className="mt-7">
        <label
          htmlFor="faq-search"
          className="font-medium"
        >
          How can we help you?
        </label>

        <input
          id="faq-search"
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search frequently asked questions..."
          className="mt-3 w-full rounded-lg border border-gray-300 bg-white px-4 py-3"
        />
      </Card>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Card>
          <h2 className="font-semibold">Dashboard</h2>
          <p className="mt-2 text-sm text-gray-500">
            Review your monthly spending and upcoming bills.
          </p>
          <ButtonLink to="/dashboard" className="mt-4">
            View dashboard
          </ButtonLink>
        </Card>

        <Card>
          <h2 className="font-semibold">Subscriptions</h2>
          <p className="mt-2 text-sm text-gray-500">
            Add and manage your recurring subscriptions.
          </p>
          <ButtonLink to="/subscriptions" className="mt-4">
            View subscriptions
          </ButtonLink>
        </Card>

        <Card>
          <h2 className="font-semibold">Payments</h2>
          <p className="mt-2 text-sm text-gray-500">
            Review your payment schedule and history.
          </p>
          <ButtonLink to="/payments" className="mt-4">
            View payments
          </ButtonLink>
        </Card>
      </div>

      <section className="mt-8">
        <h2 className="mb-4 text-xl font-semibold">
          Frequently asked questions
        </h2>

        <div className="grid gap-3">
          {filteredFaqs.map((faq) => (
            <Card key={faq.question}>
              <details>
                <summary className="cursor-pointer font-medium">
                  {faq.question}
                </summary>

                <p className="mt-3 text-sm text-gray-500">
                  {faq.answer}
                </p>
              </details>
            </Card>
          ))}

          {filteredFaqs.length === 0 && (
            <Card>
              <p role="status" className="text-gray-500">
                No matching questions. Try another search.
              </p>
            </Card>
          )}
        </div>
      </section>
    </div>
  )
}