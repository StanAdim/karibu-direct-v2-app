<script setup lang="ts">
definePageMeta({
  layout: 'public',
})

useSeoMeta({
  title: 'Help center',
  description: 'Answers about discovering events, buying tickets, and hosting on our platform.',
})

interface Faq {
  q: string
  a: string
  to?: string
  toLabel?: string
}

interface Category {
  id: string
  title: string
  description: string
  icon: string
  faqs: Faq[]
}

const categories: Category[] = [
  {
    id: 'discover',
    title: 'Discovering events',
    description: 'Find events by city, category, and date.',
    icon: 'i-lucide-compass',
    faqs: [
      {
        q: 'How do I find events near me?',
        a: 'Open Explore and filter by location, category, and date. Select any event to see its full details, schedule, and ticket options.',
        to: '/explore-events',
        toLabel: 'Explore events',
      },
      {
        q: 'Can I save events for later?',
        a: 'Yes. Sign in and save an event to find it again from your saved list in your attendee account.',
        to: '/attendee/saved',
        toLabel: 'View saved events',
      },
    ],
  },
  {
    id: 'tickets',
    title: 'Tickets & payments',
    description: 'Buying, finding, and using your tickets.',
    icon: 'i-lucide-ticket',
    faqs: [
      {
        q: 'Where can I find my tickets after purchase?',
        a: 'All of your tickets live in your attendee account under Tickets. Show the QR code at the entrance for check-in.',
        to: '/attendee/tickets',
        toLabel: 'Go to my tickets',
      },
      {
        q: 'Which payment methods are accepted?',
        a: 'Available payment options are shown at checkout and depend on the event and your region.',
      },
      {
        q: 'Can I get a refund?',
        a: 'Refund rules are set by each organizer and shown on the event page. If you have a problem with an order, contact support with your order reference.',
        to: '/support',
        toLabel: 'Contact support',
      },
    ],
  },
  {
    id: 'account',
    title: 'Account & sign in',
    description: 'Creating an account and recovering access.',
    icon: 'i-lucide-user',
    faqs: [
      {
        q: 'How do I create an account?',
        a: 'Choose Create account, enter your details, and you can start saving events and buying tickets right away.',
        to: '/auth/create-account',
        toLabel: 'Create account',
      },
      {
        q: 'I forgot my password. What now?',
        a: 'Use the “Forgot password” link on the sign-in page and we will email you a link to reset it.',
        to: '/auth/login',
        toLabel: 'Go to sign in',
      },
    ],
  },
  {
    id: 'hosting',
    title: 'Hosting an event',
    description: 'Create events, sell tickets, and track results.',
    icon: 'i-lucide-megaphone',
    faqs: [
      {
        q: 'How do I become an organizer?',
        a: 'Sign in and submit an organizer application. Once approved you can create events, manage ticket types, and track performance from the organizer dashboard.',
        to: '/organizer/dashboard',
        toLabel: 'Host an event',
      },
      {
        q: 'How much does it cost to host?',
        a: 'Plans differ by event allowance, attendee limits, and ticket fee. See the pricing page for a full comparison.',
        to: '/pricing',
        toLabel: 'View pricing',
      },
      {
        q: 'How do I manage my subscription?',
        a: 'Open Billing in your organizer dashboard to change plan, review invoices, or cancel at the end of the period.',
        to: '/organizer/billing',
        toLabel: 'Open billing',
      },
    ],
  },
]

const query = ref('')
const activeCategory = ref<string>('all')
const openKey = ref<string | null>('discover-0')

const normalized = computed(() => query.value.trim().toLowerCase())

const filteredCategories = computed(() =>
  categories
    .filter(cat => activeCategory.value === 'all' || cat.id === activeCategory.value)
    .map(cat => ({
      ...cat,
      items: cat.faqs
        .map((faq, index) => ({ faq, key: `${cat.id}-${index}` }))
        .filter(({ faq }) =>
          !normalized.value
          || faq.q.toLowerCase().includes(normalized.value)
          || faq.a.toLowerCase().includes(normalized.value),
        ),
    }))
    .filter(cat => cat.items.length > 0),
)

const resultCount = computed(() =>
  filteredCategories.value.reduce((sum, cat) => sum + cat.items.length, 0),
)

function selectCategory(id: string) {
  activeCategory.value = activeCategory.value === id ? 'all' : id
  query.value = ''
  if (import.meta.client) {
    document.getElementById('help-faq')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
}

function toggle(key: string) {
  openKey.value = openKey.value === key ? null : key
}

function clearFilters() {
  query.value = ''
  activeCategory.value = 'all'
}
</script>

<template>
  <div class="public-container public-section">
    <!-- Hero + search -->
    <PublicMotionReveal
      tag="header"
      variant="fade-up"
      class="mx-auto max-w-3xl text-center"
    >
      <p class="public-eyebrow">
        Support
      </p>
      <h1 class="public-heading-xl mt-2">
        How can we help?
      </h1>
      <p class="public-prose-muted mx-auto mt-3 max-w-2xl">
        Answers to common questions about discovering events, tickets, and hosting on our platform.
      </p>

      <form
        class="relative mx-auto mt-6 max-w-xl"
        role="search"
        @submit.prevent
      >
        <label
          for="help-search"
          class="sr-only"
        >Search help articles</label>
        <AppLucideIcon
          name="i-lucide-search"
          class="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-slate-400"
          aria-hidden="true"
        />
        <input
          id="help-search"
          v-model="query"
          type="search"
          autocomplete="off"
          placeholder="Search for tickets, refunds, hosting…"
          class="w-full rounded-full border border-slate-200 bg-white py-3 pl-11 pr-11 text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-primary-500 focus:ring-2 focus:ring-primary-500/30 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
        >
        <button
          v-if="query"
          type="button"
          class="absolute right-3 top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
          aria-label="Clear search"
          @click="query = ''"
        >
          <AppLucideIcon
            name="i-lucide-x"
            class="size-3.5"
            aria-hidden="true"
          />
        </button>
      </form>
    </PublicMotionReveal>

    <!-- Category cards -->
    <div class="mx-auto mt-10 grid max-w-5xl gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <PublicMotionReveal
        v-for="(cat, i) in categories"
        :key="cat.id"
        variant="fade-up"
        :delay="i * 60"
        class="h-full"
      >
        <button
          type="button"
          class="group flex h-full w-full flex-col items-start rounded-2xl border bg-white p-5 text-left transition hover:-translate-y-0.5 hover:shadow-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 dark:bg-slate-900"
          :class="activeCategory === cat.id
            ? 'border-primary-500 ring-1 ring-primary-500'
            : 'border-slate-200 dark:border-slate-800'"
          :aria-pressed="activeCategory === cat.id"
          @click="selectCategory(cat.id)"
        >
          <span class="flex size-10 items-center justify-center rounded-xl bg-primary-50 text-primary-600 transition group-hover:bg-primary-500 group-hover:text-white dark:bg-primary-500/15 dark:text-primary-300">
            <AppLucideIcon
              :name="cat.icon"
              class="size-5"
              aria-hidden="true"
            />
          </span>
          <span class="mt-3 font-bold text-slate-900 dark:text-white">{{ cat.title }}</span>
          <span class="mt-1 text-sm text-slate-500 dark:text-slate-400">{{ cat.description }}</span>
        </button>
      </PublicMotionReveal>
    </div>

    <!-- FAQ -->
    <section
      id="help-faq"
      class="mx-auto mt-14 max-w-3xl scroll-mt-28"
      aria-live="polite"
    >
      <div class="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 class="public-heading-lg">
          {{ normalized ? 'Search results' : 'Frequently asked questions' }}
        </h2>
        <button
          v-if="normalized || activeCategory !== 'all'"
          type="button"
          class="text-sm font-semibold text-primary-600 hover:text-primary-700 dark:text-primary-400"
          @click="clearFilters"
        >
          Clear filters
        </button>
      </div>
      <p
        v-if="normalized"
        class="mb-4 text-sm text-slate-500 dark:text-slate-400"
      >
        {{ resultCount }} {{ resultCount === 1 ? 'result' : 'results' }} for “{{ query.trim() }}”
      </p>

      <div
        v-if="filteredCategories.length"
        class="space-y-8"
      >
        <div
          v-for="cat in filteredCategories"
          :key="cat.id"
        >
          <h3 class="mb-2 flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            <AppLucideIcon
              :name="cat.icon"
              class="size-3.5 text-primary-500"
              aria-hidden="true"
            />
            {{ cat.title }}
          </h3>
          <div class="public-card-surface divide-y divide-slate-100 dark:divide-slate-800">
            <div
              v-for="{ faq, key } in cat.items"
              :key="key"
            >
              <button
                type="button"
                class="flex w-full items-center justify-between gap-4 px-5 py-4 text-left font-semibold text-slate-900 focus:outline-none focus-visible:bg-slate-50 dark:text-white dark:focus-visible:bg-slate-800/60"
                :aria-expanded="openKey === key"
                :aria-controls="`faq-${key}`"
                @click="toggle(key)"
              >
                {{ faq.q }}
                <AppLucideIcon
                  name="i-lucide-chevron-right"
                  class="size-4 text-slate-400 transition-transform"
                  :class="openKey === key ? 'rotate-90' : ''"
                  aria-hidden="true"
                />
              </button>
              <div
                v-show="openKey === key"
                :id="`faq-${key}`"
                class="px-5 pb-4 text-sm leading-relaxed text-slate-600 dark:text-slate-400"
              >
                <p>{{ faq.a }}</p>
                <NuxtLink
                  v-if="faq.to"
                  :to="faq.to"
                  class="link mt-2 inline-block font-semibold"
                >
                  {{ faq.toLabel }} →
                </NuxtLink>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- No results -->
      <div
        v-else
        class="public-card-surface p-8 text-center"
      >
        <AppLucideIcon
          name="i-lucide-search"
          class="mx-auto size-7 text-slate-300"
          aria-hidden="true"
        />
        <h3 class="mt-3 text-lg font-bold text-slate-900 dark:text-white">
          No matches found
        </h3>
        <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Try different keywords, or reach out and we'll help directly.
        </p>
        <div class="mt-5 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            class="btn-outline"
            @click="clearFilters"
          >
            Reset search
          </button>
          <NuxtLink
            to="/support"
            class="btn-primary"
          >
            Contact support
          </NuxtLink>
        </div>
      </div>
    </section>

    <!-- Community -->
    <PublicMotionReveal
      id="community"
      class="mx-auto mt-14 max-w-3xl scroll-mt-28"
    >
      <div class="public-card-surface flex flex-col gap-4 p-6 sm:flex-row sm:items-center">
        <span class="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary-600 dark:bg-primary-500/15 dark:text-primary-300">
          <AppLucideIcon
            name="i-lucide-users"
            class="size-5"
            aria-hidden="true"
          />
        </span>
        <div class="flex-1">
          <h2 class="font-bold text-slate-900 dark:text-white">
            Community
          </h2>
          <p class="mt-1 text-sm text-slate-600 dark:text-slate-400">
            We are building tools for local scenes and global communities alike. For partnership or press inquiries, get in touch.
          </p>
        </div>
        <NuxtLink
          to="/support"
          class="btn-outline shrink-0"
        >
          Get in touch
        </NuxtLink>
      </div>
    </PublicMotionReveal>

    <!-- Still need help -->
    <PublicMotionReveal class="mx-auto mt-6 max-w-3xl">
      <div class="public-gradient-cta flex flex-col items-center gap-3 rounded-2xl p-8 text-center text-white">
        <AppLucideIcon
          name="i-lucide-life-buoy"
          class="size-7"
          aria-hidden="true"
        />
        <h2 class="text-xl font-bold">
          Still need help?
        </h2>
        <p class="max-w-md text-sm opacity-90">
          Our team can help with account issues, organizer onboarding, and platform feedback.
        </p>
        <NuxtLink
          to="/support"
          class="mt-1 inline-flex items-center justify-center rounded-xl bg-white px-5 py-2.5 text-sm font-bold text-primary-700 shadow transition hover:bg-slate-50"
        >
          Contact support
        </NuxtLink>
      </div>
    </PublicMotionReveal>
  </div>
</template>
