<script setup lang="ts">
import AppButton from '~/components/ui/AppButton.vue'
import AppModal from '~/components/common/AppModal.vue'
import type { TableRowActionItem } from '~/components/common/TableRowActions.vue'
import type { IssuedTeamInvitation, TeamInvitation, TeamMember } from '~/types'

definePageMeta({
  layout: 'organizer',
  middleware: ['organizer', 'org-permission'],
  orgPermission: 'org.team.manage'
})

const exportContext = {
  dataset: 'team_members',
  relatedDatasets: ['team_invitations'],
  title: 'Export team',
  name: `Team ${new Date().toISOString().slice(0, 10)}`
}

const store = useOrganizationTeamStore()
const eventsStore = useEventsStore()
const notifications = useNotifications()
const { user: currentUser } = useAuth()
const { confirm, isOpen, options, handleConfirm, handleCancel } = useConfirmDialog()

type EditorKind = 'invite' | 'member' | 'invitation'
type MemberFilter = 'all' | 'active' | 'suspended'
type EventScope = 'all' | 'selected'

const editorOpen = ref(false)
const editorKind = ref<EditorKind>('invite')
const editingMemberId = ref<string | null>(null)
const editingInvitationId = ref<string | null>(null)
const email = ref('')
const role = ref('event_coordinator')
const originalRole = ref('')
const eventScope = ref<EventScope>('all')
const selectedEventIds = ref<string[]>([])
const originalEventKey = ref('')
const working = ref(false)
const busyKey = ref<string | null>(null)
const search = ref('')
const memberFilter = ref<MemberFilter>('all')
const freshLink = ref<{ email: string; url: string } | null>(null)

onMounted(async () => {
  await Promise.all([
    store.fetchOverview(),
    eventsStore.fetchMyEvents().catch(() => null)
  ])
})

const overview = computed(() => store.overview)
const seatLabel = computed(() => {
  const limit = overview.value?.seat_limit
  const used = overview.value?.seats_used ?? 0
  if (limit == null) return `${used} members · unlimited seats`
  return `${used} / ${limit} seats used`
})

const roleOptions = computed(() =>
  (overview.value?.roles || []).map(item => ({
    label: item.label,
    value: item.value,
    description: item.description,
    abilities: item.abilities || []
  }))
)

const selectedRole = computed(() =>
  roleOptions.value.find(item => item.value === role.value) || null
)

const eventOptions = computed(() =>
  (eventsStore.events || []).map(event => ({ label: event.title, value: event.id }))
)

const eventTitleById = computed(() => {
  const titles = new Map<string, string>()
  for (const event of eventsStore.events || []) {
    titles.set(event.id, event.title)
  }
  return titles
})

const members = computed(() => overview.value?.members || [])
const suspendedCount = computed(() => members.value.filter(member => member.status === 'suspended').length)

const visibleMembers = computed(() => {
  const query = search.value.trim().toLowerCase()
  return members.value.filter((member) => {
    if (memberFilter.value === 'active' && member.status === 'suspended') return false
    if (memberFilter.value === 'suspended' && member.status !== 'suspended') return false
    if (!query) return true
    const haystack = `${member.first_name} ${member.last_name} ${member.email} ${member.role_label}`.toLowerCase()
    return haystack.includes(query)
  })
})

const visibleInvitations = computed(() => {
  const query = search.value.trim().toLowerCase()
  const invitations = overview.value?.invitations || []
  if (!query) return invitations
  return invitations.filter((invite) => {
    const haystack = `${invite.email} ${invite.role_label} ${invite.status}`.toLowerCase()
    return haystack.includes(query)
  })
})

const memberTable = useClientTablePage(visibleMembers, 10)
const invitationTable = useClientTablePage(visibleInvitations, 10)

watch([search, memberFilter], () => {
  memberTable.reset()
  invitationTable.reset()
})

const editorTitle = computed(() => {
  if (editorKind.value === 'member') return 'Edit access'
  if (editorKind.value === 'invitation') return 'Edit invitation'
  return 'Invite a teammate'
})

const editorSubmitLabel = computed(() => {
  if (editorKind.value === 'member') return 'Save access'
  if (editorKind.value === 'invitation') return 'Save invitation'
  return 'Send invite'
})

const memberFilters: Array<{ value: MemberFilter; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'active', label: 'Active' },
  { value: 'suspended', label: 'Suspended' }
]

function assignable(roleValue: string) {
  return roleOptions.value.some(option => option.value === roleValue)
}

function canManageMember(member: TeamMember) {
  if (member.role === 'owner') return false
  if (currentUser.value?.id && member.user_id === currentUser.value.id) return false
  return assignable(member.role)
}

function isCurrentUser(member: TeamMember) {
  return Boolean(currentUser.value?.id && member.user_id === currentUser.value.id)
}

function memberActions(member: TeamMember): TableRowActionItem[] {
  if (!canManageMember(member)) return []
  const busy = busyKey.value === `member:${member.id}`
  const suspended = member.status === 'suspended'
  return [
    {
      label: 'Edit access',
      icon: 'i-lucide-pencil',
      disabled: busy,
      onSelect: () => openEditMember(member)
    },
    suspended
      ? {
          label: 'Reactivate',
          icon: 'i-lucide-user-check',
          disabled: busy,
          onSelect: () => {
            void setMemberStatus(member, 'active')
          }
        }
      : {
          label: 'Suspend',
          icon: 'i-lucide-ban',
          disabled: busy,
          onSelect: () => {
            void setMemberStatus(member, 'suspended')
          }
        },
    {
      label: 'Remove',
      icon: 'i-lucide-user-minus',
      danger: true,
      disabled: busy,
      onSelect: () => {
        void removeMember(member)
      }
    }
  ]
}

function invitationActions(invite: TeamInvitation): TableRowActionItem[] {
  if (!assignable(invite.role)) return []
  const busy = busyKey.value === `invite:${invite.id}`
  return [
    {
      label: 'Resend',
      icon: 'i-lucide-refresh-cw',
      disabled: busy,
      onSelect: () => {
        void resendInvite(invite)
      }
    },
    {
      label: 'Edit',
      icon: 'i-lucide-pencil',
      disabled: busy,
      onSelect: () => openEditInvitation(invite)
    },
    {
      label: 'Revoke',
      icon: 'i-lucide-ban',
      danger: true,
      disabled: busy,
      onSelect: () => {
        void cancelInvite(invite)
      }
    }
  ]
}

function defaultRole() {
  const preferred = roleOptions.value.find(item => item.value === 'event_coordinator')
  return preferred?.value || roleOptions.value[0]?.value || 'event_coordinator'
}

function eventAccessLabel(ids: string[]) {
  if (!ids.length) return 'All events'
  const titles = ids.map(id => eventTitleById.value.get(id) || 'Event')
  if (titles.length <= 2) return titles.join(', ')
  return `${titles.length} events`
}

function formatDate(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
}

function eventKey(ids: string[]) {
  return [...ids].sort().join(',')
}

function applyEventAccess(ids: string[]) {
  if (ids.length) {
    eventScope.value = 'selected'
    selectedEventIds.value = [...ids]
  }
  else {
    eventScope.value = 'all'
    selectedEventIds.value = []
  }
  originalEventKey.value = eventKey(eventScope.value === 'all' ? [] : selectedEventIds.value)
}

function openInvite() {
  editorKind.value = 'invite'
  editingMemberId.value = null
  editingInvitationId.value = null
  email.value = ''
  role.value = defaultRole()
  originalRole.value = ''
  applyEventAccess([])
  editorOpen.value = true
}

function openEditMember(member: TeamMember) {
  editorKind.value = 'member'
  editingMemberId.value = member.id
  editingInvitationId.value = null
  email.value = member.email
  role.value = assignable(member.role) ? member.role : defaultRole()
  originalRole.value = member.role
  applyEventAccess(member.event_ids)
  editorOpen.value = true
}

function openEditInvitation(invite: TeamInvitation) {
  editorKind.value = 'invitation'
  editingMemberId.value = null
  editingInvitationId.value = invite.id
  email.value = invite.email
  role.value = assignable(invite.role) ? invite.role : defaultRole()
  originalRole.value = invite.role
  applyEventAccess(invite.event_ids)
  editorOpen.value = true
}

function chosenEventIds() {
  return eventScope.value === 'all' ? [] : [...selectedEventIds.value]
}

function announceInvite(issued: IssuedTeamInvitation, verb: 'sent' | 'resent') {
  freshLink.value = { email: issued.email, url: issued.accept_url }
  if (issued.emailed) {
    notifications.success({
      title: verb === 'sent' ? 'Invitation sent' : 'Invitation resent',
      description: `We emailed ${issued.email}. The link is ready to copy.`
    })
    return
  }
  notifications.warning({
    title: verb === 'sent' ? 'Invitation created' : 'Invitation renewed',
    description: `Copy the link and share it with ${issued.email}.`
  })
}

function selectInput(event: FocusEvent) {
  const target = event.target
  if (target instanceof HTMLInputElement) target.select()
}

async function copyLink(url: string) {
  try {
    await navigator.clipboard.writeText(url)
    notifications.success({ title: 'Link copied' })
  }
  catch {
    notifications.error({
      title: 'Could not copy the link',
      description: 'Select the link and copy it manually.'
    })
  }
}

async function saveEditor() {
  if (overview.value?.multiple_event_teams && eventScope.value === 'selected' && !selectedEventIds.value.length) {
    notifications.error({
      title: 'Select an event',
      description: 'Choose at least one event, or allow all events.'
    })
    return
  }

  working.value = true
  try {
    if (editorKind.value === 'invite') {
      const issued = await store.invite({
        email: email.value.trim(),
        role: role.value,
        event_ids: overview.value?.multiple_event_teams ? chosenEventIds() : []
      })
      announceInvite(issued, 'sent')
      editorOpen.value = false
      return
    }

    const nextEvents = chosenEventIds()
    const roleChanged = assignable(role.value) && role.value !== originalRole.value
    const eventsChanged = overview.value?.multiple_event_teams && eventKey(nextEvents) !== originalEventKey.value
    if (!roleChanged && !eventsChanged) {
      editorOpen.value = false
      return
    }

    const payload: { role?: string; event_ids?: string[] } = {}
    if (roleChanged) payload.role = role.value
    if (eventsChanged) payload.event_ids = nextEvents

    if (editorKind.value === 'member' && editingMemberId.value) {
      await store.updateMember(editingMemberId.value, payload)
      notifications.success({ title: 'Access updated' })
    }
    else if (editingInvitationId.value) {
      await store.updateInvitation(editingInvitationId.value, payload)
      notifications.success({ title: 'Invitation updated' })
    }
    editorOpen.value = false
  }
  catch (error: unknown) {
    notifications.error({
      title: editorKind.value === 'invite' ? 'Could not invite' : 'Could not save',
      description: normalizeFetchError(error).message
    })
  }
  finally {
    working.value = false
  }
}

async function changeRole(member: TeamMember, nextRole: string | null) {
  if (!nextRole || nextRole === member.role) return
  busyKey.value = `role:${member.id}`
  try {
    await store.updateMember(member.id, { role: nextRole })
    notifications.success({ title: 'Role updated' })
  }
  catch (error: unknown) {
    notifications.error({
      title: 'Could not update role',
      description: normalizeFetchError(error).message
    })
  }
  finally {
    busyKey.value = null
  }
}

async function removeMember(member: TeamMember) {
  const name = `${member.first_name} ${member.last_name}`.trim() || member.email
  const ok = await confirm({
    title: 'Remove team member',
    message: `Remove ${name}? This revokes their access. Invite them again if they should return.`,
    confirmText: 'Remove',
    variant: 'danger'
  })
  if (!ok) return
  busyKey.value = `member:${member.id}`
  try {
    await store.revokeMember(member.id)
    notifications.success({ title: 'Member removed' })
  }
  catch (error: unknown) {
    notifications.error({
      title: 'Could not remove member',
      description: normalizeFetchError(error).message
    })
  }
  finally {
    busyKey.value = null
  }
}

async function setMemberStatus(member: TeamMember, status: 'active' | 'suspended') {
  const name = `${member.first_name} ${member.last_name}`.trim() || member.email
  const suspending = status === 'suspended'
  const ok = await confirm({
    title: suspending ? 'Suspend team member' : 'Reactivate team member',
    message: suspending
      ? `Suspend ${name}? They keep this seat and lose access until you reactivate them.`
      : `Reactivate ${name}? They can use this organisation again.`,
    confirmText: suspending ? 'Suspend' : 'Reactivate',
    variant: suspending ? 'warning' : 'info'
  })
  if (!ok) return
  busyKey.value = `member:${member.id}`
  try {
    await store.updateMember(member.id, { status })
    notifications.success({ title: suspending ? 'Member suspended' : 'Member reactivated' })
  }
  catch (error: unknown) {
    notifications.error({
      title: suspending ? 'Could not suspend member' : 'Could not reactivate member',
      description: normalizeFetchError(error).message
    })
  }
  finally {
    busyKey.value = null
  }
}

async function resendInvite(invite: TeamInvitation) {
  const ok = await confirm({
    title: 'Resend invitation',
    message: `Resend the invitation to ${invite.email}? The previous link stops working and a new one is emailed.`,
    confirmText: 'Resend',
    variant: 'info'
  })
  if (!ok) return
  busyKey.value = `invite:${invite.id}`
  try {
    const issued = await store.resendInvitation(invite.id)
    announceInvite(issued, 'resent')
  }
  catch (error: unknown) {
    notifications.error({
      title: 'Could not resend invitation',
      description: normalizeFetchError(error).message
    })
  }
  finally {
    busyKey.value = null
  }
}

async function cancelInvite(invite: TeamInvitation) {
  const ok = await confirm({
    title: 'Revoke invitation',
    message: `Revoke the invitation to ${invite.email}? The link will stop working.`,
    confirmText: 'Revoke',
    variant: 'danger'
  })
  if (!ok) return
  busyKey.value = `invite:${invite.id}`
  try {
    await store.revokeInvitation(invite.id)
    if (freshLink.value?.email === invite.email) freshLink.value = null
    notifications.success({ title: 'Invitation revoked' })
  }
  catch (error: unknown) {
    notifications.error({
      title: 'Could not revoke invitation',
      description: normalizeFetchError(error).message
    })
  }
  finally {
    busyKey.value = null
  }
}
</script>

<template>
  <div class="space-y-6 p-4 sm:p-6">
    <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 class="text-2xl font-bold text-slate-900 dark:text-white">
          Organisation team
        </h1>
        <p class="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Invite colleagues, resend links, and control who can use this organisation.
          {{ seatLabel }}
        </p>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <ExportButton :context="exportContext" />
        <AppButton type="button" @click="openInvite">
          Invite member
        </AppButton>
      </div>
    </div>

    <section
      v-if="freshLink"
      class="rounded-2xl border border-primary-200 bg-primary-50 p-4 dark:border-primary-900 dark:bg-primary-950/40"
    >
      <div class="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div class="min-w-0">
          <p class="text-sm font-semibold text-slate-900 dark:text-white">
            Invitation link for {{ freshLink.email }}
          </p>
          <p class="mt-1 text-xs text-slate-600 dark:text-slate-400">
            Share this link directly. A new send replaces it.
          </p>
        </div>
        <div class="flex shrink-0 gap-2">
          <AppButton type="button" size="sm" @click="copyLink(freshLink.url)">
            Copy link
          </AppButton>
          <AppButton type="button" size="sm" color="neutral" @click="freshLink = null">
            Dismiss
          </AppButton>
        </div>
      </div>
      <input
        readonly
        :value="freshLink.url"
        class="mt-3 w-full rounded-xl border border-primary-200 bg-white px-3 py-2 text-xs text-slate-700 dark:border-primary-900 dark:bg-slate-950 dark:text-slate-200"
        @focus="selectInput"
      >
    </section>

    <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <input
        v-model="search"
        type="search"
        placeholder="Search by name, email, or role"
        class="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 sm:max-w-sm"
      >
      <div class="flex gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
        <button
          v-for="option in memberFilters"
          :key="option.value"
          type="button"
          class="rounded-lg px-3 py-1.5 text-xs font-semibold"
          :class="memberFilter === option.value
            ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-white'
            : 'text-slate-600 dark:text-slate-300'"
          @click="memberFilter = option.value"
        >
          {{ option.label }}
          <span v-if="option.value === 'suspended' && suspendedCount"> {{ suspendedCount }}</span>
        </button>
      </div>
    </div>

    <p v-if="store.loading && !overview" class="text-sm text-slate-500">
      Loading team…
    </p>

    <section class="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <header class="border-b border-slate-100 px-4 py-3 text-sm font-semibold dark:border-slate-800">
        Members
        <span class="ml-1 font-normal text-slate-500">{{ visibleMembers.length }}</span>
      </header>
      <div class="overflow-x-auto">
        <table class="min-w-full text-left text-sm">
          <thead class="bg-slate-50 text-xs uppercase tracking-wide text-slate-500 dark:bg-slate-800/60">
            <tr>
              <th class="px-4 py-2">Person</th>
              <th class="px-4 py-2">Role</th>
              <th class="px-4 py-2">Events</th>
              <th class="px-4 py-2">Status</th>
              <th class="px-4 py-2 text-right">
                Action
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="!visibleMembers.length">
              <td colspan="5" class="px-4 py-8 text-center text-sm text-slate-500">
                {{ search || memberFilter !== 'all' ? 'No people match that filter.' : 'No team members yet.' }}
              </td>
            </tr>
            <tr
              v-for="member in memberTable.rows"
              :key="member.id"
              class="border-t border-slate-100 dark:border-slate-800"
              :class="member.status === 'suspended' ? 'bg-amber-50/70 dark:bg-amber-950/20' : ''"
            >
              <td class="px-4 py-3">
                <div class="font-medium text-slate-900 dark:text-white">
                  {{ member.first_name }} {{ member.last_name }}
                  <span v-if="isCurrentUser(member)" class="ml-1 text-xs font-normal text-slate-400">You</span>
                </div>
                <div class="text-xs text-slate-500">
                  {{ member.email }}
                </div>
              </td>
              <td class="px-4 py-3">
                <AppSingleSelect
                  v-if="canManageMember(member)"
                  class="min-w-[10rem]"
                  hide-label
                  label="Role"
                  :model-value="member.role"
                  :options="roleOptions"
                  :disabled="busyKey === `role:${member.id}`"
                  :show-selected-chip="false"
                  @update:model-value="changeRole(member, $event)"
                />
                <span v-else>{{ member.role_label }}</span>
              </td>
              <td class="px-4 py-3 text-slate-600 dark:text-slate-400">
                {{ eventAccessLabel(member.event_ids) }}
              </td>
              <td class="px-4 py-3">
                <span
                  class="inline-flex rounded-full px-2 py-0.5 text-xs font-semibold"
                  :class="member.status === 'suspended'
                    ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200'
                    : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200'"
                >
                  {{ member.status === 'suspended' ? 'Suspended' : 'Active' }}
                </span>
              </td>
              <td class="px-4 py-3 text-right">
                <TableRowActions
                  v-if="memberActions(member).length"
                  :actions="memberActions(member)"
                  :aria-label="`Actions for ${member.first_name} ${member.last_name}`"
                />
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div
        v-if="memberTable.total > 0"
        class="border-t border-slate-100 px-4 py-3 dark:border-slate-800"
      >
        <AdminPagination
          :page="memberTable.page"
          :last-page="memberTable.lastPage"
          :from="memberTable.from"
          :to="memberTable.to"
          :total="memberTable.total"
          noun="members"
          @page-change="memberTable.onPageChange"
        />
      </div>
    </section>

    <section class="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <header class="border-b border-slate-100 px-4 py-3 text-sm font-semibold dark:border-slate-800">
        Invitations
        <span class="ml-1 font-normal text-slate-500">{{ visibleInvitations.length }}</span>
      </header>
      <div class="overflow-x-auto">
        <table class="min-w-full text-left text-sm">
          <thead class="bg-slate-50 text-xs uppercase tracking-wide text-slate-500 dark:bg-slate-800/60">
            <tr>
              <th class="px-4 py-2">Email</th>
              <th class="px-4 py-2">Role</th>
              <th class="px-4 py-2">Events</th>
              <th class="px-4 py-2">Status</th>
              <th class="px-4 py-2 text-right">
                Action
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="!visibleInvitations.length">
              <td colspan="5" class="px-4 py-8 text-center text-sm text-slate-500">
                {{ search ? 'No invitations match that search.' : 'No open invitations. Invite someone and they will appear here until they accept.' }}
              </td>
            </tr>
            <tr
              v-for="invite in invitationTable.rows"
              :key="invite.id"
              class="border-t border-slate-100 dark:border-slate-800"
            >
              <td class="px-4 py-3">
                <div class="font-medium text-slate-900 dark:text-white">
                  {{ invite.email }}
                </div>
                <div class="text-xs text-slate-500">
                  {{ invite.status === 'expired' ? 'Expired' : 'Expires' }} {{ formatDate(invite.expires_at) }}
                </div>
              </td>
              <td class="px-4 py-3 text-slate-600 dark:text-slate-400">
                {{ invite.role_label }}
              </td>
              <td class="px-4 py-3 text-slate-600 dark:text-slate-400">
                {{ eventAccessLabel(invite.event_ids) }}
              </td>
              <td class="px-4 py-3">
                <span
                  class="inline-flex rounded-full px-2 py-0.5 text-xs font-semibold"
                  :class="invite.status === 'expired'
                    ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200'
                    : 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-200'"
                >
                  {{ invite.status === 'expired' ? 'Expired' : 'Pending' }}
                </span>
              </td>
              <td class="px-4 py-3 text-right">
                <TableRowActions
                  v-if="invitationActions(invite).length"
                  :actions="invitationActions(invite)"
                  :aria-label="`Actions for ${invite.email}`"
                />
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div
        v-if="invitationTable.total > 0"
        class="border-t border-slate-100 px-4 py-3 dark:border-slate-800"
      >
        <AdminPagination
          :page="invitationTable.page"
          :last-page="invitationTable.lastPage"
          :from="invitationTable.from"
          :to="invitationTable.to"
          :total="invitationTable.total"
          noun="invitations"
          @page-change="invitationTable.onPageChange"
        />
      </div>
    </section>

    <AppModal v-model="editorOpen" max-width="md">
      <form class="space-y-4" @submit.prevent="saveEditor">
        <h2 class="pr-8 text-lg font-semibold text-slate-900 dark:text-white">
          {{ editorTitle }}
        </h2>
        <p v-if="editorKind !== 'invite'" class="text-sm text-slate-500">
          {{ email }}
        </p>
        <label v-else class="block text-sm">
          <span class="mb-1 block font-medium">Email</span>
          <input
            v-model="email"
            required
            type="email"
            class="w-full rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-900"
          >
        </label>
        <AppSingleSelect
          v-model="role"
          label="Role"
          :options="roleOptions"
          :show-selected-chip="false"
        />
        <div v-if="selectedRole" class="rounded-xl bg-slate-50 px-3 py-3 text-sm dark:bg-slate-800/60">
          <p class="text-slate-700 dark:text-slate-200">
            {{ selectedRole.description }}
          </p>
          <ul v-if="selectedRole.abilities.length" class="mt-2 list-disc space-y-1 pl-4 text-xs text-slate-500">
            <li v-for="ability in selectedRole.abilities" :key="ability">
              {{ ability }}
            </li>
          </ul>
        </div>
        <fieldset v-if="overview?.multiple_event_teams" class="space-y-2 text-sm">
          <legend class="mb-1 font-medium">
            Event access
          </legend>
          <label class="flex items-center gap-2">
            <input v-model="eventScope" type="radio" value="all">
            All events
          </label>
          <label class="flex items-center gap-2">
            <input v-model="eventScope" type="radio" value="selected">
            Only selected events
          </label>
          <div v-if="eventScope === 'selected'" class="max-h-40 space-y-1 overflow-y-auto rounded-xl border border-slate-200 p-2 dark:border-slate-700">
            <p v-if="!eventOptions.length" class="text-xs text-slate-500">
              This organisation has no events yet.
            </p>
            <label
              v-for="event in eventOptions"
              :key="event.value"
              class="flex items-center gap-2"
            >
              <input v-model="selectedEventIds" type="checkbox" :value="event.value">
              <span>{{ event.label }}</span>
            </label>
          </div>
        </fieldset>
        <div class="flex justify-end gap-2">
          <AppButton type="button" color="neutral" @click="editorOpen = false">
            Cancel
          </AppButton>
          <AppButton type="submit" :loading="working">
            {{ editorSubmitLabel }}
          </AppButton>
        </div>
      </form>
    </AppModal>

    <ConfirmModal
      :open="isOpen"
      :title="options?.title || ''"
      :message="options?.message || ''"
      :confirm-text="options?.confirmText"
      :cancel-text="options?.cancelText"
      :variant="options?.variant"
      @update:open="handleCancel"
      @confirm="handleConfirm"
      @cancel="handleCancel"
    />
  </div>
</template>
