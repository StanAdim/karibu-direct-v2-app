<script setup lang="ts">
import type { TableRowActionItem } from '~/components/common/TableRowActions.vue'
import type {
  OrganiserInvitation,
  OrganiserMember,
  OrganiserUsersTab
} from '~/types/platformOrganiser'
import { formatDate, formatRelative, humanize } from '~/utils/platformOrganiser'

const props = defineProps<{
  organizationId: string
  /** Lifecycle of the organisation; suspended accounts cannot receive new invitations. */
  lifecycle: string
}>()

const emit = defineEmits<{ changed: [] }>()

const store = usePlatformOrganisersStore()
const access = usePlatformOrganiserAccess()
const notifications = useNotifications()

const data = ref<OrganiserUsersTab | null>(null)
const loading = ref(true)
const error = ref<string | null>(null)

async function load(): Promise<void> {
  loading.value = true
  error.value = null
  try {
    data.value = await store.fetchUsers(props.organizationId)
  }
  catch {
    error.value = 'Could not load users.'
  }
  finally {
    loading.value = false
  }
}

onMounted(load)

type Pending =
  | { kind: 'invite' }
  | { kind: 'role', member: OrganiserMember }
  | { kind: 'status', member: OrganiserMember, status: 'active' | 'suspended' }
  | { kind: 'remove', member: OrganiserMember }
  | { kind: 'credentials', member: OrganiserMember }
  | { kind: 'owner' }
  | { kind: 'revoke', invitation: OrganiserInvitation }

const pending = ref<Pending | null>(null)
const open = ref(false)

const inviteEmail = ref('')
const inviteRole = ref('')
const roleChoice = ref('')
const revokeSessions = ref(true)
const newOwner = ref('')
const previousOwnerRole = ref('admin')

const roles = computed(() => data.value?.roles ?? [])
const eligibleOwners = computed(() =>
  (data.value?.members ?? []).filter(m => !m.is_owner && m.status === 'active')
)

function start(next: Pending): void {
  pending.value = next
  inviteEmail.value = ''
  inviteRole.value = roles.value[0]?.value ?? ''
  roleChoice.value = next.kind === 'role' ? next.member.role : ''
  revokeSessions.value = true
  newOwner.value = ''
  previousOwnerRole.value = 'admin'
  open.value = true
}

const dialog = computed(() => {
  const p = pending.value
  const base = {
    title: '',
    description: '',
    confirmLabel: 'Confirm',
    tone: 'primary' as 'primary' | 'danger' | 'neutral' | 'success',
    reasonRequired: true,
    icon: 'i-lucide-users',
    blocker: null as string | null
  }
  if (!p) return base
  switch (p.kind) {
    case 'invite':
      return {
        ...base,
        title: 'Invite a team member',
        description: 'They receive an email to join this organisation.',
        confirmLabel: 'Send invitation',
        reasonRequired: false,
        icon: 'i-lucide-user-plus',
        blocker: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(inviteEmail.value.trim()) ? null : 'Enter a valid email address.'
      }
    case 'role':
      return {
        ...base,
        title: `Change role: ${p.member.user.full_name}`,
        confirmLabel: 'Change role',
        icon: 'i-lucide-user-cog',
        blocker: roleChoice.value && roleChoice.value !== p.member.role ? null : 'Choose a different role.'
      }
    case 'status':
      return {
        ...base,
        title: `${p.status === 'suspended' ? 'Suspend' : 'Reactivate'} ${p.member.user.full_name}`,
        description: p.status === 'suspended' ? 'They lose access to this organisation immediately.' : 'Restore their access to this organisation.',
        confirmLabel: p.status === 'suspended' ? 'Suspend member' : 'Reactivate member',
        tone: p.status === 'suspended' ? 'danger' as const : 'success' as const,
        icon: p.status === 'suspended' ? 'i-lucide-user-x' : 'i-lucide-user-check'
      }
    case 'remove':
      return {
        ...base,
        title: `Remove ${p.member.user.full_name}`,
        description: 'They are removed from the organisation. Their historical activity is kept.',
        confirmLabel: 'Remove member',
        tone: 'danger' as const,
        icon: 'i-lucide-user-minus'
      }
    case 'credentials':
      return {
        ...base,
        title: `Reset credentials: ${p.member.user.full_name}`,
        description: 'Sends a password recovery link to their email. Passwords are never shown to administrators.',
        confirmLabel: 'Send recovery link',
        icon: 'i-lucide-key-round'
      }
    case 'owner':
      return {
        ...base,
        title: 'Change account ownership',
        description: 'The new owner takes over billing and full control. The current owner keeps the role you select.',
        confirmLabel: 'Transfer ownership',
        tone: 'danger' as const,
        icon: 'i-lucide-users-round',
        blocker: newOwner.value ? null : 'Choose the new owner.'
      }
    case 'revoke':
    default:
      return {
        ...base,
        title: `Revoke invitation for ${(p as { invitation: OrganiserInvitation }).invitation.email}`,
        confirmLabel: 'Revoke invitation',
        tone: 'danger' as const,
        icon: 'i-lucide-x-circle'
      }
  }
})

async function run(reason: string): Promise<unknown> {
  const p = pending.value
  const id = props.organizationId
  if (!p) return null
  switch (p.kind) {
    case 'invite':
      return store.inviteMember(id, { email: inviteEmail.value.trim(), role: inviteRole.value, reason: reason || undefined })
    case 'role':
      return store.updateMember(id, p.member.member_id, { role: roleChoice.value, reason })
    case 'status':
      return store.updateMember(id, p.member.member_id, { status: p.status, reason })
    case 'remove':
      return store.removeMember(id, p.member.member_id, reason)
    case 'credentials':
      return store.resetCredentials(id, p.member.user.id, { reason, revoke_sessions: revokeSessions.value })
    case 'owner':
      return store.changeOwner(id, { new_owner_user_id: newOwner.value, previous_owner_role: previousOwnerRole.value, reason })
    case 'revoke':
      return store.revokeMemberInvitation(id, p.invitation.id, reason)
  }
}

async function onDone(): Promise<void> {
  notifications.success('Done')
  await load()
  emit('changed')
}

async function resend(invitation: OrganiserInvitation): Promise<void> {
  try {
    await store.resendMemberInvitation(props.organizationId, invitation.id)
    notifications.success(`Invitation resent to ${invitation.email}`)
    await load()
  }
  catch {
    // Toast by useApi.
  }
}

function memberActions(member: OrganiserMember): TableRowActionItem[] {
  if (!access.canManageUsers.value) return []
  const items: TableRowActionItem[] = []
  if (!member.is_owner) {
    items.push({ label: 'Change role', icon: 'i-lucide-user-cog', onSelect: () => start({ kind: 'role', member }) })
    items.push(member.status === 'suspended'
      ? { label: 'Reactivate', icon: 'i-lucide-user-check', onSelect: () => start({ kind: 'status', member, status: 'active' }) }
      : { label: 'Suspend', icon: 'i-lucide-user-x', danger: true, onSelect: () => start({ kind: 'status', member, status: 'suspended' }) })
  }
  items.push({ label: 'Send password recovery', icon: 'i-lucide-key-round', onSelect: () => start({ kind: 'credentials', member }) })
  if (!member.is_owner) {
    items.push({ label: 'Remove from organisation', icon: 'i-lucide-user-minus', danger: true, onSelect: () => start({ kind: 'remove', member }) })
  }
  return items
}

const statusBadge = (status: string): string =>
  status === 'active'
    ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300'
    : status === 'suspended'
      ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300'
      : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'

const canInvite = computed(() => access.canManageUsers.value && !['archived', 'deactivated', 'rejected'].includes(props.lifecycle))
</script>

<template>
  <div class="space-y-4">
    <PlatformOrganiserSkeleton v-if="loading && !data" :rows="5" />
    <div v-else-if="error" class="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-900/10 dark:text-red-300">
      {{ error }}
      <AppButton size="sm" color="neutral" @click="load">
        Retry
      </AppButton>
    </div>

    <template v-else-if="data">
      <PlatformOrganiserPanel title="Team members" description="Everyone with access to this organisation's workspace">
        <template #actions>
          <AppButton
            v-if="access.canManageUsers.value && eligibleOwners.length"
            size="sm"
            color="neutral"
            icon="i-lucide-users-round"
            @click="start({ kind: 'owner' })"
          >
            Change owner
          </AppButton>
          <AppButton v-if="canInvite" size="sm" icon="i-lucide-user-plus" @click="start({ kind: 'invite' })">
            Invite member
          </AppButton>
        </template>
        <div class="overflow-x-auto">
          <table class="w-full min-w-[720px] text-left">
            <thead>
              <tr class="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                <th class="py-2 pr-3">
                  Member
                </th>
                <th class="px-3 py-2">
                  Role
                </th>
                <th class="px-3 py-2">
                  Status
                </th>
                <th class="px-3 py-2">
                  Last sign-in
                </th>
                <th class="px-3 py-2">
                  Security
                </th>
                <th class="w-10 py-2" />
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="m in data.members"
                :key="m.member_id"
                class="border-t border-slate-100 dark:border-slate-800"
              >
                <td class="py-2.5 pr-3">
                  <p class="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                    {{ m.user.full_name }}
                    <span v-if="m.is_owner" class="rounded bg-primary-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-primary-700 dark:bg-primary-900/30 dark:text-primary-300">Owner</span>
                  </p>
                  <p class="text-xs text-slate-500 dark:text-slate-400">
                    {{ m.user.email }}
                  </p>
                </td>
                <td class="px-3 py-2.5 text-sm text-slate-700 dark:text-slate-200">
                  {{ m.role_label }}
                  <p v-if="m.event_assignments" class="text-xs text-slate-500">
                    {{ m.event_assignments }} event {{ m.event_assignments === 1 ? 'assignment' : 'assignments' }}
                  </p>
                </td>
                <td class="px-3 py-2.5">
                  <span class="rounded-full px-2 py-0.5 text-xs font-semibold capitalize" :class="statusBadge(m.status)">{{ m.status }}</span>
                </td>
                <td class="px-3 py-2.5 text-xs text-slate-500 dark:text-slate-400">
                  {{ formatRelative(m.user.last_login) }}
                </td>
                <td class="px-3 py-2.5 text-xs">
                  <span class="mr-2" :class="m.user.email_verified ? 'text-emerald-600' : 'text-amber-600'">
                    {{ m.user.email_verified ? 'Email verified' : 'Email unverified' }}
                  </span>
                  <span v-if="m.failed_logins_30d" class="font-semibold text-red-600 dark:text-red-400">
                    {{ m.failed_logins_30d }} failed sign-ins (30d)
                  </span>
                </td>
                <td class="py-2.5 text-right">
                  <TableRowActions v-if="memberActions(m).length" :actions="memberActions(m)" :aria-label="`Actions for ${m.user.full_name}`" />
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </PlatformOrganiserPanel>

      <PlatformOrganiserPanel title="Invitations" description="Pending and past team invitations">
        <ul v-if="data.invitations.length" class="divide-y divide-slate-100 dark:divide-slate-800">
          <li v-for="inv in data.invitations" :key="inv.id" class="flex flex-wrap items-center justify-between gap-2 py-2.5">
            <div class="min-w-0">
              <p class="text-sm font-semibold text-slate-900 dark:text-white">
                {{ inv.email }}
              </p>
              <p class="text-xs text-slate-500 dark:text-slate-400">
                {{ inv.role_label }} · {{ humanize(inv.status) }} · invited {{ formatDate(inv.created_at) }}
                <template v-if="inv.invited_by">
                  by {{ inv.invited_by }}
                </template>
                <template v-if="inv.status === 'pending' && inv.expires_at">
                  · expires {{ formatRelative(inv.expires_at) }}
                </template>
              </p>
            </div>
            <div v-if="access.canManageUsers.value && inv.status === 'pending'" class="flex gap-2">
              <AppButton size="sm" color="neutral" icon="i-lucide-mail" @click="resend(inv)">
                Resend
              </AppButton>
              <AppButton size="sm" color="neutral" icon="i-lucide-x-circle" @click="start({ kind: 'revoke', invitation: inv })">
                Revoke
              </AppButton>
            </div>
          </li>
        </ul>
        <p v-else class="text-sm text-slate-500 dark:text-slate-400">
          No invitations have been sent.
        </p>
      </PlatformOrganiserPanel>

      <PlatformOrganiserPanel title="Access history" description="Recent sign-in activity for this team">
        <p v-if="data.access_history_hidden" class="text-sm text-slate-500 dark:text-slate-400">
          You do not have permission to view access history.
        </p>
        <ul v-else-if="data.access_history.length" class="divide-y divide-slate-100 dark:divide-slate-800">
          <li v-for="entry in data.access_history" :key="entry.id" class="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
            <span class="text-slate-800 dark:text-slate-200">
              <span class="font-semibold">{{ entry.user ?? 'Unknown user' }}</span>
              · {{ humanize(entry.action) }}
              <span
                v-if="entry.status && entry.status !== 'success'"
                class="ml-1 rounded bg-red-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-red-700"
              >{{ entry.status }}</span>
            </span>
            <span class="text-xs text-slate-500 dark:text-slate-400">
              {{ entry.ip_address ?? '' }} · {{ formatDate(entry.at, true) }}
            </span>
          </li>
        </ul>
        <p v-else class="text-sm text-slate-500 dark:text-slate-400">
          No recent sign-in activity.
        </p>
      </PlatformOrganiserPanel>
    </template>

    <PlatformOrganiserReasonDialog
      v-model="open"
      :title="dialog.title"
      :description="dialog.description"
      :tone="dialog.tone"
      :icon="dialog.icon"
      :confirm-label="dialog.confirmLabel"
      :reason-required="dialog.reasonRequired"
      :blocker="dialog.blocker"
      :handler="run"
      @done="onDone"
    >
      <template v-if="pending">
        <div v-if="pending.kind === 'invite'" class="space-y-3">
          <AppInput v-model="inviteEmail" type="email" label="Email address" required />
          <div class="flex flex-col gap-1.5">
            <label class="ml-1 text-sm font-semibold text-slate-700 dark:text-slate-300">Role</label>
            <select v-model="inviteRole" class="min-h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100">
              <option v-for="r in roles" :key="r.value" :value="r.value">
                {{ r.label }}
              </option>
            </select>
          </div>
        </div>
        <div v-else-if="pending.kind === 'role'" class="flex flex-col gap-1.5">
          <label class="ml-1 text-sm font-semibold text-slate-700 dark:text-slate-300">New role</label>
          <select v-model="roleChoice" class="min-h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100">
            <option v-for="r in roles" :key="r.value" :value="r.value">
              {{ r.label }}
            </option>
          </select>
        </div>
        <AppCheckbox
          v-else-if="pending.kind === 'credentials'"
          v-model="revokeSessions"
          label="Sign the user out of all devices"
          description="Active sessions are revoked so the old password stops working immediately."
        />
        <div v-else-if="pending.kind === 'owner'" class="space-y-3">
          <div class="flex flex-col gap-1.5">
            <label class="ml-1 text-sm font-semibold text-slate-700 dark:text-slate-300">New owner</label>
            <select v-model="newOwner" class="min-h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100">
              <option value="">
                Select a team member…
              </option>
              <option v-for="m in eligibleOwners" :key="m.user.id" :value="m.user.id">
                {{ m.user.full_name }} ({{ m.user.email }})
              </option>
            </select>
          </div>
          <div class="flex flex-col gap-1.5">
            <label class="ml-1 text-sm font-semibold text-slate-700 dark:text-slate-300">Previous owner becomes</label>
            <select v-model="previousOwnerRole" class="min-h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100">
              <option value="admin">
                Admin
              </option>
              <option value="event_manager">
                Event manager
              </option>
              <option value="finance_officer">
                Finance officer
              </option>
              <option value="auditor">
                Auditor
              </option>
            </select>
          </div>
        </div>
      </template>
    </PlatformOrganiserReasonDialog>
  </div>
</template>
