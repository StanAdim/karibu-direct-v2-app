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
const badge = ref<BadgeDetail | null>(null)

const face = computed<BadgeTemplate | null>(() => {
  const row = badge.value
  if (!row?.content) return null
  return {
    id: row.badge_id || 'badge',
    event_id: '',
    category_id: row.category_id,
    name: row.category_name || 'Badge',
    width_mm: 100,
    height_mm: 160,
    orientation: 'portrait',
    background_color: '#FFFFFF',
    accent_color: row.category_color || '#0F766E',
    text_color: '#0F172A',
    font_family: 'Helvetica',
    logo_url: row.content.logo,
    background_url: null,
    fields: [
      { key: 'event_name', label: 'Event', x: 8, y: 6, w: 84, h: 8, visible: true, align: 'center', weight: 'bold' },
      { key: 'event_dates', label: 'Dates', x: 8, y: 14, w: 84, h: 5, visible: true, align: 'center', weight: 'regular' },
      { key: 'full_name', label: 'Name', x: 8, y: 28, w: 84, h: 10, visible: true, align: 'center', weight: 'bold' },
      { key: 'title', label: 'Title', x: 8, y: 40, w: 84, h: 6, visible: true, align: 'center', weight: 'regular' },
      { key: 'organisation', label: 'Organisation', x: 8, y: 48, w: 84, h: 6, visible: true, align: 'center', weight: 'regular' },
      { key: 'country', label: 'Country', x: 8, y: 56, w: 84, h: 5, visible: true, align: 'center', weight: 'regular' },
      { key: 'category', label: 'Category', x: 18, y: 64, w: 64, h: 7, visible: true, align: 'center', weight: 'bold' },
      { key: 'ticket_type', label: 'Ticket', x: 8, y: 74, w: 84, h: 5, visible: true, align: 'center', weight: 'regular' },
      { key: 'qr', label: 'QR', x: 30, y: 80, w: 40, h: 16, visible: true, align: 'center', weight: 'regular' }
    ],
    collection_instructions: row.collection_instructions,
    is_active: true
  }
})

onMounted(async () => {
  try {
    badge.value = await badges.fetchMineOne(String(route.params.id))
  }
  catch {
    notifications.error('This badge is not on your account')
  }
})

async function download() {
  if (!badge.value?.badge_id) return
  await badges.downloadPdf(`/badges/me/${badge.value.badge_id}/pdf`, `badge-${badge.value.public_code}.pdf`)
}
</script>

<template>
  <div class="mx-auto flex max-w-lg flex-col items-center gap-5 px-4 py-6">
    <NuxtLink to="/attendee/badges" class="self-start text-sm font-medium text-primary-600">All badges</NuxtLink>
    <BadgePreview v-if="badge?.content && face" :template="face" :content="badge.content" :max-width="340" />
    <p v-if="badge?.collection_instructions" class="text-center text-sm text-slate-600 dark:text-slate-300">
      {{ badge.collection_instructions }}
    </p>
    <div class="flex gap-2 print:hidden">
      <AppButton @click="download">Download PDF</AppButton>
      <AppButton color="neutral" @click="() => window.print()">Print</AppButton>
    </div>
  </div>
</template>
