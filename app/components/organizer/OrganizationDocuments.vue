<script setup lang="ts">
import type { OrganizationDocumentKind, OrganizationProfile } from '~/types/organizer'
import { resolveBackendMediaUrl } from '~/utils/mediaUrl'

const props = withDefaults(
  defineProps<{
    profile: OrganizationProfile
    /** Hide workspace-only banner from attendee application view. */
    includeBanner?: boolean
    canEdit?: boolean
    editTo?: string
  }>(),
  {
    includeBanner: true,
    canEdit: false,
    editTo: '/attendee/organizer/application/edit'
  }
)

const config = useRuntimeConfig()

function href(path: string | null | undefined): string | undefined {
  return resolveBackendMediaUrl(path, String(config.public.apiBase ?? ''))
}

function isImageUrl(url: string | undefined): boolean {
  if (!url) return false
  return /\.(png|jpe?g|webp|gif)(\?|$)/i.test(url) || url.includes('organization_logo')
}

const rows = computed(() => {
  const items: {
    kind: OrganizationDocumentKind
    label: string
    hint: string
    icon: string
    url: string | undefined
    required?: boolean
  }[] = [
    {
      kind: 'logo',
      label: 'Logo',
      hint: 'Shown on your organization profile',
      icon: 'i-lucide-image',
      url: href(props.profile.logo_url),
      required: true
    },
    {
      kind: 'verification_document',
      label: 'Verification document',
      hint: 'ID or letter confirming authority',
      icon: 'i-lucide-shield-check',
      url: href(props.profile.verification_document_url)
    },
    {
      kind: 'certificate',
      label: 'Certificate',
      hint: 'Registration or incorporation certificate',
      icon: 'i-lucide-award',
      url: href(props.profile.certificate_url)
    },
    {
      kind: 'business_license',
      label: 'Business license',
      hint: 'Trading license if applicable',
      icon: 'i-lucide-scroll-text',
      url: href(props.profile.business_license_url)
    }
  ]
  if (props.includeBanner) {
    items.splice(1, 0, {
      kind: 'banner',
      label: 'Banner',
      hint: 'Cover image for your organizer workspace',
      icon: 'i-lucide-panorama',
      url: href(props.profile.banner_url)
    })
  }
  return items
})

const uploadedCount = computed(() => rows.value.filter(r => r.url).length)
const missingRequired = computed(() => rows.value.filter(r => r.required && !r.url))
</script>

<template>
  <div class="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5">
    <div class="flex flex-wrap items-start justify-between gap-3 mb-4">
      <div>
        <h3 class="text-sm font-bold text-slate-900 dark:text-white">
          Documents
        </h3>
        <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          {{ uploadedCount }} of {{ rows.length }} uploaded
          <span
            v-if="missingRequired.length"
            class="text-amber-600 dark:text-amber-400"
          >
            · {{ missingRequired.length }} required missing
          </span>
        </p>
      </div>
      <AppButton
        v-if="canEdit"
        :to="editTo"
        size="sm"
        color="neutral"
        icon="i-lucide-upload"
      >
        Upload / replace
      </AppButton>
    </div>

    <ul class="space-y-2">
      <li
        v-for="row in rows"
        :key="row.kind"
        class="flex items-center gap-3 rounded-xl border border-slate-100 dark:border-slate-800 px-3 py-2.5"
      >
        <div
          class="size-11 rounded-lg bg-slate-100 dark:bg-slate-800 overflow-hidden shrink-0 flex items-center justify-center border border-slate-200/70 dark:border-slate-700"
        >
          <img
            v-if="row.url && isImageUrl(row.url)"
            :src="row.url"
            alt=""
            class="size-full object-cover"
          >
          <AppLucideIcon
            v-else
            :name="row.icon"
            :class="row.url ? 'text-primary-500' : 'text-slate-400'"
          />
        </div>
        <div class="min-w-0 flex-1">
          <div class="flex flex-wrap items-center gap-2">
            <p class="text-sm font-semibold text-slate-900 dark:text-white">
              {{ row.label }}
            </p>
            <span
              v-if="row.required"
              class="text-[10px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400"
            >
              Required
            </span>
            <span
              v-if="row.url"
              class="inline-flex items-center rounded-full bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold px-2 py-0.5"
            >
              Uploaded
            </span>
            <span
              v-else
              class="inline-flex items-center rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 text-[10px] font-bold px-2 py-0.5"
            >
              Missing
            </span>
          </div>
          <p class="text-xs text-slate-500 dark:text-slate-400 truncate">
            {{ row.hint }}
          </p>
        </div>
        <a
          v-if="row.url"
          :href="row.url"
          target="_blank"
          rel="noopener noreferrer"
          class="shrink-0 text-sm font-semibold text-primary-600 dark:text-primary-400 hover:underline"
        >
          View
        </a>
        <NuxtLink
          v-else-if="canEdit"
          :to="editTo"
          class="shrink-0 text-sm font-semibold text-amber-700 dark:text-amber-300 hover:underline"
        >
          Add
        </NuxtLink>
      </li>
    </ul>
  </div>
</template>
