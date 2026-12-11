<script setup lang="ts">
import { formatDistanceToNow } from 'date-fns'
import { VERIFICATION_PROTECTED_ACTIONS } from '~/types'
import type { VerificationChannelStats, VerificationSettings } from '~/types'

interface Props {
  errors?: Record<string, string>
}

withDefaults(defineProps<Props>(), {
  errors: () => ({})
})

const model = defineModel<VerificationSettings>({ required: true })

const store = useVerificationStore()

const smallInputClass = 'mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-900 outline-none ring-primary-500/30 focus:border-primary-500 focus:ring-2 dark:border-slate-700 dark:bg-slate-800 dark:text-white'
const labelClass = 'text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400'

const statsDays = ref(30)
const dayOptions = [7, 30, 90]

const summary = computed(() => {
  const v = model.value
  const on = [v.email_enabled && 'email', v.phone_enabled && 'phone'].filter(Boolean) as string[]
  if (!on.length) {
    return 'Verification is off. Nobody is asked to verify and nobody is blocked.'
  }
  const actions = v.protected_actions.length
    ? `${v.protected_actions.length} protected action${v.protected_actions.length === 1 ? '' : 's'}`
    : 'no protected actions (users only see the reminder)'
  return `Users must verify their ${on.join(' and ')} with a 6-digit code valid for ${v.otp_expiry_minutes} min, `
    + `with ${v.max_attempts} attempts per code. Enforced on ${actions}. Platform admins are exempt.`
})

function toggleAction(id: string) {
  const list = model.value.protected_actions
  model.value = {
    ...model.value,
    protected_actions: list.includes(id) ? list.filter(a => a !== id) : [...list, id]
  }
}

function patch<K extends keyof VerificationSettings>(key: K, value: VerificationSettings[K]) {
  model.value = { ...model.value, [key]: value }
}

function onNumber(key: 'otp_expiry_minutes' | 'resend_cooldown_seconds' | 'max_attempts' | 'max_sends_per_hour', event: Event) {
  const raw = (event.target as HTMLInputElement).value
  // Keep NaN for empty input so validation can flag it rather than silently using 0.
  patch(key, raw === '' ? (Number.NaN as number) : Number(raw))
}

async function loadStats() {
  await store.fetchAdminStats(statsDays.value)
}

watch(statsDays, () => void loadStats())
onMounted(() => void loadStats())

const stats = computed(() => store.adminStats)

const channelCards = computed(() => {
  const s = stats.value
  if (!s) return []
  return [
    { id: 'email', label: 'Email', icon: 'i-lucide-mail', data: s.email as VerificationChannelStats },
    { id: 'phone', label: 'Phone', icon: 'i-lucide-phone', data: s.phone as VerificationChannelStats }
  ]
})

function eventTone(outcome: string): string {
  if (outcome === 'success') return 'text-emerald-700 dark:text-emerald-400'
  if (outcome === 'failed' || outcome === 'blocked') return 'text-red-700 dark:text-red-400'
  return 'text-slate-600 dark:text-slate-300'
}

function humanise(value: string): string {
  return value.replace(/_/g, ' ')
}

function ago(iso: string): string {
  try {
    return formatDistanceToNow(new Date(iso), { addSuffix: true })
  }
  catch {
    return iso
  }
}
</script>

<template>
  <div class="space-y-6">
    <div>
      <h2 class="text-lg font-bold text-slate-900 dark:text-white">
        Email &amp; phone verification
      </h2>
      <p class="mt-1 text-sm font-medium text-slate-500 dark:text-slate-400">
        Confirm contact details with a one-time 6-digit code. Both channels are off by default and changes apply as soon as you save.
      </p>
    </div>

    <p
      class="rounded-xl border border-primary-100 bg-primary-50/50 px-4 py-3 text-sm font-semibold text-primary-900 dark:border-primary-900/50 dark:bg-primary-950/20 dark:text-primary-200"
      role="status"
    >
      {{ summary }}
    </p>

    <div class="grid gap-3 sm:grid-cols-2">
      <AdminSettingToggle
        :model-value="model.email_enabled"
        label="Require email verification"
        description="Users confirm their email with a code sent by email."
        @update:model-value="patch('email_enabled', $event)"
      />
      <AdminSettingToggle
        :model-value="model.phone_enabled"
        label="Require phone verification"
        description="Users confirm their phone with a code sent by SMS. Needs the SMS provider to be configured."
        @update:model-value="patch('phone_enabled', $event)"
      />
    </div>

    <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <div>
        <label
          for="verification-expiry"
          :class="labelClass"
        >Code expiry (minutes)</label>
        <input
          id="verification-expiry"
          :value="model.otp_expiry_minutes"
          type="number"
          min="1"
          max="60"
          :class="[smallInputClass, errors.otp_expiry_minutes ? 'border-red-400' : '']"
          :aria-invalid="!!errors.otp_expiry_minutes"
          @input="onNumber('otp_expiry_minutes', $event)"
        >
        <p
          v-if="errors.otp_expiry_minutes"
          class="mt-1 text-xs font-semibold text-red-600"
          role="alert"
        >
          {{ errors.otp_expiry_minutes }}
        </p>
      </div>
      <div>
        <label
          for="verification-cooldown"
          :class="labelClass"
        >Resend interval (seconds)</label>
        <input
          id="verification-cooldown"
          :value="model.resend_cooldown_seconds"
          type="number"
          min="10"
          max="3600"
          :class="[smallInputClass, errors.resend_cooldown_seconds ? 'border-red-400' : '']"
          :aria-invalid="!!errors.resend_cooldown_seconds"
          @input="onNumber('resend_cooldown_seconds', $event)"
        >
        <p
          v-if="errors.resend_cooldown_seconds"
          class="mt-1 text-xs font-semibold text-red-600"
          role="alert"
        >
          {{ errors.resend_cooldown_seconds }}
        </p>
      </div>
      <div>
        <label
          for="verification-attempts"
          :class="labelClass"
        >Max attempts per code</label>
        <input
          id="verification-attempts"
          :value="model.max_attempts"
          type="number"
          min="3"
          max="10"
          :class="[smallInputClass, errors.max_attempts ? 'border-red-400' : '']"
          :aria-invalid="!!errors.max_attempts"
          @input="onNumber('max_attempts', $event)"
        >
        <p
          v-if="errors.max_attempts"
          class="mt-1 text-xs font-semibold text-red-600"
          role="alert"
        >
          {{ errors.max_attempts }}
        </p>
      </div>
      <div>
        <label
          for="verification-sends"
          :class="labelClass"
        >Max codes per hour</label>
        <input
          id="verification-sends"
          :value="model.max_sends_per_hour"
          type="number"
          min="1"
          max="20"
          :class="[smallInputClass, errors.max_sends_per_hour ? 'border-red-400' : '']"
          :aria-invalid="!!errors.max_sends_per_hour"
          @input="onNumber('max_sends_per_hour', $event)"
        >
        <p
          v-if="errors.max_sends_per_hour"
          class="mt-1 text-xs font-semibold text-red-600"
          role="alert"
        >
          {{ errors.max_sends_per_hour }}
        </p>
      </div>
    </div>

    <fieldset>
      <legend :class="labelClass">
        Actions that require verification
      </legend>
      <p class="mt-1 text-sm font-medium text-slate-500 dark:text-slate-400">
        Enforced by the API, so direct requests cannot skip it. Leave all unchecked to only show reminders.
      </p>
      <div class="mt-3 grid gap-2 sm:grid-cols-2">
        <label
          v-for="action in VERIFICATION_PROTECTED_ACTIONS"
          :key="action.id"
          class="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-100 bg-slate-50/50 p-3 dark:border-slate-800 dark:bg-slate-800/30"
        >
          <input
            type="checkbox"
            class="mt-1 size-4 rounded border-slate-300 text-primary-600 focus:ring-primary-500"
            :checked="model.protected_actions.includes(action.id)"
            @change="toggleAction(action.id)"
          >
          <span>
            <span class="block text-sm font-bold text-slate-900 dark:text-white">{{ action.label }}</span>
            <span class="block text-xs font-medium text-slate-500 dark:text-slate-400">{{ action.description }}</span>
          </span>
        </label>
      </div>
      <p
        v-if="errors.protected_actions"
        class="mt-2 text-xs font-semibold text-red-600"
        role="alert"
      >
        {{ errors.protected_actions }}
      </p>
    </fieldset>

    <!-- Statistics -->
    <section
      class="border-t border-slate-100 pt-5 dark:border-slate-800"
      aria-labelledby="verification-stats-title"
    >
      <div class="flex flex-wrap items-center justify-between gap-3">
        <h3
          id="verification-stats-title"
          class="text-base font-bold text-slate-900 dark:text-white"
        >
          Verification statistics
        </h3>
        <div class="flex items-center gap-2">
          <div
            class="inline-flex overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700"
            role="group"
            aria-label="Statistics period"
          >
            <button
              v-for="d in dayOptions"
              :key="d"
              type="button"
              :class="[
                'px-3 py-1.5 text-xs font-bold transition',
                statsDays === d
                  ? 'bg-primary-500 text-white'
                  : 'bg-white text-slate-600 hover:bg-slate-50 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
              ]"
              @click="statsDays = d"
            >
              {{ d }}d
            </button>
          </div>
          <button
            type="button"
            class="rounded-xl p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Refresh statistics"
            :disabled="store.adminStatsLoading"
            @click="loadStats"
          >
            <AppLucideIcon
              name="i-lucide-refresh-cw"
              :class="['h-4 w-4', store.adminStatsLoading ? 'animate-spin' : '']"
            />
          </button>
        </div>
      </div>

      <p
        v-if="!stats && !store.adminStatsLoading"
        class="mt-3 text-sm font-medium text-slate-500"
      >
        Statistics are unavailable right now.
      </p>

      <template v-if="stats">
        <div class="mt-4 grid gap-4 md:grid-cols-2">
          <div
            v-for="card in channelCards"
            :key="card.id"
            class="rounded-2xl border border-slate-200/80 p-4 dark:border-slate-800"
          >
            <div class="flex items-center justify-between gap-2">
              <p class="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                <AppLucideIcon
                  :name="card.icon"
                  class="h-4 w-4 text-slate-500"
                />
                {{ card.label }}
              </p>
              <span
                :class="[
                  'rounded-full px-2 py-0.5 text-[11px] font-bold',
                  card.data.enabled
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                    : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                ]"
              >{{ card.data.enabled ? 'Enabled' : 'Disabled' }}</span>
            </div>

            <div class="mt-3">
              <div class="flex items-baseline justify-between text-sm">
                <span class="font-bold text-slate-900 dark:text-white">{{ card.data.verified_percent }}% verified</span>
                <span class="text-xs font-medium text-slate-500">{{ card.data.verified_users }} / {{ card.data.total_users }} users</span>
              </div>
              <div
                class="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
                role="progressbar"
                :aria-valuenow="card.data.verified_percent"
                aria-valuemin="0"
                aria-valuemax="100"
              >
                <div
                  class="h-full rounded-full bg-emerald-500"
                  :style="{ width: `${Math.min(100, card.data.verified_percent)}%` }"
                />
              </div>
            </div>

            <dl class="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
              <div>
                <dt class="text-xs font-medium text-slate-500">
                  Codes sent
                </dt>
                <dd class="font-bold text-slate-900 dark:text-white">
                  {{ card.data.codes_sent }}
                </dd>
              </div>
              <div>
                <dt class="text-xs font-medium text-slate-500">
                  Verified
                </dt>
                <dd class="font-bold text-slate-900 dark:text-white">
                  {{ card.data.codes_verified }}
                  <span class="text-xs font-medium text-slate-500">({{ card.data.success_rate }}%)</span>
                </dd>
              </div>
              <div>
                <dt class="text-xs font-medium text-slate-500">
                  Failed attempts
                </dt>
                <dd class="font-bold text-slate-900 dark:text-white">
                  {{ card.data.failed_attempts }}
                </dd>
              </div>
              <div>
                <dt class="text-xs font-medium text-slate-500">
                  Lockouts
                </dt>
                <dd class="font-bold text-slate-900 dark:text-white">
                  {{ card.data.lockouts }}
                </dd>
              </div>
              <div class="col-span-2">
                <dt class="text-xs font-medium text-slate-500">
                  Delivery failures
                </dt>
                <dd class="font-bold text-slate-900 dark:text-white">
                  {{ card.data.delivery_failures }}
                </dd>
              </div>
            </dl>
          </div>
        </div>

        <p class="mt-3 text-sm font-medium text-slate-600 dark:text-slate-300">
          <span class="font-bold">{{ stats.blocked_actions }}</span>
          action{{ stats.blocked_actions === 1 ? '' : 's' }} blocked for missing verification in the last {{ stats.days }} days.
        </p>

        <div class="mt-4">
          <h4 :class="labelClass">
            Recent activity
          </h4>
          <p
            v-if="!stats.recent_events.length"
            class="mt-2 text-sm font-medium text-slate-500"
          >
            No verification activity yet.
          </p>
          <ul
            v-else
            class="mt-2 divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200/80 dark:divide-slate-800 dark:border-slate-800"
          >
            <li
              v-for="event in stats.recent_events"
              :key="event.id"
              class="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 text-sm"
            >
              <span class="w-16 shrink-0 text-xs font-bold uppercase text-slate-500">{{ event.channel }}</span>
              <span :class="['font-semibold capitalize', eventTone(event.outcome)]">{{ humanise(event.event_type) }}</span>
              <span
                v-if="event.masked_target"
                class="text-slate-500"
              >{{ event.masked_target }}</span>
              <span class="ml-auto text-xs text-slate-400">{{ ago(event.created_at) }}</span>
            </li>
          </ul>
        </div>
      </template>
    </section>
  </div>
</template>
