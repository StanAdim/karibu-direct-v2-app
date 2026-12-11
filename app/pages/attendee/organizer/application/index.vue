<script setup lang="ts">
import { storeToRefs } from 'pinia'
import type { ApplicationStatus, OrganizationProfile, OrganizerApplicationLogEntry } from '~/types/organizer'

definePageMeta({
  layout: 'attendee',
  middleware: ['attendee', 'organizer-application-attendee']
})

const organizerApplicationStore = useOrganizerApplicationStore()
const { application, applicationLogs, loadingMine } = storeToRefs(organizerApplicationStore)
const { startApplicationStatusPolling, stopPolling, shouldPollStatus, isPolling } = useOrganizerApplication()
const notifications = useNotifications()
const authStore = useAuthStore()
const verificationStore = useVerificationStore()

const REVIEW_LOG_ACTIONS = new Set([
  'REVIEW_APPROVED',
  'REVIEW_REJECTED',
  'REVIEW_REQUEST_CHANGES'
])

const refreshing = ref(false)
const loadError = ref(false)

function reviewerNoteFromApi(
  app: OrganizationProfile,
  logs: OrganizerApplicationLogEntry[]
): string | null {
  if (app.status === 'REJECTED' && app.rejection_reason?.trim()) {
    return app.rejection_reason.trim()
  }
  for (let i = logs.length - 1; i >= 0; i--) {
    const log = logs[i]
    if (REVIEW_LOG_ACTIONS.has(String(log.action)) && log.comment?.trim()) {
      return log.comment!.trim()
    }
  }
  return null
}

function formatWhen(iso: string): string {
  try {
    return new Date(iso).toLocaleString(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short'
    })
  }
  catch {
    return iso
  }
}

const loading = computed(() => loadingMine.value && !organizerApplicationStore.mineLoaded)

const canEdit = computed(() => {
  const s = application.value?.status
  return s === 'PENDING' || s === 'UNDER_REVIEW' || s === 'REJECTED'
})

const statusCopy = computed(() => {
  const s = application.value?.status
  const map: Record<ApplicationStatus, { title: string, body: string, tone: string }> = {
    PENDING: {
      title: 'Waiting for review',
      body: 'Your application is in the queue. We will email you when a reviewer starts work. You can still update details or documents.',
      tone: 'border-amber-200 dark:border-amber-900/50 bg-amber-50/80 dark:bg-amber-950/20'
    },
    UNDER_REVIEW: {
      title: 'Under review',
      body: 'A reviewer is looking at your organization. If they ask for changes, update your application and resubmit.',
      tone: 'border-blue-200 dark:border-blue-900/40 bg-blue-50/70 dark:bg-blue-950/20'
    },
    APPROVED: {
      title: 'Approved',
      body: 'Your organizer workspace is ready. Open the dashboard to create events and manage your team.',
      tone: 'border-emerald-200 dark:border-emerald-900/40 bg-emerald-50/70 dark:bg-emerald-950/20'
    },
    REJECTED: {
      title: 'Needs changes to continue',
      body: 'This application was not approved. Read the reviewer note, update your profile or documents, then resubmit.',
      tone: 'border-red-200 dark:border-red-900/50 bg-red-50/80 dark:bg-red-950/20'
    }
  }
  return s ? map[s] : null
})

const statusLabel = computed(() => statusCopy.value?.body ?? '')

const adminReviewerNote = computed(() => {
  const app = application.value
  if (!app) return null
  return reviewerNoteFromApi(app, applicationLogs.value)
})

const journeySteps = computed(() => {
  const s = application.value?.status
  const decided = s === 'APPROVED' || s === 'REJECTED'
  return [
    {
      id: 'submit',
      label: 'Submitted',
      done: true,
      active: false
    },
    {
      id: 'review',
      label: s === 'PENDING' ? 'Queued' : 'In review',
      done: decided,
      active: s === 'PENDING' || s === 'UNDER_REVIEW'
    },
    {
      id: 'decision',
      label: s === 'REJECTED' ? 'Not approved' : 'Approved',
      done: decided,
      active: decided,
      failed: s === 'REJECTED'
    }
  ]
})

const completenessItems = computed(() => {
  const app = application.value
  if (!app) return []
  return [
    {
      id: 'org',
      label: 'Organization details',
      ok: Boolean(app.organization_name && app.registration_number && app.description)
    },
    {
      id: 'contact',
      label: 'Contact details',
      ok: Boolean(app.email && app.phone_number)
    },
    {
      id: 'location',
      label: 'Location',
      ok: Boolean(app.country && (app.region || app.address))
    },
    {
      id: 'logo',
      label: 'Logo uploaded',
      ok: Boolean(app.logo_url)
    },
    {
      id: 'docs',
      label: 'Supporting document',
      ok: Boolean(
        app.verification_document_url
        || app.certificate_url
        || app.business_license_url
      )
    }
  ]
})

const completenessScore = computed(() => {
  const items = completenessItems.value
  if (!items.length) return 0
  return Math.round((items.filter(i => i.ok).length / items.length) * 100)
})

const primaryAction = computed(() => {
  const s = application.value?.status
  if (s === 'APPROVED') {
    return { to: '/organizer/dashboard', label: 'Open organizer dashboard', color: 'success' as const, icon: 'i-lucide-layout-dashboard' }
  }
  if (s === 'REJECTED') {
    return { to: '/attendee/organizer/application/edit', label: 'Fix & resubmit', color: 'primary' as const, icon: 'i-lucide-refresh-cw' }
  }
  if (s === 'UNDER_REVIEW' && adminReviewerNote.value) {
    return { to: '/attendee/organizer/application/edit', label: 'Address feedback', color: 'primary' as const, icon: 'i-lucide-pencil' }
  }
  if (canEdit.value) {
    return { to: '/attendee/organizer/application/edit', label: 'Edit application', color: 'neutral' as const, icon: 'i-lucide-pencil' }
  }
  return null
})

const needsVerification = computed(() => {
  const status = verificationStore.status
  if (!status?.protected_actions.includes('organizer_application')) return false
  return status.pending_channels.length > 0
})

async function loadApplication(): Promise<void> {
  loadError.value = false
  try {
    await organizerApplicationStore.fetchMine()
    const app = organizerApplicationStore.application
    if (app?.status === 'APPROVED') {
      await authStore.fetchUser()
      await navigateTo('/organizer/dashboard', { replace: true })
      return
    }
    const s = app?.status
    if (s && shouldPollStatus(s)) {
      startApplicationStatusPolling()
    }
    else {
      stopPolling()
    }
  }
  catch {
    loadError.value = true
    notifications.error({ title: 'Unable to load application' })
  }
}

async function onRefresh(): Promise<void> {
  if (refreshing.value) return
  refreshing.value = true
  try {
    await loadApplication()
    notifications.success({
      title: 'Refreshed',
      description: 'Application status is up to date.'
    })
  }
  finally {
    refreshing.value = false
  }
}

onMounted(async () => {
  await Promise.all([
    loadApplication(),
    verificationStore.refresh().catch(() => null)
  ])
})

onUnmounted(() => {
  stopPolling()
})
</script>

<template>
  <div class="max-w-3xl mx-auto space-y-6">
    <div class="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
      <div>
        <h1 class="text-2xl font-bold text-slate-900 dark:text-white">
          Organizer application
        </h1>
        <p class="text-slate-600 dark:text-slate-400 text-sm mt-1">
          Track review progress, update your organization, and manage uploaded documents.
        </p>
      </div>
      <div
        v-if="application"
        class="flex flex-wrap items-center gap-2 shrink-0"
      >
        <span
          v-if="isPolling"
          class="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400"
        >
          <span class="size-1.5 rounded-full bg-emerald-500 animate-pulse" />
          Auto-checking status
        </span>
        <AppButton
          color="neutral"
          size="sm"
          icon="i-lucide-refresh-cw"
          :loading="refreshing || loadingMine"
          @click="onRefresh"
        >
          Refresh
        </AppButton>
      </div>
    </div>

    <div
      v-if="loading"
      class="rounded-2xl border border-slate-200 dark:border-slate-800 p-10 flex justify-center bg-white dark:bg-slate-900"
    >
      <span class="size-8 rounded-full border-2 border-primary-500 border-t-transparent animate-spin" />
    </div>

    <div
      v-else-if="loadError && !application"
      class="rounded-2xl border border-red-200 dark:border-red-900/50 bg-red-50/80 dark:bg-red-950/20 p-6 sm:p-8 space-y-4"
    >
      <h2 class="text-lg font-bold text-slate-900 dark:text-white">
        Could not load your application
      </h2>
      <p class="text-sm text-slate-600 dark:text-slate-400">
        Check your connection and try again. If this keeps happening, sign out and back in.
      </p>
      <AppButton
        icon="i-lucide-refresh-cw"
        :loading="refreshing"
        @click="onRefresh"
      >
        Try again
      </AppButton>
    </div>

    <template v-else-if="!application">
      <div class="rounded-2xl border border-slate-200 dark:border-slate-800 bg-gradient-to-br from-primary-500/10 via-white to-white dark:from-primary-900/25 dark:via-slate-900 dark:to-slate-900 p-6 sm:p-8 overflow-hidden">
        <div class="flex flex-col sm:flex-row sm:items-start gap-5">
          <div class="size-14 rounded-2xl bg-primary-500/15 text-primary-600 dark:text-primary-300 flex items-center justify-center shrink-0">
            <AppLucideIcon
              name="i-lucide-briefcase"
              class="text-2xl"
            />
          </div>
          <div class="min-w-0 flex-1">
            <h2 class="text-xl font-bold text-slate-900 dark:text-white">
              Become an organizer
            </h2>
            <p class="text-slate-600 dark:text-slate-400 text-sm mt-2 max-w-xl">
              Create an organization profile, upload verification documents, and submit for review.
              Once approved, your organizer dashboard unlocks automatically.
            </p>
            <div
              v-if="needsVerification"
              class="mt-4 rounded-xl border border-amber-200 dark:border-amber-900/50 bg-amber-50/90 dark:bg-amber-950/30 px-3 py-2.5 text-sm text-amber-900 dark:text-amber-100"
            >
              Verify your email before starting — organizer applications require a verified account.
            </div>
            <div class="mt-5 flex flex-wrap gap-2">
              <AppButton
                to="/attendee/organizer/apply"
                icon="i-lucide-arrow-right"
                icon-position="right"
              >
                Start application
              </AppButton>
              <AppButton
                v-if="needsVerification"
                color="neutral"
                to="/attendee/profile"
              >
                Verify account
              </AppButton>
            </div>
          </div>
        </div>

        <ol class="mt-8 grid gap-3 sm:grid-cols-3">
          <li
            v-for="(step, i) in [
              { title: 'Organization', body: 'Name, type, registration, and contact.' },
              { title: 'Documents', body: 'Logo plus license or verification files.' },
              { title: 'Review', body: 'Admins approve — then host events.' }
            ]"
            :key="step.title"
            class="rounded-xl border border-slate-200/80 dark:border-slate-700 bg-white/70 dark:bg-slate-900/60 p-4"
          >
            <p class="text-xs font-bold uppercase tracking-wide text-primary-600 dark:text-primary-400">
              Step {{ i + 1 }}
            </p>
            <p class="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
              {{ step.title }}
            </p>
            <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {{ step.body }}
            </p>
          </li>
        </ol>
      </div>
    </template>

    <template v-else>
      <!-- Journey -->
      <nav
        aria-label="Application progress"
        class="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-4 sm:px-5"
      >
        <ol class="flex items-center gap-2 sm:gap-3">
          <template
            v-for="(step, index) in journeySteps"
            :key="step.id"
          >
            <li class="flex items-center gap-2 min-w-0">
              <span
                :class="[
                  'flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-bold',
                  step.failed
                    ? 'bg-red-500 text-white'
                    : step.done || step.active
                      ? 'bg-primary-500 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-400'
                ]"
              >
                <AppLucideIcon
                  v-if="step.failed"
                  name="i-lucide-x"
                  class="text-sm"
                />
                <AppLucideIcon
                  v-else-if="step.done && !step.active"
                  name="i-lucide-check"
                  class="text-sm"
                />
                <span v-else>{{ index + 1 }}</span>
              </span>
              <span
                :class="[
                  'text-xs sm:text-sm font-semibold truncate',
                  step.active || step.done
                    ? 'text-slate-900 dark:text-white'
                    : 'text-slate-400'
                ]"
              >
                {{ step.label }}
              </span>
            </li>
            <li
              v-if="index < journeySteps.length - 1"
              class="flex-1 h-px bg-slate-200 dark:bg-slate-700 min-w-4"
              aria-hidden="true"
            />
          </template>
        </ol>
      </nav>

      <!-- Status -->
      <section
        v-if="statusCopy"
        :class="['rounded-2xl border p-4 sm:p-5', statusCopy.tone]"
      >
        <div class="flex flex-col sm:flex-row sm:items-start gap-4">
          <div class="min-w-0 flex-1 space-y-2">
            <div class="flex flex-wrap items-center gap-2">
              <OrganizationStatusBadge :status="application.status" />
              <h2 class="text-base font-bold text-slate-900 dark:text-white">
                {{ statusCopy.title }}
              </h2>
            </div>
            <p class="text-sm text-slate-700 dark:text-slate-300">
              {{ statusCopy.body }}
            </p>
            <p
              v-if="application.reviewed_at"
              class="text-xs text-slate-600 dark:text-slate-400"
            >
              Last review: {{ formatWhen(application.reviewed_at) }}
            </p>
            <p
              v-else
              class="text-xs text-slate-600 dark:text-slate-400"
            >
              Submitted: {{ formatWhen(application.created_at) }}
              · Updated: {{ formatWhen(application.updated_at) }}
            </p>
          </div>
          <div
            v-if="primaryAction"
            class="shrink-0"
          >
            <AppButton
              :to="primaryAction.to"
              :color="primaryAction.color"
              :icon="primaryAction.icon"
            >
              {{ primaryAction.label }}
            </AppButton>
          </div>
        </div>

        <div
          v-if="adminReviewerNote"
          :class="[
            'mt-4 rounded-xl p-3 text-sm',
            application.status === 'REJECTED'
              ? 'bg-white/80 dark:bg-slate-900/50 text-red-900 dark:text-red-100 border border-red-100 dark:border-red-900/40'
              : 'bg-white/80 dark:bg-slate-900/50 text-slate-800 dark:text-slate-100 border border-slate-200/80 dark:border-slate-700'
          ]"
        >
          <p class="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide">
            Message from reviewer
          </p>
          <p class="mt-1.5 leading-relaxed whitespace-pre-wrap">
            {{ adminReviewerNote }}
          </p>
        </div>
      </section>

      <!-- Profile -->
      <OrganizationProfileCard
        :profile="application"
        detailed
      />

      <!-- Completeness + secondary actions -->
      <div class="grid gap-4 sm:grid-cols-5">
        <section class="sm:col-span-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5">
          <div class="flex items-center justify-between gap-2 mb-3">
            <h3 class="text-sm font-bold text-slate-900 dark:text-white">
              Application checklist
            </h3>
            <span class="text-xs font-semibold text-slate-500 dark:text-slate-400">
              {{ completenessScore }}% complete
            </span>
          </div>
          <div class="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden mb-4">
            <div
              class="h-full rounded-full bg-primary-500 transition-all duration-500"
              :style="{ width: `${completenessScore}%` }"
            />
          </div>
          <ul class="space-y-2">
            <li
              v-for="item in completenessItems"
              :key="item.id"
              class="flex items-center gap-2 text-sm"
            >
              <AppLucideIcon
                :name="item.ok ? 'i-lucide-circle-check' : 'i-lucide-circle'"
                :class="item.ok ? 'text-emerald-500' : 'text-slate-300 dark:text-slate-600'"
              />
              <span :class="item.ok ? 'text-slate-700 dark:text-slate-300' : 'text-slate-500'">
                {{ item.label }}
              </span>
            </li>
          </ul>
        </section>

        <section class="sm:col-span-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3">
          <h3 class="text-sm font-bold text-slate-900 dark:text-white">
            Actions
          </h3>
          <AppButton
            v-if="canEdit"
            block
            :to="'/attendee/organizer/application/edit'"
            color="primary"
            icon="i-lucide-pencil"
          >
            {{ application.status === 'REJECTED' ? 'Edit & resubmit' : 'Edit details' }}
          </AppButton>
          <AppButton
            v-if="application.status === 'APPROVED'"
            block
            to="/organizer/dashboard"
            color="success"
            icon="i-lucide-layout-dashboard"
          >
            Organizer dashboard
          </AppButton>
          <AppButton
            block
            color="neutral"
            icon="i-lucide-refresh-cw"
            :loading="refreshing || loadingMine"
            @click="onRefresh"
          >
            Check for updates
          </AppButton>
          <p class="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            <template v-if="application.status === 'PENDING' || application.status === 'UNDER_REVIEW'">
              Status refreshes automatically every few seconds while you wait.
            </template>
            <template v-else-if="application.status === 'REJECTED'">
              After you save changes, the application returns to pending for another review.
            </template>
            <template v-else>
              You can open the organizer workspace anytime from this page.
            </template>
          </p>
        </section>
      </div>

      <OrganizationDocuments
        :profile="application"
        :include-banner="false"
        :can-edit="canEdit"
        edit-to="/attendee/organizer/application/edit"
      />

      <ApplicationTimeline
        :logs="applicationLogs.length ? applicationLogs : null"
        :submitted-at="application.created_at"
        :reviewed-at="application.reviewed_at"
        :status-label="statusLabel"
      />
    </template>
  </div>
</template>
