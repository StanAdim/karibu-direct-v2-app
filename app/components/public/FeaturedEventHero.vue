<script setup lang="ts">
import type { EventFeaturedHeroItem } from '~/types'
import { getEventCoverImageUrl } from '~/utils/eventImage'
import SearchBar from '~/components/public/SearchBar.vue'

const SLIDE_MS = 880
const AUTOPLAY_MS = 6500
const RESUME_DELAY_MS = 1400

const props = withDefaults(defineProps<{
  events: EventFeaturedHeroItem[]
  loading?: boolean
  fallbackImage?: string
  title?: string
  highlight?: string
  subtitle?: string
  showSearch?: boolean
  showLocationSelect?: boolean
  locations?: string[]
}>(), {
  loading: false,
  title: 'Discover amazing events',
  highlight: ' near you',
  subtitle: 'Find concerts, workshops, and meetups happening in your city — curated for discovery, built for memories.',
  showSearch: true,
  showLocationSelect: true,
})

const emit = defineEmits<{
  search: [query: string, location?: string]
}>()

const config = useRuntimeConfig()
const searchQuery = ref('')
const selectedLocation = ref('')
const activeIndex = ref(0)
const leavingIndex = ref<number | null>(null)
const direction = ref<1 | -1>(1)
const paused = ref(false)
const sliderRoot = ref<HTMLElement | null>(null)
let leavingTimer: ReturnType<typeof setTimeout> | null = null
let resumeTimerHandle: ReturnType<typeof setTimeout> | null = null

const prefersReducedMotion = usePreferredReducedMotion()
const reduceMotion = computed(() => prefersReducedMotion.value === 'reduce')
const slides = computed(() => props.events)
const hasSlides = computed(() => slides.value.length > 0)

const fallbackCover = computed(() =>
  props.fallbackImage
  || `${config.public.appBase}/images/defaults/events-1.png`
)

/** Slides whose cover failed to load; they fall back to the default cover. */
const failedCoverIds = ref<Set<string>>(new Set())

function onCoverError(item: EventFeaturedHeroItem): void {
  if (failedCoverIds.value.has(String(item.id))) return
  failedCoverIds.value = new Set(failedCoverIds.value).add(String(item.id))
}

function coverFor(item: EventFeaturedHeroItem): string {
  if (failedCoverIds.value.has(String(item.id)))
    return fallbackCover.value
  return getEventCoverImageUrl(
    item.cover_image,
    String(config.public.apiBase ?? ''),
    fallbackCover.value
  )
}

function wrapIndex(index: number): number {
  const total = slides.value.length
  if (total === 0) return 0
  return ((index % total) + total) % total
}

const preloadUrls = computed(() => {
  if (!hasSlides.value) return [fallbackCover.value]
  const total = slides.value.length
  const indexes = new Set([
    activeIndex.value,
    wrapIndex(activeIndex.value + 1),
    wrapIndex(activeIndex.value - 1)
  ])
  return [...indexes].map(i => coverFor(slides.value[i]!))
})

function formatSlideDate(iso: string, timezone?: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  try {
    return d.toLocaleDateString('en-GB', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: timezone || undefined
    })
  }
  catch {
    return d.toLocaleDateString('en-GB', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    })
  }
}

function goTo(index: number, explicitDirection?: 1 | -1): void {
  const total = slides.value.length
  if (total === 0) return
  const nextIndex = wrapIndex(index)
  if (nextIndex === activeIndex.value) return

  if (explicitDirection) {
    direction.value = explicitDirection
  }
  else {
    const forward = (nextIndex - activeIndex.value + total) % total
    const backward = (activeIndex.value - nextIndex + total) % total
    direction.value = forward <= backward ? 1 : -1
  }

  if (!reduceMotion.value) {
    leavingIndex.value = activeIndex.value
    if (leavingTimer) clearTimeout(leavingTimer)
    leavingTimer = setTimeout(() => {
      leavingIndex.value = null
    }, SLIDE_MS)
  }

  activeIndex.value = nextIndex
}

function next(): void {
  goTo(activeIndex.value + 1, 1)
}

function prev(): void {
  goTo(activeIndex.value - 1, -1)
}

function handleSearch(): void {
  emit('search', searchQuery.value, selectedLocation.value.trim() || undefined)
}

watch(slides, (nextSlides) => {
  if (activeIndex.value >= nextSlides.length) {
    activeIndex.value = 0
    leavingIndex.value = null
  }
})

const { pause: pauseTimer, resume: resumeTimer } = useIntervalFn(
  () => {
    if (paused.value || reduceMotion.value) return
    if (slides.value.length < 2) return
    next()
  },
  AUTOPLAY_MS,
  { immediate: true }
)

function clearResumeDelay(): void {
  if (resumeTimerHandle) {
    clearTimeout(resumeTimerHandle)
    resumeTimerHandle = null
  }
}

function pauseAutoplay(): void {
  paused.value = true
  pauseTimer()
  clearResumeDelay()
}

function resumeAutoplay(): void {
  if (reduceMotion.value || slides.value.length < 2) {
    paused.value = false
    pauseTimer()
    return
  }
  clearResumeDelay()
  resumeTimerHandle = setTimeout(() => {
    paused.value = false
    resumeTimer()
    resumeTimerHandle = null
  }, RESUME_DELAY_MS)
}

function onNav(action: 'next' | 'prev'): void {
  pauseAutoplay()
  if (action === 'next') next()
  else prev()
}

function onDot(index: number): void {
  pauseAutoplay()
  goTo(index)
}

function onKeydown(event: KeyboardEvent): void {
  if (!hasSlides.value) return
  if (event.key === 'ArrowRight') {
    event.preventDefault()
    onNav('next')
  }
  else if (event.key === 'ArrowLeft') {
    event.preventDefault()
    onNav('prev')
  }
}

function slideState(index: number): 'active' | 'leaving' | 'idle' {
  if (index === activeIndex.value) return 'active'
  if (index === leavingIndex.value) return 'leaving'
  return 'idle'
}

onMounted(() => {
  if (reduceMotion.value) pauseTimer()
})

onUnmounted(() => {
  if (leavingTimer) clearTimeout(leavingTimer)
  clearResumeDelay()
})
</script>

<template>
  <section class="relative isolate px-4 pb-2 pt-3 sm:px-6 sm:pt-4 md:pb-3">
    <div
      class="pointer-events-none absolute h-0 w-0 overflow-hidden opacity-0"
      aria-hidden="true"
    >
      <img
        v-for="url in preloadUrls"
        :key="url"
        :src="url"
        alt=""
      >
    </div>

    <div class="public-container !px-0 sm:!px-0 lg:!px-0">
      <div
        ref="sliderRoot"
        class="featured-hero relative mx-auto max-w-7xl overflow-hidden rounded-[var(--radius-public-hero)]
          h-[13.5rem] sm:h-[16.5rem] md:h-[19.5rem] lg:h-[21.5rem]
          shadow-[0_32px_80px_-24px_rgb(15_23_42_/_0.35)] ring-1 ring-white/10 dark:ring-white/5"
        :class="{ 'featured-hero--reduce': reduceMotion }"
        :style="{ '--hero-dir': String(direction) }"
        role="region"
        aria-roledescription="carousel"
        aria-label="Featured events"
        tabindex="0"
        @mouseenter="pauseAutoplay"
        @mouseleave="resumeAutoplay"
        @focusin="pauseAutoplay"
        @focusout="resumeAutoplay"
        @pointerdown="pauseAutoplay"
        @keydown="onKeydown"
      >
        <div class="absolute inset-0 bg-slate-950" aria-hidden="true" />

        <div
          v-if="loading && !hasSlides"
          class="absolute inset-0 animate-pulse bg-gradient-to-br from-primary-900 via-slate-900 to-violet-950"
          aria-hidden="true"
        />

        <template v-else-if="!hasSlides">
          <div class="featured-hero__fallback absolute inset-0">
            <img
              :src="fallbackCover"
              alt=""
              class="featured-hero__media featured-hero__media--fallback absolute inset-0 size-full object-cover"
              decoding="async"
              fetchpriority="high"
            >
          </div>
          <div
            class="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/55 to-slate-900/20"
            aria-hidden="true"
          />
          <div
            class="absolute inset-0 bg-gradient-to-br from-primary-600/25 via-transparent to-violet-900/30 mix-blend-soft-light"
            aria-hidden="true"
          />
          <div class="relative z-10 flex h-full flex-col justify-end px-5 pb-6 sm:px-8 md:px-10 md:pb-8">
            <p class="mb-2 text-[0.65rem] font-bold uppercase tracking-[0.28em] text-primary-200/95">
              {{ config.public.appName }}
            </p>
            <h1 class="max-w-3xl text-balance text-2xl font-bold leading-tight tracking-tight text-white sm:text-3xl md:text-4xl">
              {{ title }}<span
                v-if="highlight"
                class="bg-gradient-to-r from-primary-200 via-white to-violet-200 bg-clip-text font-semibold text-transparent"
              >{{ highlight }}</span>
            </h1>
            <p
              v-if="subtitle"
              class="mt-2 max-w-xl text-pretty text-sm leading-relaxed text-white/85 sm:text-base"
            >
              {{ subtitle }}
            </p>
          </div>
        </template>

        <template v-else>
          <div
            v-for="(item, index) in slides"
            :key="item.id"
            class="featured-hero__slide"
            :class="`is-${slideState(index)}`"
            :aria-hidden="index !== activeIndex"
          >
            <div class="featured-hero__media-wrap">
              <img
                :src="coverFor(item)"
                :alt="item.title"
                class="featured-hero__media"
                decoding="async"
                :fetchpriority="index === activeIndex ? 'high' : 'low'"
                @error="onCoverError(item)"
              >
            </div>
            <div
              class="absolute inset-x-0 bottom-0 h-[70%] bg-gradient-to-t from-slate-950 via-slate-950/70 to-transparent"
              aria-hidden="true"
            />
            <div
              class="absolute inset-0 bg-gradient-to-br from-primary-900/25 via-transparent to-violet-950/20 mix-blend-multiply"
              aria-hidden="true"
            />

            <div class="featured-hero__copy relative z-10 flex h-full flex-col justify-end px-12 pb-7 sm:px-16 sm:pb-8 md:px-20 md:pb-9">
              <p class="featured-hero__line mb-1.5 text-[0.65rem] font-bold uppercase tracking-[0.26em] text-primary-200/95">
                Featured event
              </p>
              <h1 class="featured-hero__line max-w-3xl text-balance text-xl font-bold leading-tight tracking-tight text-white sm:text-3xl md:text-4xl">
                {{ item.title }}
              </h1>
              <div class="featured-hero__line mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-white/90 sm:text-base">
                <span class="inline-flex items-center gap-1.5">
                  <AppLucideIcon name="i-lucide-calendar" class="size-4 shrink-0 opacity-80" aria-hidden="true" />
                  {{ formatSlideDate(item.start_date, item.timezone) }}
                </span>
                <span class="inline-flex items-center gap-1.5">
                  <AppLucideIcon name="i-lucide-map-pin" class="size-4 shrink-0 opacity-80" aria-hidden="true" />
                  {{ item.venue_label }}
                </span>
              </div>
              <div class="featured-hero__line mt-4">
                <NuxtLink
                  :to="item.registration_url || `/explore-events/${item.slug}`"
                  class="featured-hero__cta public-focus-ring inline-flex min-h-10 items-center rounded-xl bg-white px-5 text-sm font-bold text-primary-700 shadow-lg shadow-slate-950/30"
                >
                  View Event / Register
                </NuxtLink>
              </div>
            </div>
          </div>

          <button
            v-if="slides.length > 1"
            type="button"
            class="featured-hero__nav public-focus-ring absolute left-3 top-1/2 z-20 flex size-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-slate-800 shadow-md backdrop-blur-sm sm:left-4 sm:size-10"
            aria-label="Previous featured event"
            @click="onNav('prev')"
          >
            <AppLucideIcon name="i-lucide-chevron-left" class="size-5" aria-hidden="true" />
          </button>
          <button
            v-if="slides.length > 1"
            type="button"
            class="featured-hero__nav public-focus-ring absolute right-3 top-1/2 z-20 flex size-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-slate-800 shadow-md backdrop-blur-sm sm:right-4 sm:size-10"
            aria-label="Next featured event"
            @click="onNav('next')"
          >
            <AppLucideIcon name="i-lucide-chevron-right" class="size-5" aria-hidden="true" />
          </button>

          <div
            v-if="slides.length > 1"
            class="absolute bottom-3 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1.5"
            role="tablist"
            aria-label="Featured event slides"
          >
            <button
              v-for="(item, index) in slides"
              :key="`dot-${item.id}`"
              type="button"
              class="featured-hero__dot public-focus-ring"
              :class="{ 'is-active': index === activeIndex }"
              role="tab"
              :aria-selected="index === activeIndex"
              :aria-label="`Show ${item.title}`"
              @click="onDot(index)"
            />
          </div>
        </template>
      </div>

      <div
        v-if="showSearch"
        class="relative z-10 mx-auto mt-3 max-w-4xl px-2 sm:mt-4 sm:px-4 animate-slide-up"
      >
        <SearchBar
          v-model:search="searchQuery"
          v-model:location="selectedLocation"
          :show-location-select="showLocationSelect"
          :locations="props.locations"
          @submit="handleSearch"
        />
      </div>
    </div>
  </section>
</template>

<style scoped>
.featured-hero {
  --hero-ease: cubic-bezier(0.22, 1, 0.36, 1);
  --hero-slide: 880ms;
  --hero-dir: 1;
}

.featured-hero__slide {
  position: absolute;
  inset: 0;
  z-index: 0;
  opacity: 0;
  pointer-events: none;
  transform: translate3d(calc(var(--hero-dir) * 3.25%), 0, 0);
  transition:
    opacity var(--hero-slide) var(--hero-ease),
    transform var(--hero-slide) var(--hero-ease);
  will-change: opacity, transform;
  backface-visibility: hidden;
}

.featured-hero__slide.is-active {
  z-index: 2;
  opacity: 1;
  pointer-events: auto;
  transform: translate3d(0, 0, 0);
}

.featured-hero__slide.is-leaving {
  z-index: 1;
  opacity: 0;
  pointer-events: none;
  transform: translate3d(calc(var(--hero-dir) * -3.25%), 0, 0);
}

.featured-hero__media-wrap {
  position: absolute;
  inset: 0;
  overflow: hidden;
}

.featured-hero__media {
  position: absolute;
  inset: -6%;
  width: 112%;
  height: 112%;
  max-width: none;
  object-fit: cover;
  transform: scale(1.04) translate3d(0, 0, 0);
  transform-origin: 50% 50%;
  will-change: transform;
  backface-visibility: hidden;
}

.featured-hero__slide.is-active .featured-hero__media,
.featured-hero__slide.is-leaving .featured-hero__media {
  animation: featured-kenburns 14s cubic-bezier(0.22, 1, 0.36, 1) forwards;
}

.featured-hero__media--fallback {
  inset: -6%;
  width: 112%;
  height: 112%;
  animation: featured-kenburns 18s cubic-bezier(0.22, 1, 0.36, 1) forwards;
}

.featured-hero__copy {
  z-index: 3;
}

.featured-hero__copy .featured-hero__line {
  opacity: 1;
  transform: translate3d(0, 0, 0);
}

.featured-hero__slide.is-active .featured-hero__line {
  animation: featured-fade-up 800ms cubic-bezier(0.22, 1, 0.36, 1) both;
}

.featured-hero__slide.is-active .featured-hero__line:nth-child(1) { animation-delay: 90ms; }
.featured-hero__slide.is-active .featured-hero__line:nth-child(2) { animation-delay: 170ms; }
.featured-hero__slide.is-active .featured-hero__line:nth-child(3) { animation-delay: 250ms; }
.featured-hero__slide.is-active .featured-hero__line:nth-child(4) { animation-delay: 340ms; }

.featured-hero__cta {
  transition:
    transform 420ms var(--hero-ease),
    background-color 420ms var(--hero-ease);
}

.featured-hero__cta:hover {
  transform: translate3d(0, -1px, 0);
  background-color: rgb(248 250 252);
}

.featured-hero__nav {
  transition:
    transform 420ms var(--hero-ease),
    background-color 420ms var(--hero-ease),
    box-shadow 420ms var(--hero-ease);
}

.featured-hero__nav:hover {
  transform: translateY(-50%) scale(1.06);
  background-color: #fff;
}

.featured-hero__nav:active {
  transform: translateY(-50%) scale(0.96);
}

.featured-hero__dot {
  height: 0.5rem;
  width: 0.5rem;
  border-radius: 9999px;
  background: rgb(255 255 255 / 0.42);
  transition:
    width 520ms var(--hero-ease),
    background-color 520ms var(--hero-ease),
    transform 420ms var(--hero-ease);
}

.featured-hero__dot:hover {
  background: rgb(255 255 255 / 0.72);
}

.featured-hero__dot.is-active {
  width: 1.35rem;
  background: #fff;
}

@keyframes featured-kenburns {
  from {
    transform: scale(1.04) translate3d(0, 0, 0);
  }
  to {
    transform: scale(1.11) translate3d(-1.6%, -0.7%, 0);
  }
}

@keyframes featured-fade-up {
  from {
    opacity: 0;
    transform: translate3d(0, 14px, 0);
  }
  to {
    opacity: 1;
    transform: translate3d(0, 0, 0);
  }
}

.featured-hero--reduce .featured-hero__slide,
.featured-hero--reduce .featured-hero__slide.is-leaving {
  opacity: 0;
  transform: none;
  transition: opacity 160ms linear;
}

.featured-hero--reduce .featured-hero__slide.is-active {
  opacity: 1;
  transform: none;
}

.featured-hero--reduce .featured-hero__media,
.featured-hero--reduce .featured-hero__media--fallback,
.featured-hero--reduce .featured-hero__slide.is-active .featured-hero__media,
.featured-hero--reduce .featured-hero__slide.is-leaving .featured-hero__media {
  inset: 0;
  width: 100%;
  height: 100%;
  transform: none;
  animation: none;
}

.featured-hero--reduce .featured-hero__copy .featured-hero__line,
.featured-hero--reduce .featured-hero__slide.is-active .featured-hero__line {
  opacity: 1;
  transform: none;
  animation: none;
}

.featured-hero--reduce .featured-hero__cta:hover,
.featured-hero--reduce .featured-hero__nav:hover,
.featured-hero--reduce .featured-hero__nav:active {
  transform: none;
}

@media (prefers-reduced-motion: reduce) {
  .featured-hero__slide,
  .featured-hero__slide.is-leaving {
    opacity: 0;
    transform: none;
    transition: opacity 160ms linear;
  }

  .featured-hero__slide.is-active {
    opacity: 1;
    transform: none;
  }

  .featured-hero__media,
  .featured-hero__media--fallback,
  .featured-hero__slide.is-active .featured-hero__media,
  .featured-hero__slide.is-leaving .featured-hero__media {
    inset: 0;
    width: 100%;
    height: 100%;
    transform: none;
    animation: none;
  }

  .featured-hero__copy .featured-hero__line,
  .featured-hero__slide.is-active .featured-hero__line {
    opacity: 1;
    transform: none;
    animation: none;
  }
}

@media (max-width: 640px) {
  .featured-hero__slide {
    transform: translate3d(calc(var(--hero-dir) * 2.25%), 0, 0);
  }

  .featured-hero__slide.is-leaving {
    transform: translate3d(calc(var(--hero-dir) * -2.25%), 0, 0);
  }
}
</style>
