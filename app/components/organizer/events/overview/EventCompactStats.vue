<script setup lang="ts">
const props = defineProps<{
  registered: number
  capacity: number
  capacityPct: number
  sessions: number
  checkpoints: number
}>()

const utilisation = computed(() => Math.min(100, Math.max(0, props.capacityPct)))

const utilisationTone = computed(() => {
  if (props.capacity <= 0)
    return 'bg-gray-300 dark:bg-gray-600'
  if (props.capacityPct >= 90)
    return 'bg-red-500'
  if (props.capacityPct >= 70)
    return 'bg-amber-500'
  return 'bg-primary-500'
})
</script>

<template>
  <section aria-label="Event performance">
    <div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <article class="rounded-xl border border-gray-200/90 bg-surface-container-lowest p-3.5 shadow-sm dark:border-gray-800 dark:bg-gray-900/40">
        <div class="flex items-center justify-between gap-2">
          <p class="text-[11px] font-semibold uppercase tracking-wide text-on-surface-variant">
            Registered
          </p>
          <AppLucideIcon
            name="i-lucide-users"
            class="h-3.5 w-3.5 text-primary-500"
          />
        </div>
        <p class="mt-2 font-headline text-2xl font-bold tabular-nums leading-none text-on-surface">
          {{ registered.toLocaleString() }}
        </p>
        <p class="mt-1.5 text-[11px] text-on-surface-variant">
          Attendees registered
        </p>
      </article>

      <article class="rounded-xl border border-gray-200/90 bg-surface-container-lowest p-3.5 shadow-sm dark:border-gray-800 dark:bg-gray-900/40">
        <div class="flex items-center justify-between gap-2">
          <p class="text-[11px] font-semibold uppercase tracking-wide text-on-surface-variant">
            Capacity
          </p>
          <AppLucideIcon
            name="i-lucide-pie-chart"
            class="h-3.5 w-3.5 text-primary-500"
          />
        </div>
        <p class="mt-2 font-headline text-2xl font-bold tabular-nums leading-none text-on-surface">
          {{ capacity > 0 ? `${capacityPct}%` : '—' }}
        </p>
        <p class="mt-1.5 text-[11px] text-on-surface-variant">
          <template v-if="capacity > 0">
            {{ registered.toLocaleString() }} of {{ capacity.toLocaleString() }} seats
          </template>
          <template v-else>
            No capacity set
          </template>
        </p>
        <div
          class="mt-2 h-1.5 overflow-hidden rounded-full bg-gray-200/80 dark:bg-gray-800"
          role="progressbar"
          :aria-valuenow="utilisation"
          aria-valuemin="0"
          aria-valuemax="100"
          :aria-label="`Capacity utilisation ${capacityPct} percent`"
        >
          <div
            class="h-full rounded-full transition-all duration-300"
            :class="utilisationTone"
            :style="{ width: `${utilisation}%` }"
          />
        </div>
      </article>

      <article class="rounded-xl border border-gray-200/90 bg-surface-container-lowest p-3.5 shadow-sm dark:border-gray-800 dark:bg-gray-900/40">
        <div class="flex items-center justify-between gap-2">
          <p class="text-[11px] font-semibold uppercase tracking-wide text-on-surface-variant">
            Sessions
          </p>
          <AppLucideIcon
            name="i-lucide-presentation"
            class="h-3.5 w-3.5 text-primary-500"
          />
        </div>
        <p class="mt-2 font-headline text-2xl font-bold tabular-nums leading-none text-on-surface">
          {{ sessions.toLocaleString() }}
        </p>
        <p class="mt-1.5 text-[11px] text-on-surface-variant">
          {{ sessions === 1 ? 'Session on the agenda' : 'Sessions on the agenda' }}
        </p>
      </article>

      <article class="rounded-xl border border-gray-200/90 bg-surface-container-lowest p-3.5 shadow-sm dark:border-gray-800 dark:bg-gray-900/40">
        <div class="flex items-center justify-between gap-2">
          <p class="text-[11px] font-semibold uppercase tracking-wide text-on-surface-variant">
            Checkpoints
          </p>
          <AppLucideIcon
            name="i-lucide-qr-code"
            class="h-3.5 w-3.5 text-primary-500"
          />
        </div>
        <p class="mt-2 font-headline text-2xl font-bold tabular-nums leading-none text-on-surface">
          {{ checkpoints.toLocaleString() }}
        </p>
        <p class="mt-1.5 text-[11px] text-on-surface-variant">
          {{ checkpoints === 1 ? 'Check-in point' : 'Check-in points' }}
        </p>
      </article>
    </div>
  </section>
</template>
