import {
  BankIcon,
  CalendarBlankIcon,
  CheckCircleIcon,
  PlusIcon,
  type Icon,
} from '@phosphor-icons/react'
import { Link } from 'react-router'
import ServiceIcon from '../components/ServiceIcon'
import SkipLink from '../components/SkipLink'
import { ButtonLink } from '../components/ui'
import { money, sumMoney } from '../lib/format'

// Illustration only. The cards that show it are labelled or hidden from screen readers.
const BILLS = [
  { name: 'Netflix', category: 'Entertainment', amount: 19.57 },
  { name: 'OpenAI', category: 'General services', amount: 20 },
  { name: 'Spotify', category: 'Entertainment', amount: 12.65 },
]
const GYM = 30
const YEARLY = sumMoney(BILLS.map((b) => b.amount)) * 12
const YEAR = new Date().getFullYear()

const KINDS = ['Streaming', 'Music', 'Gym', 'Delivery', 'AI tools', 'Memberships']

const TILES = [
  {
    title: 'Streaming and music',
    text: 'Every plan you pay for, with the day it is expected to come out.',
    photo: '/photos/music.webp',
    look: 'md:col-span-3',
  },
  {
    title: 'Delivery passes',
    text: 'Those small memberships that feel like nothing? Counted too.',
    photo: '/photos/delivery.webp',
    look: 'md:col-span-2',
  },
  {
    title: 'Check in when it suits you',
    text: 'One screen on a quiet Sunday. No spreadsheet.',
    photo: '/photos/home.webp',
    look: 'md:col-span-2',
  },
  {
    title: 'Bills on the go',
    text: 'Your next bill is a glance away on your phone.',
    photo: '/photos/on-the-go.webp',
    look: 'md:col-span-3',
  },
]

const STEPS: [title: string, text: string, glyph: Icon][] = [
  ['Connect your bank', 'We scan for payments that repeat, like Netflix or Spotify, and list them for you.', BankIcon],
  ["Add what we can't see", 'Pay your local gym in person? Add it by hand. It is labeled Manual and counts in your totals.', PlusIcon],
  ['See what is next', 'A clear list of what is due in the next 30 days, and what a full year adds up to.', CalendarBlankIcon],
]

const POINTS = [
  'Every bill in the next 30 days, in date order',
  'What a full year adds up to, by category',
  'Manual items count in your totals',
]

const wrap = 'mx-auto w-full max-w-6xl px-4 sm:px-8'
const h2 = 'font-serif text-4xl leading-[1.05] font-medium tracking-tight text-balance sm:text-5xl'
const panel = 'rounded-3xl bg-linear-to-br from-secondary-700 to-secondary-600 text-white [&_:focus-visible]:outline-white'
const textLink = 'inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-medium hover:bg-gray-100'

function Brand({ children }: { children: string }) {
  return (
    <span className="inline-flex items-center gap-2">
      <img src="/favicon.svg" width={28} height={28} alt="" />
      {children}
    </span>
  )
}

function Actions({ className = '' }: { className?: string }) {
  return (
    <div className={`flex flex-wrap gap-3 ${className}`}>
      <ButtonLink to="/signup" variant="inverse" arrow>
        Create your account
      </ButtonLink>
      <ButtonLink to="/login" variant="outline">
        Log in
      </ButtonLink>
    </div>
  )
}

/** The photo and the floating gym card beside the headline. */
function HeroArt() {
  return (
    <div className="relative mx-auto w-full max-w-sm text-gray-900">
      <img
        src="/photos/on-the-go.webp"
        alt=""
        width={1600}
        height={900}
        className="aspect-[4/5] w-full rounded-2xl object-cover object-[58%_center]"
      />
      {/* Illustration, not the visitor's data. */}
      <div aria-hidden className="absolute top-5 right-3 flex items-center gap-3 rounded-xl bg-primary p-3 shadow-float">
        <ServiceIcon name="Planet Fitness" category="Health and fitness" />
        <p className="text-xs">
          <span className="block font-semibold">Planet Fitness · {money(GYM)}</span>
          <span className="text-gray-500">Manual · Dec 30</span>
        </p>
      </div>
    </div>
  )
}

/** Public home page. It has its own header and footer, so it sits outside Shell. */
export default function Landing() {
  return (
    // The landing page is a deeper green than the app: re-point the teal tokens for this subtree.
    <div className="min-h-[100dvh] [--color-secondary-50:#e3efe7] [--color-secondary-600:#17644a] [--color-secondary-700:#0f4a36]">
      <title>Bill Buddy - Track your subscriptions</title>
      <SkipLink />

      <header className="flex w-full items-center justify-between gap-4 px-2 py-3 sm:px-4">
        <p className="font-serif text-lg">
          <Brand>Bill Buddy</Brand>
        </p>
        <nav aria-label="Page sections" className="hidden rounded-lg bg-primary px-1 md:flex">
          <a href="#how-it-works" className={textLink}>
            How it works
          </a>
          <a href="#why" className={textLink}>
            Why Bill Buddy
          </a>
        </nav>
        <nav aria-label="Account" className="flex items-center gap-2">
          <Link to="/login" className={textLink}>
            Log in
          </Link>
          <ButtonLink to="/signup" arrow>
            Sign up
          </ButtonLink>
        </nav>
      </header>

      <main id="main">
        <div className={wrap}>
          <section className={`${panel} grid animate-rise items-center gap-10 p-6 sm:p-10 lg:grid-cols-2`}>
            <div>
              <p className="inline-block rounded-md bg-white/15 px-3 py-1.5 text-xs font-medium">
                Your bills, in one clear view
              </p>
              <h1 className="mt-5 font-serif text-5xl leading-none font-medium tracking-tight text-balance sm:text-7xl">
                Every subscription, one calm view.
              </h1>
              <p className="mt-6 max-w-md">
                Bill Buddy finds the recurring payments in your bank, shows you what is due next, and adds up what a year
                of them really costs.
              </p>
              <Actions className="mt-8" />
            </div>
            <HeroArt />
          </section>
        </div>

        <section aria-label="What we track" className={`${wrap} py-10 text-center`}>
          <p className="text-lg text-balance">
            Netflix, Spotify, your gym, a delivery pass. We spot the ones that repeat.
          </p>
          <ul className="mt-4 flex flex-wrap justify-center gap-3">
            {KINDS.map((kind) => (
              <li key={kind} className="rounded-lg bg-primary px-4 py-2 text-sm font-medium">
                {kind}
              </li>
            ))}
          </ul>
        </section>

        <section id="why" className={`${wrap} scroll-mt-6 py-10`}>
          <h2 className={`${h2} max-w-md`}>The small monthly ones add up.</h2>
          <p className="mt-4 max-w-xs text-gray-500">
            Most of us lose track of a few. Bill Buddy puts them in one place so nothing sneaks up on you.
          </p>
          <ul className="mt-8 grid gap-4 md:grid-cols-5">
            {TILES.map(({ title, text, photo, look }) => (
              <li
                key={title}
                className={`relative flex min-h-72 flex-col justify-end overflow-hidden rounded-2xl p-5 text-white ${look}`}
              >
                <img src={photo} alt="" loading="lazy" className="absolute inset-0 size-full object-cover" />
                {/* Darkens the foot of the photo so the white text stays readable. */}
                <div aria-hidden className="absolute inset-0 bg-linear-to-t from-black/85 via-black/50 to-transparent" />
                <h3 className="relative font-serif text-2xl">{title}</h3>
                <p className="relative mt-1 max-w-xs text-sm">{text}</p>
              </li>
            ))}
          </ul>
        </section>

        <section id="how-it-works" className={`${wrap} scroll-mt-6 py-10`}>
          <h2 className={h2}>How it works</h2>
          <p className="mt-3 text-gray-500">Three steps, and you are done. No spreadsheets.</p>
          <ol className="mt-8 grid gap-4 md:grid-cols-3">
            {STEPS.map(([title, text, Glyph], i) => (
              <li key={title} className="relative rounded-2xl bg-primary p-5 shadow-float">
                <span aria-hidden className="absolute top-3 right-5 font-serif text-5xl text-secondary-200">
                  {i + 1}
                </span>
                <span className="grid size-10 place-items-center rounded-lg bg-secondary-50 text-secondary-700">
                  <Glyph size={20} aria-hidden />
                </span>
                <h3 className="mt-5 font-serif text-2xl">{title}</h3>
                <p className="mt-2 text-sm text-gray-500">{text}</p>
              </li>
            ))}
          </ol>
        </section>

        <div className={`${wrap} py-10`}>
          <section className="grid items-center gap-8 rounded-3xl bg-secondary-50 p-6 sm:p-10 lg:grid-cols-2">
            <div>
              <h2 className={h2}>Know what is due before it is due.</h2>
              <ul className="mt-6 grid gap-3 text-sm font-medium">
                {POINTS.map((point) => (
                  <li key={point} className="flex items-center gap-2">
                    <CheckCircleIcon size={22} weight="fill" aria-hidden className="shrink-0 text-secondary-600" />
                    {point}
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-xl bg-primary p-4 shadow-float">
              <div className="flex items-start justify-between gap-3">
                <h3 className="font-serif text-xl">Coming up</h3>
                <span className="rounded-md bg-amber-100 px-2 py-1 text-xs font-medium text-amber-900">Sample data</span>
              </div>
              <p className="text-xs text-gray-500">Your next 3 bills · next 30 days</p>
              <ul className="mt-2 divide-y divide-gray-200 border-b border-gray-200">
                {BILLS.map((b) => (
                  <li key={b.name} className="flex items-center gap-3 py-3">
                    <ServiceIcon name={b.name} category={b.category} />
                    <p className="min-w-0 flex-1 text-sm font-semibold">
                      {b.name}
                      <span className="block text-xs font-normal text-gray-500">{b.category}</span>
                    </p>
                    <p className="text-right text-sm font-semibold tabular-nums">
                      {money(b.amount)}
                      <span className="block text-xs font-normal text-gray-500">Dec 22 · in 20 days</span>
                    </p>
                  </li>
                ))}
              </ul>
              <p className="flex items-baseline justify-between pt-3 text-sm text-gray-500">
                A year of these
                <span className="font-serif text-2xl text-gray-900">{money(YEARLY)}</span>
              </p>
            </div>
          </section>
        </div>

        <div className={`${wrap} py-10`}>
          <section className={`${panel} px-6 py-12 text-center sm:py-16`}>
            <h2 className="mx-auto max-w-md font-serif text-5xl leading-none font-medium tracking-tight text-balance sm:text-6xl">
              Ready for a calmer month?
            </h2>
            <p className="mx-auto mt-5 max-w-sm text-balance">Connect your bank, check your list, and see what is next.</p>
            <Actions className="mt-8 justify-center" />
          </section>
        </div>
      </main>

      <footer className={`${wrap} flex items-center justify-between pb-8 text-sm text-gray-500`}>
        <p>
          <Brand>{`© ${YEAR} Bill Buddy`}</Brand>
        </p>
        <nav aria-label="Footer" className="flex">
          <Link to="/login" className={textLink}>
            Log in
          </Link>
          <Link to="/signup" className={textLink}>
            Sign up
          </Link>
        </nav>
      </footer>
    </div>
  )
}
