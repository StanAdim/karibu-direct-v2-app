<script setup lang="ts">
import type { VerificationChannel } from '~/types'

const store = useVerificationStore()

const rows = computed(() => {
  const status = store.status
  if (!status) return []
  return (['email', 'phone'] as VerificationChannel[]).map(channel => ({
    channel,
    label: channel === 'email' ? 'Email address' : 'Phone number',
    icon: channel === 'email' ? 'i-lucide-mail' : 'i-lucide-phone',
    info: status[channel]
  }))
})
</script>

<template>
  <div
    v-if="store.anyEnabled"
    class="space-y-3"
    data-testid="contact-verification-card"
  >
    <div>
      <h3 class="text-sm font-semibold text-slate-900 dark:text-white">
        Contact verification
      </h3>
      <p class="text-sm text-slate-500 dark:text-slate-400">
        Confirm your contact details with a one-time code. Changing either one asks you to verify the new value.
      </p>
    </div>

    <ul class="divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 dark:divide-slate-700 dark:border-slate-700">
      <li
        v-for="row in rows"
        :key="row.channel"
        :class="[
          'flex flex-col gap-3 p-4 sm:flex-row sm:items-center',
          row.info.action_required ? 'bg-red-50/70 dark:bg-red-950/20' : ''
        ]"
      >
        <div class="flex min-w-0 items-center gap-3">
          <AppLucideIcon
            :name="row.icon"
            class="shrink-0 text-lg text-slate-500 dark:text-slate-400"
          />
          <div class="min-w-0">
            <p class="flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              {{ row.label }}
              <VerificationBadge :status="row.info" />
            </p>
            <p class="truncate text-sm text-slate-600 dark:text-slate-300">
              <template v-if="row.info.has_value">
                {{ row.info.masked_value }}
              </template>
              <template v-else>
                Not added yet
              </template>
              <span
                v-if="row.info.pending_value"
                class="text-amber-700 dark:text-amber-400"
              >
                (awaiting code for {{ row.info.pending_value }})
              </span>
              <span
                v-if="!row.info.enabled"
                class="text-slate-400"
              >
                (verification not required)
              </span>
            </p>
          </div>
        </div>

        <div
          v-if="row.info.enabled"
          class="flex flex-wrap gap-2 sm:ml-auto"
        >
          <AppButton
            v-if="row.info.action_required && row.info.has_value"
            size="sm"
            icon="i-lucide-shield-check"
            @click="store.openModal(row.channel, 'verify')"
          >
            Verify Now
          </AppButton>
          <AppButton
            size="sm"
            color="neutral"
            @click="store.openModal(row.channel, 'change')"
          >
            {{ row.info.has_value ? 'Change' : 'Add' }}
          </AppButton>
        </div>
      </li>
    </ul>
  </div>
</template>
