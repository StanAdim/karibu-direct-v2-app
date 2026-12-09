<script setup lang="ts">
import AppButton from '~/components/ui/AppButton.vue'

const props = defineProps<{
  eventId: string
  canIssue: boolean
  canPrint: boolean
  canRevoke: boolean
}>()

const badges = useBadgeStore()
const notifications = useNotifications()

const categoryId = ref('')
const query = ref('')
const status = ref('')
const selected = ref<string[]>([])
const historyOpen = ref(false)
const historyRows = ref<Awaited<ReturnType<typeof badges.history>>>([])
const busy = ref(false)

async function load() {
  await badges.fetchConfig(props.eventId)
  await badges.fetchRoster(props.eventId, rosterParams())
  if (import.meta.client && navigator.onLine) {
    await badges.refreshOfflinePack(props.eventId).catch(() => {})
    await badges.syncQueue().catch(() => {})
  }
}

function rosterParams() {
  return {
    q: query.value,
    status: status.value,
    category_id: categoryId.value || undefined
  }
}

onMounted(() => {
  void load().catch(() => notifications.error(badges.error || 'Could not load badges'))
})

watch([query, status, categoryId], () => {
  void badges.fetchRoster(props.eventId, rosterParams()).catch(() => {})
})

function scope() {
  if (selected.value.length) return { registration_ids: selected.value }
  if (categoryId.value) return { category_id: categoryId.value, all_confirmed: true }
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
    await badges.fetchRoster(props.eventId, rosterParams())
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
    await badges.fetchRoster(props.eventId, rosterParams())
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
    <section class="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <div class="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 class="text-base font-semibold text-slate-900 dark:text-white">Participant badges</h2>
          <p class="text-sm text-slate-500">Standard 100 × 70 mm conference badge. {{ badges.rosterTotal }} participants.</p>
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
        <select v-model="categoryId" class="rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950">
          <option value="">All categories</option>
          <option v-for="category in badges.config?.categories || []" :key="category.id" :value="category.id">
            {{ category.name }}
          </option>
        </select>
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
