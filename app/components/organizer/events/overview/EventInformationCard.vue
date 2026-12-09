<script setup lang="ts">
import EventOverviewSection from '~/components/organizer/events/overview/EventOverviewSection.vue'

defineProps<{
  description: string
  categories: string[]
}>()
</script>

<template>
  <EventOverviewSection
    title="Event information"
    icon="i-lucide-align-left"
  >
    <div class="space-y-4">
      <div>
        <h4 class="text-[11px] font-medium text-on-surface-variant">
          Description
        </h4>
        <p
          v-if="description"
          class="mt-1 max-h-40 overflow-y-auto whitespace-pre-line text-sm leading-relaxed text-on-surface"
        >
          {{ description }}
        </p>
        <p
          v-else
          class="mt-1 rounded-lg border border-dashed border-gray-200 px-3 py-4 text-sm text-on-surface-variant dark:border-gray-700"
        >
          No description has been added yet.
        </p>
      </div>

      <div>
        <h4 class="text-[11px] font-medium text-on-surface-variant">
          Categories
        </h4>
        <div
          v-if="categories.length"
          class="mt-1.5 flex flex-wrap gap-1.5"
        >
          <span
            v-for="cat in categories"
            :key="cat"
            class="rounded-md bg-primary-500/10 px-2 py-0.5 text-[11px] font-semibold text-primary-700 dark:text-primary-200"
          >
            {{ cat }}
          </span>
        </div>
        <p
          v-else
          class="mt-1 text-sm text-on-surface-variant"
        >
          No categories assigned.
        </p>
      </div>
    </div>
  </EventOverviewSection>
</template>
