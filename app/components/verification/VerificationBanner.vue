<script setup lang="ts">
import type { VerificationChannel } from '~/types'

interface Props {
  /** Page where the user can add a missing phone number. */
  profilePath?: string
}

withDefaults(defineProps<Props>(), {
  profilePath: '/attendee/profile'
})

const store = useVerificationStore()

const rows = computed(() =>
  store.pendingChannels.map((channel) => {
    const info = store.status?.[channel]
    const label = channel === 'email' ? 'email address' : 'phone number'
    return {
      channel,
      label,
      icon: channel === 'email' ? 'i-lucide-mail' : 'i-lucide-phone',
      value: info?.masked_value ?? null,
      hasValue: Boolean(info?.has_value)
    }
  })
)

const headline = computed(() => {
  const names = rows.value.map(r => r.label)
  return `Verify your ${names.join(' and ')} to keep full access`
})

function start(channel: VerificationChannel) {
  store.openModal(channel, 'verify')
}
</script>

<template>
  <!--
    Intentionally has no close button: it stays until every enabled channel is verified,
    and it disappears on its own when the admin disables verification.
  -->
  <section
    v-if="rows.length"
    class="mb-4 overflow-hidden rounded-2xl border-2 border-red-500 bg-red-50 shadow-md shadow-red-500/10 dark:border-red-500/70 dark:bg-red-950/30"
    role="alert"
    aria-live="polite"
    data-testid="verification-banner"
  >
    <div class="flex items-start gap-3 bg-red-600 px-4 py-2.5 text-white">
      <AppLucideIcon
        name="i-lucide-alert-triangle"
        class="mt-0.5 shrink-0 text-lg"
      />
      <div class="min-w-0">
        <p class="text-sm font-bold uppercase tracking-wide">
          Action required: account not verified
        </p>
        <p class="text-sm text-red-50">
          {{ headline }}.
          <template v-if="store.blockedAction">
            That action was blocked until you finish verifying.
          </template>
        </p>
      </div>
    </div>

    <ul class="divide-y divide-red-200 dark:divide-red-900/60">
      <li
        v-for="row in rows"
        :key="row.channel"
        class="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:gap-4"
      >
        <div class="flex min-w-0 items-center gap-3">
          <span class="flex size-9 shrink-0 items-center justify-center rounded-full bg-red-100 text-red-700 dark:bg-red-900/50 dark:text-red-200">
            <AppLucideIcon
              :name="row.icon"
              class="text-base"
            />
          </span>
          <div class="min-w-0">
            <p class="text-sm font-semibold capitalize text-slate-900 dark:text-white">
              {{ row.label }}
              <span class="ml-1 rounded-full bg-red-600 px-2 py-0.5 text-[11px] font-bold uppercase text-white normal-case">Not verified</span>
            </p>
            <p class="truncate text-sm text-slate-600 dark:text-slate-300">
              <template v-if="row.hasValue">
                {{ row.value }}
              </template>
              <template v-else>
                No {{ row.label }} on your account yet.
              </template>
            </p>
          </div>
        </div>

        <div class="sm:ml-auto">
          <AppButton
            v-if="row.hasValue"
            color="danger"
            size="sm"
            icon="i-lucide-shield-check"
            @click="start(row.channel)"
          >
            Verify Now
          </AppButton>
          <AppButton
            v-else
            color="danger"
            size="sm"
            :to="profilePath"
          >
            Add {{ row.label }}
          </AppButton>
        </div>
      </li>
    </ul>
  </section>
</template>
