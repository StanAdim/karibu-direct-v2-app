<script setup lang="ts">
import { refDebounced } from '@vueuse/core'
import QRCode from 'qrcode'
import type { BadgeDetail, BadgeTemplate, Ticket } from '~/types'
import { isTicketValid } from '~/types'
import AppModal from '~/components/common/AppModal.vue'
import AppButton from '~/components/ui/AppButton.vue'
import BadgePreview from '~/components/badges/BadgePreview.vue'
import MyBookingRequests from '~/components/attendee/events/MyBookingRequests.vue'
import { getEventListingImageUrl } from '~/utils/eventImage'

definePageMeta({
  layout: 'attendee',
  middleware: 'attendee',
})

const searchQuery = ref('')
const searchDebounced = refDebounced(searchQuery, 320)

const activeTab = ref<'active' | 'past'>('active')
const selectedTicket = ref<Ticket | null>(null)
const qrModalOpen = ref(false)
const qrCodeDataUrl = ref<string | null>(null)
const qrCodeLoading = ref(false)
const badgeModalOpen = ref(false)
const badgeLoading = ref(false)
const activeBadge = ref<BadgeDetail | null>(null)

const requestsPanel = ref<InstanceType<typeof MyBookingRequests> | null>(null)
const registrationStore = useRegistrationStore()
const badges = useBadgeStore()
const notifications = useNotifications()
const config = useRuntimeConfig()

const tickets = computed(() => registrationStore.userTickets)
const loadingTickets = computed(() => registrationStore.loadingUserRegistrations)

async function loadTickets(): Promise<void> {
  void requestsPanel.value?.load()
  try {
    await registrationStore.fetchUserRegistrations()
  }
  catch {
    notifications.error(registrationStore.error?.message || 'Failed to load your tickets')
  }
}

function isActiveTicket(t: Ticket): boolean {
  return t.status === 'valid' && new Date(t.valid_until) >= new Date()
}

function isPastTicket(t: Ticket): boolean {
  return t.status === 'used'
    || t.status === 'expired'
    || t.status === 'cancelled'
    || new Date(t.valid_until) < new Date()
}

const filteredTickets = computed(() => {
  let list = tickets.value
  if (activeTab.value === 'active') {
    list = list.filter(isActiveTicket)
  }
  else {
    list = list.filter(isPastTicket)
  }

  const q = searchDebounced.value.trim().toLowerCase()
  if (q) {
    list = list.filter(t =>
      t.event?.title?.toLowerCase().includes(q)
      || t.event?.venue?.name?.toLowerCase().includes(q)
      || t.event?.venue?.city?.toLowerCase().includes(q)
      || t.ticket_number.toLowerCase().includes(q)
      || t.ticket_type_name.toLowerCase().includes(q)
      || t.user?.email?.toLowerCase().includes(q),
    )
  }
  return list
})

const activeCount = computed(() => tickets.value.filter(isActiveTicket).length)
const pastCount = computed(() => tickets.value.filter(isPastTicket).length)

function ticketStatusBadge(ticket: Ticket): { label: string; cls: string } {
  if (ticket.status === 'used') {
    return { label: 'Checked in', cls: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200' }
  }
  if (ticket.status === 'expired') {
    return { label: 'Expired', cls: 'bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-200' }
  }
  if (ticket.status === 'cancelled') {
    return { label: 'Cancelled', cls: 'bg-rose-100 text-rose-800 dark:bg-rose-950/40 dark:text-rose-200' }
  }
  if (!isActiveTicket(ticket)) {
    return { label: 'Inactive', cls: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400' }
  }
  return { label: 'Confirmed', cls: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200' }
}

function fullName(ticket: Ticket): string {
  const first = ticket.user?.first_name || ''
  const last = ticket.user?.last_name || ''
  const merged = `${first} ${last}`.trim()
  return merged || 'Ticket holder'
}

function badgeFace(badge: BadgeDetail): BadgeTemplate {
  return {
    id: badge.template_id || badge.badge_id || 'badge',
    event_id: badge.event_id || '',
    category_id: badge.category_id,
    name: badge.category_name || 'Badge',
    width_mm: 100,
    height_mm: 70,
    orientation: 'landscape',
    background_color: '#FFFFFF',
    accent_color: badge.category_color || '#0F766E',
    text_color: '#0F172A',
    font_family: 'Helvetica',
    logo_url: badge.content?.logo || null,
    background_url: null,
    fields: [
      { key: 'event_name', label: 'Event', x: 8, y: 8, w: 84, h: 10, visible: true, align: 'center', weight: 'bold' },
      { key: 'full_name', label: 'Name', x: 8, y: 28, w: 84, h: 12, visible: true, align: 'center', weight: 'bold' },
      { key: 'title', label: 'Title', x: 8, y: 42, w: 84, h: 6, visible: true, align: 'center', weight: 'regular' },
      { key: 'organisation', label: 'Organisation', x: 8, y: 50, w: 84, h: 6, visible: true, align: 'center', weight: 'regular' },
      { key: 'category', label: 'Category', x: 18, y: 60, w: 64, h: 8, visible: true, align: 'center', weight: 'bold' },
      { key: 'qr', label: 'QR', x: 35, y: 70, w: 30, h: 24, visible: true, align: 'center', weight: 'regular' }
    ],
    collection_instructions: badge.collection_instructions,
    is_active: true
  }
}

async function showBadge(ticket: Ticket): Promise<void> {
  selectedTicket.value = ticket
  activeBadge.value = null
  badgeLoading.value = true
  badgeModalOpen.value = true
  try {
    const rows = await badges.fetchMine()
    activeBadge.value = rows.find(row =>
      row.registration_id === ticket.id
      && row.badge_status !== 'replaced'
      && row.content
    ) ?? null
  }
  catch {
    notifications.error(badges.error || 'Could not load this registration badge')
  }
  finally {
    badgeLoading.value = false
  }
}

async function downloadActiveBadge(): Promise<void> {
  const badge = activeBadge.value
  if (!badge?.badge_id)
    return
  try {
    await badges.downloadPdf(`/badges/me/${badge.badge_id}/pdf`, `badge-${badge.public_code || badge.badge_id}.pdf`)
  }
  catch {
    notifications.error('Could not download the badge')
  }
}

async function showQrCode(ticket: Ticket): Promise<void> {
  selectedTicket.value = ticket
  qrCodeDataUrl.value = null
  qrCodeLoading.value = true
  qrModalOpen.value = true
  try {
    const payload = ticket.qr_code || ticket.ticket_number
    qrCodeDataUrl.value = await QRCode.toDataURL(payload, {
      errorCorrectionLevel: payload.length < 120 ? 'H' : 'M',
      margin: 2,
      width: 480,
    })
  }
  catch {
    qrCodeDataUrl.value = null
    notifications.error('Could not render QR code')
  }
  finally {
    qrCodeLoading.value = false
  }
}

function formatDateWithTime(dateString: string): string {
  if (!dateString) return '—'
  const d = new Date(dateString)
  return `${d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })} · ${d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true })}`
}

function getEventImage(ticket: Ticket): string {
  return getEventListingImageUrl(
    ticket.event,
    String(config.public.apiBase ?? ''),
    `https://picsum.photos/seed/event-${ticket.event_id}/800/800`,
  )
}

function getVenueLine(ticket: Ticket): string {
  const v = ticket.event?.venue
  if (!v) return '—'
  if (v.type === 'virtual') return 'Online'
  return [v.name, v.city].filter(Boolean).join(', ')
}

const { formatFromSource } = useCurrency()

function formatPrice(ticket: Ticket): string {
  if (ticket.price === 0) return 'Free'
  return formatFromSource(ticket.price, ticket.currency || 'TZS')
}

onMounted(() => {
  void loadTickets()
})
</script>

<template>
  <div class="space-y-8 pb-10">
    <div class="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 class="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
          My tickets
        </h1>
        <p class="mt-1 text-slate-600 dark:text-slate-400 text-sm max-w-xl">
          Active passes, check-in QR codes, and your event history — all in one place.
        </p>
      </div>
      <AppButton
        color="neutral"
        icon="i-lucide-refresh-cw"
        :loading="loadingTickets"
        @click="loadTickets"
      >
        Refresh
      </AppButton>
    </div>

    <MyBookingRequests ref="requestsPanel" @confirmed="loadTickets" />

    <div class="grid gap-3 sm:grid-cols-3">
      <div class="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm">
        <p class="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
          Total
        </p>
        <p class="mt-1 text-2xl font-black tabular-nums text-slate-900 dark:text-white">
          {{ tickets.length }}
        </p>
      </div>
      <div class="rounded-2xl border border-emerald-500/20 bg-emerald-500/[0.06] dark:bg-emerald-950/20 p-4 shadow-sm">
        <p class="text-[11px] font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
          Active
        </p>
        <p class="mt-1 text-2xl font-black tabular-nums text-emerald-700 dark:text-emerald-300">
          {{ activeCount }}
        </p>
      </div>
      <div class="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm">
        <p class="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
          Past
        </p>
        <p class="mt-1 text-2xl font-black tabular-nums text-slate-800 dark:text-slate-200">
          {{ pastCount }}
        </p>
      </div>
    </div>

    <div class="sticky top-0 z-10 -mx-4 px-4 py-3 sm:mx-0 sm:px-0 sm:static sm:py-0 bg-background-light/95 dark:bg-background-dark/95 backdrop-blur-md sm:bg-transparent sm:backdrop-blur-none border-b border-slate-200/80 dark:border-slate-800 sm:border-0 space-y-4">
      <div class="relative">
        <AppLucideIcon name="search" class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
        <input
          v-model="searchQuery"
          type="search"
          placeholder="Search events, ticket type, number, city…"
          class="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 py-2.5 pl-10 pr-4 text-sm placeholder:text-slate-400 focus:ring-2 focus:ring-primary-500/25 focus:border-primary-500 outline-none transition-shadow"
        >
      </div>

      <div class="flex rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100/80 dark:bg-slate-900/80 p-1 gap-1">
        <button
          type="button"
          :class="[
            'flex-1 rounded-lg px-3 py-2 text-xs sm:text-sm font-bold transition-all',
            activeTab === 'active'
              ? 'bg-white dark:bg-slate-800 text-primary-600 dark:text-primary-400 shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white',
          ]"
          @click="activeTab = 'active'"
        >
          Active
          <span class="ml-1 tabular-nums opacity-80">({{ activeCount }})</span>
        </button>
        <button
          type="button"
          :class="[
            'flex-1 rounded-lg px-3 py-2 text-xs sm:text-sm font-bold transition-all',
            activeTab === 'past'
              ? 'bg-white dark:bg-slate-800 text-primary-600 dark:text-primary-400 shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white',
          ]"
          @click="activeTab = 'past'"
        >
          Past
          <span class="ml-1 tabular-nums opacity-80">({{ pastCount }})</span>
        </button>
      </div>
    </div>

    <div v-if="loadingTickets && tickets.length === 0" class="grid gap-4">
      <div v-for="n in 4" :key="n" class="rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden animate-pulse flex flex-col sm:flex-row">
        <div class="h-44 sm:w-56 sm:h-auto shrink-0 bg-slate-200 dark:bg-slate-800" />
        <div class="flex-1 p-5 space-y-3">
          <div class="h-5 bg-slate-200 dark:bg-slate-800 rounded w-2/3" />
          <div class="h-4 bg-slate-200 dark:bg-slate-800 rounded w-1/2" />
          <div class="h-10 bg-slate-200 dark:bg-slate-800 rounded-xl w-full" />
        </div>
      </div>
    </div>

    <div
      v-else-if="filteredTickets.length === 0"
      class="rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-900/40 px-6 py-16 text-center"
    >
      <AppLucideIcon name="i-lucide-ticket" class="text-5xl text-slate-400 mx-auto mb-4" />
      <h3 class="text-lg font-bold text-slate-900 dark:text-white">
        {{ tickets.length === 0 ? 'No tickets yet' : 'No matches' }}
      </h3>
      <p class="mt-2 text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto">
        {{
          tickets.length === 0
            ? 'Discover events and book — your passes will show up here instantly.'
            : 'Try another search term or switch between Active and Past.'
        }}
      </p>
      <div class="mt-8 flex flex-wrap justify-center gap-3">
        <AppButton to="/attendee/events" icon="explore" color="primary">
          Browse events
        </AppButton>
        <AppButton
          v-if="searchDebounced.trim()"
          color="neutral"
          @click="searchQuery = ''"
        >
          Clear search
        </AppButton>
      </div>
    </div>

    <div v-else class="space-y-4">
      <article
        v-for="ticket in filteredTickets"
        :key="ticket.id"
        class="group rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm overflow-hidden hover:shadow-lg hover:border-primary-500/25 transition-all duration-300 flex flex-col lg:flex-row"
      >
        <div class="relative w-full lg:w-64 shrink-0 aspect-square overflow-hidden">
          <EventImage
            :src="getEventImage(ticket)"
            :alt="ticket.event?.title || 'Event'"
            img-class="transition-transform duration-500 group-hover:scale-[1.03]"
          />
          <div class="absolute inset-0 bg-gradient-to-t from-slate-950/60 via-transparent to-transparent lg:bg-gradient-to-r lg:from-transparent lg:to-slate-950/20 pointer-events-none" />
          <span
            class="absolute left-3 top-3 rounded-lg px-2.5 py-1 text-[10px] font-black uppercase tracking-wide text-white bg-slate-950/75 backdrop-blur-sm border border-white/10"
          >
            {{ activeTab === 'active' ? 'Active' : 'Past' }}
          </span>
        </div>

        <div class="flex flex-1 flex-col p-4 sm:p-5 min-w-0 gap-4">
          <div class="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div class="min-w-0">
              <NuxtLink
                :to="`/attendee/events/${ticket.event_id}`"
                class="text-lg font-bold text-slate-900 dark:text-white truncate hover:text-primary-600 dark:hover:text-primary-400 transition-colors"
              >
                {{ ticket.event?.title || 'Event' }}
              </NuxtLink>
              <p class="text-xs text-slate-500 dark:text-slate-400 mt-1 font-mono truncate">
                {{ ticket.ticket_number }}
              </p>
            </div>
            <span class="inline-flex items-center self-start rounded-full px-3 py-1 text-xs font-bold shrink-0" :class="ticketStatusBadge(ticket).cls">
              {{ ticketStatusBadge(ticket).label }}
            </span>
          </div>

          <div class="grid gap-2 sm:grid-cols-2 text-sm text-slate-600 dark:text-slate-400">
            <p class="flex items-start gap-2 min-w-0">
              <AppLucideIcon name="calendar_today" class="text-lg shrink-0 text-primary-500 mt-0.5" />
              <span>{{ formatDateWithTime(ticket.event?.start_date || ticket.valid_from) }}</span>
            </p>
            <p class="flex items-start gap-2 min-w-0">
              <AppLucideIcon name="location_on" class="text-lg shrink-0 text-primary-500 mt-0.5" />
              <span class="line-clamp-2">{{ getVenueLine(ticket) }}</span>
            </p>
            <p class="flex items-start gap-2 min-w-0">
              <AppLucideIcon name="i-lucide-ticket" class="text-lg shrink-0 text-primary-500 mt-0.5" />
              <span class="line-clamp-2">{{ ticket.ticket_type_name }}</span>
            </p>
            <p class="flex items-start gap-2 min-w-0">
              <AppLucideIcon name="payments" class="text-lg shrink-0 text-primary-500 mt-0.5" />
              <span>{{ formatPrice(ticket) }}</span>
            </p>
            <p class="flex items-start gap-2 sm:col-span-2 min-w-0">
              <AppLucideIcon name="person" class="text-lg shrink-0 text-primary-500 mt-0.5" />
              <span class="line-clamp-2">
                {{ fullName(ticket) }}
                <span v-if="ticket.user?.email" class="text-slate-400"> · {{ ticket.user.email }}</span>
              </span>
            </p>
            <p class="flex items-start gap-2 sm:col-span-2 min-w-0">
              <AppLucideIcon name="schedule" class="text-lg shrink-0 text-primary-500 mt-0.5" />
              <span>Valid until {{ formatDateWithTime(ticket.valid_until) }}</span>
            </p>
          </div>

          <div class="mt-auto pt-2 flex flex-wrap gap-2 lg:justify-end border-t border-slate-100 dark:border-slate-800">
            <button
              v-if="ticket.qr_code || isTicketValid(ticket)"
              type="button"
              class="btn-primary text-sm px-4 py-2.5 inline-flex items-center gap-2"
              @click="showQrCode(ticket)"
            >
              <AppLucideIcon name="qr_code_scanner" class="text-lg" />
              QR & check-in
            </button>
            <button
              type="button"
              class="btn-secondary text-sm px-4 py-2.5 inline-flex items-center gap-2"
              @click="showBadge(ticket)"
            >
              <AppLucideIcon name="badge" class="text-lg" />
              Registration badge
            </button>
            <NuxtLink :to="`/attendee/events/${ticket.event_id}`" class="btn-secondary text-sm px-4 py-2.5 inline-flex items-center gap-2">
              <AppLucideIcon name="visibility" class="text-lg" />
              Event details
            </NuxtLink>
          </div>
        </div>
      </article>
    </div>

    <div v-if="loadingTickets && tickets.length > 0" class="flex justify-center py-4">
      <LoadingState text="Refreshing tickets…" />
    </div>

    <div class="rounded-2xl border border-primary-500/15 bg-primary-500/[0.06] dark:bg-primary-950/20 p-6 sm:p-8">
      <div class="flex flex-col sm:flex-row sm:items-center gap-4">
        <div class="size-12 rounded-2xl bg-primary-500/15 flex items-center justify-center text-primary-600 shrink-0">
          <AppLucideIcon name="add_circle" class="text-3xl" />
        </div>
        <div class="min-w-0 flex-1">
          <h3 class="text-base font-bold text-slate-900 dark:text-white">
            Need another ticket?
          </h3>
          <p class="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Explore live and upcoming events and book — confirmed tickets sync here automatically.
          </p>
        </div>
        <AppButton to="/attendee/events" icon="arrow_forward" icon-position="right" color="primary" class="shrink-0">
          Find events
        </AppButton>
      </div>
    </div>

    <AppModal v-model="qrModalOpen" max-width="md">
      <div v-if="selectedTicket" class="p-4 sm:p-6 text-center">
        <h3 class="text-lg font-bold text-slate-900 dark:text-white">
          {{ selectedTicket.event?.title }}
        </h3>
        <p class="mt-1 text-sm text-slate-600 dark:text-slate-400">
          {{ selectedTicket.ticket_type_name }}
        </p>

        <div class="mx-auto mt-6 w-full max-w-[320px] rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 shadow-inner">
          <div v-if="qrCodeLoading" class="h-64 flex items-center justify-center">
            <LoadingState text="Generating QR…" />
          </div>
          <div v-else-if="qrCodeDataUrl" class="space-y-3">
            <img
              :src="qrCodeDataUrl"
              alt="Ticket QR code"
              class="mx-auto h-60 w-60 rounded-xl border border-slate-200 dark:border-slate-700 bg-white p-2"
            >
          </div>
          <div v-else class="h-64 flex flex-col items-center justify-center text-slate-500 gap-2">
            <AppLucideIcon name="qr_code_2" class="text-5xl opacity-40" />
            <p class="text-sm">
              QR unavailable — show ticket number at the door.
            </p>
          </div>
        </div>

        <p class="mt-4 font-mono text-sm font-semibold text-slate-700 dark:text-slate-300">
          {{ selectedTicket.ticket_number }}
        </p>
        <p
          v-if="selectedTicket.confirmation_code"
          class="mt-1 text-xs text-slate-500"
        >
          Confirmation {{ selectedTicket.confirmation_code }}
        </p>
        <p class="mt-1 text-xs text-slate-500">
          {{ fullName(selectedTicket) }} · {{ selectedTicket.user?.email || '—' }}
        </p>
        <p
          v-if="selectedTicket.status === 'used'"
          class="mt-3 text-xs font-medium text-amber-700 dark:text-amber-300"
        >
          This pass has already been checked in.
        </p>
        <p
          v-else
          class="mt-3 text-xs text-slate-500 leading-relaxed max-w-sm mx-auto"
        >
          Signed check-in pass. Staff scan it to verify the ticket and check you in. Turn brightness up if the room is bright.
        </p>
        <AppButton class="mt-6 w-full max-w-xs mx-auto justify-center" color="neutral" @click="qrModalOpen = false">
          Close
        </AppButton>
      </div>
    </AppModal>

    <AppModal v-model="badgeModalOpen" max-width="lg">
      <div class="text-center">
        <h3 class="text-lg font-bold text-slate-900 dark:text-white">
          Registration badge
        </h3>
        <p class="mt-1 text-sm text-slate-600 dark:text-slate-400">
          {{ selectedTicket?.event?.title || activeBadge?.content?.event_name }}
        </p>

        <div v-if="badgeLoading" class="py-16">
          <LoadingState text="Loading badge…" />
        </div>
        <div v-else-if="activeBadge?.content" class="mt-6 space-y-4">
          <div class="flex justify-center">
            <BadgePreview :template="badgeFace(activeBadge)" :content="activeBadge.content" :max-width="280" />
          </div>
          <p class="text-sm text-slate-600 dark:text-slate-300">
            {{ activeBadge.content.full_name }}
            <span v-if="activeBadge.content.ticket_type"> · {{ activeBadge.content.ticket_type }}</span>
          </p>
          <p
            v-if="activeBadge.collection_instructions"
            class="mx-auto max-w-md rounded-2xl bg-slate-50 px-3 py-2 text-sm text-slate-600 dark:bg-slate-800 dark:text-slate-300"
          >
            {{ activeBadge.collection_instructions }}
          </p>
          <p v-if="activeBadge.badge_status === 'revoked'" class="text-sm font-medium text-rose-700">
            This badge was revoked<span v-if="activeBadge.revoke_reason">: {{ activeBadge.revoke_reason }}</span>.
          </p>
          <div class="flex flex-wrap justify-center gap-2">
            <AppButton
              :disabled="!activeBadge.badge_id || activeBadge.badge_status === 'revoked'"
              @click="downloadActiveBadge"
            >
              Download PDF
            </AppButton>
            <AppButton color="neutral" @click="badgeModalOpen = false">
              Close
            </AppButton>
          </div>
        </div>
        <div v-else class="py-12">
          <p class="text-sm text-slate-500">
            This registration does not have a badge yet. It appears after the registration is confirmed.
          </p>
          <AppButton class="mt-6" color="neutral" @click="badgeModalOpen = false">
            Close
          </AppButton>
        </div>
      </div>
    </AppModal>
  </div>
</template>
