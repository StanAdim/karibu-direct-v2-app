<script setup lang="ts">
import type { EventVenue } from '~/types'
import EventOverviewSection from '~/components/organizer/events/overview/EventOverviewSection.vue'

const props = defineProps<{
  venue: EventVenue | undefined
  timezone: string
}>()

const formatLabel = computed(() => {
  const type = props.venue?.type
  if (type === 'virtual') return 'Virtual'
  if (type === 'hybrid') return 'Hybrid'
  if (type === 'physical') return 'Physical'
  return null
})

const cityRegion = computed(() => {
  const country = props.venue?.country?.trim()
  const drilled = [props.venue?.ward, props.venue?.district, props.venue?.region]
    .map(part => part?.trim())
    .filter(Boolean)
  // Prefer the drill-down chain; legacy events only have a free-text city.
  const place = drilled.length > 0 ? drilled : [props.venue?.city?.trim()]
  return [...place, country].filter(Boolean).join(', ')
})
</script>

<template>
  <EventOverviewSection
    title="Venue"
    icon="i-lucide-map-pin"
  >
    <dl class="grid grid-cols-1 gap-x-4 gap-y-3 text-sm sm:grid-cols-2">
      <div>
        <dt class="text-[11px] font-medium text-on-surface-variant">
          Format
        </dt>
        <dd class="mt-0.5 font-medium text-on-surface">
          {{ formatLabel || 'Not set' }}
        </dd>
      </div>
      <div>
        <dt class="text-[11px] font-medium text-on-surface-variant">
          Timezone
        </dt>
        <dd class="mt-0.5 font-medium text-on-surface">
          {{ timezone?.trim() || 'Not set' }}
        </dd>
      </div>
      <div class="sm:col-span-2">
        <dt class="text-[11px] font-medium text-on-surface-variant">
          Venue name
        </dt>
        <dd class="mt-0.5 font-medium text-on-surface">
          {{ venue?.name?.trim() || 'Not set' }}
        </dd>
      </div>
      <div class="sm:col-span-2">
        <dt class="text-[11px] font-medium text-on-surface-variant">
          Address
        </dt>
        <dd class="mt-0.5 leading-snug text-on-surface">
          {{ venue?.address?.trim() || 'Not provided' }}
        </dd>
      </div>
      <div class="sm:col-span-2">
        <dt class="text-[11px] font-medium text-on-surface-variant">
          City / region
        </dt>
        <dd class="mt-0.5 text-on-surface">
          {{ cityRegion || 'Not provided' }}
        </dd>
      </div>
      <div
        v-if="venue?.virtual_platform || venue?.virtual_url"
        class="sm:col-span-2"
      >
        <dt class="text-[11px] font-medium text-on-surface-variant">
          Virtual access
        </dt>
        <dd class="mt-0.5 break-all text-on-surface">
          <span v-if="venue?.virtual_platform">{{ venue.virtual_platform }}</span>
          <a
            v-if="venue?.virtual_url"
            :href="venue.virtual_url"
            target="_blank"
            rel="noopener noreferrer"
            class="mt-0.5 block text-xs font-medium text-primary-600 underline-offset-2 hover:underline dark:text-primary-300"
          >
            {{ venue.virtual_url }}
          </a>
        </dd>
      </div>
    </dl>
  </EventOverviewSection>
</template>
