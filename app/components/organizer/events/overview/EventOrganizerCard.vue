<script setup lang="ts">
import { computed } from 'vue'
import EventOverviewSection from '~/components/organizer/events/overview/EventOverviewSection.vue'

const props = defineProps<{
  organizationName: string | null
  personName: string | null
  email: string | null
  contactEmail: string | null
  phone: string | null
  website: string | null
  roleLabel: string | null
}>()

const displayName = computed(() => props.organizationName || props.personName)

const initials = computed(() => {
  const n = displayName.value
  if (!n?.trim())
    return '?'
  const parts = n.trim().split(/\s+/)
  const a = parts[0]?.[0]
  const b = parts.length > 1 ? parts[parts.length - 1]?.[0] : parts[0]?.[1]
  return `${a ?? ''}${b ?? ''}`.toUpperCase() || '?'
})

const showPerson = computed(() => {
  const person = props.personName?.trim()
  const org = props.organizationName?.trim()
  return Boolean(org && person && person !== org)
})

const hasContact = computed(() =>
  Boolean(props.email || props.contactEmail || props.phone || props.website)
)

const websiteHref = computed(() => {
  const raw = props.website?.trim()
  if (!raw)
    return null
  if (/^https?:\/\//i.test(raw))
    return raw
  return `https://${raw}`
})
</script>

<template>
  <EventOverviewSection
    title="Organizer"
    icon="i-lucide-building-2"
  >
    <div
      v-if="!displayName && !hasContact && !roleLabel"
      class="rounded-lg border border-dashed border-gray-200 px-3 py-5 text-center text-sm text-on-surface-variant dark:border-gray-700"
    >
      Organizer details are not available for this event.
    </div>

    <div
      v-else
      class="flex gap-3"
    >
      <div
        class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-500/15 text-xs font-bold text-primary-600 dark:text-primary-300"
        aria-hidden="true"
      >
        {{ initials }}
      </div>
      <dl class="min-w-0 flex-1 space-y-2.5 text-sm">
        <div>
          <dt class="text-[11px] font-medium text-on-surface-variant">
            {{ organizationName ? 'Organisation' : 'Organizer' }}
          </dt>
          <dd class="mt-0.5 truncate font-semibold text-on-surface">
            {{ displayName || 'Not provided' }}
          </dd>
        </div>
        <div v-if="showPerson">
          <dt class="text-[11px] font-medium text-on-surface-variant">
            Contact
          </dt>
          <dd class="mt-0.5 truncate text-on-surface">
            {{ personName }}
          </dd>
        </div>
        <div v-if="roleLabel">
          <dt class="text-[11px] font-medium text-on-surface-variant">
            Role
          </dt>
          <dd class="mt-0.5 font-medium capitalize text-on-surface">
            {{ roleLabel }}
          </dd>
        </div>
        <div v-if="email || contactEmail || phone || website">
          <dt class="text-[11px] font-medium text-on-surface-variant">
            Contact details
          </dt>
          <dd class="mt-1 space-y-1 text-xs">
            <a
              v-if="email"
              :href="`mailto:${email}`"
              class="block truncate font-medium text-primary-600 hover:underline dark:text-primary-300"
            >
              {{ email }}
            </a>
            <a
              v-if="contactEmail && contactEmail !== email"
              :href="`mailto:${contactEmail}`"
              class="block truncate text-on-surface hover:text-primary-600"
            >
              {{ contactEmail }}
            </a>
            <a
              v-if="phone"
              :href="`tel:${phone}`"
              class="block text-on-surface hover:text-primary-600"
            >
              {{ phone }}
            </a>
            <a
              v-if="websiteHref"
              :href="websiteHref"
              target="_blank"
              rel="noopener noreferrer"
              class="block truncate text-on-surface hover:text-primary-600"
            >
              {{ website }}
            </a>
          </dd>
        </div>
      </dl>
    </div>
  </EventOverviewSection>
</template>
