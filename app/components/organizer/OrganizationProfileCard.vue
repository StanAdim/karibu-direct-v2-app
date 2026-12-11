<script setup lang="ts">
import type { OrganizationProfile } from '~/types/organizer'
import { resolveBackendMediaUrl } from '~/utils/mediaUrl'

const props = withDefaults(
  defineProps<{
    profile: OrganizationProfile
    dense?: boolean
    /** Show contact, website, and location blocks. */
    detailed?: boolean
  }>(),
  {
    dense: false,
    detailed: false
  }
)

const config = useRuntimeConfig()
const logoSrc = computed(() =>
  resolveBackendMediaUrl(props.profile.logo_url, String(config.public.apiBase ?? ''))
)

const locationLine = computed(() => {
  const parts = [
    props.profile.address,
    props.profile.ward,
    props.profile.district,
    props.profile.region,
    props.profile.country
  ].filter(Boolean)
  return parts.length ? parts.join(', ') : null
})

const websiteHref = computed(() => {
  const w = props.profile.website?.trim()
  if (!w) return null
  return w.startsWith('http') ? w : `https://${w}`
})
</script>

<template>
  <div
    :class="[
      'rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm overflow-hidden',
      dense ? 'p-4' : 'p-5 sm:p-6'
    ]"
  >
    <div class="flex flex-col sm:flex-row sm:items-start gap-4">
      <div
        class="size-16 sm:size-20 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center overflow-hidden shrink-0 border border-slate-200/80 dark:border-slate-700"
      >
        <img
          v-if="logoSrc"
          :src="logoSrc"
          :alt="`${profile.organization_name} logo`"
          class="size-full object-cover"
        >
        <AppLucideIcon
          v-else
          name="apartment"
          class="text-3xl text-slate-400"
        />
      </div>
      <div class="min-w-0 flex-1 space-y-2">
        <div class="flex flex-wrap items-center gap-2">
          <h3 class="text-lg font-bold text-slate-900 dark:text-white truncate">
            {{ profile.organization_name }}
          </h3>
          <OrganizationStatusBadge
            :status="profile.status"
            size="sm"
          />
        </div>
        <p class="text-sm text-slate-600 dark:text-slate-400 line-clamp-3">
          {{ profile.description }}
        </p>
        <dl class="grid gap-2 sm:grid-cols-2 text-sm">
          <div>
            <dt class="text-slate-500 dark:text-slate-400">
              Type
            </dt>
            <dd class="font-medium text-slate-900 dark:text-white capitalize">
              {{ profile.organization_type.replaceAll('_', ' ') }}
            </dd>
          </div>
          <div>
            <dt class="text-slate-500 dark:text-slate-400">
              Registration
            </dt>
            <dd class="font-medium text-slate-900 dark:text-white font-mono text-xs sm:text-sm">
              {{ profile.registration_number }}
            </dd>
          </div>
          <div v-if="detailed && profile.tax_number">
            <dt class="text-slate-500 dark:text-slate-400">
              Tax number
            </dt>
            <dd class="font-medium text-slate-900 dark:text-white font-mono text-xs sm:text-sm">
              {{ profile.tax_number }}
            </dd>
          </div>
        </dl>
      </div>
    </div>

    <div
      v-if="detailed"
      class="mt-5 pt-5 border-t border-slate-100 dark:border-slate-800 grid gap-4 sm:grid-cols-2"
    >
      <div class="space-y-2.5">
        <p class="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
          Contact
        </p>
        <a
          :href="`mailto:${profile.email}`"
          class="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200 hover:text-primary-600 dark:hover:text-primary-400"
        >
          <AppLucideIcon
            name="i-lucide-mail"
            class="text-slate-400 shrink-0"
          />
          <span class="truncate">{{ profile.email }}</span>
        </a>
        <a
          :href="`tel:${profile.phone_number}`"
          class="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200 hover:text-primary-600 dark:hover:text-primary-400"
        >
          <AppLucideIcon
            name="i-lucide-phone"
            class="text-slate-400 shrink-0"
          />
          <span>{{ profile.phone_number }}</span>
        </a>
        <a
          v-if="websiteHref"
          :href="websiteHref"
          target="_blank"
          rel="noopener noreferrer"
          class="flex items-center gap-2 text-sm text-primary-600 dark:text-primary-400 hover:underline"
        >
          <AppLucideIcon
            name="i-lucide-globe"
            class="shrink-0"
          />
          <span class="truncate">{{ profile.website }}</span>
        </a>
      </div>
      <div class="space-y-2.5">
        <p class="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
          Location
        </p>
        <p
          v-if="locationLine"
          class="flex items-start gap-2 text-sm text-slate-700 dark:text-slate-200"
        >
          <AppLucideIcon
            name="i-lucide-map-pin"
            class="text-slate-400 shrink-0 mt-0.5"
          />
          <span>{{ locationLine }}</span>
        </p>
        <p
          v-else
          class="text-sm text-slate-400"
        >
          No location provided
        </p>
      </div>
    </div>
  </div>
</template>
