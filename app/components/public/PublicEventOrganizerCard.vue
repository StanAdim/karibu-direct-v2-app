<script setup lang="ts">
import { computed } from 'vue'
import type { EventOrganizerOrganization } from '~/types'
import { resolveBackendMediaUrl } from '~/utils/mediaUrl'

interface PublicOrganizer {
  id: string
  email: string
  first_name: string
  last_name: string
  is_verified?: boolean
  organization?: EventOrganizerOrganization | null
}

const props = defineProps<{
  organizer: PublicOrganizer | null
  organizerName: string | null
  eventTitle: string
  registeredCount: number
  showAttendeeCount: boolean
  apiBase: string
}>()

const org = computed(() => props.organizer?.organization ?? null)

const displayName = computed(() => {
  if (org.value?.name?.trim()) return org.value.name.trim()
  if (props.organizerName?.trim()) return props.organizerName.trim()
  const o = props.organizer
  if (!o) return 'Organizer'
  return [o.first_name, o.last_name].filter(Boolean).join(' ').trim() || 'Organizer'
})

const initials = computed(() => {
  const parts = displayName.value.split(/\s+/).filter(Boolean)
  const a = parts[0]?.[0] ?? 'O'
  const b = parts.length > 1 ? parts[parts.length - 1]?.[0] : parts[0]?.[1]
  return `${a}${b ?? ''}`.toUpperCase()
})

const logoUrl = computed(() => {
  const path = org.value?.logo_url
  return resolveBackendMediaUrl(path, props.apiBase)
})

const locationLine = computed(() => {
  const o = org.value
  if (!o) return null
  const parts = [o.district, o.region, o.country].filter(Boolean)
  return parts.length ? parts.join(', ') : null
})

const contactEmail = computed(() => org.value?.contact_email || props.organizer?.email || null)

const websiteHref = computed(() => {
  const raw = org.value?.website?.trim()
  if (!raw) return null
  if (/^https?:\/\//i.test(raw)) return raw
  return `https://${raw}`
})

const websiteLabel = computed(() => {
  const href = websiteHref.value
  if (!href) return null
  try {
    return new URL(href).hostname.replace(/^www\./, '')
  }
  catch {
    return org.value?.website ?? null
  }
})

const typeLabel = computed(() => {
  const t = org.value?.type?.trim()
  if (!t) return null
  return t.replace(/[_-]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase())
})
</script>

<template>
  <section v-if="organizer" class="public-card-surface overflow-hidden">
    <div class="border-b border-slate-100 px-5 py-4 dark:border-slate-800">
      <p class="public-eyebrow">
        Organizer
      </p>
      <div class="mt-3 flex items-start gap-3">
        <img
          v-if="logoUrl"
          :src="logoUrl"
          :alt="`${displayName} logo`"
          class="size-14 shrink-0 rounded-2xl object-cover ring-2 ring-primary-500/20"
        >
        <div
          v-else
          class="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-primary-500/10 text-lg font-bold text-primary-600 ring-2 ring-primary-500/20 dark:text-primary-400"
          aria-hidden="true"
        >
          {{ initials }}
        </div>
        <div class="min-w-0 flex-1">
          <div class="flex flex-wrap items-center gap-2">
            <h2 class="truncate text-lg font-bold tracking-tight text-slate-900 dark:text-white">
              {{ displayName }}
            </h2>
            <span
              v-if="org?.verified || organizer.is_verified"
              class="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-300"
            >
              <AppLucideIcon name="check_circle" class="text-xs" />
              Verified
            </span>
          </div>
          <p v-if="typeLabel" class="mt-0.5 text-xs font-medium text-slate-500 dark:text-slate-400">
            {{ typeLabel }}
          </p>
          <p v-else-if="showAttendeeCount && registeredCount > 0" class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {{ registeredCount.toLocaleString() }} attending
          </p>
        </div>
      </div>
    </div>

    <div class="space-y-3 px-5 py-4">
      <p
        v-if="org?.description"
        class="line-clamp-4 text-sm leading-relaxed text-slate-600 dark:text-slate-300"
      >
        {{ org.description }}
      </p>
      <p v-else class="text-sm text-slate-500 dark:text-slate-400">
        Hosted by {{ displayName }}.
      </p>

      <ul class="space-y-2 text-sm text-slate-600 dark:text-slate-300">
        <li v-if="locationLine" class="flex items-start gap-2">
          <AppLucideIcon name="location_on" class="mt-0.5 shrink-0 text-primary-500" />
          <span>{{ locationLine }}</span>
        </li>
        <li v-if="websiteHref" class="flex items-start gap-2 min-w-0">
          <AppLucideIcon name="public" class="mt-0.5 shrink-0 text-primary-500" />
          <a
            :href="websiteHref"
            target="_blank"
            rel="noopener noreferrer"
            class="public-focus-ring truncate font-semibold text-primary-600 hover:underline dark:text-primary-400"
          >
            {{ websiteLabel }}
          </a>
        </li>
        <li v-if="org?.phone" class="flex items-start gap-2">
          <AppLucideIcon name="i-lucide-phone" class="mt-0.5 shrink-0 text-primary-500" />
          <a :href="`tel:${org.phone}`" class="public-focus-ring font-medium hover:text-primary-600">
            {{ org.phone }}
          </a>
        </li>
      </ul>

      <a
        v-if="contactEmail"
        :href="`mailto:${contactEmail}?subject=${encodeURIComponent('Question about: ' + eventTitle)}`"
        class="public-focus-ring btn-outline mt-1 inline-flex w-full min-h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm"
      >
        <AppLucideIcon name="mail" class="text-base" />
        Contact organizer
      </a>
    </div>
  </section>
</template>
