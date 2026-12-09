<script setup lang="ts">
import { computed } from 'vue'
import AppButton from '~/components/ui/AppButton.vue'
import EventCompactStats from '~/components/organizer/events/overview/EventCompactStats.vue'
import EventInformationCard from '~/components/organizer/events/overview/EventInformationCard.vue'
import EventVenueCard from '~/components/organizer/events/overview/EventVenueCard.vue'
import EventOrganizerCard from '~/components/organizer/events/overview/EventOrganizerCard.vue'
import EventSettingsCard from '~/components/organizer/events/overview/EventSettingsCard.vue'
import EventStatusCard from '~/components/organizer/events/overview/EventStatusCard.vue'
import EventTicketTypesCompact from '~/components/organizer/events/overview/EventTicketTypesCompact.vue'
import type { OverviewTicketRow } from '~/components/organizer/events/overview/EventTicketTypesCompact.vue'
import type { Event, EventStatus, TicketType } from '~/types'
import { exploreCategoryLabels } from '~/utils/attendeeExploreEvent'
import { getEventWideBannerUrl } from '~/utils/eventImage'

const props = withDefaults(
  defineProps<{
    event: Event
    capacityPercentage: number
    /** Fallback when `event.sessions_count` is absent from API payload */
    sessionsCount?: number
    /** Fallback when `event.checkpoints_count` is absent from API payload */
    checkpointsCount?: number
    /** Organizer ticket-type cache (same source as Ticket Types tab); falls back to `event.ticket_types` */
    ticketTypes?: TicketType[]
    canEdit?: boolean
    canManageTickets?: boolean
  }>(),
  {
    sessionsCount: 0,
    checkpointsCount: 0,
    ticketTypes: undefined,
    canEdit: true,
    canManageTickets: false
  }
)

const emit = defineEmits<{
  'edit-banners': []
}>()

function formatDate(dateString: string): string {
  return new Date(dateString).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  })
}

function formatTimeRange(start: string, end: string): string {
  const startTime = new Date(start).toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit'
  })
  const endTime = new Date(end).toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit'
  })
  return `${startTime} – ${endTime}`
}

const venueLabel = computed(() => {
  const venue = props.event.venue
  if (!venue) return 'Venue TBA'
  if (venue.type === 'virtual') return 'Online event'
  return venue.name || venue.city || 'Venue TBA'
})

const config = useRuntimeConfig()

const primaryCurrency = computed(() =>
  (props.event.ticket_types?.[0]?.currency ?? props.event.settlement_currency ?? 'TZS').toUpperCase()
)

function formatOrganizerMoney(amount: number): string | null {
  if (!Number.isFinite(amount))
    return null
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency: primaryCurrency.value }).format(amount)
  }
  catch {
    return `${amount} ${primaryCurrency.value}`
  }
}

function getEventImage(event: Event): string {
  return getEventWideBannerUrl(event, String(config.public.apiBase))
}

const sessionsMetric = computed(
  () => props.event.sessions_count ?? props.sessionsCount
)

const checkpointsMetric = computed(
  () => props.event.checkpoints_count ?? props.checkpointsCount
)

const organization = computed(() => props.event.organizer?.organization ?? null)

const organizationName = computed(() => organization.value?.name?.trim() || null)

const organizerFallbackName = computed(() => props.event.organizer_name?.trim() || null)

const personName = computed(() => {
  const organizer = props.event.organizer
  if (!organizer)
    return null
  const name = [organizer.first_name, organizer.last_name].filter(Boolean).join(' ').trim()
  return name || null
})

const organizerEmail = computed(() => props.event.organizer?.email?.trim() || null)

const contactEmail = computed(() => organization.value?.contact_email?.trim() || null)

const organizerPhone = computed(() => organization.value?.phone?.trim() || null)

const organizerWebsite = computed(() => organization.value?.website?.trim() || null)

const organizerRoleLabel = computed(() => {
  const organizer = props.event.organizer
  if (!organizer)
    return null
  const primary = organizer.primary_role?.name?.trim()
  if (primary)
    return primary
  const role = organizer.roles?.[0]
  return typeof role === 'string' && role.trim() ? role.trim() : null
})

const categoryLabels = computed(() => exploreCategoryLabels(props.event))

const descriptionBody = computed(() => props.event.description?.trim() || '')

const heroSummary = computed(() =>
  props.event.short_description?.trim()
  || descriptionBody.value
  || ''
)

const overviewTickets = computed<OverviewTicketRow[]>(() => {
  const list: TicketType[] = props.ticketTypes?.length
    ? props.ticketTypes
    : (props.event.ticket_types ?? [])
  return list.map((ticket) => {
    const sold = typeof ticket.sold_count === 'number' ? ticket.sold_count : 0
    const reserved = typeof ticket.reserved_count === 'number' ? ticket.reserved_count : 0
    return {
      id: String(ticket.id),
      name: ticket.name,
      price: Number(ticket.price),
      currency: ticket.currency || 'TZS',
      quantity: Number(ticket.quantity),
      sold_count: sold,
      reserved_count: reserved,
      status: String(ticket.status)
    }
  })
})

const revenueLabel = computed(() =>
  typeof props.event.revenue_total === 'number'
    ? formatOrganizerMoney(props.event.revenue_total)
    : null
)

const averageTicketLabel = computed(() =>
  typeof props.event.average_ticket_price === 'number'
    ? formatOrganizerMoney(props.event.average_ticket_price)
    : null
)

const orderCount = computed(() =>
  typeof props.event.order_count === 'number' ? props.event.order_count : null
)

const checkInCount = computed(() =>
  typeof props.event.checkin_count === 'number' ? props.event.checkin_count : null
)

const heroStatusClass: Record<EventStatus, string> = {
  draft: 'bg-white/20',
  published: 'bg-emerald-500/30',
  cancelled: 'bg-red-500/35',
  completed: 'bg-sky-500/30',
  archived: 'bg-white/15'
}

const heroStatusDot: Record<EventStatus, string> = {
  draft: 'bg-slate-200',
  published: 'bg-emerald-300',
  cancelled: 'bg-red-300',
  completed: 'bg-sky-200',
  archived: 'bg-slate-300'
}
</script>

<template>
  <div class="space-y-4">
    <div class="flex justify-end">
      <AppButton
        size="sm"
        color="neutral"
        icon="i-lucide-megaphone"
        :to="`/organizer/communications?event=${event.id}`"
      >
        Event communications
      </AppButton>
    </div>
    <section class="overflow-hidden rounded-xl border border-gray-200/80 bg-surface-container-lowest shadow-sm dark:border-gray-800">
      <div class="relative h-40 sm:h-48">
        <img
          v-if="event.cover_image"
          :src="getEventImage(event)"
          :alt="event.title"
          class="absolute inset-0 h-full w-full object-cover"
          loading="lazy"
        >
        <div
          v-else
          class="absolute inset-0 bg-gradient-to-br from-primary-600 via-primary-500 to-primary-400"
        />
        <div class="absolute inset-0 bg-gradient-to-t from-black/80 via-black/35 to-black/15" />
        <div class="absolute inset-x-0 bottom-0 flex flex-col gap-3 p-4 sm:flex-row sm:items-end sm:justify-between">
          <div class="min-w-0 flex-1 space-y-1.5">
            <div class="flex flex-wrap items-center gap-1.5">
              <span
                class="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white backdrop-blur-sm"
                :class="heroStatusClass[event.status] || heroStatusClass.draft"
              >
                <span
                  class="h-1.5 w-1.5 rounded-full"
                  :class="heroStatusDot[event.status] || heroStatusDot.draft"
                />
                {{ event.status }}
              </span>
              <span class="rounded-md bg-white/15 px-2 py-0.5 text-[10px] font-medium capitalize text-white/90 backdrop-blur-sm">
                {{ event.visibility }}
              </span>
              <span class="rounded-md bg-white/10 px-2 py-0.5 text-[10px] text-white/85 backdrop-blur-sm">
                {{ venueLabel }}
              </span>
            </div>
            <h2 class="font-headline text-xl font-bold leading-tight tracking-tight text-white sm:text-2xl">
              {{ event.title }}
            </h2>
            <p
              v-if="heroSummary"
              class="line-clamp-2 max-w-3xl text-xs leading-snug text-white/80 sm:text-sm"
            >
              {{ heroSummary }}
            </p>
            <p
              v-else
              class="text-xs text-white/70"
            >
              No short description yet.
            </p>
          </div>
          <div class="flex shrink-0 items-end justify-between gap-3 sm:flex-col sm:items-end">
            <div class="text-left text-[11px] leading-tight text-white/85 sm:text-right">
              <p class="font-semibold text-white">
                {{ formatDate(event.start_date) }}
              </p>
              <p>{{ formatTimeRange(event.start_date, event.end_date) }}</p>
              <p class="mt-0.5 text-[10px] text-white/70">
                {{ event.timezone }}
              </p>
            </div>
            <AppButton
              v-if="canEdit"
              size="sm"
              color="neutral"
              icon="edit"
              class="!border-white/25 !bg-white/15 !text-white hover:!bg-white/25"
              @click="emit('edit-banners')"
            >
              Edit banners
            </AppButton>
          </div>
        </div>
      </div>
    </section>

    <EventCompactStats
      :registered="event.registered_count ?? 0"
      :capacity="event.capacity ?? 0"
      :capacity-pct="capacityPercentage"
      :sessions="sessionsMetric"
      :checkpoints="checkpointsMetric"
    />

    <div class="grid grid-cols-1 items-start gap-4 lg:grid-cols-3">
      <div class="grid grid-cols-1 gap-4 lg:col-span-2">
        <EventInformationCard
          :description="descriptionBody"
          :categories="categoryLabels"
        />
        <EventTicketTypesCompact
          :tickets="overviewTickets"
          :can-manage="canManageTickets"
        />
      </div>

      <EventStatusCard
        :status="event.status"
        :visibility="event.visibility"
        :registered="event.registered_count ?? 0"
        :capacity="event.capacity ?? 0"
        :capacity-pct="capacityPercentage"
        :check-in-enabled="Boolean(event.settings?.enable_check_in)"
        :check-in-count="checkInCount"
        :updated-at="event.updated_at"
        :created-at="event.created_at"
        :revenue-label="revenueLabel"
        :average-ticket-label="averageTicketLabel"
        :order-count="orderCount"
      />
    </div>

    <div class="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-3">
      <EventVenueCard
        :venue="event.venue"
        :timezone="event.timezone"
      />
      <EventOrganizerCard
        :organization-name="organizationName"
        :person-name="personName || organizerFallbackName"
        :email="organizerEmail"
        :contact-email="contactEmail"
        :phone="organizerPhone"
        :website="organizerWebsite"
        :role-label="organizerRoleLabel"
      />
      <EventSettingsCard :settings="event.settings" />
    </div>
  </div>
</template>
