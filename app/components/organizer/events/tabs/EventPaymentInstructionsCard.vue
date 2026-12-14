<script setup lang="ts">
/**
 * Where attendees send money until online payments are integrated. Shown to them right after they
 * request a booking, together with the booking reference they must quote.
 */
import { computed, ref, watch } from 'vue'
import AppButton from '~/components/ui/AppButton.vue'
import type { Event } from '~/types'
import { normalizeFetchError } from '~/utils/normalizeFetchError'

const props = withDefaults(defineProps<{
  event: Event
  canEdit?: boolean
}>(), { canEdit: true })

const eventsStore = useEventsStore()
const notifications = useNotifications()

const MAX = 2000
const draft = ref(props.event.settings?.payment_instructions ?? '')
const saving = ref(false)

watch(() => props.event.settings?.payment_instructions, (next) => {
  draft.value = next ?? ''
})

const saved = computed(() => (props.event.settings?.payment_instructions ?? '').trim())
const dirty = computed(() => draft.value.trim() !== saved.value)

const PLACEHOLDER = [
  'M-Pesa: 0755 000 000 (Karibu Events Ltd)',
  'Bank: CRDB, A/C 0150000000000, Karibu Events Ltd',
  'Use your booking reference (KB-XXXXXXXX) as the payment reference.'
].join('\n')

async function save() {
  saving.value = true
  try {
    await eventsStore.updateEvent(props.event.id, {
      settings: {
        ...props.event.settings,
        payment_instructions: draft.value.trim() || null
      }
    })
    notifications.success('Payment instructions saved')
  }
  catch (e: unknown) {
    notifications.error(normalizeFetchError(e).message || 'Could not save payment instructions')
  }
  finally {
    saving.value = false
  }
}
</script>

<template>
  <section class="rounded-xl border border-gray-200/90 bg-surface-container-lowest p-4 shadow-sm dark:border-gray-800 dark:bg-gray-900/40">
    <header class="mb-3 flex flex-wrap items-start justify-between gap-2">
      <div class="flex items-center gap-2.5">
        <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-500/10 text-primary-600 dark:text-primary-300" aria-hidden="true">
          <AppLucideIcon name="i-lucide-wallet" class="h-4 w-4" />
        </span>
        <div>
          <h3 class="text-sm font-semibold tracking-tight text-on-surface">
            Payment instructions
          </h3>
          <p class="text-xs text-gray-500 dark:text-gray-400">
            Online payments are not live yet. Attendees pay you directly, then you confirm their booking.
          </p>
        </div>
      </div>
      <span
        :class="[
          'rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide',
          saved ? 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-200' : 'bg-amber-500/15 text-amber-800 dark:text-amber-200'
        ]"
      >
        {{ saved ? 'Published' : 'Not set' }}
      </span>
    </header>

    <label for="payment-instructions" class="sr-only">Payment instructions</label>
    <textarea
      id="payment-instructions"
      v-model="draft"
      rows="4"
      :maxlength="MAX"
      :disabled="!canEdit"
      :placeholder="PLACEHOLDER"
      class="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-primary-500 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
    />
    <div class="mt-2 flex flex-wrap items-center justify-between gap-2">
      <p class="text-xs text-gray-500 dark:text-gray-400">
        Include every way to pay and ask attendees to quote their booking reference.
        <span class="tabular-nums">{{ draft.length }}/{{ MAX }}</span>
      </p>
      <div class="flex items-center gap-2">
        <NuxtLink to="/organizer/booking-requests" class="text-xs font-semibold text-primary-600 hover:underline dark:text-primary-400">
          View booking requests
        </NuxtLink>
        <AppButton size="sm" :disabled="!canEdit || !dirty" :loading="saving" @click="save">
          Save
        </AppButton>
      </div>
    </div>
  </section>
</template>
