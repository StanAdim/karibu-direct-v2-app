<script setup lang="ts">
import { format, formatDistanceToNow } from 'date-fns'
import { resolveBackendMediaUrl } from '~/utils/mediaUrl'

definePageMeta({
  layout: 'admin',
  middleware: 'admin'
})

const route = useRoute()
const router = useRouter()
const store = useOrganizerApplicationStore()
const notifications = useNotifications()
const config = useRuntimeConfig()

function mediaHref(path: string | null | undefined): string | undefined {
  return resolveBackendMediaUrl(path, String(config.public.apiBase ?? ''))
}

const profileId = computed(() => String(route.params.id || ''))

const reviewOpen = ref(false)
const applicantName = ref('—')
const reviewerName = ref('—')
const syncLoading = ref(false)

const detail = computed(() => store.adminDetail)
const loading = computed(() => store.adminDetailLoading)
const profile = computed(() => detail.value?.profile ?? null)

const canReview = computed(() => profile.value != null && profile.value.status !== 'APPROVED')

const addressLine = computed(() => {
  const p = profile.value
  if (!p) return '—'
  return [p.address, p.ward, p.district, p.region, p.country].filter(Boolean).join(', ') || '—'
})

const documents = computed(() => {
  const p = profile.value
  if (!p) return []
  return [
    { key: 'logo', label: 'Logo', url: p.logo_url, image: true },
    { key: 'banner', label: 'Banner', url: p.banner_url, image: true },
    { key: 'certificate', label: 'Certificate', url: p.certificate_url, image: false },
    { key: 'license', label: 'Business license', url: p.business_license_url, image: false },
    { key: 'verification', label: 'Verification', url: p.verification_document_url, image: false }
  ] as const
})

const documentsReadyCount = computed(() => documents.value.filter(d => Boolean(d.url)).length)

const latestReviewNote = computed(() => {
  const p = profile.value
  if (p?.rejection_reason) return p.rejection_reason
  const logs = detail.value?.logs || []
  const reviewLog = [...logs]
    .reverse()
    .find(log =>
      log.action === 'REVIEW_REJECTED'
      || log.action === 'REVIEW_REQUEST_CHANGES'
      || (Boolean(log.comment) && log.action?.startsWith('REVIEW_'))
    )
  return reviewLog?.comment || null
})

function formatWhen(iso: string | null | undefined) {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return format(d, 'MMM d, yyyy · h:mm a')
}

function formatRelative(iso: string | null | undefined) {
  if (!iso) return '—'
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

async function hydrate(): Promise<void> {
  const id = profileId.value
  if (!id) return
  syncLoading.value = true
  try {
    await store.fetchAdminDetail(id)
    const p = store.adminDetail?.profile
    if (p?.user_id) {
      applicantName.value = await store.resolveUserDisplayName(p.user_id)
    }
    else {
      applicantName.value = '—'
    }
    if (p?.reviewed_by) {
      reviewerName.value = await store.resolveUserDisplayName(p.reviewed_by)
    }
    else {
      reviewerName.value = '—'
    }
  }
  finally {
    syncLoading.value = false
  }
}

watch(profileId, () => {
  void hydrate()
}, { immediate: true })

watch(
  () => [route.query.review, profile.value?.status, loading.value] as const,
  ([reviewFlag, status, isLoading]) => {
    if (isLoading) return
    if (String(reviewFlag || '') !== '1') return
    if (!status || status === 'APPROVED') return
    reviewOpen.value = true
  },
  { immediate: true }
)

onBeforeUnmount(() => {
  store.clearAdminDetail()
})

async function onReviewSubmit(payload: { action: 'APPROVE' | 'REJECT' | 'REQUEST_CHANGES'; comment: string }): Promise<void> {
  try {
    await store.submitAdminReview(profileId.value, {
      action: payload.action,
      comment: payload.comment || null
    })
    notifications.success({ title: 'Review saved', description: 'The application has been updated.' })
    reviewOpen.value = false
    if (route.query.review) {
      const nextQuery = { ...route.query }
      delete nextQuery.review
      void router.replace({ query: nextQuery })
    }
    await hydrate()
  }
  catch {
    /* toast via api */
  }
}
</script>

<template>
  <div class="mx-auto max-w-5xl space-y-4 pb-8">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <AppButton
        color="neutral"
        size="sm"
        type="button"
        icon="i-lucide-arrow-left"
        @click="router.push('/admin/organizer-applications')"
      >
        Back to list
      </AppButton>
      <div class="flex flex-wrap gap-2">
        <AppButton
          color="neutral"
          size="sm"
          type="button"
          icon="i-lucide-refresh-cw"
          :loading="syncLoading"
          @click="hydrate()"
        >
          Refresh
        </AppButton>
        <AppButton
          v-if="canReview"
          size="sm"
          type="button"
          icon="i-lucide-clipboard-check"
          @click="reviewOpen = true"
        >
          Review
        </AppButton>
      </div>
    </div>

    <div
      v-if="loading && !detail"
      class="flex justify-center rounded-2xl border border-slate-200 bg-white p-12 dark:border-slate-800 dark:bg-slate-900"
    >
      <span class="size-10 animate-spin rounded-full border-2 border-primary-500 border-t-transparent" />
    </div>

    <template v-else-if="detail && profile">
      <div class="sticky top-0 z-10 -mx-1 rounded-2xl border border-slate-200/80 bg-white/95 p-4 shadow-sm backdrop-blur dark:border-slate-800 dark:bg-slate-900/95 sm:p-5">
        <div class="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div class="min-w-0">
            <div class="flex flex-wrap items-center gap-2">
              <h1 class="text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
                {{ profile.organization_name }}
              </h1>
              <OrganizationStatusBadge :status="profile.status" />
            </div>
            <p class="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Applicant {{ applicantName }}
              · Submitted {{ formatRelative(profile.created_at) }}
            </p>
            <p class="mt-1 text-xs text-slate-500">
              {{ formatWhen(profile.created_at) }}
              <span v-if="profile.reviewed_at">
                · Last reviewed {{ formatRelative(profile.reviewed_at) }}
              </span>
            </p>
          </div>
          <div class="flex flex-wrap gap-2">
            <AppButton
              v-if="canReview"
              type="button"
              icon="i-lucide-clipboard-check"
              @click="reviewOpen = true"
            >
              Review application
            </AppButton>
            <AppButton
              color="neutral"
              type="button"
              icon="i-lucide-user"
              :to="`/admin/users/${profile.user_id}`"
            >
              Open applicant
            </AppButton>
            <AppButton
              color="neutral"
              type="button"
              icon="i-lucide-mail"
              @click="copyText(profile.email, 'Email')"
            >
              Copy email
            </AppButton>
          </div>
        </div>
      </div>

      <div
        v-if="latestReviewNote && profile.status !== 'APPROVED'"
        class="rounded-2xl border px-4 py-3 text-sm"
        :class="profile.status === 'REJECTED'
          ? 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-200'
          : 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-100'"
      >
        <p class="text-[11px] font-bold uppercase tracking-wide">
          {{ profile.status === 'REJECTED' ? 'Rejection reason' : 'Review note' }}
        </p>
        <p class="mt-1">
          {{ latestReviewNote }}
        </p>
      </div>

      <OrganizationProfileCard
        :profile="profile"
        dense
      />

      <div class="grid gap-4 lg:grid-cols-2">
        <div class="space-y-2 rounded-2xl border border-slate-200 bg-white p-4 text-sm dark:border-slate-800 dark:bg-slate-900 sm:p-5">
          <div class="flex items-center justify-between gap-2">
            <h3 class="font-bold text-slate-900 dark:text-white">
              Applicant
            </h3>
            <AppButton
              color="neutral"
              size="sm"
              type="button"
              icon="i-lucide-user"
              :to="`/admin/users/${profile.user_id}`"
            >
              Profile
            </AppButton>
          </div>
          <p class="font-semibold text-slate-800 dark:text-slate-200">
            {{ applicantName }}
          </p>
          <p class="text-slate-600 dark:text-slate-400">
            {{ profile.email }}
          </p>
          <p class="font-mono text-xs text-slate-500">
            {{ profile.user_id }}
          </p>
          <div class="flex flex-wrap gap-2 pt-1">
            <AppButton
              color="neutral"
              size="sm"
              type="button"
              icon="i-lucide-copy"
              @click="copyText(profile.user_id, 'User ID')"
            >
              Copy user ID
            </AppButton>
          </div>
        </div>

        <div class="space-y-2 rounded-2xl border border-slate-200 bg-white p-4 text-sm dark:border-slate-800 dark:bg-slate-900 sm:p-5">
          <h3 class="font-bold text-slate-900 dark:text-white">
            Review
          </h3>
          <p class="text-slate-600 dark:text-slate-400">
            Reviewed by: {{ profile.reviewed_by ? reviewerName : '—' }}
          </p>
          <p
            v-if="profile.reviewed_at"
            class="text-slate-500"
          >
            {{ formatWhen(profile.reviewed_at) }}
            · {{ formatRelative(profile.reviewed_at) }}
          </p>
          <p class="text-xs text-slate-500">
            Documents ready: {{ documentsReadyCount }}/{{ documents.length }}
          </p>
        </div>
      </div>

      <div class="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-5">
        <h3 class="mb-3 font-bold text-slate-900 dark:text-white">
          Organization details
        </h3>
        <dl class="grid gap-3 text-sm sm:grid-cols-2">
          <div>
            <dt class="text-slate-500">
              Contact email
            </dt>
            <dd class="font-medium text-slate-900 dark:text-white">
              {{ profile.email }}
            </dd>
          </div>
          <div>
            <dt class="text-slate-500">
              Phone
            </dt>
            <dd class="font-medium text-slate-900 dark:text-white">
              {{ profile.phone_number || '—' }}
            </dd>
          </div>
          <div>
            <dt class="text-slate-500">
              Registration #
            </dt>
            <dd class="font-mono text-xs font-medium text-slate-900 sm:text-sm dark:text-white">
              {{ profile.registration_number || '—' }}
            </dd>
          </div>
          <div>
            <dt class="text-slate-500">
              Tax #
            </dt>
            <dd class="font-mono text-xs font-medium text-slate-900 sm:text-sm dark:text-white">
              {{ profile.tax_number || '—' }}
            </dd>
          </div>
          <div class="sm:col-span-2">
            <dt class="text-slate-500">
              Website
            </dt>
            <dd class="break-all font-medium text-slate-900 dark:text-white">
              <a
                v-if="safeHttpUrl(profile.website)"
                :href="safeHttpUrl(profile.website)!"
                class="text-primary-600 dark:text-primary-400"
                target="_blank"
                rel="noopener noreferrer"
              >{{ profile.website }}</a>
              <span v-else>—</span>
            </dd>
          </div>
          <div class="sm:col-span-2">
            <dt class="text-slate-500">
              Address
            </dt>
            <dd class="font-medium text-slate-900 dark:text-white">
              {{ addressLine }}
            </dd>
          </div>
        </dl>
      </div>

      <div class="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-5">
        <div class="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 class="font-bold text-slate-900 dark:text-white">
            Documents
          </h3>
          <p class="text-xs font-semibold text-slate-500">
            {{ documentsReadyCount }}/{{ documents.length }} uploaded
          </p>
        </div>
        <ul class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <li
            v-for="doc in documents"
            :key="doc.key"
            class="overflow-hidden rounded-xl border border-slate-100 dark:border-slate-800"
          >
            <div
              v-if="doc.image && doc.url && mediaHref(doc.url)"
              class="aspect-[16/10] bg-slate-50 dark:bg-slate-800/60"
            >
              <img
                :src="mediaHref(doc.url)"
                :alt="doc.label"
                class="size-full object-cover"
              >
            </div>
            <div class="space-y-2 p-3">
              <p class="text-xs font-bold uppercase tracking-wide text-slate-500">
                {{ doc.label }}
              </p>
              <div
                v-if="doc.url && mediaHref(doc.url)"
                class="flex flex-wrap gap-2"
              >
                <a
                  :href="mediaHref(doc.url)"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="text-sm font-semibold text-primary-600 dark:text-primary-400"
                >Open</a>
                <button
                  type="button"
                  class="text-sm font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                  @click="copyText(mediaHref(doc.url) || doc.url!, 'Document URL')"
                >
                  Copy URL
                </button>
              </div>
              <p
                v-else
                class="text-sm text-slate-400"
              >
                Not uploaded
              </p>
            </div>
          </li>
        </ul>
      </div>

      <ApplicationTimeline :logs="detail.logs" />
    </template>

    <div
      v-else
      class="rounded-2xl border border-dashed border-slate-200 px-6 py-16 text-center dark:border-slate-800"
    >
      <EmptyState
        icon="i-lucide-building-2"
        title="Application not found"
        description="It may have been removed, or the link is invalid."
      >
        <template #actions>
          <AppButton
            color="neutral"
            icon="i-lucide-arrow-left"
            @click="router.push('/admin/organizer-applications')"
          >
            Back to list
          </AppButton>
        </template>
      </EmptyState>
    </div>

    <ReviewActionModal
      v-model="reviewOpen"
      :loading="store.reviewSubmitting"
      :organization-name="profile?.organization_name"
      @submit="onReviewSubmit"
    />
  </div>
</template>
