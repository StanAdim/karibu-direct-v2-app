<script setup lang="ts">
import type { EventFeaturedHeroItem } from '~/types'
import { format } from 'date-fns'
import { getEventListingImageUrl } from '~/utils/eventImage'
import AppButton from '~/components/ui/AppButton.vue'

withDefaults(defineProps<{
  /** Rendered inside a modal: drops the card chrome and scrolls the list. */
  embedded?: boolean
}>(), {
  embedded: false
})

const emit = defineEmits<{
  changed: []
}>()

const eventsStore = useEventsStore()
const notifications = useNotifications()
const config = useRuntimeConfig()

const loading = ref(false)
const saving = ref(false)
const actionId = ref<string | null>(null)
const items = ref<EventFeaturedHeroItem[]>([])
const draggingIndex = ref<number | null>(null)

function slideImage(item: EventFeaturedHeroItem): string {
  return getEventListingImageUrl(item, String(config.public.apiBase))
}

function formatStart(iso: string): string {
  try {
    return format(new Date(iso), 'MMM d, yyyy')
  }
  catch {
    return '—'
  }
}

async function loadFeatured() {
  loading.value = true
  try {
    const rows = await eventsStore.fetchFeaturedSliderEvents(20)
    items.value = [...rows].sort((a, b) => a.featured_order - b.featured_order)
  }
  catch {
    items.value = []
    notifications.error({ title: 'Could not load featured slider events.' })
  }
  finally {
    loading.value = false
  }
}

async function persistOrder(next: EventFeaturedHeroItem[]) {
  if (!next.length) {
    items.value = []
    emit('changed')
    return
  }
  const previous = items.value
  items.value = next.map((row, index) => ({ ...row, featured_order: index + 1 }))
  saving.value = true
  try {
    const saved = await eventsStore.reorderFeaturedEvents(next.map(row => row.id))
    if (Array.isArray(saved) && saved.length) {
      items.value = [...saved].sort((a, b) => a.featured_order - b.featured_order)
    }
    emit('changed')
  }
  catch {
    items.value = previous
    notifications.error({ title: 'Could not update slider order.' })
  }
  finally {
    saving.value = false
  }
}

async function move(index: number, direction: -1 | 1) {
  const nextIndex = index + direction
  if (nextIndex < 0 || nextIndex >= items.value.length) return
  const copy = [...items.value]
  const [row] = copy.splice(index, 1)
  if (!row) return
  copy.splice(nextIndex, 0, row)
  await persistOrder(copy)
}

function onDragStart(index: number) {
  draggingIndex.value = index
}

function onDragOver(event: DragEvent, index: number) {
  event.preventDefault()
  if (draggingIndex.value == null || draggingIndex.value === index) return
}

async function onDrop(index: number) {
  const from = draggingIndex.value
  draggingIndex.value = null
  if (from == null || from === index) return
  const copy = [...items.value]
  const [row] = copy.splice(from, 1)
  if (!row) return
  copy.splice(index, 0, row)
  await persistOrder(copy)
}

async function unfeature(item: EventFeaturedHeroItem) {
  actionId.value = item.id
  try {
    await eventsStore.unfeatureEvent(item.id)
    notifications.success({ title: 'Removed from landing slider' })
    await loadFeatured()
    emit('changed')
  }
  catch {
    notifications.error({ title: 'Could not unfeature this event.' })
  }
  finally {
    actionId.value = null
  }
}

onMounted(() => {
  void loadFeatured()
})

defineExpose({ reload: loadFeatured })
</script>

<template>
  <section
    :class="embedded
      ? 'overflow-hidden'
      : 'overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900'"
  >
    <div
      class="flex flex-col gap-2 border-b border-slate-100 py-3 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between"
      :class="embedded ? 'pb-4 pr-10' : 'px-3'"
    >
      <div>
        <h2 class="text-base font-bold text-slate-900 dark:text-white">
          Landing slider order
        </h2>
        <p class="mt-0.5 text-sm font-medium text-slate-500 dark:text-slate-400">
          First row is the first slide. Drag or use the arrows to change the order.
        </p>
      </div>
      <AppButton
        color="neutral"
        size="sm"
        icon="i-lucide-refresh-cw"
        :disabled="saving"
        :loading="loading"
        @click="loadFeatured"
      >
        Refresh
      </AppButton>
    </div>

    <div v-if="loading" class="px-3 py-8">
      <LoadingState text="Loading featured events..." />
    </div>

    <div v-else-if="items.length === 0" class="px-3 py-8">
      <EmptyState
        icon="i-lucide-star"
        title="No featured events"
        description="Feature a published public event from the table below to add it to the homepage slider."
      />
    </div>

    <ol
      v-else
      class="divide-y divide-slate-100 dark:divide-slate-800"
      :class="embedded ? 'max-h-[75vh] overflow-y-auto' : ''"
    >
      <li
        v-for="(item, index) in items"
        :key="item.id"
        draggable="true"
        class="flex items-center gap-3 px-4 py-3 transition-colors sm:px-5"
        :class="draggingIndex === index ? 'bg-primary-50/80 dark:bg-primary-950/40' : 'bg-white dark:bg-slate-900'"
        @dragstart="onDragStart(index)"
        @dragover="onDragOver($event, index)"
        @drop.prevent="onDrop(index)"
        @dragend="draggingIndex = null"
      >
        <span
          class="flex size-8 shrink-0 cursor-grab items-center justify-center rounded-lg text-slate-400 active:cursor-grabbing"
          title="Drag to reorder"
        >
          <AppLucideIcon name="i-lucide-more-vertical" :size="16" />
        </span>
        <span class="flex size-8 shrink-0 items-center justify-center rounded-full bg-amber-100 text-xs font-bold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
          {{ index + 1 }}
        </span>
        <div class="size-12 shrink-0 overflow-hidden rounded-lg bg-slate-100 dark:bg-slate-800">
          <EventImage
            :src="slideImage(item)"
            :alt="item.title"
            compact
          />
        </div>
        <div class="min-w-0 flex-1">
          <p class="truncate font-bold text-slate-900 dark:text-white">
            {{ item.title }}
          </p>
          <p class="truncate text-xs font-medium text-slate-500 dark:text-slate-400">
            {{ formatStart(item.start_date) }}
            <span v-if="item.venue_label"> · {{ item.venue_label }}</span>
          </p>
        </div>
        <div class="flex shrink-0 items-center gap-1">
          <button
            type="button"
            class="inline-flex size-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 disabled:opacity-40 dark:hover:bg-slate-800"
            :disabled="saving || index === 0"
            aria-label="Move earlier in slider"
            @click="move(index, -1)"
          >
            <AppLucideIcon name="i-lucide-chevron-up" :size="16" />
          </button>
          <button
            type="button"
            class="inline-flex size-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 disabled:opacity-40 dark:hover:bg-slate-800"
            :disabled="saving || index === items.length - 1"
            aria-label="Move later in slider"
            @click="move(index, 1)"
          >
            <AppLucideIcon name="i-lucide-chevron-down" :size="16" />
          </button>
          <NuxtLink
            :to="`/admin/events/${item.id}`"
            class="inline-flex size-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="View event"
          >
            <AppLucideIcon name="i-lucide-eye" :size="16" />
          </NuxtLink>
          <button
            type="button"
            class="inline-flex size-8 items-center justify-center rounded-lg text-rose-600 hover:bg-rose-50 disabled:opacity-40 dark:hover:bg-rose-950/40"
            :disabled="actionId === item.id"
            aria-label="Remove from slider"
            @click="unfeature(item)"
          >
            <AppLucideIcon name="i-lucide-x" :size="16" />
          </button>
        </div>
      </li>
    </ol>
  </section>
</template>
