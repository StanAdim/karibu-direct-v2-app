<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { DEFAULT_EVENT_COVER_FALLBACK } from '~/utils/eventImage'

/**
 * Event image with a graceful fallback: when there is no image, or the image
 * fails to load (404, blocked, offline), a clean gradient placeholder is shown
 * instead of the browser's broken-image icon and alt text.
 *
 * Fills its parent (`h-full w-full`). Pass `class` to position the root
 * (e.g. `absolute inset-0`) and `img-class` to style the `<img>` itself.
 */
const props = withDefaults(
  defineProps<{
    src?: string | null
    alt?: string
    imgClass?: string
    /** Lucide icon shown on the placeholder; set to '' to hide it. */
    icon?: string
    /** Hide the icon (useful for tiny thumbnails). */
    compact?: boolean
    loading?: 'lazy' | 'eager'
    decoding?: 'async' | 'sync' | 'auto'
  }>(),
  {
    src: null,
    alt: '',
    imgClass: '',
    icon: 'i-lucide-calendar-days',
    compact: false,
    loading: undefined,
    decoding: undefined
  }
)

const failed = ref(false)

const resolvedSrc = computed(() => {
  const s = props.src?.trim()
  // The shared stock fallback URL is treated as "no image" so we show the gradient instead.
  if (!s || s === DEFAULT_EVENT_COVER_FALLBACK)
    return null
  return s
})

const showImage = computed(() => Boolean(resolvedSrc.value) && !failed.value)

watch(resolvedSrc, () => {
  failed.value = false
})
</script>

<template>
  <img
    v-if="showImage"
    :src="resolvedSrc ?? undefined"
    :alt="alt"
    :loading="loading"
    :decoding="decoding"
    :class="['h-full w-full object-cover', imgClass]"
    @error="failed = true"
  >
  <div
    v-else
    role="img"
    :aria-label="alt || 'Event placeholder'"
    class="relative flex h-full w-full items-center justify-center overflow-hidden bg-gradient-to-br from-primary-600 via-primary-500 to-indigo-500"
  >
    <div
      class="pointer-events-none absolute -right-1/4 -top-1/3 h-3/4 w-3/4 rounded-full bg-white/10 blur-2xl"
      aria-hidden="true"
    />
    <div
      class="pointer-events-none absolute -bottom-1/3 -left-1/4 h-3/4 w-3/4 rounded-full bg-indigo-900/25 blur-2xl"
      aria-hidden="true"
    />
    <AppLucideIcon
      v-if="icon && !compact"
      :name="icon"
      class="relative h-1/3 max-h-16 min-h-5 w-1/3 max-w-16 min-w-5 text-white/55"
    />
  </div>
</template>
