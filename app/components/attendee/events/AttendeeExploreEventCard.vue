<script setup lang="ts">
import type { Event } from '~/types'
import { getEventListingImageUrl } from '~/utils/eventImage'
import {
  exploreCategoryLabels,
  exploreLiveState,
  exploreOrganizerName,
  formatExploreDateBadge,
  formatExploreDateTimeLine,
  formatExploreTime,
  getExploreEventPrice,
  getExploreLocationLine,
  ticketAvailabilitySummary,
} from '~/utils/attendeeExploreEvent'

const props = withDefaults(defineProps<{
  event: Event
  variant?: 'grid' | 'list'
  saving?: boolean
}>(), {
  variant: 'grid',
  saving: false,
})

const emit = defineEmits<{
  toggleSaved: [event: Event]
}>()

const config = useRuntimeConfig()
const eventsStore = useEventsStore()

const imageUrl = computed(() =>
  getEventListingImageUrl(
    props.event,
    String(config.public.apiBase ?? ''),
    `https://picsum.photos/seed/event-${props.event.id}/800/800`,
  ),
)

const { formatFromSource } = useCurrency()
const price = computed(() => getExploreEventPrice(props.event, formatFromSource))
const availability = computed(() => ticketAvailabilitySummary(props.event))
const locationLine = computed(() => getExploreLocationLine(props.event))
const categories = computed(() => exploreCategoryLabels(props.event).slice(0, 3))
const organizer = computed(() => exploreOrganizerName(props.event))
const live = computed(() => exploreLiveState(props.event))
const saved = computed(() => Boolean(props.event.is_saved) || eventsStore.isEventSaved(props.event.id))

const priceKindClass = computed(() => {
  if (price.value.kind === 'free') return 'bg-emerald-500/90 text-white'
  if (price.value.kind === 'mixed') return 'bg-amber-500/90 text-white'
  return 'bg-slate-950/75 text-white'
})

const priceKindLabel = computed(() => {
  if (price.value.kind === 'free') return 'Free'
  if (price.value.kind === 'mixed') return 'Free & paid'
  return 'Paid'
})
</script>

<template>
  <article
    class="group relative rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm overflow-hidden hover:shadow-lg hover:-translate-y-0.5 transition-all duration-200"
  >
    <NuxtLink
      :to="`/attendee/events/${event.id}`"
      :class="variant === 'list' ? 'flex flex-col sm:flex-row min-w-0' : 'flex flex-col min-w-0'"
    >
      <div
        :class="[
          'relative overflow-hidden shrink-0 bg-slate-100 dark:bg-slate-800',
          variant === 'list'
            ? 'aspect-[16/10] sm:aspect-auto sm:w-56 lg:w-64 sm:min-h-[11rem] sm:self-stretch'
            : 'aspect-[16/10]',
        ]"
      >
        <EventImage
          :src="imageUrl"
          :alt="event.title"
          class="absolute inset-0"
          img-class="transition-transform duration-500 group-hover:scale-[1.04]"
        />
        <div class="absolute inset-0 bg-gradient-to-t from-slate-950/55 via-transparent to-transparent pointer-events-none" />
        <span class="absolute left-3 top-3 rounded-lg bg-white/95 dark:bg-slate-900/95 px-2.5 py-1 text-[11px] font-black text-slate-900 dark:text-white shadow-sm">
          {{ formatExploreDateBadge(event.start_date) }}
        </span>
        <button
          type="button"
          class="absolute z-[1] right-3 top-3 rounded-full bg-white/95 dark:bg-slate-900/95 p-2 shadow-md transition-colors"
          :class="saved ? 'text-primary-500' : 'text-slate-500 hover:text-primary-500'"
          :disabled="saving"
          :aria-pressed="saved"
          :aria-label="saved ? 'Unsave event' : 'Save event'"
          @click.prevent.stop="emit('toggleSaved', event)"
        >
          <AppLucideIcon :name="saved ? 'favorite' : 'favorite_border'" class="text-lg" />
        </button>
        <span
          v-if="live"
          class="absolute left-3 top-11 inline-flex items-center gap-1 rounded-full bg-red-500 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white shadow-sm"
        >
          <span class="size-1.5 rounded-full bg-white animate-pulse" />
          Live
        </span>
        <div class="absolute bottom-3 left-3 right-12 flex flex-wrap gap-1.5 items-center">
          <span
            class="rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide backdrop-blur-sm"
            :class="priceKindClass"
          >
            {{ priceKindLabel }}
          </span>
          <span
            class="rounded-full bg-white/90 dark:bg-slate-900/90 px-2.5 py-0.5 text-[10px] font-bold text-slate-700 dark:text-slate-200 backdrop-blur-sm"
            :class="availability === 'Sold out' ? 'text-red-600 dark:text-red-400' : ''"
          >
            {{ availability }}
          </span>
        </div>
      </div>

      <div
        :class="[
          'p-4 flex-1 flex flex-col gap-2.5 min-w-0',
          variant === 'list' ? 'sm:py-4 sm:pr-4' : '',
        ]"
      >
        <div v-if="categories.length" class="flex flex-wrap gap-1.5">
          <span
            v-for="label in categories"
            :key="label"
            class="text-[10px] font-bold uppercase tracking-wide rounded-full bg-primary-500/10 text-primary-700 dark:text-primary-300 px-2 py-0.5"
          >
            {{ label }}
          </span>
        </div>
        <div>
          <p class="text-[11px] font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1">
            <AppLucideIcon name="schedule" class="text-sm" />
            <span class="truncate">{{ variant === 'list' ? formatExploreDateTimeLine(event.start_date) : formatExploreTime(event.start_date) }}</span>
          </p>
          <h3 class="text-base sm:text-lg font-bold text-slate-900 dark:text-white line-clamp-2 mt-1 group-hover:text-primary-600 dark:group-hover:text-primary-400 transition-colors">
            {{ event.title }}
          </h3>
        </div>
        <p class="flex items-center gap-1.5 text-sm text-slate-600 dark:text-slate-400">
          <AppLucideIcon name="location_on" class="text-base shrink-0 text-primary-500" />
          <span class="line-clamp-1">{{ locationLine }}</span>
        </p>
        <p class="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
          <AppLucideIcon name="person" class="text-sm shrink-0" />
          <span class="truncate">{{ organizer }}</span>
        </p>
        <p
          v-if="event.settings?.show_attendee_count"
          class="text-xs font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1"
        >
          <AppLucideIcon name="groups" class="text-sm" />
          {{ event.registered_count }} attending
        </p>
        <div class="mt-auto pt-2 flex items-center justify-between gap-3 border-t border-slate-100 dark:border-slate-800">
          <span
            class="text-sm font-bold tabular-nums"
            :class="price.kind === 'free' ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-900 dark:text-white'"
          >
            {{ price.label }}
          </span>
          <span class="inline-flex items-center gap-1 rounded-xl bg-primary-500 text-white text-xs font-bold px-3 py-2 group-hover:bg-primary-600 transition-colors">
            {{ availability === 'Sold out' ? 'Details' : 'View' }}
            <AppLucideIcon name="arrow_forward" class="text-sm" />
          </span>
        </div>
      </div>
    </NuxtLink>
  </article>
</template>
