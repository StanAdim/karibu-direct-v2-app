<script setup lang="ts">
import type { TableRowActionItem } from '~/components/common/TableRowActions.vue'
import type { ExportLaunchContext } from '~/types'
import type { OrganiserAction, OrganiserOverview } from '~/types/platformOrganiser'
import { ACTION_META, ACTION_ORDER, lifecycleMeta } from '~/utils/platformOrganiser'

definePageMeta({
  layout: 'admin',
  middleware: 'admin'
})

const route = useRoute()
const router = useRouter()
const store = usePlatformOrganisersStore()
const access = usePlatformOrganiserAccess()
const notifications = useNotifications()

const id = computed(() => String(route.params.id))

const overview = ref<OrganiserOverview | null>(null)
const loading = ref(true)
const error = ref<{ status: number, message: string } | null>(null)

// Increment to make already-mounted tabs refetch after a change elsewhere on the page.
const refreshKey = ref(0)

const TABS = computed(() => [
  { key: 'overview', label: 'Overview', icon: 'i-lucide-layout-dashboard', show: true },
  { key: 'users', label: 'Users & access', icon: 'i-lucide-users', show: true },
  { key: 'events', label: 'Events', icon: 'i-lucide-calendar', show: true },
  { key: 'billing', label: 'Subscription & billing', icon: 'i-lucide-credit-card', show: access.canManageSubscriptions.value },
  { key: 'activity', label: 'Activity & audit', icon: 'i-lucide-activity', show: access.canViewActivity.value },
  { key: 'support', label: 'Support & communication', icon: 'i-lucide-life-buoy', show: access.canManageSupport.value }
].filter(t => t.show))

const requestedTab = computed(() => String(route.query.tab ?? 'overview'))
const tab = computed(() => TABS.value.find(t => t.key === requestedTab.value)?.key ?? 'overview')

function setTab(key: string): void {
  void router.replace({ query: { ...route.query, tab: key === 'overview' ? undefined : key } })
}

async function load(silent = false): Promise<void> {
  if (!silent) loading.value = true
  error.value = null
  try {
    overview.value = await store.fetchOverview(id.value)
  }
  catch (e: unknown) {
    const status = (e as { statusCode?: number, status?: number })?.statusCode ?? (e as { status?: number })?.status ?? 0
    error.value = {
      status,
      message: status === 404 ? 'This organiser does not exist or was removed.' : 'Could not load this organiser.'
    }
  }
  finally {
    loading.value = false
  }
}

onMounted(() => load())
watch(id, () => load())

async function onChanged(): Promise<void> {
  await load(true)
}

useHead(() => ({ title: overview.value ? `${overview.value.profile.organization_name} · Organisers` : 'Organiser' }))

// ---- dialogs ----------------------------------------------------------------------------------

const actionOpen = ref(false)
const actionKey = ref<OrganiserAction | null>(null)
const editOpen = ref(false)
const restrictionsOpen = ref(false)
const messageOpen = ref(false)
const resending = ref(false)

function openAction(action: OrganiserAction): void {
  actionKey.value = action
  actionOpen.value = true
}

async function onActionDone(result: { lifecycle: string }): Promise<void> {
  notifications.success(`Organiser is now ${lifecycleMeta(result.lifecycle).label.toLowerCase()}`)
  refreshKey.value += 1
  await load(true)
}

async function resendInvitation(): Promise<void> {
  resending.value = true
  try {
    const result = await store.resendInvitation(id.value)
    if (result.sent) notifications.success('Invitation sent')
    else notifications.warning(result.reason || 'Invitation could not be sent')
    await load(true)
  }
  catch {
    // Toast by useApi.
  }
  finally {
    resending.value = false
  }
}

const available = computed<OrganiserAction[]>(() =>
  ACTION_ORDER.filter(a => overview.value?.available_actions?.includes(a))
)

const primaryAction = computed<OrganiserAction | null>(() => {
  for (const key of ['approve', 'verify', 'reinstate', 'reactivate', 'restore'] as const) {
    if (available.value.includes(key)) return key
  }
  return null
})

const menuActions = computed<TableRowActionItem[]>(() => {
  const items: TableRowActionItem[] = []
  for (const key of available.value) {
    if (key === primaryAction.value) continue
    const meta = ACTION_META[key]
    items.push({ label: meta.label, icon: meta.icon, danger: meta.tone === 'danger', onSelect: () => openAction(key) })
  }
  if (access.can('suspend')) {
    items.push({ label: 'Account restrictions', icon: 'i-lucide-lock', onSelect: () => { restrictionsOpen.value = true } })
  }
  return items
})

const exportContext = computed<ExportLaunchContext>(() => ({
  dataset: 'organiser_profiles',
  relatedDatasets: [
    'organiser_directory',
    'organiser_verification',
    'organiser_users',
    'organiser_event_performance',
    'organiser_billing',
    'organiser_audit'
  ],
  title: `Export ${overview.value?.profile.organization_name ?? 'organiser'}`,
  name: `${overview.value?.profile.organization_name ?? 'Organiser'} ${new Date().toISOString().slice(0, 10)}`,
  filters: { organization_id: [id.value] }
}))
</script>

<template>
  <div class="space-y-4">
    <NuxtLink
      to="/platform/organisers"
      class="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
    >
      <AppLucideIcon name="i-lucide-arrow-right" class="size-4 rotate-180" />
      All organisers
    </NuxtLink>

    <div v-if="loading && !overview" class="space-y-4" aria-busy="true">
      <div class="h-20 animate-pulse rounded-2xl bg-slate-100 dark:bg-slate-800" />
      <PlatformOrganiserSkeleton variant="cards" :rows="4" />
      <PlatformOrganiserSkeleton :rows="6" />
    </div>

    <div
      v-else-if="error"
      class="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-slate-300 px-6 py-16 text-center dark:border-slate-700"
    >
      <AppLucideIcon name="i-lucide-alert-triangle" class="size-8 text-amber-500" />
      <p class="text-sm font-semibold text-slate-800 dark:text-slate-100">
        {{ error.message }}
      </p>
      <div class="flex gap-2">
        <AppButton v-if="error.status !== 404" color="neutral" size="sm" @click="load()">
          Try again
        </AppButton>
        <AppButton to="/platform/organisers" size="sm">
          Back to directory
        </AppButton>
      </div>
    </div>

    <template v-else-if="overview">
      <header class="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div class="flex flex-wrap items-start justify-between gap-4">
          <div class="min-w-0">
            <div class="flex flex-wrap items-center gap-2">
              <h1 class="truncate text-2xl font-bold text-slate-900 dark:text-white">
                {{ overview.profile.organization_name }}
              </h1>
              <PlatformOrganiserLifecycleBadge :lifecycle="overview.lifecycle" />
              <span
                v-if="overview.account.verified_at"
                class="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400"
              >
                <AppLucideIcon name="i-lucide-shield-check" class="size-4" />
                Verified
              </span>
              <PlatformOrganiserHealthBadge :level="overview.health.level" :score="overview.health.score" />
            </div>
            <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">
              {{ overview.profile.organization_type }} · {{ overview.profile.registration_number }} · Owner {{ overview.owner.full_name }}
            </p>
            <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {{ lifecycleMeta(overview.lifecycle).description }}
            </p>
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <ExportButton v-if="access.canExport.value" :context="exportContext" />
            <AppButton
              v-if="access.canManageSupport.value"
              size="sm"
              color="neutral"
              icon="i-lucide-send"
              @click="messageOpen = true"
            >
              Message
            </AppButton>
            <AppButton
              v-if="access.canUpdate.value"
              size="sm"
              color="neutral"
              icon="i-lucide-pencil"
              @click="editOpen = true"
            >
              Edit
            </AppButton>
            <AppButton
              v-if="primaryAction"
              size="sm"
              :color="ACTION_META[primaryAction].tone"
              :icon="ACTION_META[primaryAction].icon"
              @click="openAction(primaryAction)"
            >
              {{ ACTION_META[primaryAction].label }}
            </AppButton>
            <TableRowActions
              v-if="menuActions.length"
              :actions="menuActions"
              aria-label="More actions"
            />
          </div>
        </div>
      </header>

      <div class="flex gap-1 overflow-x-auto border-b border-slate-200 dark:border-slate-800" role="tablist">
        <button
          v-for="t in TABS"
          :key="t.key"
          type="button"
          role="tab"
          :aria-selected="tab === t.key"
          class="-mb-px inline-flex shrink-0 items-center gap-2 border-b-2 px-4 py-2 text-sm font-semibold transition"
          :class="tab === t.key
            ? 'border-primary-500 text-primary-600 dark:text-primary-400'
            : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'"
          @click="setTab(t.key)"
        >
          <AppLucideIcon :name="t.icon" class="size-4" />
          {{ t.label }}
          <span
            v-if="t.key === 'support' && overview.open_issues"
            class="rounded-full bg-amber-100 px-1.5 text-[11px] font-bold text-amber-700"
          >{{ overview.open_issues }}</span>
        </button>
      </div>

      <PlatformOrganiserOverviewTab
        v-if="tab === 'overview'"
        :overview="overview"
        @action="openAction"
        @restrictions="restrictionsOpen = true"
        @resend="resendInvitation"
      />
      <PlatformOrganiserUsersTab
        v-else-if="tab === 'users'"
        :key="`users-${refreshKey}`"
        :organization-id="id"
        :lifecycle="overview.lifecycle"
        @changed="onChanged"
      />
      <PlatformOrganiserEventsTab v-else-if="tab === 'events'" :key="`events-${refreshKey}`" :organization-id="id" />
      <PlatformOrganiserBillingTab
        v-else-if="tab === 'billing'"
        :key="`billing-${refreshKey}`"
        :organization-id="id"
        @changed="onChanged"
      />
      <PlatformOrganiserActivityTab v-else-if="tab === 'activity'" :key="`activity-${refreshKey}`" :organization-id="id" />
      <PlatformOrganiserSupportTab
        v-else-if="tab === 'support'"
        :key="`support-${refreshKey}`"
        :organization-id="id"
        :organization-name="overview.profile.organization_name"
        @changed="onChanged"
      />

      <PlatformOrganiserActionDialog
        v-model="actionOpen"
        :action="actionKey"
        :organization-id="id"
        :organization-name="overview.profile.organization_name"
        @done="onActionDone"
      />
      <PlatformOrganiserFormModal
        v-model="editOpen"
        mode="edit"
        :profile="overview.profile"
        @saved="() => { refreshKey += 1; load(true) }"
      />
      <PlatformOrganiserRestrictionsModal
        v-model="restrictionsOpen"
        :organization-id="id"
        :restrictions="overview.account.restrictions"
        @saved="() => { refreshKey += 1; load(true) }"
      />
      <PlatformOrganiserMessageModal
        v-model="messageOpen"
        mode="message"
        :organization-id="id"
        :organization-name="overview.profile.organization_name"
        @sent="refreshKey += 1"
      />
    </template>
  </div>
</template>
