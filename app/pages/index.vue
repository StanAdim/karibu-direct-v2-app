<script setup lang="ts">
import type { EventCategory, EventFeaturedHeroItem, EventPublicBrowseItem } from '~/types'
import { getEventListingImageUrl } from '~/utils/eventImage'
import { eventCategoryMaterialIcon } from '~/utils/eventCategoryIcon'

definePageMeta({
  layout: 'public'
})

const { isAuthenticated, user } = useAuth()
const authStore = useAuthStore()
const router = useRouter()
const config = useRuntimeConfig()
const api = useApi()

interface LandingCategoryPill {
  id: 'all' | string
  label: string
  icon: string
}

const categoriesLoading = ref(false)
const categoriesError = ref(false)
const apiCategories = ref<EventCategory[]>([])

const activeCategoryId = ref<'all' | string>('all')

const featuredLoading = ref(true)
const featuredError = ref(false)
const featuredEvents = ref<EventPublicBrowseItem[]>([])

const heroLoading = ref(true)
const heroEvents = ref<EventFeaturedHeroItem[]>([])

function normalizeCategoriesList(raw: unknown): EventCategory[] {
  const items: Record<string, unknown>[] = []
  if (Array.isArray(raw)) {
    for (const x of raw) {
      if (x && typeof x === 'object') items.push(x as Record<string, unknown>)
    }
  }
  else if (raw && typeof raw === 'object') {
    const o = raw as Record<string, unknown>
    const list = o.data ?? o.results
    if (Array.isArray(list)) {
      for (const x of list) {
        if (x && typeof x === 'object') items.push(x as Record<string, unknown>)
      }
    }
  }
  const out: EventCategory[] = []
  for (const rec of items) {
    const id = rec.id != null ? String(rec.id) : rec.slug != null ? String(rec.slug) : ''
    if (!id) continue
    const nameRaw = rec.name ?? rec.title ?? rec.label ?? id
    out.push({
      id,
      name: String(nameRaw),
      slug: rec.slug != null ? String(rec.slug) : undefined
    })
  }
  return out
}

function extractPaginatedData<T>(raw: unknown): T[] {
  if (Array.isArray(raw)) return raw as T[]
  if (raw && typeof raw === 'object') {
    const o = raw as Record<string, unknown>
    if (Array.isArray(o.data)) return o.data as T[]
    if (Array.isArray(o.results)) return o.results as T[]
  }
  return []
}

const categoryPills = computed((): LandingCategoryPill[] => {
  const all: LandingCategoryPill = {
    id: 'all',
    label: 'All Events',
    icon: 'grid_view'
  }
  const rest = apiCategories.value.map((c): LandingCategoryPill => ({
    id: c.id,
    label: c.name,
    icon: eventCategoryMaterialIcon(c)
  }))
  return [all, ...rest]
})

async function loadLandingCategories(): Promise<void> {
  categoriesLoading.value = true
  categoriesError.value = false
  try {
    const raw = await api.get<unknown>('/events/categories/?page=1&size=100', {
      suppressErrorToast: true
    })
    apiCategories.value = normalizeCategoriesList(raw)
    if (
      activeCategoryId.value !== 'all'
      && !apiCategories.value.some(c => c.id === activeCategoryId.value)
    ) {
      activeCategoryId.value = 'all'
    }
  }
  catch {
    categoriesError.value = true
    apiCategories.value = []
  }
  finally {
    categoriesLoading.value = false
  }
}

async function loadHeroFeaturedEvents(): Promise<void> {
  heroLoading.value = true
  try {
    const raw = await api.get<unknown>('/events/public/featured?limit=8', {
      suppressErrorToast: true
    })
    if (Array.isArray(raw)) {
      heroEvents.value = raw as EventFeaturedHeroItem[]
    }
    else if (raw && typeof raw === 'object' && Array.isArray((raw as { data?: unknown }).data)) {
      heroEvents.value = (raw as { data: EventFeaturedHeroItem[] }).data
    }
    else {
      heroEvents.value = []
    }
  }
  catch {
    heroEvents.value = []
  }
  finally {
    heroLoading.value = false
  }
}

async function loadFeaturedEvents(): Promise<void> {
  featuredLoading.value = true
  featuredError.value = false
  try {
    const params = new URLSearchParams({
      page: '1',
      size: '8',
      browse_tab: 'popular'
    })
    if (activeCategoryId.value !== 'all') {
      params.append('category_id', activeCategoryId.value)
    }
    const raw = await api.get<unknown>(`/events/public/browse?${params.toString()}`, {
      suppressErrorToast: true
    })
    featuredEvents.value = extractPaginatedData<EventPublicBrowseItem>(raw)
  }
  catch {
    featuredError.value = true
    featuredEvents.value = []
  }
  finally {
    featuredLoading.value = false
  }
}

function featuredCardLocation(item: EventPublicBrowseItem): string {
  const bits = [item.venue_name, item.venue_city].filter(Boolean)
  return bits.length ? bits.join(', ') : '—'
}

function featuredDateBadge(iso: string): string {
  const d = new Date(iso)
  const month = d.toLocaleDateString('en-US', { month: 'short' }).toUpperCase()
  return `${month} ${d.getDate()}`
}

const { formatFromSource } = useCurrency()

function featuredPrice(item: EventPublicBrowseItem): string | number {
  const p = item.min_ticket_price
  if (p == null || p === 0) return 'Free'
  return formatFromSource(Number(p), item.currency || 'TZS')
}

function featuredCover(item: EventPublicBrowseItem): string {
  return getEventListingImageUrl(
    item,
    String(config.public.apiBase ?? ''),
    `https://picsum.photos/seed/home-${item.id}/800/800`
  )
}

onMounted(() => {
  void loadLandingCategories()
  void loadHeroFeaturedEvents()
  void loadFeaturedEvents()
})

watch(activeCategoryId, () => {
  void loadFeaturedEvents()
})

const popularCities = [
  { name: 'Dar es salaam', image: '/images/cities/Dar.jpeg', eventCount: 320 },
  { name: 'Arusha', image: '/images/cities/Arusha.jpeg', eventCount: 280 },
  { name: 'Dodoma', image: '/images/cities/Dodoma.jpeg', eventCount: 195 },
  { name: 'Mwanza', image: '/images/cities/Mwanza.jpeg', eventCount: 168 },
  { name: 'Mbeya', image: '/images/cities/Mbeya.jpg', eventCount: 240 },
  { name: 'Zanzibar', image: '/images/cities/Zanzibar.jpg', eventCount: 156 }
]

const howItWorks = [
  { step: 1, title: 'Find Events', icon: 'search', description: 'Browse thousands of events or search for specific interests and locations.' },
  { step: 2, title: 'Book Tickets', icon: 'local_activity', description: 'Secure your spot instantly with our fast and safe checkout process.' },
  { step: 3, title: 'Have Fun', icon: 'celebration', description: 'Get your tickets on your phone and enjoy your unforgettable experience.' }
]

const platformStats = computed(() => {
  const listed = popularCities.reduce((sum, city) => sum + city.eventCount, 0)
  return [
    { value: listed, suffix: '+', label: 'Experiences listed' },
    { value: popularCities.length, suffix: '', label: 'Cities live' },
    { value: 48, suffix: 'k+', label: 'Tickets booked' },
    { value: 120, suffix: '+', label: 'Organizers' }
  ]
})

const platformHighlights = [
  { icon: 'auto_awesome', title: 'Curated discovery', text: 'Hand-picked events and categories so the next night out is never a guess.' },
  { icon: 'confirmation_number', title: 'Fast checkout', text: 'Secure your seat in a few taps with tickets that live on your phone.' },
  { icon: 'campaign', title: 'Tools for hosts', text: 'Sell tickets, grow an audience, and run the night with one workspace.' },
  { icon: 'diversity_1', title: 'Local scenes', text: 'From Dar to Zanzibar — find what’s happening where you are, or where you’re going.' }
]

const ctaParallax = ref<HTMLElement | null>(null)
useParallaxShift(ctaParallax, 14)

function getStartedRoute(): string {
  if (isAuthenticated.value && user.value) {
    return authStore.getDefaultRoute()
  }
  return '/auth/create-account'
}

function handleSearch(query: string, location?: string) {
  router.push({
    path: '/events',
    query: { q: query, location }
  })
}

function handleViewEvent(slug: string) {
  router.push(`/events/${slug}`)
}

function handleSelectCity(city: string) {
  router.push({
    path: '/events',
    query: { location: city }
  })
}
</script>

<template>
  <div>
    <FeaturedEventHero
      :events="heroEvents"
      :loading="heroLoading"
      :fallback-image="`${config.public.appBase}/images/defaults/events-1.png`"
      title="Discover amazing events"
      highlight=" near you"
      subtitle="Find concerts, workshops, and meetups happening in your city — curated for discovery, built for memories."
      :show-search="true"
      :show-location-select="true"
      :locations="['Dar es Salaam', 'Arusha', 'Zanzibar', 'Tanga', 'Morogoro', 'Mwanza']"
      @search="handleSearch"
    />

    <section class="public-section-tight border-b border-slate-200/60 dark:border-slate-800/60">
      <div class="public-container">
        <PublicMotionReveal variant="fade-in">
        <p
          v-if="categoriesError"
          class="mb-3 text-xs font-medium text-amber-700 dark:text-amber-400"
        >
          Categories could not be loaded. You can still browse featured events.
        </p>
        <div
          class="-mx-1 flex snap-x snap-mandatory items-center gap-2 overflow-x-auto px-1 pb-3 pt-1 scrollbar-hide md:gap-3 md:pb-2"
          role="list"
          aria-label="Event categories"
        >
          <template v-if="categoriesLoading && categoryPills.length <= 1">
            <span class="snap-start px-2 text-sm text-slate-500 dark:text-slate-400">Loading categories…</span>
          </template>
          <CategoryButton
            v-for="cat in categoryPills"
            :key="cat.id"
            :label="cat.label"
            :icon="cat.icon"
            :active="activeCategoryId === cat.id"
            class="snap-start"
            role="listitem"
            @click="activeCategoryId = cat.id"
          />
        </div>
        </PublicMotionReveal>
      </div>
    </section>

    <section class="public-section public-surface-band">
      <div class="public-container">
        <PublicMotionReveal
          class="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between"
          variant="fade-up"
        >
          <div>
            <p class="public-eyebrow">
              Curated for you
            </p>
            <h2 class="public-heading-lg mt-2">
              Featured events
            </h2>
            <p class="public-prose-muted mt-2 max-w-xl">
              Hand-picked experiences trending across the community.
            </p>
          </div>
          <NuxtLink to="/events" class="public-focus-ring public-link-arrow shrink-0 rounded-lg">
            View all
            <AppLucideIcon name="arrow_forward" class="text-base" aria-hidden="true" />
          </NuxtLink>
        </PublicMotionReveal>

        <div v-if="featuredLoading" class="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          <PublicEventCardSkeleton v-for="n in 4" :key="n" />
        </div>

        <p
          v-else-if="featuredError"
          class="public-card-surface px-6 py-8 text-center text-slate-600 dark:text-slate-400"
        >
          Featured events couldn’t load. Try again later or browse the full list.
        </p>

        <p
          v-else-if="featuredEvents.length === 0"
          class="public-card-surface px-6 py-8 text-center text-slate-600 dark:text-slate-400"
        >
          No public events match this filter right now.
        </p>

        <div
          v-else
          class="motion-stagger grid grid-cols-1 items-stretch gap-6 sm:grid-cols-2 lg:grid-cols-4"
        >
          <PublicMotionReveal
            v-for="item in featuredEvents"
            :key="item.id"
            class="flex h-full flex-col"
            variant="fade-up"
          >
            <PublicEventCard
              class="h-full"
              :id="item.id"
              :title="item.title"
              :image="featuredCover(item)"
              :date="featuredDateBadge(item.start_date)"
              :location="featuredCardLocation(item)"
              :price="featuredPrice(item)"
              :category="item.primary_category_name?.trim() || 'Event'"
              :show-favorite="false"
              @click="handleViewEvent(item.slug)"
            />
          </PublicMotionReveal>
        </div>
      </div>
    </section>

    <section class="public-section">
      <div class="public-container">
        <PublicMotionReveal class="mx-auto max-w-2xl text-center" variant="fade-up">
          <p class="public-eyebrow">
            Popular destinations
          </p>
          <h2 class="public-heading-lg mt-2">
            Explore cities
          </h2>
          <p class="public-prose-muted mt-3">
            Jump into what’s happening where you live — or plan your next trip around an experience.
          </p>
        </PublicMotionReveal>
        <div class="motion-stagger mt-8 grid grid-cols-2 justify-items-center gap-x-4 gap-y-6 sm:grid-cols-3 lg:grid-cols-6 lg:gap-6">
          <PublicMotionReveal
            v-for="city in popularCities"
            :key="city.name"
            variant="scale-in"
          >
            <CityCard
              :name="city.name"
              :image="city.image"
              :event-count="city.eventCount"
              @click="handleSelectCity(city.name)"
            />
          </PublicMotionReveal>
        </div>
      </div>
    </section>

    <section class="public-section public-surface-band">
      <div class="public-container">
        <PublicMotionReveal class="mx-auto max-w-2xl text-center" variant="fade-up">
          <p class="public-eyebrow">
            By the numbers
          </p>
          <h2 class="public-heading-lg mt-2">
            A growing community of events
          </h2>
          <p class="public-prose-muted mt-3">
            Live listings, hosts, and cities — a snapshot of what’s happening on the platform.
          </p>
        </PublicMotionReveal>
        <div class="motion-stagger mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4 lg:gap-5">
          <PublicMotionReveal
            v-for="stat in platformStats"
            :key="stat.label"
            variant="fade-up"
          >
            <PublicStatCounter
              :value="stat.value"
              :suffix="stat.suffix"
              :label="stat.label"
            />
          </PublicMotionReveal>
        </div>
        <div class="motion-stagger mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <PublicMotionReveal
            v-for="item in platformHighlights"
            :key="item.title"
            variant="slide-left"
          >
            <div class="public-stat-card public-card-surface h-full p-5">
              <div class="mb-3 flex size-10 items-center justify-center rounded-xl bg-primary-500/10 text-primary-600 dark:text-primary-400">
                <AppLucideIcon :name="item.icon" class="text-xl" aria-hidden="true" />
              </div>
              <h3 class="text-base font-bold text-slate-900 dark:text-white">
                {{ item.title }}
              </h3>
              <p class="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                {{ item.text }}
              </p>
            </div>
          </PublicMotionReveal>
        </div>
      </div>
    </section>

    <section class="public-section">
      <div class="public-container">
        <PublicMotionReveal class="mx-auto max-w-2xl text-center" variant="fade-up">
          <p class="public-eyebrow">
            Simple flow
          </p>
          <h2 class="public-heading-lg mt-2">
            How it works
          </h2>
          <p class="public-prose-muted mt-3">
            From discovery to your ticket — three quick steps.
          </p>
        </PublicMotionReveal>
        <div class="motion-stagger mt-8 grid grid-cols-1 gap-8 md:grid-cols-3 md:gap-6">
          <PublicMotionReveal
            v-for="(step, index) in howItWorks"
            :key="step.step"
            variant="fade-up"
          >
            <FeatureStep
              :step="step.step"
              :title="step.title"
              :icon="step.icon"
              :description="step.description"
              :show-connector-tail="index < howItWorks.length - 1"
            />
          </PublicMotionReveal>
        </div>
      </div>
    </section>

    <section class="relative isolate overflow-hidden py-12 md:py-16 public-gradient-cta">
      <PublicAmbientDecor variant="cta" class="absolute inset-0" />

      <PublicMotionReveal variant="fade-up">
      <div ref="ctaParallax" class="public-container relative text-center will-change-transform">
        <h2 class="text-balance text-3xl font-bold tracking-tight text-white sm:text-4xl md:text-[2.75rem]">
          Ready to host your own event?
        </h2>
        <p class="mx-auto mt-4 max-w-xl text-pretty text-lg text-white/85">
          Join organizers who use {{ config.public.appName }} to sell tickets, grow audiences, and run unforgettable experiences.
        </p>
        <div class="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row sm:gap-4">
          <NuxtLink :to="getStartedRoute()" class="w-full sm:w-auto">
            <button
              type="button"
              class="public-focus-ring w-full min-h-[3.25rem] rounded-2xl bg-white px-8 text-base font-bold text-primary-600 shadow-xl shadow-slate-950/25 transition hover:scale-[1.02] hover:bg-slate-50 active:scale-[0.99] dark:text-primary-700 sm:min-w-[12rem]"
            >
              {{ isAuthenticated ? 'Go to dashboard' : 'Start for free' }}
            </button>
          </NuxtLink>
          <NuxtLink to="/organizer/dashboard" class="w-full sm:w-auto">
            <button
              type="button"
              class="public-focus-ring w-full min-h-[3.25rem] rounded-2xl border-2 border-white/80 bg-white/10 px-8 text-base font-bold text-white backdrop-blur-sm transition hover:bg-white/20 sm:min-w-[12rem]"
            >
              Explore hosting
            </button>
          </NuxtLink>
        </div>
      </div>
      </PublicMotionReveal>
    </section>
  </div>
</template>
