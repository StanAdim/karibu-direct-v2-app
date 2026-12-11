<script setup lang="ts">
import { useDebounceFn } from '@vueuse/core'
import { format, formatDistanceToNow } from 'date-fns'
import type { ExportLaunchContext } from '~/types'
import type { OrganizationProfile } from '~/types/organizer'
import { resolveBackendMediaUrl } from '~/utils/mediaUrl'

definePageMeta({
  layout: 'admin',
  middleware: 'admin'
})

const store = useOrganizerApplicationStore()
const adminStore = useAdminStore()
const router = useRouter()
const notifications = useNotifications()
const config = useRuntimeConfig()
const adminHeaderSearch = useState<string>('adminHeaderSearch', () => '')

const statusTab = ref('')
const page = ref(1)
const pageSize = ref(15)
const syncLoading = ref(false)
const selected = ref<OrganizationProfile | null>(null)
const reviewTarget = ref<OrganizationProfile | null>(null)
const reviewOpen = ref(false)

const applicantByUserId = ref<Record<string, string>>({})
const reviewerByUserId = ref<Record<string, string>>({})

const statusTabs = [
  { label: 'All', value: '' },
  { label: 'Pending', value: 'PENDING' },
  { label: 'Under review', value: 'UNDER_REVIEW' },
  { label: 'Approved', value: 'APPROVED' },
  { label: 'Rejected', value: 'REJECTED' }
] as const

const sizeOptions = [
  { value: '15', label: '15 / page' },
  { value: '25', label: '25 / page' },
  { value: '50', label: '50 / page' },
  { value: '100', label: '100 / page' }
]

const sizeModel = computed({
  get: () => String(pageSize.value),
  set: (value: string | null) => {
    const next = Number(value)
    pageSize.value = Number.isFinite(next) && next > 0 ? next : 15
  }
})

const rows = computed(() => store.adminItems)
const pagination = computed(() => store.adminPagination)
const loading = computed(() => store.adminLoading)
const counts = computed(() => store.adminStatusCounts)
const needsDecisionCount = computed(() => counts.value.pending + counts.value.under_review)

const activeStatusLabel = computed(() =>
  statusTabs.find(tab => tab.value === statusTab.value)?.label || 'All'
)

const hasActiveFilters = computed(() =>
  Boolean(statusTab.value || adminHeaderSearch.value.trim())
)

const lastPage = computed(() =>
  Math.max(1, pagination.value?.total_pages ?? 1)
)

const exportContext = computed<ExportLaunchContext>(() => ({
  dataset: 'organizations',
  relatedDatasets: ['organizer_applications', 'team_members', 'tenant_agreements', 'organiser_activity'],
  title: 'Export organisations',
  name: `Organisations ${new Date().toISOString().slice(0, 10)}`,
  search: adminHeaderSearch.value.trim() || null,
  filters: { status: statusTab.value ? [statusTab.value] : undefined }
}))

const previewOpen = computed({
  get: () => selected.value != null,
  set: (open: boolean) => {
    if (!open) selected.value = null
  }
})

const previewApplicantName = computed(() => {
  const row = selected.value
  if (!row) return '—'
  return applicantByUserId.value[row.user_id] || '…'
})

const previewReviewerName = computed(() => {
  const row = selected.value
  if (!row?.reviewed_by) return '—'
  return reviewerByUserId.value[row.reviewed_by] || '…'
})

const documentChecklist = computed(() => {
  const row = selected.value
  if (!row) return []
  return [
    { key: 'logo', label: 'Logo', url: row.logo_url },
    { key: 'banner', label: 'Banner', url: row.banner_url },
    { key: 'certificate', label: 'Certificate', url: row.certificate_url },
    { key: 'license', label: 'License', url: row.business_license_url },
    { key: 'verification', label: 'Verification', url: row.verification_document_url }
  ]
})

const documentsReadyCount = computed(() =>
  documentChecklist.value.filter(item => Boolean(item.url)).length
)

function mediaHref(path: string | null | undefined): string | undefined {
  return resolveBackendMediaUrl(path, String(config.public.apiBase ?? ''))
}

function filterByStatus(next: string) {
  statusTab.value = statusTab.value === next ? '' : next
}

function filterNeedsDecision() {
  if (counts.value.pending > 0) {
    statusTab.value = 'PENDING'
    return
  }
  if (counts.value.under_review > 0) {
    statusTab.value = 'UNDER_REVIEW'
    return
  }
  statusTab.value = 'PENDING'
}

function clearFilters() {
  statusTab.value = ''
  adminHeaderSearch.value = ''
  page.value = 1
}

function formatWhen(iso: string) {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return format(d, 'MMM d, yyyy · h:mm a')
}

function formatRelative(iso: string) {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return formatDistanceToNow(d, { addSuffix: true })
}

function copyText(value: string, label: string) {
  if (!value || value === '—') {
    notifications.info(`No ${label.toLowerCase()} to copy`)
    return
  }
  void navigator.clipboard.writeText(value).then(
    () => notifications.success(`${label} copied`),
    () => notifications.error(`Could not copy ${label.toLowerCase()}`)
  )
}

function openPreview(row: OrganizationProfile) {
  selected.value = row
}

function openFull(row: OrganizationProfile) {
  void router.push(`/admin/organizer-applications/${row.id}`)
}

function openApplicant(row: OrganizationProfile) {
  void router.push(`/admin/users/${row.user_id}`)
}

function openReview(row: OrganizationProfile) {
  if (row.status === 'APPROVED') {
    notifications.info('This application is already approved')
    return
  }
  reviewTarget.value = row
  reviewOpen.value = true
}

function openReviewFromPreview() {
  if (!selected.value) return
  openReview(selected.value)
}

async function hydrateNames(list: OrganizationProfile[]) {
  const applicantIds = list.map(r => r.user_id)
  const reviewerIds = list.map(r => r.reviewed_by).filter((x): x is string => Boolean(x))
  const names = await store.resolveUserDisplayNames([...applicantIds, ...reviewerIds])
  const applicants: Record<string, string> = { ...applicantByUserId.value }
  const reviewers: Record<string, string> = { ...reviewerByUserId.value }
  for (const id of applicantIds) {
    applicants[id] = names[id] || id.slice(0, 8)
  }
  for (const id of reviewerIds) {
    reviewers[id] = names[id] || id.slice(0, 8)
  }
  applicantByUserId.value = applicants
  reviewerByUserId.value = reviewers
}

async function load(opts?: { silent?: boolean }) {
  if (!opts?.silent) syncLoading.value = true
  try {
    await Promise.all([
      store.fetchAdminList({
        page: page.value,
        size: pageSize.value,
        status: statusTab.value || undefined,
        search: adminHeaderSearch.value || undefined
      }),
      store.fetchAdminStatusCounts({
        search: adminHeaderSearch.value || undefined
      })
    ])
    await hydrateNames(store.adminItems)
  }
  catch {
    /* toast via api; store.adminError set */
  }
  finally {
    syncLoading.value = false
  }
}

async function onReviewSubmit(payload: { action: 'APPROVE' | 'REJECT' | 'REQUEST_CHANGES'; comment: string }) {
  const target = reviewTarget.value
  if (!target) return
  try {
    await store.submitAdminReview(target.id, {
      action: payload.action,
      comment: payload.comment || null
    })
    notifications.success({ title: 'Review saved', description: 'The application has been updated.' })
    reviewOpen.value = false
    reviewTarget.value = null
    if (selected.value?.id === target.id) {
      selected.value = store.adminItems.find(r => r.id === target.id) || selected.value
    }
    await load({ silent: true })
    void adminStore.fetchOverview()
  }
  catch {
    /* toast via api */
  }
}

watch([statusTab, pageSize], () => {
  page.value = 1
  void load()
})

watch(page, () => {
  void load()
})

watch(adminHeaderSearch, useDebounceFn(() => {
  page.value = 1
  void load()
}, 350))

onMounted(() => {
  void load()
  void adminStore.fetchOverview()
})
</script>

<template>
  <div class="space-y-4 pb-6">
    <div class="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
      <div>
        <h1 class="text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
          Organizer applications
        </h1>
        <p class="mt-1 max-w-2xl text-sm font-medium text-slate-500 dark:text-slate-400">
          Review organization onboarding requests. Search by name, email, or registration number — preview a row or open the full review.
        </p>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <AppButton
          v-if="hasActiveFilters"
          color="neutral"
          type="button"
          icon="i-lucide-filter-x"
          @click="clearFilters"
        >
          Clear filters
        </AppButton>
        <AppButton
          color="neutral"
          type="button"
          icon="i-lucide-refresh-cw"
          :loading="syncLoading"
          @click="load()"
        >
          Refresh
        </AppButton>
        <ExportButton :context="exportContext" />
      </div>
    </div>

    <div
      v-if="store.adminError"
      class="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-200"
    >
      <div class="flex flex-wrap items-center justify-between gap-3">
        <p>{{ store.adminError }}</p>
        <AppButton
          color="neutral"
          size="sm"
          type="button"
          icon="i-lucide-refresh-cw"
          @click="load()"
        >
          Retry
        </AppButton>
      </div>
    </div>

    <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <AdminStatCard
        label="Needs decision"
        :value="needsDecisionCount"
        :loading="loading && !rows.length"
        icon="i-lucide-inbox"
        icon-wrap="bg-amber-100 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400"
        hint="Pending + under review"
        hint-icon="i-lucide-hourglass"
        clickable
        @click="filterNeedsDecision"
      />
      <AdminStatCard
        label="Under review"
        :value="counts.under_review"
        :loading="loading && !rows.length"
        icon="i-lucide-search"
        icon-wrap="bg-sky-100 text-sky-600 dark:bg-sky-950/50 dark:text-sky-400"
        hint="Actively being assessed"
        hint-icon="i-lucide-eye"
        clickable
        @click="filterByStatus('UNDER_REVIEW')"
      />
      <AdminStatCard
        label="Approved"
        :value="counts.approved"
        :loading="loading && !rows.length"
        icon="i-lucide-check-circle"
        icon-wrap="bg-emerald-100 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400"
        hint="Live organizers"
        hint-icon="i-lucide-badge-check"
        clickable
        @click="filterByStatus('APPROVED')"
      />
      <AdminStatCard
        label="In this view"
        :value="pagination?.total ?? 0"
        :loading="loading && !rows.length"
        icon="i-lucide-building-2"
        :hint="statusTab ? `${activeStatusLabel} filter` : 'All statuses'"
        hint-icon="i-lucide-filter"
        clickable
        @click="statusTab = ''"
      />
    </div>

    <div class="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-5">
      <div class="flex flex-col gap-3 xl:flex-row xl:items-end xl:justify-between">
        <div class="flex flex-wrap gap-2">
          <button
            v-for="tab in statusTabs"
            :key="tab.value || 'all'"
            type="button"
            class="rounded-full border px-3.5 py-1.5 text-sm font-semibold transition-colors"
            :class="statusTab === tab.value
              ? 'border-primary-500 bg-primary-500 text-white shadow-md'
              : 'border-slate-200 bg-white text-slate-700 hover:border-primary-400/50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200'"
            @click="statusTab = tab.value"
          >
            {{ tab.label }}
            <span
              v-if="tab.value === ''"
              class="ml-1 opacity-80"
            >{{ counts.total.toLocaleString() }}</span>
            <span
              v-else-if="tab.value === 'PENDING'"
              class="ml-1 opacity-80"
            >{{ counts.pending.toLocaleString() }}</span>
            <span
              v-else-if="tab.value === 'UNDER_REVIEW'"
              class="ml-1 opacity-80"
            >{{ counts.under_review.toLocaleString() }}</span>
            <span
              v-else-if="tab.value === 'APPROVED'"
              class="ml-1 opacity-80"
            >{{ counts.approved.toLocaleString() }}</span>
            <span
              v-else-if="tab.value === 'REJECTED'"
              class="ml-1 opacity-80"
            >{{ counts.rejected.toLocaleString() }}</span>
          </button>
        </div>
        <div class="flex flex-wrap items-end gap-3">
          <p class="pb-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
            {{ needsDecisionCount.toLocaleString() }} awaiting a decision
            <span v-if="counts.rejected">
              · {{ counts.rejected.toLocaleString() }} rejected
            </span>
          </p>
          <div class="min-w-[9rem]">
            <AppSingleSelect
              v-model="sizeModel"
              label="Rows"
              size="sm"
              placeholder="15 / page"
              :options="sizeOptions"
              :show-selected-chip="false"
            />
          </div>
        </div>
      </div>
      <p
        v-if="adminHeaderSearch.trim()"
        class="mt-3 text-xs font-medium text-amber-700 dark:text-amber-300"
      >
        Searching for “{{ adminHeaderSearch.trim() }}” across organization names, emails, and registration numbers.
      </p>
    </div>

    <OrganizerApplicationTable
      :rows="rows"
      :loading="loading"
      :has-active-filters="hasActiveFilters"
      :applicant-by-user-id="applicantByUserId"
      :reviewer-by-user-id="reviewerByUserId"
      @preview="openPreview"
      @row-click="openFull"
      @review="openReview"
      @open-applicant="openApplicant"
      @copy="copyText($event.value, $event.label)"
      @clear-filters="clearFilters"
    />

    <AdminPagination
      :page="page"
      :last-page="lastPage"
      :from="pagination?.total ? (page - 1) * pageSize + 1 : 0"
      :to="Math.min(page * pageSize, pagination?.total ?? 0)"
      :total="pagination?.total ?? 0"
      noun="applications"
      @page-change="page = $event"
    />

    <AppModal
      v-model="previewOpen"
      max-width="2xl"
      align="top"
    >
      <div
        v-if="selected"
        class="space-y-5 pr-6"
      >
        <div class="flex items-start gap-3">
          <div class="min-w-0 flex-1">
            <div class="flex flex-wrap items-center gap-2">
              <h2 class="text-xl font-bold text-slate-900 dark:text-white">
                {{ selected.organization_name }}
              </h2>
              <OrganizationStatusBadge :status="selected.status" />
            </div>
            <p class="mt-1 text-sm text-slate-600 dark:text-slate-300">
              {{ selected.organization_type }}
              · Applicant {{ previewApplicantName }}
            </p>
            <p class="mt-1 text-xs text-slate-500">
              Submitted {{ formatWhen(selected.created_at) }}
              · {{ formatRelative(selected.created_at) }}
            </p>
          </div>
        </div>

        <div
          v-if="selected.rejection_reason"
          class="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm text-rose-800 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-200"
        >
          <p class="text-[11px] font-bold uppercase tracking-wide">
            Latest review note
          </p>
          <p class="mt-1">
            {{ selected.rejection_reason }}
          </p>
        </div>

        <dl class="grid gap-3 sm:grid-cols-2">
          <div class="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
            <dt class="text-[11px] font-bold uppercase tracking-wide text-slate-500">
              Contact email
            </dt>
            <dd class="mt-1 break-all text-sm font-semibold text-slate-800 dark:text-slate-200">
              {{ selected.email }}
            </dd>
          </div>
          <div class="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
            <dt class="text-[11px] font-bold uppercase tracking-wide text-slate-500">
              Phone
            </dt>
            <dd class="mt-1 text-sm font-semibold text-slate-800 dark:text-slate-200">
              {{ selected.phone_number || '—' }}
            </dd>
          </div>
          <div class="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
            <dt class="text-[11px] font-bold uppercase tracking-wide text-slate-500">
              Registration #
            </dt>
            <dd class="mt-1 font-mono text-xs font-semibold text-slate-800 dark:text-slate-200">
              {{ selected.registration_number || '—' }}
            </dd>
          </div>
          <div class="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
            <dt class="text-[11px] font-bold uppercase tracking-wide text-slate-500">
              Reviewed by
            </dt>
            <dd class="mt-1 text-sm font-semibold text-slate-800 dark:text-slate-200">
              {{ previewReviewerName }}
            </dd>
          </div>
          <div class="rounded-xl bg-slate-50 p-3 sm:col-span-2 dark:bg-slate-800/60">
            <dt class="text-[11px] font-bold uppercase tracking-wide text-slate-500">
              Documents
            </dt>
            <dd class="mt-2 flex flex-wrap gap-2">
              <a
                v-for="doc in documentChecklist"
                :key="doc.key"
                :href="doc.url ? mediaHref(doc.url) : undefined"
                :class="doc.url
                  ? 'rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700 hover:underline dark:bg-emerald-950/40 dark:text-emerald-300'
                  : 'rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-400 dark:bg-slate-800 dark:text-slate-500'"
                :target="doc.url ? '_blank' : undefined"
                :rel="doc.url ? 'noopener noreferrer' : undefined"
                @click.stop
              >
                {{ doc.label }}{{ doc.url ? '' : ' · missing' }}
              </a>
              <span class="self-center text-[11px] font-semibold text-slate-500">
                {{ documentsReadyCount }}/{{ documentChecklist.length }} ready
              </span>
            </dd>
          </div>
        </dl>

        <div class="flex flex-wrap gap-2">
          <AppButton
            icon="i-lucide-eye"
            @click="openFull(selected)"
          >
            Open full review
          </AppButton>
          <AppButton
            v-if="selected.status !== 'APPROVED'"
            color="neutral"
            icon="i-lucide-clipboard-check"
            @click="openReviewFromPreview"
          >
            Review now
          </AppButton>
          <AppButton
            color="neutral"
            icon="i-lucide-user"
            @click="openApplicant(selected)"
          >
            Open applicant
          </AppButton>
          <AppButton
            color="neutral"
            icon="i-lucide-mail"
            @click="copyText(selected.email, 'Email')"
          >
            Copy email
          </AppButton>
          <AppButton
            color="neutral"
            icon="i-lucide-hash"
            @click="copyText(selected.id, 'Organization ID')"
          >
            Copy ID
          </AppButton>
        </div>
      </div>
    </AppModal>

    <ReviewActionModal
      v-model="reviewOpen"
      :loading="store.reviewSubmitting"
      :organization-name="reviewTarget?.organization_name"
      @submit="onReviewSubmit"
    />
  </div>
</template>
