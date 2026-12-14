<script setup lang="ts">
import { computed } from 'vue'
import type { EventSettings } from '~/types'
import EventOverviewSection from '~/components/organizer/events/overview/EventOverviewSection.vue'

const props = defineProps<{
  settings: EventSettings
}>()

const hasPaymentInstructions = computed(() => Boolean(props.settings.payment_instructions?.trim()))

const rows = [
  { key: 'require_approval' as const, label: 'Require approval' },
  { key: 'allow_waitlist' as const, label: 'Allow waitlist' },
  { key: 'show_attendee_count' as const, label: 'Show attendee count' },
  { key: 'enable_check_in' as const, label: 'Enable check-in' },
  { key: 'enable_notifications' as const, label: 'Enable notifications' }
]
</script>

<template>
  <EventOverviewSection
    title="Settings"
    icon="i-lucide-settings"
  >
    <ul class="grid grid-cols-1 gap-2">
      <li
        v-for="row in rows"
        :key="row.key"
        class="flex items-center justify-between gap-3 rounded-lg bg-gray-50/80 px-2.5 py-2 dark:bg-gray-950/40"
      >
        <span class="text-sm text-on-surface">{{ row.label }}</span>
        <span
          class="inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide"
          :class="settings[row.key]
            ? 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-200'
            : 'bg-gray-200/90 text-gray-600 dark:bg-gray-800 dark:text-gray-300'"
        >
          <span
            class="h-1.5 w-1.5 rounded-full"
            :class="settings[row.key] ? 'bg-emerald-500' : 'bg-gray-400'"
            aria-hidden="true"
          />
          {{ settings[row.key] ? 'On' : 'Off' }}
        </span>
      </li>
      <li class="flex items-center justify-between gap-3 rounded-lg bg-gray-50/80 px-2.5 py-2 dark:bg-gray-950/40">
        <span class="text-sm text-on-surface">Payment instructions</span>
        <span
          class="inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide"
          :class="hasPaymentInstructions
            ? 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-200'
            : 'bg-amber-500/15 text-amber-800 dark:text-amber-200'"
        >
          <span
            class="h-1.5 w-1.5 rounded-full"
            :class="hasPaymentInstructions ? 'bg-emerald-500' : 'bg-amber-500'"
            aria-hidden="true"
          />
          {{ hasPaymentInstructions ? 'Set' : 'Missing' }}
        </span>
      </li>
    </ul>
  </EventOverviewSection>
</template>
