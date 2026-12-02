import { useState } from 'react'
import PageHeader from '../components/PageHeader'
import { ButtonLink, Card } from '../components/ui'

const categories = [
  'All',
  'Getting started',
  'Subscriptions',
  'Payments',
  'Privacy & security',
]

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
  const [category, setCategory] = useState('All')

  const filteredFaqs = faqs.filter((faq) => {
    const matchesSearch =
      `${faq.category} ${faq.question} ${faq.answer}`
        .toLowerCase()
        .includes(search.trim().toLowerCase())

    const matchesCategory =
      category === 'All' || faq.category === category

    return matchesSearch && matchesCategory
  })

  function resetFilters() {
    setSearch('')
    setCategory('All')
  }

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

        <div className="mt-3 flex flex-wrap items-center gap-3 sm:flex-nowrap">
          <input
            id="faq-search"
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search frequently asked questions..."
            className="min-w-0 flex-1 rounded-lg border border-gray-300 bg-white px-4 py-3"
          />

          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="rounded-lg border border-gray-300 px-4 py-3 text-sm font-medium hover:bg-gray-100"
            >
              Clear search
            </button>
          )}
        </div>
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

        <div
          className="mb-4 flex flex-wrap gap-2"
          role="group"
          aria-label="FAQ categories"
        >
          {categories.map((item) => (
            <button
              key={item}
              type="button"
              aria-pressed={category === item}
              onClick={() => setCategory(item)}
              className={`rounded-full border px-4 py-2 text-sm font-medium transition-colors ${
                category === item
                  ? 'border-teal-700 bg-teal-700 text-white'
                  : 'border-gray-300 bg-white hover:bg-gray-100'
              }`}
            >
              {item}
            </button>
          ))}
        </div>

        <p
          role="status"
          className="mb-4 text-sm text-gray-500"
        >
          {filteredFaqs.length}{' '}
          {filteredFaqs.length === 1
            ? 'question'
            : 'questions'} found
        </p>

        <div className="grid gap-3">
          {filteredFaqs.map((faq) => (
            <Card key={faq.question}>
              <details>
                <summary className="cursor-pointer font-medium">
                  {faq.question}
                </summary>

                <div className="mt-3">
                  <span className="inline-block rounded-full bg-teal-50 px-3 py-1 text-xs font-medium text-teal-700">
                    {faq.category}
                  </span>

                  <p className="mt-3 text-sm text-gray-500">
                    {faq.answer}
                  </p>
                </div>
              </details>
            </Card>
          ))}

          {filteredFaqs.length === 0 && (
            <Card>
              <div className="py-4 text-center">
                <h3 className="font-semibold">
                  No matching questions
                </h3>

                <p className="mt-2 text-sm text-gray-500">
                  Try a different search or select another category.
                </p>

                <button
                  type="button"
                  onClick={resetFilters}
                  className="mt-4 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800"
                >
                  Reset filters
                </button>
              </div>
            </Card>
          )}
        </div>
      </section>
    </div>
  )
}