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
// Payout methods the organiser already saved under Payments / Payouts. Offered as one-tap lines.
const { methods: savedMethods } = useOrganizerPayoutMethods()
const draft = ref(props.event.settings?.payment_instructions ?? '')
const saving = ref(false)
const dialogOpen = ref(false)

watch(() => props.event.settings?.payment_instructions, (next) => {
  draft.value = next ?? ''
})

// Always start editing from the last saved value; unsaved edits are discarded when the dialog closes.
watch(dialogOpen, (isOpen) => {
  if (isOpen) draft.value = props.event.settings?.payment_instructions ?? ''
})

const saved = computed(() => (props.event.settings?.payment_instructions ?? '').trim())
const dirty = computed(() => draft.value.trim() !== saved.value)

const PLACEHOLDER = [
  'M-Pesa: 0755 000 000 (Karibu Events Ltd)',
  'Bank: CRDB, A/C 0150000000000, Karibu Events Ltd',
  'Use your booking reference (KB-XXXXXXXX) as the payment reference.'
].join('\n')

function methodLine(m: { name: string, description: string, accountHolder?: string }): string {
  const base = [m.name, m.description].map(v => (v ?? '').trim()).filter(Boolean).join(': ')
  const holder = (m.accountHolder ?? '').trim()
  return holder && base ? `${base} (${holder})` : base
}

function hasMethod(m: { name: string, description: string, accountHolder?: string }): boolean {
  return draft.value.includes(methodLine(m))
}

function addMethodLine(m: { name: string, description: string, accountHolder?: string }) {
  const line = methodLine(m)
  if (!line || hasMethod(m)) return
  const base = draft.value.replace(/\s+$/, '')
  const next = base ? `${base}\n${line}` : line
  draft.value = next.slice(0, MAX)
}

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
    dialogOpen.value = false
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
  <div>
    <section class="rounded-xl border border-gray-200/90 bg-surface-container-lowest p-4 shadow-sm dark:border-gray-800 dark:bg-gray-900/40">
      <header class="flex flex-wrap items-start justify-between gap-2">
        <div class="flex items-center gap-2.5">
          <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-500/10 text-primary-600 dark:text-primary-300" aria-hidden="true">
            <AppLucideIcon name="i-lucide-wallet" class="h-4 w-4" />
          </span>
          <div>
            <h3 class="flex items-center gap-2 text-sm font-semibold tracking-tight text-on-surface">
              Payment instructions
              <span
                :class="[
                  'rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide',
                  saved ? 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-200' : 'bg-amber-500/15 text-amber-800 dark:text-amber-200'
                ]"
              >
                {{ saved ? 'Published' : 'Not set' }}
              </span>
            </h3>
            <p class="text-xs text-gray-500 dark:text-gray-400">
              Online payments are not live yet. Attendees pay you directly, then you confirm their booking.
            </p>
          </div>
        </div>
        <AppButton size="sm" color="neutral" @click="dialogOpen = true">
          {{ canEdit ? (saved ? 'Edit' : 'Set up') : 'View' }}
        </AppButton>
      </header>
      <p
        v-if="saved"
        class="mt-3 line-clamp-3 whitespace-pre-line rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-700 dark:bg-slate-800/60 dark:text-slate-300"
      >
        {{ saved }}
      </p>
    </section>

    <AppModal v-model="dialogOpen" max-width="lg">
      <div class="space-y-4">
        <header class="pr-8">
          <h2 class="text-xl font-bold text-slate-900 dark:text-white">
            Payment instructions
          </h2>
          <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Shown to attendees right after they request a booking, together with their booking reference.
          </p>
        </header>

        <div class="rounded-xl border border-slate-200 bg-white/70 px-3 py-2.5 dark:border-slate-700 dark:bg-slate-900/40">
          <p class="text-xs font-semibold text-slate-700 dark:text-slate-300">
            Your saved payment methods
          </p>
          <div v-if="savedMethods.length" class="mt-2 flex flex-wrap gap-2">
            <button
              v-for="m in savedMethods"
              :key="m.id"
              type="button"
              :disabled="!canEdit || hasMethod(m)"
              class="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700 transition hover:border-primary-400 hover:text-primary-700 disabled:cursor-default disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              :title="methodLine(m)"
              @click="addMethodLine(m)"
            >
              <AppLucideIcon :name="hasMethod(m) ? 'i-lucide-check' : 'i-lucide-plus'" class="size-3.5" />
              {{ m.name }}
            </button>
          </div>
          <p class="mt-1.5 text-xs text-gray-500 dark:text-gray-400">
            <template v-if="savedMethods.length">
              Tap one to add it below. Only what ends up in the box is shown to attendees.
            </template>
            <template v-else>
              You have none yet.
            </template>
            <NuxtLink to="/organizer/payouts" class="font-semibold text-primary-600 hover:underline dark:text-primary-400">
              Manage payment methods
            </NuxtLink>
          </p>
        </div>

        <div>
          <label for="payment-instructions" class="sr-only">Payment instructions</label>
          <textarea
            id="payment-instructions"
            v-model="draft"
            rows="6"
            :maxlength="MAX"
            :disabled="!canEdit"
            :placeholder="PLACEHOLDER"
            class="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-primary-500 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
          <p class="mt-2 text-xs text-gray-500 dark:text-gray-400">
            Include every way to pay and ask attendees to quote their booking reference.
            <span class="tabular-nums">{{ draft.length }}/{{ MAX }}</span>
          </p>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
          <NuxtLink to="/organizer/booking-requests" class="text-xs font-semibold text-primary-600 hover:underline dark:text-primary-400">
            View booking requests
          </NuxtLink>
          <div class="flex items-center gap-2">
            <AppButton color="neutral" @click="dialogOpen = false">
              Cancel
            </AppButton>
            <AppButton :disabled="!canEdit || !dirty" :loading="saving" @click="save">
              Save
            </AppButton>
          </div>
        </div>
      </div>
    </AppModal>
  </div>
</template>
