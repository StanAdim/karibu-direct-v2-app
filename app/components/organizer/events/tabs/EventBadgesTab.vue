<script setup lang="ts">
import type { BadgeContent, BadgeTemplate } from '~/types'
import BadgePreview from '~/components/badges/BadgePreview.vue'
import AppButton from '~/components/ui/AppButton.vue'

const props = defineProps<{
  eventId: string
  eventTitle: string
  eventDates: string
  canConfigure: boolean
  canIssue: boolean
  canPrint: boolean
  canRevoke: boolean
}>()

const badges = useBadgeStore()
const notifications = useNotifications()

const template = ref<BadgeTemplate | null>(null)
const categoryId = ref<string | null>(null)
const query = ref('')
const status = ref('')
const selected = ref<string[]>([])
const historyOpen = ref(false)
const historyRows = ref<Awaited<ReturnType<typeof badges.history>>>([])
const previewItem = ref<BadgeContent | null>(null)
const busy = ref(false)

const sample = computed<BadgeContent>(() => ({
  full_name: 'Amina Okello',
  title: 'Programme Director',
  organisation: 'Karib Conference',
  country: 'Tanzania',
  category: badges.config?.categories.find(row => row.id === categoryId.value)?.name || 'Attendee',
  ticket_type: 'Full conference',
  event_name: props.eventTitle,
  event_dates: props.eventDates,
  badge_code: 'A1B2C3D4',
  logo: template.value?.logo_url || null,
  event_logo: null,
  qr_payload: 'KB1.preview.sample'
}))

async function load() {
  const config = await badges.fetchConfig(props.eventId)
  const match = config.templates.find(row => row.category_id === categoryId.value)
    || config.templates.find(row => row.category_id === null)
    || config.templates[0]
  template.value = match ? structuredClone(match) : null
  await badges.fetchRoster(props.eventId, { q: query.value, status: status.value, category_id: categoryId.value || undefined })
  if (import.meta.client && navigator.onLine) {
    await badges.refreshOfflinePack(props.eventId).catch(() => {})
    await badges.syncQueue().catch(() => {})
  }
}

onMounted(() => {
  void load().catch(() => notifications.error(badges.error || 'Could not load badges'))
})

watch([query, status, categoryId], () => {
  void badges.fetchRoster(props.eventId, {
    q: query.value,
    status: status.value,
    category_id: categoryId.value || undefined
  }).catch(() => {})
})

function applyPreset(id: string) {
  const preset = badges.config?.presets.find(row => row.id === id)
  if (!preset || !template.value) return
  template.value.width_mm = preset.width_mm
  template.value.height_mm = preset.height_mm
  template.value.orientation = preset.orientation
}

function moveField(key: string, x: number, y: number) {
  const field = template.value?.fields.find(row => row.key === key)
  if (field) {
    field.x = x
    field.y = y
  }
}

async function saveDesign() {
  if (!template.value) return
  busy.value = true
  try {
    const saved = await badges.saveTemplate(props.eventId, {
      name: template.value.name,
      category_id: categoryId.value,
      width_mm: template.value.width_mm,
      height_mm: template.value.height_mm,
      orientation: template.value.orientation,
      background_color: template.value.background_color,
      accent_color: template.value.accent_color,
      text_color: template.value.text_color,
      font_family: template.value.font_family,
      fields: template.value.fields,
      collection_instructions: template.value.collection_instructions,
      is_active: true
    }, categoryId.value ? undefined : template.value.id)
    template.value = saved
    notifications.success('Badge design saved')
    await badges.fetchConfig(props.eventId)
  }
  catch {
    notifications.error('Could not save the badge design')
  }
  finally {
    busy.value = false
  }
}

async function onArtwork(kind: 'logo' | 'background', event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0]
  if (!file || !template.value) return
  busy.value = true
  try {
    if (!template.value.id || categoryId.value) await saveDesign()
    if (!template.value?.id) return
    template.value = await badges.uploadAsset(props.eventId, template.value.id, kind, file)
    notifications.success(kind === 'logo' ? 'Logo uploaded' : 'Background uploaded')
  }
  catch {
    notifications.error('Could not upload artwork')
  }
  finally {
    busy.value = false
  }
}

function scope() {
  if (selected.value.length) return { registration_ids: selected.value, assign_category_id: categoryId.value || undefined }
  if (categoryId.value) return { category_id: categoryId.value, all_confirmed: true, assign_category_id: categoryId.value }
  return { all_confirmed: true }
}

async function run(action: 'generate' | 'issue' | 'print') {
  busy.value = true
  try {
    const body = scope()
    if (action === 'generate') await badges.generate(props.eventId, body)
    if (action === 'issue') await badges.issue(props.eventId, body)
    if (action === 'print') await badges.printPdf(props.eventId, body)
    notifications.success(action === 'print' ? 'Print file opened' : 'Badges updated')
    await badges.fetchRoster(props.eventId, { q: query.value, status: status.value })
  }
  catch {
    notifications.error('That badge action could not be completed')
  }
  finally {
    busy.value = false
  }
}

async function revokeSelected() {
  const ids = badges.roster.filter(row => selected.value.includes(row.registration_id) && row.badge_id).map(row => row.badge_id as string)
  if (!ids.length) return
  const reason = window.prompt('Why is this badge being revoked?')
  if (!reason || reason.trim().length < 3) return
  busy.value = true
  try {
    await badges.revoke(props.eventId, ids, reason.trim())
    notifications.success('Badge revoked')
    await badges.fetchRoster(props.eventId, { q: query.value, status: status.value })
  }
  catch {
    notifications.error('Could not revoke the badge')
  }
  finally {
    busy.value = false
  }
}

async function openHistory(badgeId: string) {
  historyRows.value = await badges.history(props.eventId, badgeId)
  historyOpen.value = true
}

function toggle(id: string) {
  selected.value = selected.value.includes(id)
    ? selected.value.filter(row => row !== id)
    : [...selected.value, id]
}

function statusLabel(value: string | null) {
  return value ? value.replaceAll('_', ' ') : 'not created'
}
</script>

<template>
  <div class="space-y-6">
    <div class="grid gap-6 xl:grid-cols-[minmax(0,1fr)_auto]">
      <section class="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 class="text-base font-semibold text-slate-900 dark:text-white">Badge design</h2>
            <p class="text-sm text-slate-500">Drag fields on the preview. Sizes are physical millimetres.</p>
          </div>
          <AppButton v-if="canConfigure" :disabled="busy || !template" @click="saveDesign">Save design</AppButton>
        </div>
        <div v-if="template" class="grid gap-3 sm:grid-cols-2">
          <label class="text-sm text-slate-600 dark:text-slate-300">
            Category design
            <select v-model="categoryId" class="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950">
              <option :value="null">Default for every category</option>
              <option v-for="category in badges.config?.categories || []" :key="category.id" :value="category.id">
                {{ category.name }}
              </option>
            </select>
          </label>
          <label class="text-sm text-slate-600 dark:text-slate-300">
            Size
            <select class="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950" @change="applyPreset(($event.target as HTMLSelectElement).value)">
              <option value="">Custom</option>
              <option v-for="preset in badges.config?.presets || []" :key="preset.id" :value="preset.id">
                {{ preset.label }} ({{ preset.width_mm }} × {{ preset.height_mm }} mm)
              </option>
            </select>
          </label>
          <label class="text-sm">Width (mm)
            <input v-model.number="template.width_mm" type="number" min="40" max="320" class="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-950">
          </label>
          <label class="text-sm">Height (mm)
            <input v-model.number="template.height_mm" type="number" min="40" max="320" class="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-950">
          </label>
          <label class="text-sm">Background
            <input v-model="template.background_color" type="color" class="mt-1 h-10 w-full">
          </label>
          <label class="text-sm">Accent
            <input v-model="template.accent_color" type="color" class="mt-1 h-10 w-full">
          </label>
          <label class="text-sm">Text
            <input v-model="template.text_color" type="color" class="mt-1 h-10 w-full">
          </label>
          <label class="text-sm sm:col-span-2">Collection instructions
            <textarea v-model="template.collection_instructions" rows="2" class="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" />
          </label>
          <label v-if="canConfigure" class="text-sm">Logo
            <input type="file" accept="image/png,image/jpeg,image/webp" class="mt-1 block w-full text-xs" @change="onArtwork('logo', $event)">
          </label>
          <label v-if="canConfigure" class="text-sm">Background image
            <input type="file" accept="image/png,image/jpeg,image/webp" class="mt-1 block w-full text-xs" @change="onArtwork('background', $event)">
          </label>
        </div>
        <ul v-if="template" class="grid gap-2 sm:grid-cols-2">
          <li v-for="field in template.fields" :key="field.key" class="flex items-center gap-2 text-sm">
            <input v-model="field.visible" type="checkbox">
            <span>{{ field.label }}</span>
          </li>
        </ul>
      </section>
      <BadgePreview
        v-if="template"
        :template="template"
        :content="previewItem || sample"
        :editable="canConfigure"
        @move="moveField"
      />
    </div>

    <section class="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <div class="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 class="text-base font-semibold text-slate-900 dark:text-white">Print queue</h2>
          <p class="text-sm text-slate-500">{{ badges.rosterTotal }} participants</p>
        </div>
        <div class="flex flex-wrap gap-2">
          <AppButton v-if="canIssue" color="neutral" :disabled="busy" @click="run('generate')">Generate</AppButton>
          <AppButton v-if="canIssue" color="neutral" :disabled="busy" @click="run('issue')">Issue</AppButton>
          <AppButton v-if="canPrint" :disabled="busy" @click="run('print')">Print PDF</AppButton>
          <AppButton v-if="canRevoke" color="neutral" :disabled="busy || !selected.length" @click="revokeSelected">Revoke</AppButton>
        </div>
      </div>
      <div class="flex flex-wrap gap-2">
        <input v-model="query" type="search" placeholder="Search name, email, or badge code" class="min-w-56 flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950">
        <select v-model="status" class="rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950">
          <option value="">All badge statuses</option>
          <option value="none">Not created</option>
          <option value="generated">Generated</option>
          <option value="issued">Issued</option>
          <option value="printed">Printed</option>
          <option value="reprinted">Reprinted</option>
          <option value="revoked">Revoked</option>
        </select>
      </div>
      <div class="overflow-x-auto">
        <table class="min-w-full text-left text-sm">
          <thead class="text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th class="px-2 py-2" />
              <th class="px-2 py-2">Participant</th>
              <th class="px-2 py-2">Ticket</th>
              <th class="px-2 py-2">Category</th>
              <th class="px-2 py-2">Status</th>
              <th class="px-2 py-2" />
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in badges.roster" :key="row.registration_id" class="border-t border-slate-100 dark:border-slate-800">
              <td class="px-2 py-2">
                <input type="checkbox" :checked="selected.includes(row.registration_id)" @change="toggle(row.registration_id)">
              </td>
              <td class="px-2 py-2">
                <p class="font-medium text-slate-900 dark:text-white">{{ row.attendee_name || 'Unnamed participant' }}</p>
                <p class="text-xs text-slate-500">{{ row.attendee_email }}</p>
              </td>
              <td class="px-2 py-2">{{ row.ticket_type_name }}</td>
              <td class="px-2 py-2">
                <span v-if="row.category_name" class="rounded-full px-2 py-0.5 text-xs font-semibold text-white" :style="{ backgroundColor: row.category_color || '#0F766E' }">
                  {{ row.category_name }}
                </span>
              </td>
              <td class="px-2 py-2 capitalize">{{ statusLabel(row.badge_status) }}</td>
              <td class="px-2 py-2 text-right">
                <button v-if="row.badge_id" type="button" class="text-xs font-semibold text-primary-600" @click="openHistory(row.badge_id)">
                  History
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section v-if="historyOpen" class="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <div class="mb-3 flex items-center justify-between">
        <h2 class="text-base font-semibold">Issuance history</h2>
        <button type="button" class="text-sm text-slate-500" @click="historyOpen = false">Close</button>
      </div>
      <ol class="space-y-2 text-sm">
        <li v-for="row in historyRows" :key="row.id" class="rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-800">
          <p class="font-medium capitalize">{{ row.action.replaceAll('_', ' ') }}</p>
          <p class="text-xs text-slate-500">{{ row.actor_name || 'System' }} · {{ row.note }}</p>
        </li>
      </ol>
    </section>
  </div>
</template>
