<script setup lang="ts">
import type { EventStatus, EventVisibility } from '~/types'
import EventOverviewSection from '~/components/organizer/events/overview/EventOverviewSection.vue'

const props = defineProps<{
  status: EventStatus
  visibility: EventVisibility
  registered: number
  capacity: number
  capacityPct: number
  checkInEnabled: boolean
  /** Null when the API did not return a check-in count. */
  checkInCount: number | null
  updatedAt: string
  createdAt: string
  revenueLabel?: string | null
  averageTicketLabel?: string | null
  orderCount?: number | null
}>()

const statusClass: Record<EventStatus, string> = {
  draft: 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-200',
  published: 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-200',
  cancelled: 'bg-red-500/15 text-red-800 dark:text-red-200',
  completed: 'bg-sky-500/15 text-sky-800 dark:text-sky-200',
  archived: 'bg-gray-200 text-gray-700 dark:bg-gray-800 dark:text-gray-300'
}

const visibilityClass: Record<EventVisibility, string> = {
  public: 'bg-primary-500/10 text-primary-700 dark:text-primary-200',
  private: 'bg-amber-500/15 text-amber-900 dark:text-amber-200',
  unlisted: 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-200'
}

const registrationPct = computed(() => Math.min(100, Math.max(0, props.capacityPct)))

const checkInPct = computed(() => {
  if (props.checkInCount == null || props.registered <= 0)
    return 0
  return Math.min(100, Math.round((props.checkInCount / props.registered) * 100))
})

function formatShortDateTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  }
  catch {
    return iso
  }
}

const showRevenue = computed(() =>
  props.revenueLabel != null || props.averageTicketLabel != null || props.orderCount != null
)
</script>

<template>
  <EventOverviewSection
    title="Status"
    icon="i-lucide-activity"
  >
    <dl class="space-y-3 text-sm">
      <div class="flex items-center justify-between gap-3">
        <dt class="text-on-surface-variant">
          Publication
        </dt>
        <dd>
          <span
            class="inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize"
            :class="statusClass[status] || statusClass.draft"
          >
            {{ status }}
          </span>
        </dd>
      </div>
      <div class="flex items-center justify-between gap-3">
        <dt class="text-on-surface-variant">
          Visibility
        </dt>
        <dd>
          <span
            class="inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize"
            :class="visibilityClass[visibility] || visibilityClass.private"
          >
            {{ visibility }}
          </span>
        </dd>
      </div>

      <div>
        <div class="flex items-center justify-between gap-3">
          <dt class="text-on-surface-variant">
            Registration
          </dt>
          <dd class="font-semibold tabular-nums text-on-surface">
            {{ registered.toLocaleString() }} / {{ capacity.toLocaleString() }}
          </dd>
        </div>
        <div
          class="mt-1.5 h-1.5 overflow-hidden rounded-full bg-gray-200/80 dark:bg-gray-800"
          role="progressbar"
          :aria-valuenow="registrationPct"
          aria-valuemin="0"
          aria-valuemax="100"
          aria-label="Registration progress"
        >
          <div
            class="h-full rounded-full bg-primary-500"
            :style="{ width: `${registrationPct}%` }"
          />
        </div>
      </div>

      <div>
        <div class="flex items-center justify-between gap-3">
          <dt class="text-on-surface-variant">
            Check-in
          </dt>
          <dd class="font-semibold tabular-nums text-on-surface">
            <template v-if="!checkInEnabled">
              Off
            </template>
            <template v-else-if="checkInCount != null">
              {{ checkInCount.toLocaleString() }} / {{ registered.toLocaleString() }}
            </template>
            <template v-else>
              Enabled
            </template>
          </dd>
        </div>
        <div
          v-if="checkInEnabled && checkInCount != null"
          class="mt-1.5 h-1.5 overflow-hidden rounded-full bg-gray-200/80 dark:bg-gray-800"
          role="progressbar"
          :aria-valuenow="checkInPct"
          aria-valuemin="0"
          aria-valuemax="100"
          aria-label="Check-in progress"
        >
          <div
            class="h-full rounded-full bg-emerald-500"
            :style="{ width: `${checkInPct}%` }"
          />
        </div>
        <p
          v-else-if="checkInEnabled"
          class="mt-1 text-[11px] leading-snug text-on-surface-variant"
        >
          Check-in is enabled. Scan totals appear in checkpoints.
        </p>
      </div>
    </dl>

    <dl
      v-if="showRevenue"
      class="mt-3 space-y-1.5 border-t border-gray-100 pt-3 text-xs dark:border-gray-800"
    >
      <div
        v-if="revenueLabel"
        class="flex justify-between gap-3"
      >
        <dt class="text-on-surface-variant">
          Revenue
        </dt>
        <dd class="font-semibold tabular-nums text-on-surface">
          {{ revenueLabel }}
        </dd>
      </div>
      <div
        v-if="averageTicketLabel"
        class="flex justify-between gap-3"
      >
        <dt class="text-on-surface-variant">
          Avg. ticket
        </dt>
        <dd class="font-semibold tabular-nums text-on-surface">
          {{ averageTicketLabel }}
        </dd>
      </div>
      <div
        v-if="orderCount != null"
        class="flex justify-between gap-3"
      >
        <dt class="text-on-surface-variant">
          Orders
        </dt>
        <dd class="font-semibold tabular-nums text-on-surface">
          {{ orderCount.toLocaleString() }}
        </dd>
      </div>
    </dl>

    <p class="mt-3 border-t border-gray-100 pt-3 text-[11px] leading-relaxed text-on-surface-variant dark:border-gray-800">
      Updated {{ formatShortDateTime(updatedAt) }}
      <span class="text-on-surface-variant/70"> · </span>
      Created {{ formatShortDateTime(createdAt) }}
    </p>
  </EventOverviewSection>
</template>
