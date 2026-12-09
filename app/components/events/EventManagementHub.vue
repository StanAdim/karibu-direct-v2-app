<script setup lang="ts">
import {
  getEventCapacityPercentage,
  isEventLive,
  isEventPast,
  isEventUpcoming,
  type AdminEventEditArea,
  type Checkpoint,
  type Event,
  type EventAdminEditRequest,
  type EventStatus,
  type EventUpdateInput,
  type Session,
  type SessionCreateInput,
  type SessionUpdateInput,
  type TicketType
} from '~/types'
import { onClickOutside } from '@vueuse/core'
import type { ScheduleSessionPayload } from '~/components/events/ScheduleSessionModal.vue'
import AppButton from '~/components/ui/AppButton.vue'
import AddEditTicketTypeModal from '~/components/events/AddEditTicketTypeModal.vue'
import EventAdminEditRequestModal from '~/components/events/EventAdminEditRequestModal.vue'
import EventOrganizerEditGrantModal from '~/components/events/EventOrganizerEditGrantModal.vue'
import EventEditModal from '~/components/events/EventEditModal.vue'
import EventBannersModal from '~/components/events/EventBannersModal.vue'
import ScheduleSessionModal from '~/components/events/ScheduleSessionModal.vue'
import SessionCreateModal from '~/components/events/SessionCreateModal.vue'
import SessionEditModal from '~/components/events/SessionEditModal.vue'
import AssignSessionSpeakerModal from '~/components/events/AssignSessionSpeakerModal.vue'
import SessionRegistrationModal from '~/components/events/SessionRegistrationModal.vue'
import SessionCheckInModal from '~/components/events/SessionCheckInModal.vue'
import EventOverviewTab from '~/components/organizer/events/tabs/EventOverviewTab.vue'
import EventSessionsTab from '~/components/organizer/events/tabs/EventSessionsTab.vue'
import EventCheckpointsTab from '~/components/organizer/events/tabs/EventCheckpointsTab.vue'
import EventAttendeesTab from '~/components/organizer/events/tabs/EventAttendeesTab.vue'
import EventTicketTypesTab from '~/components/organizer/events/tabs/EventTicketTypesTab.vue'
import EventAnalyticsTab from '~/components/organizer/events/tabs/EventAnalyticsTab.vue'
import EventBadgesTab from '~/components/organizer/events/tabs/EventBadgesTab.vue'
import type { TicketTypeUpsertInput } from '~/stores/ticket_types'
import { getEventListingImageUrl } from '~/utils/eventImage'

const props = withDefaults(defineProps<{
  listTo?: string
  listLabel?: string
  workspace?: 'organizer' | 'admin'
}>(), {
  listTo: '/organizer/events',
  listLabel: 'My Events',
  workspace: 'organizer'
})

const isAdminWorkspace = computed(() => props.workspace === 'admin')
const orgAccess = useOrgAccess()

const route = useRoute()
const eventsStore = useEventsStore()
const sessionsStore = useSessionsStore()
const checkpointStore = useCheckpointStore()
const registrationStore = useRegistrationStore()
const attendanceStore = useAttendanceStore()
const ticketTypesStore = useTicketTypesStore()
const notifications = useNotifications()
const router = useRouter()
const api = useApi()
const config = useRuntimeConfig()

function eventCoverThumb(ev: Event): string | null {
  if (!ev.listing_image && !ev.cover_image)
    return null
  return getEventListingImageUrl(ev, String(config.public.apiBase))
}

type AssignSpeakerPayload = {
  user_id: string
  role: string
}

const eventId = computed(() => String(route.params.id ?? ''))
const showEventModal = ref(false)
const showBannersModal = ref(false)
const showScheduleModal = ref(false)
const showSessionCreateModal = ref(false)
const showSessionEditModal = ref(false)
const editingSession = ref<Session | null>(null)
const scheduledSlot = ref<Pick<ScheduleSessionPayload, 'date' | 'startTime' | 'endTime'> | null>(null)
const sessionSaveLoading = ref(false)

const showAssignSpeakerModal = ref(false)
const assignSession = ref<Session | null>(null)
const assignSpeakerLoading = ref(false)

const showSessionRegModal = ref(false)
const regSession = ref<Session | null>(null)
const sessionRegLoading = ref(false)

const showSessionCheckInModal = ref(false)
const checkInSession = ref<Session | null>(null)
const sessionCheckInLoading = ref(false)
const loading = ref(true)
const grantedAreas = ref<AdminEventEditArea[]>([])
const pendingEditRequest = ref<EventAdminEditRequest | null>(null)
const organizerEditRequests = ref<EventAdminEditRequest[]>([])
const requestEditOpen = ref(false)
const grantModalOpen = ref(false)
const grantTarget = ref<EventAdminEditRequest | null>(null)

function canEditArea(area: AdminEventEditArea): boolean {
  if (isAdminWorkspace.value)
    return grantedAreas.value.includes(area)
  const areaPermission: Record<AdminEventEditArea, string> = {
    details: 'org.event.update',
    sessions: 'org.session.manage',
    ticket_types: 'org.ticket.manage',
    checkpoints: 'org.checkpoint.manage',
    attendees: 'org.registration.manage'
  }
  return orgAccess.can(areaPermission[area] || 'org.event.view')
}

const canEditDetails = computed(() => canEditArea('details'))
const canManageBadges = computed(() => isAdminWorkspace.value || orgAccess.can('org.badge.configure'))
const canIssueBadges = computed(() => isAdminWorkspace.value || orgAccess.can('org.badge.issue') || orgAccess.can('org.badge.generate'))
const canPrintBadges = computed(() => isAdminWorkspace.value || orgAccess.can('org.badge.print'))
const canRevokeBadges = computed(() => isAdminWorkspace.value || orgAccess.can('org.badge.revoke'))

const eventDateLabel = computed(() => {
  const ev = eventsStore.currentEvent
  if (!ev?.start_date) return ''
  const start = new Date(ev.start_date)
  const end = ev.end_date ? new Date(ev.end_date) : start
  const fmt = (value: Date) => value.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
  return fmt(start) === fmt(end) ? fmt(start) : `${fmt(start)} – ${fmt(end)}`
})

function openGrant(req: EventAdminEditRequest) {
  grantTarget.value = req
  grantModalOpen.value = true
}

async function loadEditCollaboration() {
  const id = eventId.value
  if (!id)
    return
  if (isAdminWorkspace.value) {
    const access = await eventsStore.fetchEventEditAccess(id)
    grantedAreas.value = access?.granted_areas ?? []
    pendingEditRequest.value = access?.pending ?? null
    return
  }
  const rows = await eventsStore.fetchEventEditRequests(id)
  organizerEditRequests.value = rows.filter(r => r.status === 'pending' || r.status === 'granted')
  pendingEditRequest.value = null
}
const organizerEventTabs = [
  { id: 'overview', label: 'Overview' },
  { id: 'sessions', label: 'Sessions' },
  { id: 'ticket_types', label: 'Ticket Types' },
  { id: 'checkpoints', label: 'Checkpoints' },
  { id: 'attendees', label: 'Attendee List' },
  { id: 'badges', label: 'Badges' },
  { id: 'analytics', label: 'Analytics' }
] as const

type OrganizerEventTabId = (typeof organizerEventTabs)[number]['id']

const VALID_TAB_IDS: OrganizerEventTabId[] = organizerEventTabs.map(t => t.id)

function tabQueryFromRoute(): OrganizerEventTabId {
  const t = String(route.query.tab || '')
  if (VALID_TAB_IDS.includes(t as OrganizerEventTabId))
    return t as OrganizerEventTabId
  return 'overview'
}

const activeTab = ref<OrganizerEventTabId>(tabQueryFromRoute())

const tabFetchFlags = reactive({
  ticketTypes: false,
  sessions: false,
  checkpoints: false,
  registrations: false
})

function resetTabFetchState() {
  tabFetchFlags.ticketTypes = false
  tabFetchFlags.sessions = false
  tabFetchFlags.checkpoints = false
  tabFetchFlags.registrations = false
}

async function ensureTabData(tab: OrganizerEventTabId) {
  const id = eventId.value
  if (!id)
    return

  const promises: Promise<unknown>[] = []

  const needTickets = tab === 'overview' || tab === 'ticket_types' || tab === 'attendees'
  if (needTickets && !tabFetchFlags.ticketTypes) {
    tabFetchFlags.ticketTypes = true
    promises.push(ticketTypesStore.fetchEventTicketTypes(id))
  }

  const needSessions = tab === 'sessions' || tab === 'overview'
  if (needSessions && !tabFetchFlags.sessions) {
    tabFetchFlags.sessions = true
    promises.push(sessionsStore.fetchEventSessions(id))
  }

  const needCheckpoints = tab === 'checkpoints' || tab === 'overview'
  if (needCheckpoints && !tabFetchFlags.checkpoints) {
    tabFetchFlags.checkpoints = true
    promises.push(checkpointStore.fetchEventCheckpoints(id))
  }

  const needRegs = tab === 'sessions' || tab === 'attendees' || tab === 'badges'
  if (needRegs && !tabFetchFlags.registrations) {
    tabFetchFlags.registrations = true
    promises.push(registrationStore.fetchEventRegistrations(id))
  }

  if (promises.length)
    await Promise.all(promises)
}

/** Only treat as loaded when it matches the current route (avoids stale hub state). */
const event = computed<Event | null>(() => {
  const ev = eventsStore.currentEvent
  if (!ev || String(ev.id) !== eventId.value) {
    return null
  }
  return ev
})

const sessions = computed(() => sessionsStore.sessions)

const ticketTypes = computed<TicketType[]>(() =>
  ticketTypesStore.getEventTicketTypesFromCache(eventId.value)
)

const eventCheckpoints = computed<Checkpoint[]>(() =>
  checkpointStore.eventCheckpoints(eventId.value)
)

const { attendees: eventParticipants } = useOrganizerAttendeeRows(
  toRef(registrationStore, 'eventRegistrations'),
  ticketTypes
)

const isLive = computed(() => event.value ? isEventLive(event.value) : false)
const isUpcoming = computed(() => event.value ? isEventUpcoming(event.value) : false)
const isPast = computed(() => event.value ? isEventPast(event.value) : false)
const capacityPercentage = computed(() => event.value ? getEventCapacityPercentage(event.value) : 0)

const _stats = computed(() => [
  {
    title: 'Registered',
    value: event.value?.registered_count || 0,
    icon: 'i-lucide-users',
    color: 'primary' as const
  },
  {
    title: 'Capacity',
    value: `${capacityPercentage.value}%`,
    icon: 'i-lucide-pie-chart',
    color: capacityPercentage.value >= 90 ? 'error' as const : 'success' as const
  },
  {
    title: 'Sessions',
    value: sessions.value.length,
    icon: 'i-lucide-presentation',
    color: 'info' as const
  },
  {
    title: 'Status',
    value: event.value?.status || 'Unknown',
    icon: 'i-lucide-activity',
    color: 'warning' as const
  }
])

async function loadEventShell() {
  const id = eventId.value
  if (!id) {
    loading.value = false
    return
  }

  loading.value = true
  try {
    await eventsStore.fetchEvent(id)
    await Promise.all([
      ensureTabData(activeTab.value),
      loadEditCollaboration()
    ])
  }
  finally {
    loading.value = false
  }
}

async function _publishEvent() {
  if (!event.value) return

  try {
    await eventsStore.publishEvent(event.value.id)
    notifications.success('Event published successfully')
  }
  catch {
    notifications.error('Failed to publish event')
  }
}

async function _cancelEvent() {
  if (!event.value) return

  try {
    await eventsStore.cancelEvent(event.value.id)
    notifications.success('Event cancelled')
  }
  catch {
    notifications.error('Failed to cancel event')
  }
}

const featureLoading = ref(false)
const sliderOrderSaving = ref(false)
const sliderOrderDraft = ref(1)
const canFeatureOnLanding = computed(() =>
  Boolean(event.value && event.value.status === 'published' && event.value.visibility === 'public')
)

watch(
  () => event.value?.featured_order,
  (order) => {
    if (order && order > 0) sliderOrderDraft.value = order
  },
  { immediate: true }
)

async function toggleFeaturedOnLanding() {
  if (!event.value || !isAdminWorkspace.value) return
  featureLoading.value = true
  try {
    if (event.value.is_featured) {
      await eventsStore.unfeatureEvent(event.value.id)
      notifications.success('Removed from landing slider')
    }
    else {
      await eventsStore.featureEvent(event.value.id)
      notifications.success('Featured on the landing page')
    }
    await eventsStore.fetchEvent(event.value.id)
  }
  catch {
    notifications.error('Could not update featured status')
  }
  finally {
    featureLoading.value = false
  }
}

async function saveFeaturedSliderOrder() {
  if (!event.value || !isAdminWorkspace.value || !event.value.is_featured) return
  const position = Math.max(1, Math.min(20, Math.floor(Number(sliderOrderDraft.value) || 1)))
  sliderOrderDraft.value = position
  sliderOrderSaving.value = true
  try {
    const rows = await eventsStore.fetchFeaturedSliderEvents(20)
    const ids = rows.map(row => row.id).filter(id => id !== event.value!.id)
    const insertAt = Math.min(position - 1, ids.length)
    ids.splice(insertAt, 0, event.value.id)
    await eventsStore.reorderFeaturedEvents(ids)
    await eventsStore.fetchEvent(event.value.id)
    notifications.success('Slider position updated')
  }
  catch {
    notifications.error('Could not update slider position')
  }
  finally {
    sliderOrderSaving.value = false
  }
}

const statusSelectRoot = ref<HTMLElement | null>(null)
const statusSelectOpen = ref(false)
const statusUpdateLoading = ref(false)

const eventStatusOptions: Array<{ value: EventStatus; label: string }> = [
  { value: 'draft', label: 'Draft' },
  { value: 'published', label: 'Published' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'completed', label: 'Completed' },
  { value: 'archived', label: 'Archived' }
]

const statusValue = ref<EventStatus>('draft')

watch(
  () => event.value?.status,
  s => {
    if (s) statusValue.value = s
  },
  { immediate: true }
)

onClickOutside(statusSelectRoot, () => {
  statusSelectOpen.value = false
})

const statusSelectLabel = computed(() => {
  return eventStatusOptions.find(o => o.value === statusValue.value)?.label ?? statusValue.value
})

function chooseStatus(next: EventStatus) {
  statusValue.value = next
  statusSelectOpen.value = false

  // Update immediately after selection (no extra submit step).
  void submitStatusUpdate()
}

async function submitStatusUpdate() {
  if (!event.value) return

  const id = event.value.id
  const next = statusValue.value
  if (next === event.value.status) {
    statusSelectOpen.value = false
    return
  }

  statusUpdateLoading.value = true
  try {
    if (next === 'published') {
      await eventsStore.publishEvent(id)
    } else if (next === 'cancelled') {
      await eventsStore.cancelEvent(id)
    } else {
      await eventsStore.updateEvent(id, { status: next })
    }

    notifications.success('Event status updated')
    await loadEventShell()
  } catch {
    notifications.error('Failed to update event status')
  } finally {
    statusUpdateLoading.value = false
    statusSelectOpen.value = false
  }
}

function openEditEventModal() {
  if (!canEditDetails.value)
    return
  showEventModal.value = true
}

function openBannersModal() {
  if (!canEditDetails.value)
    return
  showBannersModal.value = true
}

function openScheduleModal() {
  editingSession.value = null
  showSessionEditModal.value = false
  showScheduleModal.value = true
}

function openAddSessionQuick() {
  editingSession.value = null
  showSessionEditModal.value = false
  scheduledSlot.value = null
  showSessionCreateModal.value = true
}

function openEditSession(session: Session) {
  showSessionCreateModal.value = false
  scheduledSlot.value = null
  editingSession.value = session
  showSessionEditModal.value = true
}

function openAssignSpeaker(session: Session) {
  assignSession.value = session
  showAssignSpeakerModal.value = true
}

function openSessionRegistration(session: Session) {
  regSession.value = session
  showSessionRegModal.value = true
}

function openSessionCheckIn(session: Session) {
  checkInSession.value = session
  showSessionCheckInModal.value = true
}

const showTicketTypeModal = ref(false)
const editingTicketType = ref<TicketType | null>(null)

function openAddTicketType() {
  editingTicketType.value = null
  showTicketTypeModal.value = true
}

function openEditTicketType(ticketType: TicketType) {
  editingTicketType.value = ticketType
  showTicketTypeModal.value = true
}

async function onTicketTypeSaved(payload: TicketTypeUpsertInput) {
  const ev = eventId.value
  if (!ev) return

  try {
    if (editingTicketType.value?.id) {
      await ticketTypesStore.updateTicketType(ev, editingTicketType.value.id, payload)
      notifications.success('Ticket type updated')
    } else {
      await ticketTypesStore.createTicketType(ev, payload)
      notifications.success('Ticket type created')
    }

    showTicketTypeModal.value = false
    editingTicketType.value = null
    await ticketTypesStore.fetchEventTicketTypes(ev)
  }
  catch {
    notifications.error('Failed to save ticket type')
  }
}

async function onTicketTypeClone(ticketType: TicketType) {
  const ev = eventId.value
  if (!ev) return
  try {
    await ticketTypesStore.cloneTicketType(ev, ticketType.id)
    notifications.success('Ticket type cloned')
    await ticketTypesStore.fetchEventTicketTypes(ev)
  }
  catch {
    notifications.error('Failed to clone ticket type')
  }
}

async function onTicketTypeDelete(ticketType: TicketType) {
  const ev = eventId.value
  if (!ev) return
  try {
    await ticketTypesStore.deleteTicketType(ev, ticketType.id)
    notifications.success('Ticket type deleted')
  }
  catch {
    notifications.error('Failed to delete ticket type')
  }
}

function onTicketTypeModalUpdate(v: boolean) {
  if (!v) {
    editingTicketType.value = null
  }
}

function onScheduleConfirm(payload: ScheduleSessionPayload) {
  scheduledSlot.value = {
    date: payload.date,
    startTime: payload.startTime,
    endTime: payload.endTime
  }
  showScheduleModal.value = false
  showSessionCreateModal.value = true
}

async function onSessionCreated(payload: SessionCreateInput) {
  const ev = eventId.value
  if (!ev) return
  sessionSaveLoading.value = true
  try {
    await sessionsStore.createSession({
      ...payload,
      event_id: payload.event_id || ev
    })
    notifications.success('Session created')
    await loadEventShell()
    showSessionCreateModal.value = false
    scheduledSlot.value = null
  }
  catch {
    notifications.error('Failed to create session')
  }
  finally {
    sessionSaveLoading.value = false
  }
}

async function onSessionUpdated(payload: SessionUpdateInput) {
  if (!editingSession.value) return
  sessionSaveLoading.value = true
  try {
    await sessionsStore.updateSession(editingSession.value.id, payload)
    notifications.success('Session updated')
    await loadEventShell()
    showSessionEditModal.value = false
    editingSession.value = null
  }
  catch {
    notifications.error('Failed to update session')
  }
  finally {
    sessionSaveLoading.value = false
  }
}

async function onAssignSpeakerSaved(payload: AssignSpeakerPayload) {
  if (!assignSession.value) return
  assignSpeakerLoading.value = true
  try {
    await api.post(`/sessions/${assignSession.value.id}/speakers`, payload)
    notifications.success('Speaker updated')
    showAssignSpeakerModal.value = false
    assignSession.value = null
    await loadEventShell()
  }
  catch {
    notifications.error('Failed to update speaker')
  }
  finally {
    assignSpeakerLoading.value = false
  }
}

async function onSessionRegistrationSubmit(registrationId: string) {
  if (!regSession.value) return
  sessionRegLoading.value = true
  try {
    await sessionsStore.registerAttendeeForSession(regSession.value.id, eventId.value, registrationId)
    notifications.success('Registration linked to session')
    showSessionRegModal.value = false
    regSession.value = null
  }
  catch (e: unknown) {
    const msg = e && typeof e === 'object' && 'message' in e && typeof (e as { message: string }).message === 'string'
      ? (e as { message: string }).message
      : 'Could not link registration. Ensure the API supports POST /sessions/:id/registrations.'
    notifications.error(msg)
  }
  finally {
    sessionRegLoading.value = false
  }
}

async function onSessionCheckInSubmit(payload: { code: string, attendeeName: string | null }) {
  if (!checkInSession.value || !event.value) return
  sessionCheckInLoading.value = true
  try {
    await attendanceStore.qrCheckIn({
      qr_code: payload.code,
      session_id: checkInSession.value.id,
      event_id: event.value.id
    })
    notifications.success(payload.attendeeName ? `${payload.attendeeName} checked in` : 'Checked in')
    showSessionCheckInModal.value = false
    checkInSession.value = null
  }
  catch {
    notifications.error('Check-in failed')
  }
  finally {
    sessionCheckInLoading.value = false
  }
}

async function handleSaveEvent(payload: EventUpdateInput) {
  if (!event.value) return

  try {
    await eventsStore.updateEvent(event.value.id, payload)
    notifications.success('Event updated successfully')
    await loadEventShell()
    showEventModal.value = false
  }
  catch {
    notifications.error('Failed to update event')
  }
}

watch(
  eventId,
  (id, prevId) => {
    if (!id) {
      return
    }
    if (prevId !== undefined && id !== prevId) {
      eventsStore.clearCurrentEvent()
      sessionsStore.clearSessionsList()
      checkpointStore.invalidateEvent(prevId)
      ticketTypesStore.clearEventTicketTypes(prevId)
      registrationStore.$patch({ eventRegistrations: [] })
    }
    resetTabFetchState()
    void loadEventShell()
  },
  { immediate: true }
)

watch(
  () => route.query.edit,
  (q) => {
    if (isAdminWorkspace.value)
      return
    if (q === '1' || q === 'true')
      showEventModal.value = true
  },
  { immediate: true }
)

watch(showEventModal, (open) => {
  if (open) return
  if (route.query.edit !== '1' && route.query.edit !== 'true') return
  const nextQuery = { ...route.query } as Record<string, string | string[] | undefined>
  delete nextQuery.edit
  void router.replace({ path: route.path, query: nextQuery })
})

watch(
  () => route.query.tab,
  (q) => {
    const t = String(q ?? '')
    if (VALID_TAB_IDS.includes(t as OrganizerEventTabId) && t !== activeTab.value)
      activeTab.value = t as OrganizerEventTabId
  }
)

watch(activeTab, (tab) => {
  const qTab = String(route.query.tab ?? '')
  if (qTab !== tab) {
    const nextQuery = { ...route.query } as Record<string, string | string[] | undefined>
    if (tab === 'overview')
      delete nextQuery.tab
    else
      nextQuery.tab = tab
    void router.replace({ path: route.path, query: nextQuery })
  }

  if (event.value)
    void ensureTabData(tab)
})

onUnmounted(() => {
  eventsStore.clearCurrentEvent()
})
</script>

<template>
  <div>
    <!-- Loading -->
    <div
      v-if="loading"
      :class="isAdminWorkspace ? 'py-6' : 'py-12'"
    >
      <LoadingState text="Loading event..." />
    </div>

    <!-- Not Found -->
    <EmptyState
      v-else-if="!event"
      icon="i-lucide-calendar-x"
      title="Event not found"
      description="The event you're looking for doesn't exist or has been deleted"
    >
      <template #actions>
        <AppButton
          :to="listTo"
          color="neutral"
          icon="arrow_left"
        >
          Back to Events
        </AppButton>
      </template>
    </EmptyState>

    <!-- Event Management Hub -->
    <template v-else>
      <div class="space-y-4">
        <div class="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div class="flex min-w-0 flex-1 gap-4">
            <div
              class="relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl border border-slate-200/80 bg-gradient-to-br from-primary-500 via-primary-400 to-indigo-500 shadow-md dark:border-slate-700"
            >
              <img
                v-if="eventCoverThumb(event)"
                :src="eventCoverThumb(event) ?? ''"
                :alt="event.title"
                class="h-full w-full object-cover"
              >
            </div>
            <div class="min-w-0 flex-1">
              <p class="text-xs font-semibold uppercase tracking-[0.2em] text-primary-500">
                Event Management Hub
              </p>
              <h1 class="mt-1 text-2xl font-bold tracking-tight text-gray-900 md:text-3xl dark:text-white">
                {{ event.title }}
              </h1>
              <p class="mt-1 line-clamp-2 text-sm text-gray-500 dark:text-gray-400">
                {{ event.short_description || event.description }}
              </p>
              <div class="mt-3 flex flex-wrap gap-2">
                <span
                  class="inline-flex items-center rounded-full bg-primary-500/10 px-2.5 py-0.5 text-[11px] font-semibold capitalize text-primary-700 dark:bg-primary-950/50 dark:text-primary-300"
                >
                  {{ event.status }}
                </span>
                <span
                  class="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                >
                  {{ event.visibility }}
                </span>
                <span
                  v-if="event.is_featured"
                  class="inline-flex items-center rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 dark:bg-amber-950/50 dark:text-amber-300"
                >
                  Featured
                  <template v-if="event.featured_order">
                    · slide {{ event.featured_order }}
                  </template>
                </span>
                <span class="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  <AppLucideIcon name="users" class="h-3.5 w-3.5" />
                  {{ (event.registered_count ?? 0).toLocaleString() }}
                  registered
                </span>
              </div>
            </div>
          </div>

          <div class="flex flex-wrap items-center gap-2 lg:justify-end">
            <div
              v-if="canEditDetails"
              class="flex items-center gap-2"
            >
              <div
                ref="statusSelectRoot"
                class="relative"
              >
                <button
                  type="button"
                  class="flex w-full min-h-10 items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-left text-sm text-slate-900 transition-colors hover:border-slate-300 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:border-slate-600"
                  :disabled="statusUpdateLoading"
                  @click="statusSelectOpen = !statusSelectOpen"
                >
                  <span :class="statusValue ? 'text-slate-900 dark:text-slate-100' : 'text-slate-500'">
                    {{ statusUpdateLoading ? 'Updating…' : statusSelectLabel }}
                  </span>
                  <AppLucideIcon
                    name="i-lucide-chevron-down"
                    class="h-4 w-4 shrink-0 text-slate-400 transition-transform"
                    :class="{ 'rotate-180': statusSelectOpen }"
                  />
                </button>

                <Transition
                  enter-active-class="transition duration-150 ease-out"
                  enter-from-class="opacity-0 -translate-y-1"
                  enter-to-class="opacity-100 translate-y-0"
                  leave-active-class="transition duration-100 ease-in"
                  leave-from-class="opacity-100 translate-y-0"
                  leave-to-class="opacity-0 -translate-y-1"
                >
                  <div
                    v-if="statusSelectOpen && !statusUpdateLoading"
                    class="absolute left-0 right-0 z-20 mt-1 max-h-56 min-w-48 overflow-y-auto rounded-xl border border-slate-200 bg-white py-1 shadow-lg dark:border-slate-700 dark:bg-slate-800"
                  >
                    <button
                      v-for="opt in eventStatusOptions"
                      :key="opt.value"
                      type="button"
                      class="flex cursor-pointer items-center w-48 gap-2 px-3 py-2 text-sm text-slate-800 hover:bg-slate-50 dark:text-slate-100 dark:hover:bg-slate-700/80"
                      :class="opt.value === statusValue ? 'bg-primary-50 text-primary-700 dark:bg-primary-950 dark:text-primary-300' : ''"
                      @click="chooseStatus(opt.value)"
                    >
                      <span
                        class="inline-flex h-2 w-2 items-center justify-center rounded-full"
                        :class="opt.value === 'draft'
                          ? 'bg-slate-500'
                          : opt.value === 'published'
                            ? 'bg-emerald-500'
                            : opt.value === 'completed'
                              ? 'bg-sky-500'
                            : opt.value === 'archived'
                              ? 'bg-slate-500'
                              : 'bg-red-500'"
                      />
                      {{ opt.label }}
                    </button>
                  </div>
                </Transition>
              </div>
            </div>
            <AppButton
              v-if="canEditDetails"
              color="neutral"
              size="sm"
              icon="edit"
              class="!shadow-sm !bg-white !text-slate-800 border border-slate-200/80 hover:!bg-[#e8efff]/80 dark:!bg-slate-900 dark:border-slate-700 dark:!text-slate-100"
              @click="openEditEventModal"
            >
              Edit Details
            </AppButton>
            <AppButton
              v-if="isAdminWorkspace"
              size="sm"
              icon="lock_open"
              :disabled="Boolean(pendingEditRequest)"
              @click="requestEditOpen = true"
            >
              {{ pendingEditRequest ? 'Edit request pending' : 'Request to Edit' }}
            </AppButton>
            <div
              v-if="isAdminWorkspace && event.is_featured"
              class="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2 py-1 dark:border-slate-700 dark:bg-slate-900"
            >
              <label
                for="featured-slider-order"
                class="whitespace-nowrap pl-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400"
              >
                Slide
              </label>
              <input
                id="featured-slider-order"
                v-model.number="sliderOrderDraft"
                type="number"
                min="1"
                max="20"
                class="h-8 w-14 rounded-lg border border-slate-200 bg-white px-2 text-sm font-semibold text-slate-900 focus:border-primary-400 focus:outline-none focus:ring-2 focus:ring-primary-400/30 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                :disabled="sliderOrderSaving"
                @keydown.enter.prevent="saveFeaturedSliderOrder"
              >
              <AppButton
                color="neutral"
                size="sm"
                :disabled="sliderOrderSaving"
                class="!shadow-none"
                @click="saveFeaturedSliderOrder"
              >
                {{ sliderOrderSaving ? 'Saving…' : 'Set' }}
              </AppButton>
            </div>
            <AppButton
              v-if="isAdminWorkspace"
              color="neutral"
              size="sm"
              icon="star"
              :disabled="featureLoading || (!event.is_featured && !canFeatureOnLanding)"
              class="!shadow-sm !bg-white !text-slate-800 border border-slate-200/80 hover:!bg-[#e8efff]/80 dark:!bg-slate-900 dark:border-slate-700 dark:!text-slate-100"
              @click="toggleFeaturedOnLanding"
            >
              {{ featureLoading
                ? 'Updating…'
                : event.is_featured
                  ? 'Unfeature'
                  : 'Feature on landing' }}
            </AppButton>
            <AppButton
              color="neutral"
              size="sm"
              icon="open_in_new"
              :to="event ? `/attendee/events/${event.id}` : undefined"
              class="!shadow-none !bg-transparent !text-slate-700 hover:!bg-slate-100/70 dark:!text-slate-200 dark:hover:!bg-slate-800/70"
            >
              View Public Page
            </AppButton>
          </div>
        </div>

        <div
          v-if="isAdminWorkspace && grantedAreas.length"
          class="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200"
        >
          The organizer granted you access to:
          <span class="font-semibold">{{ grantedAreas.join(', ') }}</span>
        </div>
        <div
          v-if="!isAdminWorkspace && organizerEditRequests.filter(r => r.status === 'pending').length"
          class="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-100"
        >
          <p class="font-semibold">
            Admin edit {{ organizerEditRequests.filter(r => r.status === 'pending').length === 1 ? 'request' : 'requests' }}
          </p>
          <ul class="mt-2 space-y-2">
            <li
              v-for="req in organizerEditRequests.filter(r => r.status === 'pending')"
              :key="req.id"
              class="flex flex-wrap items-center justify-between gap-2"
            >
              <span>
                {{ req.requester_name || req.requester_email || 'Platform admin' }}
                asked for {{ req.requested_areas.join(', ') }}
              </span>
              <AppButton size="sm" @click="openGrant(req)">
                Review
              </AppButton>
            </li>
          </ul>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-3 border-b border-gray-200 pb-1 text-sm dark:border-gray-800">
          <div class="flex gap-1 text-xs text-gray-500 dark:text-gray-400">
            <NuxtLink
              :to="listTo"
              class="hover:text-primary-500"
            >
              {{ listLabel }}
            </NuxtLink>
            <span>/</span>
            <span class="font-medium text-gray-600 dark:text-gray-300">
              {{ event.title }}
            </span>
          </div>

          <div class="flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
            <span class="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-200">
              <span class="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              {{ isLive ? 'Live Now' : isUpcoming ? 'Upcoming' : isPast ? 'Completed' : 'Draft' }}
            </span>
          </div>
        </div>

        <div class="-mx-1 flex gap-1 overflow-x-auto border-b border-gray-200 pb-px text-sm scrollbar-thin dark:border-gray-800">
          <button
            v-for="tab in organizerEventTabs"
            :key="tab.id"
            type="button"
            class="relative shrink-0 whitespace-nowrap border-b-2 px-3 pb-3 text-sm font-medium transition-colors"
            :class="activeTab === tab.id
              ? 'border-primary-500 text-primary-600 dark:text-primary-400'
              : 'border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200'"
            @click="activeTab = tab.id"
          >
            {{ tab.label }}
          </button>
        </div>

        <div class="min-w-0 space-y-4">
            <EventOverviewTab
              v-if="activeTab === 'overview'"
              :event="event"
              :capacity-percentage="capacityPercentage"
              :sessions-count="sessions.length"
              :checkpoints-count="eventCheckpoints.length"
              :ticket-types="ticketTypes"
              :can-edit="canEditArea('details')"
              :can-manage-tickets="canEditArea('ticket_types')"
              @edit-banners="openBannersModal"
            />
            <EventSessionsTab
              v-else-if="activeTab === 'sessions'"
              :sessions="sessions"
              :can-edit="canEditArea('sessions')"
              :can-manage-attendees="canEditArea('attendees')"
              @schedule-session="openScheduleModal"
              @add-session="openAddSessionQuick"
              @edit-session="openEditSession"
              @assign-speaker="openAssignSpeaker"
              @session-register="openSessionRegistration"
              @session-checkin="openSessionCheckIn"
              @sessions-changed="loadEventShell"
            />
            <EventTicketTypesTab
              v-else-if="activeTab === 'ticket_types'"
              :event-id="event.id"
              :ticket-types="ticketTypes"
              :loading="ticketTypesStore.loadingList"
              :can-edit="canEditArea('ticket_types')"
              @add="openAddTicketType"
              @edit="openEditTicketType"
              @clone="onTicketTypeClone"
              @delete="onTicketTypeDelete"
              @refresh="ticketTypesStore.fetchEventTicketTypes(event.id)"
            />
            <EventCheckpointsTab
              v-else-if="activeTab === 'checkpoints'"
              :event-id="event.id"
              :checkpoints="eventCheckpoints"
              :loading="checkpointStore.loadingEventCheckpoints"
              :can-edit="canEditArea('checkpoints')"
              @create="router.push(`/organizer/checkpoints?event_id=${event.id}`)"
            />
            <EventAttendeesTab
              v-else-if="activeTab === 'attendees'"
              :participants="eventParticipants"
              :event-id="event.id"
              :event-title="event.title"
              :event-capacity="event.capacity"
              :event-registered="event.registered_count"
              :loading-registrations="registrationStore.loadingEventRegistrations"
              :registrations-error="registrationStore.error?.message"
              :can-edit="canEditArea('attendees')"
              @refresh="registrationStore.fetchEventRegistrations(event.id)"
            />
            <EventBadgesTab
              v-else-if="activeTab === 'badges'"
              :event-id="event.id"
              :event-title="event.title"
              :event-dates="eventDateLabel"
              :can-configure="canManageBadges"
              :can-issue="canIssueBadges"
              :can-print="canPrintBadges"
              :can-revoke="canRevokeBadges"
            />
            <EventAnalyticsTab
              v-else-if="activeTab === 'analytics'"
              :event="event"
            />
          </div>

      </div>
    </template>

    <EventAdminEditRequestModal
      v-model="requestEditOpen"
      @submitted="loadEditCollaboration"
    />

    <EventOrganizerEditGrantModal
      v-model="grantModalOpen"
      :request="grantTarget"
      @reviewed="loadEditCollaboration"
    />

    <!-- Edit Event Modal -->
    <EventEditModal
      v-if="event"
      v-model="showEventModal"
      :data="event"
      @updated="handleSaveEvent"
    />

    <EventBannersModal
      v-if="event"
      v-model="showBannersModal"
      :event="event"
    />

    <!-- Schedule Session Modal -->
    <ScheduleSessionModal
      v-if="event"
      v-model="showScheduleModal"
      :event-id="event.id"
      @confirm="onScheduleConfirm"
    />

    <!-- Create Session Modal -->
    <SessionCreateModal
      v-if="event"
      v-model="showSessionCreateModal"
      :event-id="event.id"
      :initial-schedule="scheduledSlot ?? undefined"
      :loading="sessionSaveLoading"
      @created="onSessionCreated"
    />

    <!-- Edit Session Modal -->
    <SessionEditModal
      v-if="event && editingSession"
      v-model="showSessionEditModal"
      :data="editingSession"
      :event-id="event.id"
      :loading="sessionSaveLoading"
      @updated="onSessionUpdated"
    />

    <AssignSessionSpeakerModal
      v-model="showAssignSpeakerModal"
      :session="assignSession"
      :loading="assignSpeakerLoading"
      @saved="onAssignSpeakerSaved"
    />

    <SessionRegistrationModal
      v-model="showSessionRegModal"
      :session="regSession"
      :registrations="registrationStore.eventRegistrations"
      :loading="sessionRegLoading"
      @submit="onSessionRegistrationSubmit"
    />

    <SessionCheckInModal
      v-model="showSessionCheckInModal"
      :session="checkInSession"
      :event-id="event?.id"
      :loading="sessionCheckInLoading"
      @submit="onSessionCheckInSubmit"
    />

    <AddEditTicketTypeModal
      v-model="showTicketTypeModal"
      :data="editingTicketType"
      :loading="ticketTypesStore.loadingWrite"
      @saved="onTicketTypeSaved"
      @update:model-value="onTicketTypeModalUpdate"
    />
  </div>
</template>
