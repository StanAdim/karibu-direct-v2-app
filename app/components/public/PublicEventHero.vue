<script setup lang="ts">
defineProps<{
  title: string
  shortDescription?: string | null
  heroImage: string
  categoryLabels: string[]
  statusLabel: string
  statusClass: string
  featured: boolean
  formattedRange: string
  timezone: string
  locationLabel: string
  venueTypeLabel: string
  organizerLabel: string | null
  ticketStatusLabel: string
  capacityPercent: number
}>()
</script>

<template>
  <section class="overflow-hidden rounded-[var(--radius-public-hero)] bg-slate-950 shadow-[var(--shadow-public-float)] ring-1 ring-white/10">
    <div class="relative min-h-[280px] aspect-[16/9] lg:aspect-[21/9]">
      <EventImage
        :src="heroImage"
        :alt="title"
        class="absolute inset-0"
        img-class="transition-transform duration-[1.4s] ease-out will-change-transform motion-safe:hover:scale-[1.03]"
      />
      <div class="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/55 to-primary-900/20" />
      <div class="absolute inset-0 bg-gradient-to-r from-slate-950/50 via-transparent to-transparent" />

      <div class="absolute inset-0 flex flex-col justify-end gap-4 p-5 sm:p-8 lg:p-10">
        <div class="flex flex-wrap items-center gap-2">
          <span
            v-for="cat in categoryLabels.slice(0, 4)"
            :key="cat"
            class="rounded-full border border-white/10 bg-white/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-white backdrop-blur-sm"
          >
            {{ cat }}
          </span>
          <span
            :class="['rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wide backdrop-blur-sm', statusClass]"
          >
            {{ statusLabel }}
          </span>
          <span
            v-if="featured"
            class="rounded-full bg-amber-400/90 px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-slate-950"
          >
            Featured
          </span>
        </div>

        <div class="max-w-3xl space-y-3">
          <h1 class="text-balance text-3xl font-bold tracking-tight text-white sm:text-4xl lg:text-[2.65rem]">
            {{ title }}
          </h1>
          <p v-if="shortDescription" class="max-w-2xl text-sm leading-relaxed text-white/85 sm:text-base line-clamp-3">
            {{ shortDescription }}
          </p>
        </div>

        <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 text-sm text-white/95">
          <div class="flex items-start gap-2">
            <AppLucideIcon name="calendar_today" class="mt-0.5 shrink-0 text-primary-300" />
            <div>
              <p class="text-[11px] font-bold uppercase tracking-wide text-white/60">
                When
              </p>
              <p class="font-semibold leading-snug">
                {{ formattedRange }}
              </p>
              <p class="text-xs text-white/55">
                {{ timezone }}
              </p>
            </div>
          </div>
          <div class="flex min-w-0 items-start gap-2">
            <AppLucideIcon name="location_on" class="mt-0.5 shrink-0 text-primary-300" />
            <div class="min-w-0">
              <p class="text-[11px] font-bold uppercase tracking-wide text-white/60">
                {{ venueTypeLabel }}
              </p>
              <p class="truncate font-semibold leading-snug">
                {{ locationLabel }}
              </p>
            </div>
          </div>
          <div class="flex min-w-0 items-start gap-2">
            <AppLucideIcon name="groups" class="mt-0.5 shrink-0 text-primary-300" />
            <div class="min-w-0">
              <p class="text-[11px] font-bold uppercase tracking-wide text-white/60">
                Organizer
              </p>
              <p class="truncate font-semibold leading-snug">
                {{ organizerLabel || '—' }}
              </p>
            </div>
          </div>
          <div class="flex items-start gap-2">
            <AppLucideIcon name="i-lucide-ticket" class="mt-0.5 shrink-0 text-primary-300" />
            <div class="w-full">
              <p class="text-[11px] font-bold uppercase tracking-wide text-white/60">
                Tickets
              </p>
              <p class="font-semibold leading-snug">
                {{ ticketStatusLabel }}
              </p>
              <div class="mt-2 h-1 max-w-[140px] overflow-hidden rounded-full bg-white/15">
                <div
                  class="h-full rounded-full bg-primary-400 transition-all duration-500"
                  :style="{ width: `${capacityPercent}%` }"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>
