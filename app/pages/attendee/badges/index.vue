<script setup lang="ts">
import BadgePreview from '~/components/badges/BadgePreview.vue'
import AppButton from '~/components/ui/AppButton.vue'
import type { BadgeDetail, BadgeTemplate } from '~/types'

definePageMeta({
  layout: 'attendee',
  middleware: 'attendee'
})

const route = useRoute()
const badges = useBadgeStore()
const notifications = useNotifications()

const eventFilter = computed(() => typeof route.query.event === 'string' ? route.query.event : '')

function templateOf(badge: BadgeDetail): BadgeTemplate {
  return {
    id: badge.template_id || badge.badge_id || 'badge',
    event_id: eventFilter.value,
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

const cards = computed(() => badges.mine.filter(row =>
  row.content
  && row.badge_status !== 'replaced'
  && (!eventFilter.value || row.event_id === eventFilter.value)
))

onMounted(() => {
  void badges.fetchMine().catch(() => notifications.error(badges.error || 'Could not load your badges'))
})

async function download(badge: BadgeDetail) {
  if (!badge.badge_id) return
  try {
    await badges.downloadPdf(`/badges/me/${badge.badge_id}/pdf`, `badge-${badge.public_code || badge.badge_id}.pdf`)
  }
  catch {
    notifications.error('Could not download the badge')
  }
}

function printCard() {
  window.print()
}
</script>

<template>
  <div class="mx-auto max-w-5xl space-y-6 px-4 py-6">
    <header class="space-y-1">
      <h1 class="text-2xl font-semibold text-slate-900 dark:text-white">Event badge</h1>
      <p class="text-sm text-slate-500">This is the badge for your registration. Show the QR code at the door, or download a PDF for a paper copy.</p>
    </header>

    <p v-if="badges.loading" class="text-sm text-slate-500">Loading your badges…</p>
    <p v-else-if="!cards.length" class="rounded-2xl border border-dashed border-slate-300 px-4 py-8 text-center text-sm text-slate-500">
      You do not have a digital badge yet. It appears here after your registration is confirmed.
    </p>

    <article
      v-for="badge in cards"
      :key="badge.badge_id || badge.registration_id"
      class="grid gap-4 rounded-3xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 md:grid-cols-[auto_1fr] print:border-0 print:shadow-none"
    >
      <BadgePreview
        v-if="badge.content"
        :template="templateOf(badge)"
        :content="badge.content"
        :max-width="320"
      />
      <div class="flex flex-col gap-3">
        <div>
          <p class="text-xs font-semibold uppercase tracking-wide text-slate-400">{{ badge.badge_status }}</p>
          <h2 class="text-xl font-semibold text-slate-900 dark:text-white">{{ badge.content?.event_name }}</h2>
          <p class="text-sm text-slate-500">{{ badge.content?.event_dates }}</p>
        </div>
        <p class="text-sm text-slate-600 dark:text-slate-300">
          {{ badge.content?.full_name }}
          <span v-if="badge.content?.ticket_type || badge.category_name"> · {{ badge.content?.ticket_type || badge.category_name }}</span>
        </p>
        <p v-if="badge.collection_instructions" class="rounded-2xl bg-slate-50 px-3 py-2 text-sm text-slate-600 dark:bg-slate-800 dark:text-slate-300">
          {{ badge.collection_instructions }}
        </p>
        <p v-if="badge.badge_status === 'revoked'" class="text-sm font-medium text-rose-700">
          This badge was revoked<span v-if="badge.revoke_reason">: {{ badge.revoke_reason }}</span>.
        </p>
        <div class="mt-auto flex flex-wrap gap-2 print:hidden">
          <AppButton :disabled="!badge.badge_id || badge.badge_status === 'revoked'" @click="download(badge)">Download PDF</AppButton>
          <AppButton color="neutral" @click="printCard">Print</AppButton>
          <NuxtLink v-if="badge.badge_id" :to="`/attendee/badges/${badge.badge_id}`" class="inline-flex items-center text-sm font-semibold text-primary-600">
            Open badge
          </NuxtLink>
        </div>
      </div>
    </article>
  </div>
</template>
