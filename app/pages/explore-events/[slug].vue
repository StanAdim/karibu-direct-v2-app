<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import type {
  EventOrganizerOrganization,
  EventPublicBrowseItem,
  EventPublicSessionItem,
  EventVenue,
  TicketType,
} from '~/types'
import { getEventListingImageUrl, getEventWideBannerUrl } from '~/utils/eventImage'
import { remainingForTicket } from '~/composables/useAttendeeEventBooking'
import { usePublicTicketSelection } from '~/composables/usePublicTicketSelection'

declare const definePageMeta: (meta: Record<string, unknown>) => void

definePageMeta({
  layout: 'public'
})

interface PublicCategory {
  id?: string
  name?: string
}

interface PublicOrganizer {
  id: string
  email: string
  first_name: string
  last_name: string
  is_verified?: boolean
  organization?: EventOrganizerOrganization | null
}

interface PublicEventSettings {
  show_attendee_count?: boolean
}

interface PublicEventDetailPayload {
  id: string
  title: string
  slug: string
  short_description?: string | null
  description: string
  cover_image?: string | null
  listing_image?: string | null
  start_date: string
  end_date: string
  timezone: string
  venue: EventVenue
  status?: string
  capacity?: number
  registered_count?: number
  organizer_id?: string
  organizer_name?: string | null
  organizer?: PublicOrganizer | null
  categories?: Array<string | PublicCategory>
  tags?: string[]
  settings?: PublicEventSettings
  is_featured?: boolean
  sessions_count?: number
  lineup?: EventPublicSessionItem[]
  ticket_types?: TicketType[]
}

interface PublicEventDetailEnvelope {
  success?: boolean
  data?: PublicEventDetailPayload
}

const route = useRoute()
const router = useRouter()
const config = useRuntimeConfig()
const notifications = useNotifications()

const slugParam = computed(() => String(route.params.slug ?? '').trim())
const apiBase = computed(() => String(config.public.apiBase ?? ''))

const pending = ref(true)
const event = ref<PublicEventDetailPayload | null>(null)
const fetchError = ref(false)
const ticketTypes = ref<TicketType[]>([])
const ticketsPending = ref(false)
const related = ref<EventPublicBrowseItem[]>([])
const shareCopied = ref(false)

const eventIdRef = computed(() => event.value?.id)
const selection = reactive(usePublicTicketSelection(eventIdRef, ticketTypes))

async function load(): Promise<void> {
  if (!slugParam.value) {
    await router.replace('/explore-events')
    return
  }
  pending.value = true
  fetchError.value = false
  event.value = null
  related.value = []
  selection.clear()
  try {
    const raw = await $fetch<PublicEventDetailEnvelope>(
      `/events/slug/${encodeURIComponent(slugParam.value)}`,
      { baseURL: apiBase.value }
    )
    const data = raw?.data ?? null
    event.value = data
    fetchError.value = !data
    ticketTypes.value = data?.ticket_types ?? []
    if (data?.id) {
      if (!ticketTypes.value.length) {
        ticketsPending.value = true
        try {
          const tRaw = await $fetch<{ data?: TicketType[] }>(
            `/events/${encodeURIComponent(data.id)}/ticket-types/public`,
            { baseURL: apiBase.value },
          )
          ticketTypes.value = tRaw?.data ?? []
        }
        catch {
          ticketTypes.value = []
        }
        finally {
          ticketsPending.value = false
        }
      }
      selection.restore()
      void loadRelated(data)
    }
  }
  catch {
    fetchError.value = true
    event.value = null
  }
  finally {
    pending.value = false
  }
}

async function loadRelated(ev: PublicEventDetailPayload): Promise<void> {
  try {
    const params = new URLSearchParams()
    params.set('page', '1')
    params.set('size', '4')
    params.set('browse_tab', 'upcoming')
    const firstCat = ev.categories?.find(c => typeof c === 'object' && c && 'id' in c)
    const catId = firstCat && typeof firstCat === 'object' ? firstCat.id : undefined
    if (catId) params.set('category_id', catId)
    const raw = await $fetch<{ data?: EventPublicBrowseItem[] }>(
      `/events/public/browse?${params.toString()}`,
      { baseURL: apiBase.value }
    )
    related.value = (raw?.data ?? []).filter(item => item.id !== ev.id).slice(0, 3)
  }
  catch {
    related.value = []
  }
}

watch(slugParam, () => void load())

onMounted(load)

const { formatFromSource } = useCurrency()

function formatMoney(amount: number, currency: string): string {
  if (!amount) return 'Free'
  return formatFromSource(amount, currency)
}

function venueLine(ev: PublicEventDetailPayload): string {
  const v = ev.venue
  if (!v) return '—'
  if (v.type === 'virtual') return v.virtual_platform ? `Online · ${v.virtual_platform}` : 'Online'
  const parts = [v.name, v.city, v.country].filter(Boolean)
  return parts.length ? parts.join(', ') : '—'
}

function venueTypeLabel(ev: PublicEventDetailPayload): string {
  const t = ev.venue?.type
  if (t === 'virtual') return 'Online'
  if (t === 'hybrid') return 'Hybrid'
  return 'Venue'
}

function fullAddress(ev: PublicEventDetailPayload): string {
  const v = ev.venue
  if (!v || v.type === 'virtual') return ''
  return [v.address, v.city, v.country].filter(Boolean).join(', ')
}

function directionsUrl(ev: PublicEventDetailPayload): string {
  const v = ev.venue
  if (!v) return '#'
  if (v.coordinates) {
    return `https://www.google.com/maps/dir/?api=1&destination=${v.coordinates.lat},${v.coordinates.lng}`
  }
  const q = [v.name, v.address, v.city, v.country].filter(Boolean).join(', ')
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`
}

function categoryLabels(ev: PublicEventDetailPayload): string[] {
  return (ev.categories ?? [])
    .map((c) => {
      if (typeof c === 'string') return c
      return c?.name ?? ''
    })
    .filter(Boolean)
}

function descriptionParagraphs(text: string): string[] {
  return text
    .split(/\n\s*\n/)
    .map(p => p.trim())
    .filter(Boolean)
}

function formatRange(start: string, end: string): string {
  const s = new Date(start)
  const e = new Date(end)
  const sameDay = s.toDateString() === e.toDateString()
  const dateOpts: Intl.DateTimeFormatOptions = {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }
  const timeOpts: Intl.DateTimeFormatOptions = { hour: 'numeric', minute: '2-digit', hour12: true }
  if (sameDay) {
    return `${s.toLocaleDateString('en-US', dateOpts)} · ${s.toLocaleTimeString('en-US', timeOpts)} – ${e.toLocaleTimeString('en-US', timeOpts)}`
  }
  return `${s.toLocaleDateString('en-US', { ...dateOpts, weekday: undefined })} – ${e.toLocaleDateString('en-US', { ...dateOpts, weekday: undefined })}`
}

function formatSessionWhen(iso: string): string {
  const d = new Date(iso)
  return `${d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })} · ${d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })}`
}

function durationLabel(start: string, end: string): string {
  const ms = new Date(end).getTime() - new Date(start).getTime()
  if (!Number.isFinite(ms) || ms <= 0) return ''
  const hours = Math.round(ms / 36e5)
  if (hours < 24) return hours <= 1 ? 'About 1 hour' : `${hours} hours`
  const days = Math.round(hours / 24)
  return days === 1 ? '1 day' : `${days} days`
}

function organizerLabel(ev: PublicEventDetailPayload): string | null {
  const org = ev.organizer?.organization?.name?.trim()
  if (org) return org
  if (ev.organizer_name?.trim()) return ev.organizer_name.trim()
  const o = ev.organizer
  if (!o) return null
  return [o.first_name, o.last_name].filter(Boolean).join(' ').trim() || null
}

function ticketStatusNote(t: TicketType): string {
  const now = new Date()
  const remaining = remainingForTicket(t)
  if (t.status === 'sold_out' || remaining <= 0) return 'Sold out'
  if (t.status === 'expired') return 'Sales ended'
  if (t.status === 'hidden') return 'Unavailable'
  if (t.sales_start && now < new Date(t.sales_start)) return 'Not on sale yet'
  if (t.sales_end && now > new Date(t.sales_end)) return 'Sales closed'
  if (remaining <= 15) return `${remaining} left`
  return `${remaining} available`
}

function browseRowDate(evt: EventPublicBrowseItem): string {
  const sd = new Date(evt.start_date)
  return sd.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

function browsePriceLabel(item: EventPublicBrowseItem): string {
  const p = item.min_ticket_price
  if (p == null || p === 0) return 'Free'
  return formatMoney(Number(p), item.currency || 'TZS')
}

const heroImage = computed(() => {
  const ev = event.value
  if (!ev) return ''
  return getEventWideBannerUrl(
    ev,
    apiBase.value,
    `https://picsum.photos/seed/browse-${ev.id}/1680/720`
  )
})

const ticketStatusLabel = computed(() => {
  const types = ticketTypes.value
  if (ticketsPending.value) return 'Checking availability'
  if (!types.length) return 'Registration details soon'
  const now = new Date()
  const open = types.filter((t) => {
    if (remainingForTicket(t) <= 0) return false
    if (t.status && t.status !== 'available') return false
    if (t.sales_start && now < new Date(t.sales_start)) return false
    if (t.sales_end && now > new Date(t.sales_end)) return false
    return true
  })
  if (!open.length) return 'Tickets unavailable'
  if (open.every(t => Number(t.price) <= 0)) return 'Free registration open'
  return 'Tickets on sale'
})

/** Why booking is closed for the whole event (null when tickets can be bought). */
const bookingClosedReason = computed<string | null>(() => {
  const ev = event.value
  if (!ev) return null
  if (ev.status === 'cancelled') return 'This event has been cancelled.'
  const end = new Date(ev.end_date)
  if (!Number.isNaN(end.getTime()) && new Date() > end) return 'This event has ended.'
  return null
})

const hasTicketsOnSale = computed(() =>
  ticketTypes.value.some(t => selection.isPurchasable(t.id)),
)

/** Total shown in the mobile bar once tickets are selected. */
const selectionTotalLabel = computed(() => {
  if (selection.totalTickets === 0) return ''
  if (selection.paidSubtotal <= 0) return 'Free'
  const firstPaid = selection.lines
    .map(l => selection.typesById.get(l.ticket_type_id))
    .find(t => t && Number(t.price) > 0)
  return formatMoney(selection.paidSubtotal, firstPaid?.currency || 'TZS')
})

function scrollToTickets(): void {
  if (typeof document === 'undefined') return
  document.getElementById('tickets')?.scrollIntoView({
    behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
    block: 'start',
  })
}

function onMobileCta(): void {
  if (selection.totalTickets === 0) {
    scrollToTickets()
    return
  }
  void selection.continueToBooking()
}

const capacityPercent = computed(() => {
  const ev = event.value
  if (!ev || !ev.capacity) return 0
  return Math.min(100, Math.round(((ev.registered_count || 0) / ev.capacity) * 100))
})

const statusMeta = computed(() => {
  const ev = event.value
  if (!ev) return { label: 'Event', class: 'bg-slate-900/75 text-white' }
  if (ev.status === 'cancelled') return { label: 'Cancelled', class: 'bg-red-500/90 text-white' }
  const now = new Date()
  const start = new Date(ev.start_date)
  const end = new Date(ev.end_date)
  if (now >= start && now <= end) return { label: 'Live now', class: 'bg-red-500/90 text-white' }
  if (now < start) return { label: 'Upcoming', class: 'bg-emerald-500/90 text-white' }
  return { label: 'Past event', class: 'bg-slate-900/75 text-white' }
})

const publicLineup = computed(() => event.value?.lineup ?? [])

useSeoMeta({
  title: () => event.value?.title ? `${event.value.title} · KaribCon` : 'Event · KaribCon',
  description: () => event.value?.short_description || event.value?.description?.slice(0, 160) || 'Discover this event on KaribCon.',
  ogTitle: () => event.value?.title || 'KaribCon event',
  ogDescription: () => event.value?.short_description || undefined,
  ogImage: () => heroImage.value || undefined,
})

async function shareEvent(): Promise<void> {
  const ev = event.value
  const url = typeof window !== 'undefined' ? window.location.href : ''
  if (!url) return
  try {
    if (navigator.share && ev) {
      await navigator.share({ title: ev.title, text: ev.short_description || ev.title, url })
      return
    }
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(url)
      shareCopied.value = true
      notifications.success('Link copied')
      window.setTimeout(() => { shareCopied.value = false }, 2000)
    }
  }
  catch {
    /* user cancelled share */
  }
}
</script>

<template>
  <div class="public-page-bg min-h-[60vh] pb-28 lg:pb-12">
    <div v-if="pending" class="public-container flex justify-center py-24">
      <LoadingState text="Loading event…" />
    </div>
    <div
      v-else-if="fetchError || !event"
      class="public-container max-w-4xl py-24 text-center"
    >
      <p class="text-lg font-semibold text-slate-800 dark:text-slate-100">
        We couldn&apos;t find this event.
      </p>
      <p class="mt-2 text-slate-500 dark:text-slate-400">
        It may no longer be public or the link might be outdated.
      </p>
      <NuxtLink
        to="/explore-events"
        class="public-focus-ring mt-8 inline-flex min-h-11 items-center rounded-2xl bg-primary-500 px-6 text-sm font-bold text-white shadow-lg shadow-primary-500/25 transition hover:bg-primary-600"
      >
        Browse events
      </NuxtLink>
    </div>
    <article v-else class="public-container py-6 sm:py-7 lg:py-8">
      <nav class="mb-4 flex flex-wrap items-center gap-2 text-sm font-medium">
        <NuxtLink to="/" class="text-primary-600 hover:underline dark:text-primary-400">
          Home
        </NuxtLink>
        <AppLucideIcon name="chevron_right" class="text-xs text-slate-400" />
        <NuxtLink to="/explore-events" class="text-primary-600 hover:underline dark:text-primary-400">
          Events
        </NuxtLink>
        <AppLucideIcon name="chevron_right" class="text-xs text-slate-400" />
        <span class="max-w-[14rem] truncate text-slate-500 dark:text-slate-400 sm:max-w-md">
          {{ event.title }}
        </span>
      </nav>

      <PublicMotionReveal variant="fade-in">
        <PublicEventHero
          :title="event.title"
          :short-description="event.short_description"
          :hero-image="heroImage"
          :category-labels="categoryLabels(event)"
          :status-label="statusMeta.label"
          :status-class="statusMeta.class"
          :featured="Boolean(event.is_featured)"
          :formatted-range="formatRange(event.start_date, event.end_date)"
          :timezone="event.timezone"
          :location-label="venueLine(event)"
          :venue-type-label="venueTypeLabel(event)"
          :organizer-label="organizerLabel(event)"
          :ticket-status-label="ticketStatusLabel"
          :capacity-percent="capacityPercent"
        />
      </PublicMotionReveal>

      <div class="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] xl:grid-cols-[minmax(0,1fr)_24rem] lg:gap-8">
        <div class="min-w-0 space-y-6">
          <PublicMotionReveal class="public-card-surface p-6 md:p-8" variant="fade-up">
            <h2 class="text-xl font-bold text-slate-900 dark:text-white">
              About this event
            </h2>
            <dl class="mt-5 grid gap-4 sm:grid-cols-3">
              <div class="rounded-2xl bg-slate-50 p-4 dark:bg-slate-800/60">
                <dt class="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                  Duration
                </dt>
                <dd class="mt-1 font-semibold text-slate-900 dark:text-white">
                  {{ durationLabel(event.start_date, event.end_date) || '—' }}
                </dd>
              </div>
              <div class="rounded-2xl bg-slate-50 p-4 dark:bg-slate-800/60">
                <dt class="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                  Format
                </dt>
                <dd class="mt-1 font-semibold capitalize text-slate-900 dark:text-white">
                  {{ event.venue?.type || 'in person' }}
                </dd>
              </div>
              <div class="rounded-2xl bg-slate-50 p-4 dark:bg-slate-800/60">
                <dt class="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                  Attendance
                </dt>
                <dd class="mt-1 font-semibold text-slate-900 dark:text-white">
                  <template v-if="event.settings?.show_attendee_count !== false">
                    {{ (event.registered_count || 0).toLocaleString() }}
                    <span v-if="event.capacity" class="font-medium text-slate-500"> / {{ event.capacity.toLocaleString() }}</span>
                  </template>
                  <template v-else>
                    Open
                  </template>
                </dd>
              </div>
            </dl>
            <div class="mt-6 space-y-4 text-sm leading-relaxed text-slate-600 dark:text-slate-300 md:text-base">
              <p
                v-for="(para, i) in descriptionParagraphs(event.description || 'Details will be published soon.')"
                :key="i"
              >
                {{ para }}
              </p>
            </div>
            <div v-if="event.tags?.length" class="mt-6 flex flex-wrap gap-2">
              <span
                v-for="tag in event.tags"
                :key="tag"
                class="rounded-full bg-primary-500/10 px-3 py-1 text-xs font-semibold text-primary-700 dark:text-primary-300"
              >
                {{ tag }}
              </span>
            </div>
          </PublicMotionReveal>

          <PublicMotionReveal
            v-if="publicLineup.length"
            class="public-card-surface p-6 md:p-8"
            variant="fade-up"
            :delay="40"
          >
            <h2 class="text-xl font-bold text-slate-900 dark:text-white">
              Lineup & schedule
            </h2>
            <ul class="mt-5 space-y-3">
              <li
                v-for="session in publicLineup"
                :key="session.id"
                class="flex flex-col gap-2 rounded-2xl border border-slate-200/80 px-4 py-4 sm:flex-row sm:items-start sm:justify-between dark:border-slate-700/80"
              >
                <div class="min-w-0">
                  <p class="font-bold text-slate-900 dark:text-white">
                    {{ session.title }}
                  </p>
                  <p v-if="session.description" class="mt-1 line-clamp-2 text-sm text-slate-500 dark:text-slate-400">
                    {{ session.description }}
                  </p>
                  <div class="mt-2 flex flex-wrap gap-2">
                    <span
                      v-if="session.session_type"
                      class="rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-semibold capitalize text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                    >
                      {{ session.session_type }}
                    </span>
                    <span
                      v-if="session.track_name"
                      class="rounded-lg bg-primary-500/10 px-2 py-0.5 text-[11px] font-semibold text-primary-700 dark:text-primary-300"
                    >
                      {{ session.track_name }}
                    </span>
                    <span
                      v-if="session.room"
                      class="rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                    >
                      {{ session.room }}
                    </span>
                  </div>
                </div>
                <p class="shrink-0 text-sm font-medium text-slate-500">
                  {{ formatSessionWhen(session.start_time) }}
                </p>
              </li>
            </ul>
          </PublicMotionReveal>

          <PublicMotionReveal class="public-card-surface p-6 md:p-8" variant="fade-up" :delay="80">
            <h2 class="text-xl font-bold text-slate-900 dark:text-white">
              Venue
            </h2>
            <div class="mt-4 overflow-hidden rounded-2xl border border-primary-500/10 bg-gradient-to-br from-primary-500/10 to-slate-900/10">
              <div class="flex min-h-40 flex-col items-center justify-center gap-2 px-4 py-10 text-center">
                <AppLucideIcon name="location_on" class="text-4xl text-primary-500" />
                <p class="font-bold text-slate-800 dark:text-slate-100">
                  {{ event.venue?.name || venueLine(event) }}
                </p>
                <p v-if="fullAddress(event)" class="max-w-md text-sm text-slate-500 dark:text-slate-400">
                  {{ fullAddress(event) }}
                </p>
              </div>
            </div>
            <div
              v-if="event.venue?.type !== 'virtual'"
              class="mt-4 flex flex-col gap-4 rounded-2xl border border-primary-500/10 bg-primary-500/5 p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div class="min-w-0">
                <p class="font-bold text-slate-900 dark:text-white">
                  {{ event.venue?.name || 'Venue' }}
                </p>
                <p class="text-sm text-slate-500 dark:text-slate-400">
                  {{ fullAddress(event) || venueLine(event) }}
                </p>
              </div>
              <a
                :href="directionsUrl(event)"
                target="_blank"
                rel="noopener noreferrer"
                class="public-focus-ring inline-flex shrink-0 items-center gap-2 font-bold text-primary-600 hover:underline dark:text-primary-400"
              >
                <AppLucideIcon name="directions" class="text-sm" />
                Get directions
              </a>
            </div>
            <p
              v-else
              class="mt-4 rounded-2xl border border-primary-500/10 bg-primary-500/5 p-4 text-sm text-slate-600 dark:text-slate-300"
            >
              This is an online event<span v-if="event.venue?.virtual_platform"> on {{ event.venue.virtual_platform }}</span>.
              Join details are shared after you register.
            </p>
          </PublicMotionReveal>
        </div>

        <aside id="tickets" class="scroll-mt-24 space-y-5 lg:sticky lg:top-28">
          <PublicMotionReveal class="public-card-surface p-5 md:p-6" variant="fade-up">
            <div class="flex items-start justify-between gap-3">
              <div>
                <h2 class="text-lg font-bold text-slate-900 dark:text-white">
                  Tickets
                </h2>
                <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {{ ticketStatusLabel }}. Choose your tickets, then confirm details on the next step.
                </p>
              </div>
              <button
                type="button"
                class="public-focus-ring rounded-full border border-slate-200 p-2 text-slate-500 transition hover:text-primary-500 dark:border-slate-700"
                :aria-label="shareCopied ? 'Link copied' : 'Share event'"
                @click="shareEvent"
              >
                <AppLucideIcon :name="shareCopied ? 'check_circle' : 'share'" />
              </button>
            </div>

            <p
              v-if="bookingClosedReason"
              class="mt-4 rounded-xl bg-slate-50 px-3 py-3 text-sm text-slate-600 dark:bg-slate-800/60 dark:text-slate-300"
            >
              {{ bookingClosedReason }}
            </p>
            <PublicTicketPicker
              v-else
              :ticket-types="ticketTypes"
              :loading="ticketsPending"
              :selection="selection"
              :status-note="ticketStatusNote"
            />
          </PublicMotionReveal>

          <PublicEventOrganizerCard
            :organizer="event.organizer ?? null"
            :organizer-name="event.organizer_name ?? null"
            :event-title="event.title"
            :registered-count="event.registered_count || 0"
            :show-attendee-count="event.settings?.show_attendee_count !== false"
            :api-base="apiBase"
          />
        </aside>
      </div>

      <PublicMotionReveal
        v-if="related.length"
        class="mt-12"
        variant="fade-up"
      >
        <div class="mb-5 flex items-end justify-between gap-4">
          <div>
            <p class="public-eyebrow">
              Discover more
            </p>
            <h2 class="mt-1 text-xl font-bold text-slate-900 dark:text-white">
              Similar events
            </h2>
          </div>
          <NuxtLink to="/explore-events" class="public-link-arrow">
            Browse all
            <AppLucideIcon name="arrow_forward" class="text-sm" />
          </NuxtLink>
        </div>
        <div class="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <NuxtLink
            v-for="item in related"
            :key="item.id"
            :to="`/explore-events/${item.slug}`"
            class="public-focus-ring public-card-surface group overflow-hidden transition hover:-translate-y-1 hover:border-primary-200 dark:hover:border-primary-500/30"
          >
            <div class="aspect-[16/10] overflow-hidden">
              <img
                :src="getEventListingImageUrl(item, apiBase)"
                :alt="item.title"
                class="h-full w-full object-cover transition duration-500 group-hover:scale-105"
              >
            </div>
            <div class="space-y-2 p-4">
              <p class="text-xs font-bold uppercase tracking-wide text-primary-600 dark:text-primary-400">
                {{ browseRowDate(item) }} · {{ browsePriceLabel(item) }}
              </p>
              <h3 class="line-clamp-2 font-bold text-slate-900 dark:text-white">
                {{ item.title }}
              </h3>
              <p class="flex items-center gap-1.5 text-sm text-slate-500">
                <AppLucideIcon name="location_on" class="text-base" />
                <span class="truncate">{{ item.venue_name || item.venue_city || 'TBA' }}</span>
              </p>
            </div>
          </NuxtLink>
        </div>
      </PublicMotionReveal>
    </article>

    <div
      v-if="event && !pending && !fetchError"
      class="fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200 bg-white/95 px-4 py-3 shadow-[0_-8px_30px_rgba(0,0,0,0.08)] backdrop-blur-md dark:border-slate-800 dark:bg-slate-950/95 lg:hidden"
      style="padding-bottom: max(0.75rem, env(safe-area-inset-bottom))"
    >
      <div class="mx-auto flex max-w-lg items-center gap-3">
        <div class="min-w-0 flex-1">
          <template v-if="selection.totalTickets > 0">
            <p class="truncate text-sm font-bold tabular-nums text-slate-900 dark:text-white">
              {{ selectionTotalLabel }}
            </p>
            <p class="truncate text-xs text-slate-500">
              {{ selection.totalTickets }} ticket{{ selection.totalTickets === 1 ? '' : 's' }} · {{ event.title }}
            </p>
          </template>
          <template v-else>
            <p class="truncate text-sm font-bold text-slate-900 dark:text-white">
              {{ event.title }}
            </p>
            <p class="truncate text-xs text-slate-500">
              {{ bookingClosedReason || ticketStatusLabel }}
            </p>
          </template>
        </div>
        <button
          v-if="!bookingClosedReason && (hasTicketsOnSale || ticketsPending || selection.totalTickets > 0)"
          type="button"
          class="public-focus-ring inline-flex min-h-11 shrink-0 items-center gap-2 rounded-2xl bg-primary-500 px-5 text-sm font-bold text-white shadow-lg shadow-primary-500/25 transition hover:bg-primary-600 disabled:opacity-60"
          :disabled="selection.continuing"
          @click="onMobileCta"
        >
          {{ selection.continuing ? 'Working…' : selection.ctaLabel }}
        </button>
      </div>
    </div>
  </div>
</template>
