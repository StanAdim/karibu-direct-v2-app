<script setup lang="ts">
import { format, formatDistanceToNow } from 'date-fns'
import type { OrganizationProfile } from '~/types/organizer'

const props = defineProps<{
  rows: OrganizationProfile[]
  loading?: boolean
  hasActiveFilters?: boolean
  applicantByUserId: Record<string, string>
  reviewerByUserId: Record<string, string>
}>()

const emit = defineEmits<{
  rowClick: [row: OrganizationProfile]
  preview: [row: OrganizationProfile]
  review: [row: OrganizationProfile]
  openApplicant: [row: OrganizationProfile]
  copy: [payload: { value: string; label: string }]
  clearFilters: []
}>()

const skeletonRows = Array.from({ length: 6 }, (_, i) => i)

function formatWhen(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return format(d, 'MMM d, yyyy · h:mm a')
}

function formatRelative(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return formatDistanceToNow(d, { addSuffix: true })
}

function applicantLabel(row: OrganizationProfile): string {
  return props.applicantByUserId[row.user_id] || '…'
}

function reviewerLabel(row: OrganizationProfile): string {
  if (!row.reviewed_by) return '—'
  return props.reviewerByUserId[row.reviewed_by] || '…'
}

function statusIcon(status: OrganizationProfile['status']) {
  if (status === 'APPROVED') {
    return { icon: 'i-lucide-check-circle', wrap: 'bg-emerald-100 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400' }
  }
  if (status === 'UNDER_REVIEW') {
    return { icon: 'i-lucide-search', wrap: 'bg-sky-100 text-sky-600 dark:bg-sky-950/50 dark:text-sky-400' }
  }
  if (status === 'PENDING') {
    return { icon: 'i-lucide-clock', wrap: 'bg-amber-100 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400' }
  }
  return { icon: 'i-lucide-x-circle', wrap: 'bg-rose-100 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400' }
}

function canReview(row: OrganizationProfile): boolean {
  return row.status !== 'APPROVED'
}

function rowActions(row: OrganizationProfile) {
  const actions = [
    { label: 'Quick preview', icon: 'i-lucide-panel-right', onSelect: () => emit('preview', row) },
    { label: 'Open full review', icon: 'i-lucide-eye', onSelect: () => emit('rowClick', row) },
    { label: 'Open applicant', icon: 'i-lucide-user', onSelect: () => emit('openApplicant', row) },
    { label: 'Copy email', icon: 'i-lucide-mail', onSelect: () => emit('copy', { value: row.email, label: 'Email' }) },
    { label: 'Copy org ID', icon: 'i-lucide-hash', onSelect: () => emit('copy', { value: row.id, label: 'Organization ID' }) }
  ]
  if (canReview(row)) {
    actions.splice(1, 0, {
      label: 'Review now',
      icon: 'i-lucide-clipboard-check',
      onSelect: () => emit('review', row)
    })
  }
  return actions
}
</script>

<template>
  <div class="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
    <!-- Mobile -->
    <ul class="divide-y divide-slate-100 dark:divide-slate-800 md:hidden">
      <li
        v-if="loading && !rows.length"
        class="space-y-3 px-3 py-4"
      >
        <div
          v-for="n in skeletonRows"
          :key="n"
          class="h-16 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800"
        />
      </li>
      <li
        v-else-if="!rows.length"
        class="px-3 py-6"
      >
        <EmptyState
          icon="i-lucide-building-2"
          title="No applications match"
          :description="hasActiveFilters
            ? 'Try another status, clear the header search, or refresh the queue.'
            : 'Organization onboarding requests will appear here as attendees apply.'"
        >
          <template
            v-if="hasActiveFilters"
            #actions
          >
            <AppButton
              color="neutral"
              icon="i-lucide-filter-x"
              @click="emit('clearFilters')"
            >
              Clear filters
            </AppButton>
          </template>
        </EmptyState>
      </li>
      <li
        v-for="row in rows"
        v-else
        :key="row.id"
        class="px-3 py-3"
        @click="emit('preview', row)"
      >
        <div class="flex items-start gap-3">
          <div
            class="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
            :class="statusIcon(row.status).wrap"
          >
            <AppLucideIcon
              :name="statusIcon(row.status).icon"
              :size="16"
            />
          </div>
          <div class="min-w-0 flex-1">
            <div class="flex items-start justify-between gap-2">
              <div class="min-w-0">
                <p class="truncate text-sm font-bold text-slate-900 dark:text-white">
                  {{ row.organization_name }}
                </p>
                <p class="truncate text-xs text-slate-500">
                  {{ applicantLabel(row) }} · {{ row.email }}
                </p>
              </div>
              <OrganizationStatusBadge
                :status="row.status"
                size="sm"
              />
            </div>
            <p class="mt-2 text-xs text-slate-500">
              {{ row.organization_type }}
              · Submitted {{ formatRelative(row.created_at) }}
            </p>
          </div>
        </div>
      </li>
    </ul>

    <!-- Desktop -->
    <div class="hidden overflow-x-auto md:block">
      <table class="min-w-[980px] w-full text-left text-sm">
        <thead class="bg-slate-50/90 text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:bg-slate-800/50">
          <tr>
            <th class="px-3 py-2">
              Organization
            </th>
            <th class="px-3 py-2">
              Applicant
            </th>
            <th class="px-3 py-2">
              Status
            </th>
            <th class="px-3 py-2">
              Submitted
            </th>
            <th class="px-3 py-2">
              Reviewed by
            </th>
            <th class="px-3 py-2 text-right">
              More
            </th>
          </tr>
        </thead>
        <tbody>
          <template v-if="loading && !rows.length">
            <tr
              v-for="n in skeletonRows"
              :key="`sk-${n}`"
              class="border-t border-slate-100 dark:border-slate-800"
            >
              <td
                colspan="6"
                class="px-3 py-2.5"
              >
                <div class="h-10 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800" />
              </td>
            </tr>
          </template>
          <tr v-else-if="!rows.length">
            <td
              colspan="6"
              class="px-3 py-6"
            >
              <EmptyState
                icon="i-lucide-building-2"
                title="No applications match"
                :description="hasActiveFilters
                  ? 'Try another status, clear the header search, or refresh the queue.'
                  : 'Organization onboarding requests will appear here as attendees apply.'"
              >
                <template
                  v-if="hasActiveFilters"
                  #actions
                >
                  <AppButton
                    color="neutral"
                    icon="i-lucide-filter-x"
                    @click="emit('clearFilters')"
                  >
                    Clear filters
                  </AppButton>
                </template>
              </EmptyState>
            </td>
          </tr>
          <tr
            v-for="row in rows"
            v-else
            :key="row.id"
            class="cursor-pointer border-t border-slate-100 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/50"
            @click="emit('preview', row)"
          >
            <td class="px-3 py-2.5 align-top">
              <p class="font-bold text-slate-900 dark:text-white">
                {{ row.organization_name }}
              </p>
              <p class="mt-0.5 text-xs text-slate-500">
                {{ row.organization_type }}
                <span
                  v-if="row.registration_number"
                  class="font-mono"
                > · {{ row.registration_number }}</span>
              </p>
            </td>
            <td class="px-3 py-2.5 align-top">
              <p class="font-semibold text-slate-800 dark:text-slate-200">
                {{ applicantLabel(row) }}
              </p>
              <p class="text-xs text-slate-500">
                {{ row.email }}
              </p>
            </td>
            <td class="px-3 py-2.5 align-top">
              <OrganizationStatusBadge
                :status="row.status"
                size="sm"
              />
            </td>
            <td class="whitespace-nowrap px-3 py-2.5 align-top">
              <p class="font-semibold text-slate-800 dark:text-slate-100">
                {{ formatRelative(row.created_at) }}
              </p>
              <p class="text-xs text-slate-500">
                {{ formatWhen(row.created_at) }}
              </p>
            </td>
            <td class="px-3 py-2.5 align-top text-slate-600 dark:text-slate-300">
              {{ reviewerLabel(row) }}
            </td>
            <td
              class="px-3 py-2.5 text-right align-top"
              @click.stop
            >
              <TableRowActions :actions="rowActions(row)" />
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>
