<script setup lang="ts">
import type { OrganizerApplicationLogEntry, OrganizerLogAction } from '~/types/organizer'

const props = defineProps<{
  logs?: OrganizerApplicationLogEntry[] | null
  /** When logs are not available, show profile milestones. */
  submittedAt?: string | null
  reviewedAt?: string | null
  statusLabel?: string
}>()

const sortedLogs = computed(() => {
  if (!props.logs?.length) return []
  return [...props.logs].sort(
    (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
  )
})

function actionLabel(action: string): string {
  const map: Record<string, string> = {
    CREATED: 'Application submitted',
    UPDATED: 'Details updated',
    DOCUMENT_UPLOADED: 'Document uploaded',
    STATUS_CHANGED: 'Status updated',
    REVIEW_APPROVED: 'Approved by reviewer',
    REVIEW_REJECTED: 'Rejected by reviewer',
    REVIEW_REQUEST_CHANGES: 'Changes requested'
  }
  return map[action] || action.replaceAll('_', ' ')
}

function actionMeta(action: OrganizerLogAction | string): { icon: string, tone: string } {
  const a = String(action)
  if (a === 'REVIEW_APPROVED') {
    return { icon: 'i-lucide-badge-check', tone: 'bg-emerald-500 ring-emerald-100 dark:ring-emerald-900/40' }
  }
  if (a === 'REVIEW_REJECTED') {
    return { icon: 'i-lucide-x-circle', tone: 'bg-red-500 ring-red-100 dark:ring-red-900/40' }
  }
  if (a === 'REVIEW_REQUEST_CHANGES') {
    return { icon: 'i-lucide-message-square-warning', tone: 'bg-blue-500 ring-blue-100 dark:ring-blue-900/40' }
  }
  if (a === 'DOCUMENT_UPLOADED') {
    return { icon: 'i-lucide-file-up', tone: 'bg-violet-500 ring-violet-100 dark:ring-violet-900/40' }
  }
  if (a === 'UPDATED') {
    return { icon: 'i-lucide-pencil', tone: 'bg-slate-500 ring-slate-100 dark:ring-slate-800' }
  }
  if (a === 'CREATED') {
    return { icon: 'i-lucide-send', tone: 'bg-primary-500 ring-primary-100 dark:ring-primary-900/40' }
  }
  return { icon: 'i-lucide-circle', tone: 'bg-slate-400 ring-slate-100 dark:ring-slate-800' }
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

function formatRelative(iso: string): string {
  try {
    const then = new Date(iso).getTime()
    const diff = Date.now() - then
    const mins = Math.floor(diff / 60_000)
    if (mins < 1) return 'Just now'
    if (mins < 60) return `${mins}m ago`
    const hours = Math.floor(mins / 60)
    if (hours < 24) return `${hours}h ago`
    const days = Math.floor(hours / 24)
    if (days < 14) return `${days}d ago`
    return formatWhen(iso)
  }
  catch {
    return iso
  }
}
</script>

<template>
  <div class="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5">
    <div class="flex items-center justify-between gap-2 mb-4">
      <h3 class="text-sm font-bold text-slate-900 dark:text-white">
        Activity timeline
      </h3>
      <span
        v-if="sortedLogs.length"
        class="text-xs font-medium text-slate-500 dark:text-slate-400"
      >
        {{ sortedLogs.length }} {{ sortedLogs.length === 1 ? 'event' : 'events' }}
      </span>
    </div>

    <ol
      v-if="sortedLogs.length"
      class="relative space-y-0"
    >
      <li
        v-for="(log, index) in sortedLogs"
        :key="log.id"
        class="relative flex gap-3 pb-5 last:pb-0"
      >
        <div class="flex flex-col items-center">
          <span
            :class="[
              'relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full text-white ring-4',
              actionMeta(log.action).tone
            ]"
            aria-hidden="true"
          >
            <AppLucideIcon
              :name="actionMeta(log.action).icon"
              class="text-sm"
            />
          </span>
          <span
            v-if="index < sortedLogs.length - 1"
            class="mt-1 w-px flex-1 min-h-4 bg-slate-200 dark:bg-slate-700"
            aria-hidden="true"
          />
        </div>
        <div class="min-w-0 flex-1 pt-0.5">
          <div class="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <p class="text-sm font-semibold text-slate-900 dark:text-white">
              {{ actionLabel(String(log.action)) }}
            </p>
            <time
              class="text-xs text-slate-500 dark:text-slate-400"
              :datetime="log.created_at"
              :title="formatWhen(log.created_at)"
            >
              {{ formatRelative(log.created_at) }}
            </time>
          </div>
          <p
            v-if="log.previous_status || log.new_status"
            class="text-xs text-slate-500 dark:text-slate-400 mt-0.5"
          >
            <template v-if="log.previous_status && log.new_status">
              {{ String(log.previous_status).replaceAll('_', ' ') }}
              →
              {{ String(log.new_status).replaceAll('_', ' ') }}
            </template>
            <template v-else-if="log.new_status">
              Status: {{ String(log.new_status).replaceAll('_', ' ') }}
            </template>
          </p>
          <p
            v-if="log.comment"
            class="mt-2 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 px-3 py-2 text-sm text-slate-700 dark:text-slate-300 whitespace-pre-wrap"
          >
            {{ log.comment }}
          </p>
        </div>
      </li>
    </ol>

    <ul
      v-else
      class="space-y-3 text-sm text-slate-600 dark:text-slate-400"
    >
      <li
        v-if="submittedAt"
        class="flex items-start gap-2"
      >
        <AppLucideIcon
          name="i-lucide-send"
          class="text-primary-500 mt-0.5 shrink-0"
        />
        <span>Submitted {{ formatWhen(submittedAt) }}</span>
      </li>
      <li
        v-if="reviewedAt"
        class="flex items-start gap-2"
      >
        <AppLucideIcon
          name="i-lucide-clipboard-check"
          class="text-blue-500 mt-0.5 shrink-0"
        />
        <span>Last review {{ formatWhen(reviewedAt) }}</span>
      </li>
      <li
        v-if="statusLabel"
        class="flex items-start gap-2"
      >
        <AppLucideIcon
          name="i-lucide-info"
          class="text-slate-400 mt-0.5 shrink-0"
        />
        <span>{{ statusLabel }}</span>
      </li>
      <li
        v-if="!submittedAt && !reviewedAt && !statusLabel"
        class="text-slate-400"
      >
        No timeline entries yet.
      </li>
    </ul>
  </div>
</template>
