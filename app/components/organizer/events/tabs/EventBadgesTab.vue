<script setup lang="ts">
import AppButton from '~/components/ui/AppButton.vue'
import JobProgress from '~/components/common/JobProgress.vue'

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
const page = ref(1)
const pageSize = 20
const selected = ref<string[]>([])
const badgeIdByRegistration = ref<Record<string, string>>({})
const historyOpen = ref(false)
const historyRows = ref<Awaited<ReturnType<typeof badges.history>>>([])
const busyAction = ref<'generate' | 'issue' | 'print' | 'revoke' | null>(null)
const busy = computed(() => busyAction.value !== null)

// Printing runs as a background job so large events never block or time out a request.
const printJob = useJobProgress({
  onFinished: (finished) => {
    if (finished.status === 'completed') notifications.success('Badge file is ready')
    else if (finished.status === 'failed') notifications.error('Badge printing failed')
    void badges.fetchRoster(props.eventId, rosterParams()).catch(() => {})
  }
})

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
    category_id: categoryId.value || undefined,
    page: page.value,
    size: pageSize
  }
}

const rosterFrom = computed(() => {
  if (!badges.rosterTotal) return 0
  return (badges.rosterPagination.page - 1) * badges.rosterPagination.per_page + 1
})

const rosterTo = computed(() =>
  Math.min(badges.rosterPagination.page * badges.rosterPagination.per_page, badges.rosterTotal)
)

onMounted(() => {
  void load().catch(() => notifications.error(badges.error || 'Could not load badges'))
})

watch([query, status, categoryId], () => {
  if (page.value !== 1) {
    page.value = 1
    return
  }
  void badges.fetchRoster(props.eventId, rosterParams()).catch(() => {})
})

watch(page, () => {
  void badges.fetchRoster(props.eventId, rosterParams()).catch(() => {})
})

function scope() {
  if (selected.value.length) return { registration_ids: selected.value }
  if (categoryId.value) return { category_id: categoryId.value, all_confirmed: true }
  return { all_confirmed: true }
}

async function run(action: 'generate' | 'issue' | 'print') {
  busyAction.value = action
  try {
    const body = scope()
    if (action === 'generate') await badges.generate(props.eventId, body)
    if (action === 'issue') await badges.issue(props.eventId, body)
    if (action === 'print') {
      const started = await badges.startPrintJob(props.eventId, body)
      printJob.track(started.job_id)
      notifications.success(
        started.already_running ? 'This print job is already running' : 'Preparing the badge file…'
      )
      return
    }
    await badges.fetchRoster(props.eventId, rosterParams())
    notifications.success('Badges updated')
  }
  catch {
    notifications.error('That badge action could not be completed')
  }
  finally {
    busyAction.value = null
  }
}

async function revokeSelected() {
  const ids = selected.value
    .map(id => badgeIdByRegistration.value[id])
    .filter((id): id is string => Boolean(id))
  if (!ids.length) return
  const reason = window.prompt('Why is this badge being revoked?')
  if (!reason || reason.trim().length < 3) return
  busyAction.value = 'revoke'
  try {
    await badges.revoke(props.eventId, ids, reason.trim())
    notifications.success('Badge revoked')
    await badges.fetchRoster(props.eventId, rosterParams())
  }
  catch {
    notifications.error('Could not revoke the badge')
  }
  finally {
    busyAction.value = null
  }
}

async function openHistory(badgeId: string) {
  historyRows.value = await badges.history(props.eventId, badgeId)
  historyOpen.value = true
}

function toggle(id: string, badgeId: string | null) {
  if (selected.value.includes(id)) {
    selected.value = selected.value.filter(row => row !== id)
    const next = { ...badgeIdByRegistration.value }
    delete next[id]
    badgeIdByRegistration.value = next
    return
  }
  selected.value = [...selected.value, id]
  if (badgeId) {
    badgeIdByRegistration.value = { ...badgeIdByRegistration.value, [id]: badgeId }
  }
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
          <AppButton v-if="canIssue" color="neutral" :disabled="busy" :loading="busyAction === 'generate'" @click="run('generate')">Generate</AppButton>
          <AppButton v-if="canIssue" color="neutral" :disabled="busy" :loading="busyAction === 'issue'" @click="run('issue')">Issue</AppButton>
          <AppButton v-if="canPrint" :disabled="busy" :loading="busyAction === 'print'" @click="run('print')">Print PDF</AppButton>
          <AppButton v-if="canRevoke" color="neutral" :disabled="busy || !selected.length" :loading="busyAction === 'revoke'" @click="revokeSelected">Revoke</AppButton>
        </div>
      </div>
      <JobProgress
        v-if="printJob.jobId.value"
        title="Badge print file"
        :status="printJob.status.value"
        :percent="printJob.percent.value"
        :error="printJob.error.value"
        :can-download="printJob.canDownload.value"
        :downloading="printJob.downloading.value"
        download-label="Download PDF"
        @download="printJob.download('badges.pdf')"
        @cancel="printJob.cancel()"
        @dismiss="printJob.reset()"
      />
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
                <input type="checkbox" :checked="selected.includes(row.registration_id)" @change="toggle(row.registration_id, row.badge_id)">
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
      <div
        v-if="badges.rosterTotal > 0"
        class="border-t border-slate-100 px-2 py-3 dark:border-slate-800"
      >
        <AdminPagination
          :page="badges.rosterPagination.page"
          :last-page="badges.rosterPagination.last_page"
          :from="rosterFrom"
          :to="rosterTo"
          :total="badges.rosterTotal"
          noun="participants"
          @page-change="page = $event"
        />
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
