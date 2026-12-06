<script setup lang="ts">
import AppButton from '~/components/ui/AppButton.vue'
import AppModal from '~/components/common/AppModal.vue'

definePageMeta({
  layout: 'organizer',
  middleware: ['organizer', 'org-permission'],
  orgPermission: 'org.team.manage'
})

const store = useOrganizationTeamStore()
const eventsStore = useEventsStore()
const notifications = useNotifications()
const { confirm } = useConfirmDialog()

const inviteOpen = ref(false)
const email = ref('')
const role = ref('event_coordinator')
const selectedEventIds = ref<string[]>([])
const working = ref(false)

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

const eventOptions = computed(() =>
  (eventsStore.events || []).map(event => ({ label: event.title, value: event.id }))
)

async function sendInvite() {
  working.value = true
  try {
    await store.invite({
      email: email.value.trim(),
      role: role.value,
      event_ids: selectedEventIds.value
    })
    notifications.success({
      title: 'Invitation sent',
      description: `We emailed ${email.value.trim()}.`
    })
    inviteOpen.value = false
    email.value = ''
    selectedEventIds.value = []
  }
  catch (error: unknown) {
    notifications.error({
      title: 'Could not invite',
      description: normalizeFetchError(error).message
    })
  }
  finally {
    working.value = false
  }
}

async function changeRole(memberId: string, nextRole: string) {
  await store.updateMember(memberId, { role: nextRole })
  notifications.success({ title: 'Role updated' })
}

async function removeMember(memberId: string, name: string) {
  const ok = await confirm({
    title: 'Remove team member',
    message: `Revoke ${name}'s access to this organisation?`,
    confirmText: 'Remove',
    variant: 'danger'
  })
  if (!ok) return
  await store.revokeMember(memberId)
  notifications.success({ title: 'Member removed' })
}

async function cancelInvite(id: string) {
  await store.revokeInvitation(id)
  notifications.success({ title: 'Invitation revoked' })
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
          Invite colleagues and assign roles without sharing the owner account.
          {{ seatLabel }}
        </p>
      </div>
      <AppButton type="button" @click="inviteOpen = true">
        Invite member
      </AppButton>
    </div>

    <section class="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <header class="border-b border-slate-100 px-4 py-3 text-sm font-semibold dark:border-slate-800">
        Members
      </header>
      <div class="overflow-x-auto">
        <table class="min-w-full text-left text-sm">
          <thead class="bg-slate-50 text-xs uppercase tracking-wide text-slate-500 dark:bg-slate-800/60">
            <tr>
              <th class="px-4 py-2">Person</th>
              <th class="px-4 py-2">Role</th>
              <th class="px-4 py-2">Events</th>
              <th class="px-4 py-2" />
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="member in overview?.members || []"
              :key="member.id"
              class="border-t border-slate-100 dark:border-slate-800"
            >
              <td class="px-4 py-3">
                <div class="font-medium text-slate-900 dark:text-white">
                  {{ member.first_name }} {{ member.last_name }}
                </div>
                <div class="text-xs text-slate-500">
                  {{ member.email }}
                </div>
              </td>
              <td class="px-4 py-3">
                <select
                  v-if="member.role !== 'owner'"
                  class="rounded-lg border border-slate-200 bg-white px-2 py-1 text-sm dark:border-slate-700 dark:bg-slate-900"
                  :value="member.role"
                  @change="changeRole(member.id, ($event.target as HTMLSelectElement).value)"
                >
                  <option
                    v-for="item in overview?.roles || []"
                    :key="item.value"
                    :value="item.value"
                  >
                    {{ item.label }}
                  </option>
                </select>
                <span v-else>{{ member.role_label }}</span>
              </td>
              <td class="px-4 py-3 text-slate-600 dark:text-slate-400">
                <span v-if="!member.event_ids.length">All events</span>
                <span v-else>{{ member.event_ids.length }} assigned</span>
              </td>
              <td class="px-4 py-3 text-right">
                <button
                  v-if="member.role !== 'owner'"
                  type="button"
                  class="text-sm font-medium text-red-600 hover:underline"
                  @click="removeMember(member.id, `${member.first_name} ${member.last_name}`)"
                >
                  Remove
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section
      v-if="overview?.invitations?.length"
      class="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
    >
      <header class="border-b border-slate-100 px-4 py-3 text-sm font-semibold dark:border-slate-800">
        Pending invitations
      </header>
      <ul class="divide-y divide-slate-100 dark:divide-slate-800">
        <li
          v-for="invite in overview.invitations"
          :key="invite.id"
          class="flex items-center justify-between px-4 py-3 text-sm"
        >
          <div>
            <p class="font-medium">
              {{ invite.email }}
            </p>
            <p class="text-xs text-slate-500">
              {{ invite.role_label }} · expires {{ new Date(invite.expires_at).toLocaleDateString() }}
            </p>
          </div>
          <button
            type="button"
            class="text-red-600 hover:underline"
            @click="cancelInvite(invite.id)"
          >
            Revoke
          </button>
        </li>
      </ul>
    </section>

    <AppModal v-model="inviteOpen" title="Invite a teammate">
      <form class="space-y-4" @submit.prevent="sendInvite">
        <label class="block text-sm">
          <span class="mb-1 block font-medium">Email</span>
          <input
            v-model="email"
            required
            type="email"
            class="w-full rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-900"
          >
        </label>
        <label class="block text-sm">
          <span class="mb-1 block font-medium">Role</span>
          <select
            v-model="role"
            class="w-full rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-900"
          >
            <option
              v-for="item in overview?.roles || []"
              :key="item.value"
              :value="item.value"
            >
              {{ item.label }}
            </option>
          </select>
        </label>
        <label v-if="overview?.multiple_event_teams" class="block text-sm">
          <span class="mb-1 block font-medium">Limit to events (optional)</span>
          <select
            v-model="selectedEventIds"
            multiple
            class="min-h-28 w-full rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-900"
          >
            <option
              v-for="event in eventOptions"
              :key="event.value"
              :value="event.value"
            >
              {{ event.label }}
            </option>
          </select>
          <span class="mt-1 block text-xs text-slate-500">
            Enterprise event teams: leave empty for organisation-wide access.
          </span>
        </label>
        <div class="flex justify-end gap-2">
          <AppButton type="button" color="neutral" @click="inviteOpen = false">
            Cancel
          </AppButton>
          <AppButton type="submit" :disabled="working">
            Send invite
          </AppButton>
        </div>
      </form>
    </AppModal>
  </div>
</template>
