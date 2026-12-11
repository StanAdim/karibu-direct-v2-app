<script setup lang="ts">
import { format } from 'date-fns'
import type { TableRowActionItem } from '~/components/common/TableRowActions.vue'
import type {
  Checkpoint,
  CheckpointCreateInput,
  CheckpointUpdateInput,
  EventAttendanceStats,
  ExportLaunchContext,
  TicketScanConfirmation
} from '~/types'
import { getCheckpointTypeIcon, getCheckpointTypeLabel } from '~/types'
import { normalizeFetchError } from '~/utils/normalizeFetchError'

definePageMeta({
  layout: 'organizer',
  middleware: 'organizer'
})

const PAGE_SIZE = 8

type SortKey = 'name' | 'location' | 'type' | 'scans' | 'status'
type StatusFilter = 'all' | 'active' | 'inactive'

interface RecentScan {
  id: string
  name: string
  checkpoint: string
  at: string
  message: string
}

const route = useRoute()
const router = useRouter()
const notifications = useNotifications()
const orgAccess = useOrgAccess()
const checkpointStore = useCheckpointStore()
const eventsStore = useEventsStore()
const attendanceStore = useAttendanceStore()
const { confirm, isOpen, options, handleConfirm, handleCancel } = useConfirmDialog()
const { options: checkpointTypeOptions } = useReferenceCatalog('checkpoint_type')

const eventId = computed(() => {
  const raw = route.query.event_id
  const value = typeof raw === 'string' ? raw : Array.isArray(raw) ? raw[0] : ''
  return value?.trim() || undefined
})

const exportContext = computed<ExportLaunchContext>(() => ({
  dataset: 'scan_log',
  relatedDatasets: [
    'checkpoints',
    'attendance_records',
    'access_violations',
    'duplicate_scans',
    'session_attendance',
    'participant_attendance',
    'event_attendance'
  ],
  title: 'Export checkpoint data',
  name: event.value ? `Checkpoint scans – ${event.value.title}` : 'Checkpoint scans',
  eventId: eventId.value ?? null
}))

const canManage = computed(() => orgAccess.can('org.checkpoint.manage'))
const canScan = computed(() => orgAccess.can('org.checkin.perform'))

const checkpoints = computed(() => {
  const id = eventId.value
  if (!id) return []
  return checkpointStore.eventCheckpoints(id)
})

const event = computed(() => {
  const current = eventsStore.currentEvent
  if (!current || !eventId.value) return null
  return String(current.id) === eventId.value ? current : null
})

const listLoading = ref(false)
const loadError = ref('')
const attendanceStats = ref<EventAttendanceStats | null>(null)
const recentScans = ref<RecentScan[]>([])

const searchQuery = ref('')
const statusFilter = ref<StatusFilter>('all')
const typeFilter = ref('')
const sortKey = ref<SortKey>('name')
const sortDir = ref<'asc' | 'desc'>('asc')
const page = ref(1)

const editorOpen = ref(false)
const editingCheckpoint = ref<Checkpoint | undefined>(undefined)
const saveLoading = ref(false)

const detailOpen = ref(false)
const detailLoading = ref(false)
const detailCheckpoint = ref<Checkpoint | null>(null)

const scannerOpen = ref(false)
const scanningCheckpoint = ref<Checkpoint | null>(null)
const scanLoading = ref(false)
const scanError = ref('')
const scanResetToken = ref(0)
const pickerOpen = ref(false)

const statusOptions = [
  { value: 'all', label: 'All statuses' },
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' }
]

const typeOptions = computed(() => [
  { value: '', label: 'All types' },
  ...checkpointTypeOptions.value.map(option => ({ value: option.value, label: option.label }))
])

const sortOptions = [
  { value: 'name', label: 'Name' },
  { value: 'location', label: 'Location' },
  { value: 'type', label: 'Type' },
  { value: 'scans', label: 'Scans' },
  { value: 'status', label: 'Status' }
]

const statusModel = computed({
  get: () => statusFilter.value,
  set: (value: string | null) => {
    statusFilter.value = value === 'active' || value === 'inactive' ? value : 'all'
  }
})

const typeModel = computed({
  get: () => typeFilter.value,
  set: (value: string | null) => {
    typeFilter.value = value || ''
  }
})

const sortModel = computed({
  get: () => sortKey.value,
  set: (value: string | null) => {
    const next = (value || 'name') as SortKey
    if (next === 'scans' && sortKey.value !== 'scans') sortDir.value = 'desc'
    else if (next !== sortKey.value) sortDir.value = 'asc'
    sortKey.value = next
  }
})

const listMeta = computed(() => {
  const id = eventId.value
  if (!id) return null
  return checkpointStore.eventListMeta[id] ?? null
})

const activeCount = computed(() => checkpoints.value.filter(checkpoint => checkpoint.is_active).length)

const totalScans = computed(() => {
  const rows = attendanceStats.value?.checkpoint_stats
  if (rows?.length) return rows.reduce((sum, row) => sum + Number(row.scans || 0), 0)
  return checkpoints.value.reduce((sum, checkpoint) => sum + (checkpoint.scan_count ?? 0), 0)
})

const checkpointActivity = computed(() => {
  const rows = attendanceStats.value?.checkpoint_stats
  if (rows?.length) {
    return [...rows].sort((a, b) => Number(b.scans || 0) - Number(a.scans || 0)).slice(0, 6)
  }
  return [...checkpoints.value]
    .map(checkpoint => ({
      checkpoint_id: checkpoint.id,
      name: checkpoint.name,
      type: checkpoint.type,
      scans: checkpoint.scan_count ?? 0
    }))
    .sort((a, b) => b.scans - a.scans)
    .slice(0, 6)
})

function scansFor(checkpoint: Checkpoint): number {
  const row = attendanceStats.value?.checkpoint_stats?.find(item => item.checkpoint_id === checkpoint.id)
  if (row && Number.isFinite(Number(row.scans))) return Number(row.scans)
  return checkpoint.scan_count ?? 0
}

const filteredCheckpoints = computed(() => {
  const query = searchQuery.value.trim().toLowerCase()
  let rows = checkpoints.value
  if (statusFilter.value === 'active') rows = rows.filter(checkpoint => checkpoint.is_active)
  if (statusFilter.value === 'inactive') rows = rows.filter(checkpoint => !checkpoint.is_active)
  if (typeFilter.value) {
    rows = rows.filter(checkpoint => (checkpoint.type || checkpoint.checkpoint_type) === typeFilter.value)
  }
  if (query) {
    rows = rows.filter(checkpoint =>
      checkpoint.name.toLowerCase().includes(query)
      || (checkpoint.location || '').toLowerCase().includes(query)
      || getCheckpointTypeLabel(checkpoint.type || checkpoint.checkpoint_type || '').toLowerCase().includes(query)
    )
  }
  const direction = sortDir.value === 'asc' ? 1 : -1
  return [...rows].sort((left, right) => {
    const leftValue = sortValue(left)
    const rightValue = sortValue(right)
    if (typeof leftValue === 'number' && typeof rightValue === 'number') {
      return (leftValue - rightValue) * direction
    }
    return String(leftValue).localeCompare(String(rightValue)) * direction
  })
})

function sortValue(checkpoint: Checkpoint): string | number {
  if (sortKey.value === 'location') return checkpoint.location || ''
  if (sortKey.value === 'type') return getCheckpointTypeLabel(checkpoint.type || checkpoint.checkpoint_type || '')
  if (sortKey.value === 'scans') return scansFor(checkpoint)
  if (sortKey.value === 'status') return checkpoint.is_active ? 'active' : 'inactive'
  return checkpoint.name
}

const lastPage = computed(() => Math.max(1, Math.ceil(filteredCheckpoints.value.length / PAGE_SIZE)))
const pagedCheckpoints = computed(() => {
  const start = (page.value - 1) * PAGE_SIZE
  return filteredCheckpoints.value.slice(start, start + PAGE_SIZE)
})
const showingFrom = computed(() => (filteredCheckpoints.value.length ? (page.value - 1) * PAGE_SIZE + 1 : 0))
const showingTo = computed(() => Math.min(page.value * PAGE_SIZE, filteredCheckpoints.value.length))
const showInitialLoading = computed(() => listLoading.value && checkpoints.value.length === 0 && !loadError.value)

const eventWhen = computed(() => {
  if (!event.value) return ''
  try {
    const start = format(new Date(event.value.start_date), 'MMM d, yyyy')
    const end = format(new Date(event.value.end_date), 'MMM d, yyyy')
    return start === end ? start : `${start} – ${end}`
  }
  catch {
    return ''
  }
})

const eventPlace = computed(() => {
  const venue = event.value?.venue
  if (!venue) return ''
  if (venue.type === 'virtual') return venue.virtual_platform || 'Online'
  return [venue.name, venue.city].filter(Boolean).join(', ')
})

watch([searchQuery, statusFilter, typeFilter, sortKey, sortDir], () => {
  page.value = 1
})

watch(lastPage, (value) => {
  if (page.value > value) page.value = value
})

async function load(id: string): Promise<void> {
  listLoading.value = true
  loadError.value = ''
  const [, listResult, statsResult] = await Promise.allSettled([
    eventsStore.fetchEvent(id),
    checkpointStore.fetchAllEventCheckpoints(id),
    attendanceStore.fetchEventAttendanceStats(id, { silent: true })
  ])
  if (listResult.status === 'rejected') {
    loadError.value = normalizeFetchError(listResult.reason).message || 'Could not load checkpoints'
  }
  attendanceStats.value = statsResult.status === 'fulfilled' ? statsResult.value : null
  listLoading.value = false
}

watch(eventId, (id) => {
  recentScans.value = []
  page.value = 1
  attendanceStats.value = null
  searchQuery.value = ''
  statusFilter.value = 'all'
  typeFilter.value = ''
  if (id) void load(id)
}, { immediate: true })

function goPickEvent(): void {
  void router.push('/organizer/events')
}

function toggleSort(key: SortKey): void {
  if (sortKey.value === key) {
    sortDir.value = sortDir.value === 'asc' ? 'desc' : 'asc'
    return
  }
  sortKey.value = key
  sortDir.value = key === 'scans' ? 'desc' : 'asc'
}

function sortIndicator(key: SortKey): string {
  if (sortKey.value !== key) return ''
  return sortDir.value === 'asc' ? '↑' : '↓'
}

function openCreate(): void {
  editingCheckpoint.value = undefined
  editorOpen.value = true
}

function openEdit(checkpoint: Checkpoint): void {
  editingCheckpoint.value = checkpoint
  editorOpen.value = true
}

async function openDetail(checkpoint: Checkpoint): Promise<void> {
  detailCheckpoint.value = checkpoint
  detailOpen.value = true
  detailLoading.value = true
  try {
    const full = await checkpointStore.fetchCheckpoint(checkpoint.id)
    if (full && detailCheckpoint.value?.id === checkpoint.id) detailCheckpoint.value = full
  }
  finally {
    detailLoading.value = false
  }
}

async function onCheckpointSaved(
  payload: (CheckpointCreateInput | CheckpointUpdateInput) & { id?: string, event_id?: string }
): Promise<void> {
  const id = eventId.value
  if (!id) {
    notifications.error('Open this page from an event so the checkpoint is linked')
    return
  }
  saveLoading.value = true
  try {
    if (payload.id) {
      await checkpointStore.updateCheckpoint(payload.id, {
        name: payload.name,
        description: payload.description,
        type: payload.type,
        checkpoint_type: payload.checkpoint_type || payload.type,
        location: payload.location
      })
      notifications.success('Checkpoint updated')
    }
    else {
      await checkpointStore.createCheckpoint({
        event_id: id,
        name: payload.name || '',
        description: payload.description,
        type: payload.type || 'entrance',
        checkpoint_type: payload.checkpoint_type || payload.type,
        location: payload.location
      })
      notifications.success('Checkpoint created')
    }
    editorOpen.value = false
    editingCheckpoint.value = undefined
  }
  catch (error: unknown) {
    notifications.error(normalizeFetchError(error).message || 'Could not save checkpoint')
  }
  finally {
    saveLoading.value = false
  }
}

async function toggleActive(checkpoint: Checkpoint): Promise<void> {
  const next = !checkpoint.is_active
  if (!next) {
    const confirmed = await confirm({
      title: 'Deactivate checkpoint',
      message: `Deactivate “${checkpoint.name}”? Staff will not be able to scan tickets here until it is activated again.`,
      confirmText: 'Deactivate',
      variant: 'warning'
    })
    if (!confirmed) return
  }
  try {
    await checkpointStore.updateCheckpoint(checkpoint.id, { is_active: next })
    if (detailCheckpoint.value?.id === checkpoint.id) {
      detailCheckpoint.value = { ...detailCheckpoint.value, is_active: next }
    }
    notifications.success(next ? 'Checkpoint activated' : 'Checkpoint deactivated')
  }
  catch (error: unknown) {
    notifications.error(normalizeFetchError(error).message || 'Could not update checkpoint')
  }
}

async function removeCheckpoint(checkpoint: Checkpoint): Promise<void> {
  const confirmed = await confirm({
    title: 'Delete checkpoint',
    message: `Remove “${checkpoint.name}”? It will stop accepting scans.`,
    confirmText: 'Delete',
    variant: 'danger'
  })
  if (!confirmed) return
  try {
    await checkpointStore.deleteCheckpoint(checkpoint.id)
    if (detailCheckpoint.value?.id === checkpoint.id) detailOpen.value = false
    notifications.success('Checkpoint deleted')
  }
  catch (error: unknown) {
    notifications.error(normalizeFetchError(error).message || 'Could not delete checkpoint')
  }
}

function openScan(checkpoint: Checkpoint): void {
  if (!canScan.value || !checkpoint.is_active) return
  scanningCheckpoint.value = checkpoint
  scanError.value = ''
  pickerOpen.value = false
  detailOpen.value = false
  scannerOpen.value = true
}

function openPrimaryScan(): void {
  const active = checkpoints.value.filter(checkpoint => checkpoint.is_active)
  const only = active[0]
  if (active.length === 1 && only) {
    openScan(only)
    return
  }
  pickerOpen.value = true
}

function presentScanError(message: string): string {
  const lower = message.toLowerCase()
  if (lower.includes('already scanned') || lower.includes('already exists')) {
    return 'Duplicate check-in: this ticket was already scanned at this checkpoint.'
  }
  if (lower.includes('not active')) return 'This checkpoint is inactive. Activate it before scanning.'
  if (lower.includes('cancel')) return 'Cancelled registration: this ticket cannot be checked in.'
  if (lower.includes('invalid')) return 'Invalid ticket: the code could not be verified.'
  if (lower.includes('different event') || lower.includes('not for this event') || lower.includes('not part of this event')) {
    return 'This ticket belongs to a different event.'
  }
  if (lower.includes('not permitted')) return 'Access denied: this badge cannot enter at this checkpoint.'
  if (lower.includes('revok')) return 'Invalid ticket: this pass was revoked.'
  if (lower.includes('payment')) return 'This ticket cannot be checked in until payment is confirmed.'
  return message || 'Could not record this scan.'
}

async function onScanConfirm(payload: TicketScanConfirmation): Promise<void> {
  const checkpoint = scanningCheckpoint.value
  const id = eventId.value
  if (!checkpoint || !id) return
  scanLoading.value = true
  scanError.value = ''
  try {
    const scan = await checkpointStore.scanCheckpoint({
      checkpoint_id: checkpoint.id,
      qr_code: payload.code
    })
    if (!scan) return
    const name = scan.user_name || payload.attendeeName || 'Attendee'
    notifications.success(`${name} scanned at ${scan.checkpoint_name || checkpoint.name}`)
    recentScans.value = [
      {
        id: scan.scan_id,
        name,
        checkpoint: scan.checkpoint_name || checkpoint.name,
        at: scan.scanned_at,
        message: scan.message
      },
      ...recentScans.value
    ].slice(0, 8)
    scanResetToken.value += 1
    const stats = await attendanceStore.fetchEventAttendanceStats(id, { silent: true })
    if (stats) attendanceStats.value = stats
  }
  catch (error: unknown) {
    scanError.value = presentScanError(normalizeFetchError(error).message)
  }
  finally {
    scanLoading.value = false
  }
}

function formatWhen(value: string): string {
  try {
    return format(new Date(value), 'MMM d, h:mm a')
  }
  catch {
    return value
  }
}

function rowActions(checkpoint: Checkpoint): TableRowActionItem[] {
  const actions: TableRowActionItem[] = [
    {
      label: 'View',
      icon: 'i-lucide-eye',
      onSelect: () => { void openDetail(checkpoint) }
    }
  ]
  if (canScan.value) {
    actions.push({
      label: 'Scan',
      icon: 'i-lucide-scan-line',
      disabled: !checkpoint.is_active,
      onSelect: () => openScan(checkpoint)
    })
  }
  if (canManage.value) {
    actions.push(
      {
        label: 'Edit',
        icon: 'i-lucide-pencil',
        onSelect: () => openEdit(checkpoint)
      },
      {
        label: checkpoint.is_active ? 'Deactivate' : 'Activate',
        icon: checkpoint.is_active ? 'i-lucide-pause' : 'i-lucide-play',
        onSelect: () => { void toggleActive(checkpoint) }
      },
      {
        label: 'Delete',
        icon: 'i-lucide-trash-2',
        danger: true,
        onSelect: () => { void removeCheckpoint(checkpoint) }
      }
    )
  }
  return actions
}
</script>

<template>
  <div class="space-y-6 pb-8">
    <OrganizerWorkspaceHeader
      eyebrow="Event day"
      title="Checkpoints"
      description="Manage check-in points for the selected event and scan tickets as people arrive."
    >
      <template #actions>
        <AppButton
          v-if="eventId"
          color="neutral"
          size="sm"
          icon="refresh"
          :loading="listLoading"
          @click="eventId && load(eventId)"
        >
          Refresh
        </AppButton>
        <AppButton
          v-if="event"
          color="neutral"
          size="sm"
          icon="calendar_today"
          :to="`/organizer/events/${event.id}`"
        >
          Event hub
        </AppButton>
        <ExportButton v-if="eventId" :context="exportContext" />
        <AppButton
          v-if="canScan && activeCount > 0"
          color="neutral"
          size="sm"
          icon="qr_code_scanner"
          @click="openPrimaryScan"
        >
          Scan
        </AppButton>
        <AppButton
          v-if="canManage"
          size="sm"
          icon="add"
          :disabled="!eventId"
          @click="openCreate"
        >
          Add checkpoint
        </AppButton>
      </template>
    </OrganizerWorkspaceHeader>

    <EmptyState
      v-if="!eventId"
      icon="i-lucide-link"
      title="Select an event"
      description="Checkpoints belong to one event. Open this page from an event hub, or choose an event first."
    >
      <template #actions>
        <AppButton
          size="sm"
          icon="calendar_today"
          @click="goPickEvent"
        >
          Go to events
        </AppButton>
      </template>
    </EmptyState>

    <template v-else>
      <section class="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:p-5 dark:border-slate-800 dark:bg-slate-900">
        <div class="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div class="min-w-0">
            <p class="text-[11px] font-bold uppercase tracking-wide text-primary-500">
              Selected event
            </p>
            <h2 class="mt-1 truncate text-lg font-semibold text-slate-900 dark:text-white">
              {{ event?.title || 'Loading event…' }}
            </h2>
            <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">
              <span v-if="eventWhen">{{ eventWhen }}</span>
              <span v-if="eventWhen && eventPlace"> · </span>
              <span v-if="eventPlace">{{ eventPlace }}</span>
              <span v-if="!event && !listLoading">This event could not be loaded. Checkpoint actions stay scoped to the event in the address bar.</span>
            </p>
          </div>
          <span
            v-if="event?.status"
            class="inline-flex w-fit rounded-full bg-primary-500/10 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-primary-700 dark:text-primary-300"
          >
            {{ event.status }}
          </span>
        </div>
      </section>

      <div
        v-if="loadError"
        class="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/35 dark:text-red-100"
      >
        {{ loadError }}
      </div>

      <section class="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <OrganizerMetricCard
          label="Checkpoints"
          icon="qr_code_2"
          :value="showInitialLoading ? '—' : checkpoints.length.toLocaleString()"
          :helper="listMeta && listMeta.total > checkpoints.length ? `${listMeta.loaded.toLocaleString()} of ${listMeta.total.toLocaleString()} loaded` : 'Points for this event'"
          :loading="showInitialLoading"
        />
        <OrganizerMetricCard
          label="Active"
          icon="sensors"
          :value="showInitialLoading ? '—' : activeCount.toLocaleString()"
          helper="Accepting scans"
          :loading="showInitialLoading"
        />
        <OrganizerMetricCard
          label="Checked in"
          icon="how_to_reg"
          :value="attendanceStats ? attendanceStats.total_checked_in.toLocaleString() : '—'"
          :helper="attendanceStats ? `${attendanceStats.attendance_rate}% of confirmed registrations` : 'Attendance totals appear when stats are available'"
          :loading="attendanceStore.loadingEventStats && !attendanceStats"
        />
        <OrganizerMetricCard
          label="Checkpoint scans"
          icon="i-lucide-scan-line"
          :value="showInitialLoading ? '—' : totalScans.toLocaleString()"
          helper="Successful scans recorded at checkpoints"
          :loading="showInitialLoading"
          accent
        />
      </section>

      <section class="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <article class="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:p-5 dark:border-slate-800 dark:bg-slate-900 lg:col-span-2">
          <h2 class="text-sm font-bold text-slate-900 dark:text-white">
            Recent scans
          </h2>
          <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Scans recorded from this screen during the current visit.
          </p>
          <ul
            v-if="recentScans.length"
            class="mt-4 divide-y divide-slate-100 dark:divide-slate-800"
          >
            <li
              v-for="scan in recentScans"
              :key="scan.id"
              class="flex items-start justify-between gap-3 py-3 text-sm"
            >
              <div class="min-w-0">
                <p class="truncate font-medium text-slate-900 dark:text-white">
                  {{ scan.name }}
                </p>
                <p class="truncate text-xs text-slate-500">
                  {{ scan.checkpoint }}
                </p>
              </div>
              <time class="shrink-0 text-xs text-slate-400">
                {{ formatWhen(scan.at) }}
              </time>
            </li>
          </ul>
          <p
            v-else
            class="mt-6 text-sm text-slate-500 dark:text-slate-400"
          >
            No scans yet in this session. Open an active checkpoint and scan a pass.
          </p>
        </article>

        <article class="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:p-5 dark:border-slate-800 dark:bg-slate-900">
          <h2 class="text-sm font-bold text-slate-900 dark:text-white">
            By checkpoint
          </h2>
          <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Scan totals for this event.
          </p>
          <ul
            v-if="checkpointActivity.length"
            class="mt-4 space-y-3"
          >
            <li
              v-for="row in checkpointActivity"
              :key="row.checkpoint_id"
              class="flex items-center justify-between gap-3 text-sm"
            >
              <span class="truncate font-medium text-slate-700 dark:text-slate-200">
                {{ row.name }}
              </span>
              <span class="shrink-0 font-semibold text-slate-900 dark:text-white">
                {{ Number(row.scans || 0).toLocaleString() }}
              </span>
            </li>
          </ul>
          <p
            v-else
            class="mt-6 text-sm text-slate-500"
          >
            Checkpoint activity will show here after the list loads.
          </p>
        </article>
      </section>

      <section class="rounded-2xl border border-slate-200/80 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div class="flex flex-col gap-3 border-b border-slate-100 px-4 py-4 sm:px-6 dark:border-slate-800">
          <div class="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 class="text-base font-semibold text-slate-900 dark:text-white">
                Checkpoints
              </h2>
              <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Search, filter, and sort the checkpoints loaded for this event.
              </p>
            </div>
            <div class="flex min-w-0 flex-1 flex-wrap items-center justify-end gap-2 lg:max-w-3xl">
              <AppSearchInput
                v-model="searchQuery"
                class="min-w-[12rem] flex-1"
                placeholder="Search name, location, or type"
              />
              <AppSingleSelect
                v-model="statusModel"
                class="min-w-[9.5rem]"
                hide-label
                label="Status"
                :options="statusOptions"
                :show-selected-chip="false"
              />
              <AppSingleSelect
                v-model="typeModel"
                class="min-w-[9.5rem]"
                hide-label
                label="Type"
                :options="typeOptions"
                :show-selected-chip="false"
              />
              <AppSingleSelect
                v-model="sortModel"
                class="min-w-[8.5rem]"
                hide-label
                label="Sort"
                :options="sortOptions"
                :show-selected-chip="false"
              />
            </div>
          </div>
        </div>

        <div
          v-if="showInitialLoading"
          class="px-4 py-12"
        >
          <LoadingState text="Loading checkpoints..." />
        </div>

        <EmptyState
          v-else-if="!loadError && checkpoints.length === 0"
          class="m-4"
          icon="i-lucide-scan-line"
          title="No checkpoints yet"
          description="Add an entrance, room, or other check-in point for this event."
        >
          <template
            v-if="canManage"
            #actions
          >
            <AppButton
              size="sm"
              icon="add"
              @click="openCreate"
            >
              Add checkpoint
            </AppButton>
          </template>
        </EmptyState>

        <EmptyState
          v-else-if="filteredCheckpoints.length === 0"
          class="m-4"
          icon="i-lucide-search"
          title="No checkpoints match"
          description="Try a different search, status, or type."
        />

        <template v-else>
          <div class="space-y-3 p-4 md:hidden">
            <article
              v-for="checkpoint in pagedCheckpoints"
              :key="checkpoint.id"
              class="rounded-2xl border border-slate-200/80 p-4 dark:border-slate-800"
            >
              <div class="flex items-start justify-between gap-3">
                <div class="flex min-w-0 items-start gap-3">
                  <div
                    class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                    :class="checkpoint.is_active ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-300' : 'bg-slate-100 text-slate-400 dark:bg-slate-800'"
                  >
                    <AppLucideIcon
                      :name="getCheckpointTypeIcon(checkpoint.type || checkpoint.checkpoint_type || '')"
                      class="text-lg"
                    />
                  </div>
                  <div class="min-w-0">
                    <h3 class="truncate font-semibold text-slate-900 dark:text-white">
                      {{ checkpoint.name }}
                    </h3>
                    <p class="text-xs text-slate-500">
                      {{ getCheckpointTypeLabel(checkpoint.type || checkpoint.checkpoint_type || '') }}
                    </p>
                  </div>
                </div>
                <span
                  class="rounded-full px-2 py-0.5 text-[11px] font-semibold"
                  :class="checkpoint.is_active ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300' : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'"
                >
                  {{ checkpoint.is_active ? 'Active' : 'Inactive' }}
                </span>
              </div>
              <dl class="mt-3 grid grid-cols-2 gap-2 text-sm">
                <div>
                  <dt class="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                    Location
                  </dt>
                  <dd class="text-slate-700 dark:text-slate-200">
                    {{ checkpoint.location || '—' }}
                  </dd>
                </div>
                <div>
                  <dt class="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                    Scans
                  </dt>
                  <dd class="font-semibold text-slate-900 dark:text-white">
                    {{ scansFor(checkpoint).toLocaleString() }}
                  </dd>
                </div>
              </dl>
              <div class="mt-4 flex items-center justify-between gap-2">
                <AppButton
                  v-if="canScan"
                  size="sm"
                  icon="qr_code_scanner"
                  :disabled="!checkpoint.is_active"
                  @click="openScan(checkpoint)"
                >
                  Scan
                </AppButton>
                <TableRowActions
                  class="ml-auto"
                  :actions="rowActions(checkpoint)"
                />
              </div>
            </article>
          </div>

          <div class="hidden overflow-x-auto md:block">
            <table class="min-w-full text-left text-sm">
              <thead class="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:bg-slate-800/80 dark:text-slate-400">
                <tr>
                  <th class="px-4 py-3 sm:px-6">
                    <button
                      type="button"
                      class="inline-flex items-center gap-1"
                      @click="toggleSort('name')"
                    >
                      Name {{ sortIndicator('name') }}
                    </button>
                  </th>
                  <th class="px-4 py-3 sm:px-6">
                    <button
                      type="button"
                      class="inline-flex items-center gap-1"
                      @click="toggleSort('location')"
                    >
                      Location {{ sortIndicator('location') }}
                    </button>
                  </th>
                  <th class="px-4 py-3 sm:px-6">
                    <button
                      type="button"
                      class="inline-flex items-center gap-1"
                      @click="toggleSort('type')"
                    >
                      Type {{ sortIndicator('type') }}
                    </button>
                  </th>
                  <th class="px-4 py-3 sm:px-6">
                    <button
                      type="button"
                      class="inline-flex items-center gap-1"
                      @click="toggleSort('status')"
                    >
                      Status {{ sortIndicator('status') }}
                    </button>
                  </th>
                  <th class="px-4 py-3 text-right sm:px-6">
                    <button
                      type="button"
                      class="inline-flex items-center gap-1"
                      @click="toggleSort('scans')"
                    >
                      Scans {{ sortIndicator('scans') }}
                    </button>
                  </th>
                  <th class="px-4 py-3 text-right sm:px-6">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
                <tr
                  v-for="checkpoint in pagedCheckpoints"
                  :key="checkpoint.id"
                  class="hover:bg-slate-50 dark:hover:bg-slate-800/60"
                >
                  <td class="px-4 py-3 sm:px-6">
                    <div class="flex items-center gap-3">
                      <div
                        class="flex h-9 w-9 items-center justify-center rounded-xl"
                        :class="checkpoint.is_active ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-300' : 'bg-slate-100 text-slate-400 dark:bg-slate-800'"
                      >
                        <AppLucideIcon
                          :name="getCheckpointTypeIcon(checkpoint.type || checkpoint.checkpoint_type || '')"
                          class="text-base"
                        />
                      </div>
                      <div class="min-w-0">
                        <p class="truncate font-medium text-slate-900 dark:text-white">
                          {{ checkpoint.name }}
                        </p>
                        <p
                          v-if="checkpoint.description"
                          class="max-w-xs truncate text-[11px] text-slate-400"
                        >
                          {{ checkpoint.description }}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td class="max-w-[180px] truncate px-4 py-3 text-slate-600 sm:px-6 dark:text-slate-300">
                    {{ checkpoint.location || '—' }}
                  </td>
                  <td class="px-4 py-3 sm:px-6">
                    <span class="inline-flex rounded-full bg-primary-500/10 px-2 py-0.5 text-[11px] font-semibold text-primary-800 dark:text-primary-200">
                      {{ getCheckpointTypeLabel(checkpoint.type || checkpoint.checkpoint_type || '') }}
                    </span>
                  </td>
                  <td class="px-4 py-3 sm:px-6">
                    <span
                      class="inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold"
                      :class="checkpoint.is_active ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300' : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'"
                    >
                      {{ checkpoint.is_active ? 'Active' : 'Inactive' }}
                    </span>
                  </td>
                  <td class="px-4 py-3 text-right font-semibold text-slate-900 sm:px-6 dark:text-white">
                    {{ scansFor(checkpoint).toLocaleString() }}
                  </td>
                  <td class="px-4 py-3 text-right sm:px-6">
                    <TableRowActions :actions="rowActions(checkpoint)" />
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div class="border-t border-slate-100 px-4 py-3 sm:px-6 dark:border-slate-800">
            <AdminPagination
              :page="page"
              :last-page="lastPage"
              :from="showingFrom"
              :to="showingTo"
              :total="filteredCheckpoints.length"
              noun="checkpoints"
              @page-change="page = $event"
            />
          </div>
        </template>
      </section>
    </template>

    <AddEditCheckpointModal
      v-if="eventId"
      v-model="editorOpen"
      :data="editingCheckpoint"
      :event-id="eventId"
      :loading="saveLoading"
      @saved="onCheckpointSaved"
    />

    <AppModal
      v-model="detailOpen"
      max-width="lg"
      align="top"
    >
      <div
        v-if="detailCheckpoint"
        class="space-y-5"
      >
        <header class="space-y-1">
          <p class="text-sm font-medium uppercase tracking-wide text-primary-600">
            Checkpoint
          </p>
          <h2 class="text-2xl font-semibold text-slate-900 dark:text-white">
            {{ detailCheckpoint.name }}
          </h2>
          <p class="text-sm text-slate-500 dark:text-slate-400">
            {{ getCheckpointTypeLabel(detailCheckpoint.type || detailCheckpoint.checkpoint_type || '') }}
            <span v-if="detailCheckpoint.location"> · {{ detailCheckpoint.location }}</span>
          </p>
        </header>
        <div
          v-if="detailLoading"
          class="py-6"
        >
          <LoadingState text="Loading checkpoint..." />
        </div>
        <dl
          v-else
          class="grid grid-cols-2 gap-4 text-sm"
        >
          <div>
            <dt class="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              Status
            </dt>
            <dd class="mt-1 font-medium text-slate-900 dark:text-white">
              {{ detailCheckpoint.is_active ? 'Active' : 'Inactive' }}
            </dd>
          </div>
          <div>
            <dt class="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              Scans
            </dt>
            <dd class="mt-1 font-medium text-slate-900 dark:text-white">
              {{ scansFor(detailCheckpoint).toLocaleString() }}
            </dd>
          </div>
          <div class="col-span-2">
            <dt class="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              Description
            </dt>
            <dd class="mt-1 text-slate-700 dark:text-slate-200">
              {{ detailCheckpoint.description || 'No description.' }}
            </dd>
          </div>
        </dl>
        <div class="flex flex-wrap justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-700">
          <AppButton
            v-if="canManage"
            color="neutral"
            size="sm"
            @click="detailOpen = false; openEdit(detailCheckpoint)"
          >
            Edit
          </AppButton>
          <AppButton
            v-if="canScan"
            size="sm"
            icon="qr_code_scanner"
            :disabled="!detailCheckpoint.is_active"
            @click="openScan(detailCheckpoint)"
          >
            Scan
          </AppButton>
        </div>
      </div>
    </AppModal>

    <AppModal
      v-model="pickerOpen"
      max-width="md"
      align="top"
    >
      <div class="space-y-4">
        <header>
          <p class="text-sm font-medium uppercase tracking-wide text-primary-600">
            Check-in
          </p>
          <h2 class="text-xl font-semibold text-slate-900 dark:text-white">
            Choose a checkpoint
          </h2>
          <p class="mt-1 text-sm text-slate-500">
            Only active checkpoints can record scans.
          </p>
        </header>
        <ul class="max-h-80 space-y-2 overflow-y-auto">
          <li
            v-for="checkpoint in checkpoints.filter(item => item.is_active)"
            :key="checkpoint.id"
          >
            <button
              type="button"
              class="flex w-full items-center justify-between gap-3 rounded-xl border border-slate-200 px-3 py-3 text-left hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
              @click="openScan(checkpoint)"
            >
              <span>
                <span class="block font-medium text-slate-900 dark:text-white">{{ checkpoint.name }}</span>
                <span class="block text-xs text-slate-500">{{ checkpoint.location || getCheckpointTypeLabel(checkpoint.type) }}</span>
              </span>
              <AppLucideIcon
                name="qr_code_scanner"
                class="text-primary-500"
              />
            </button>
          </li>
        </ul>
      </div>
    </AppModal>

    <TicketCheckInScanner
      v-model="scannerOpen"
      mode="checkpoint"
      :event-id="eventId"
      :subtitle="scanningCheckpoint ? scanningCheckpoint.name : ''"
      :loading="scanLoading"
      :submit-error="scanError"
      :reset-token="scanResetToken"
      @confirm="onScanConfirm"
    />

    <ConfirmModal
      :open="isOpen"
      :title="options?.title || ''"
      :message="options?.message || ''"
      :confirm-text="options?.confirmText"
      :variant="options?.variant"
      @update:open="handleCancel"
      @confirm="handleConfirm"
      @cancel="handleCancel"
    />
  </div>
</template>
