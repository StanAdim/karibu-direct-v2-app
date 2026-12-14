<script setup lang="ts">
import {
  PAYOUT_PROVIDERS,
  isLipaNumber,
  maskPayoutIdentifier,
  providerLabel,
  useOrganizerPayoutMethods,
  validatePayoutIdentifier
} from '~/composables/useOrganizerPayoutMethods'
import { parseValidPhone } from '~/utils/phone'
import type {
  OrganizerPayoutMethod,
  OrganizerPayoutMethodInput,
  OrganizerPayoutMethodType
} from '~/composables/useOrganizerPayoutMethods'

const props = withDefaults(defineProps<{
  /** When set, the modal edits this method instead of creating a new one. */
  method?: OrganizerPayoutMethod | null
}>(), { method: null })

const open = defineModel<boolean>({ default: false })

const emit = defineEmits<{
  save: [payload: OrganizerPayoutMethodInput]
}>()

const { findDuplicate } = useOrganizerPayoutMethods()

const isEdit = computed(() => Boolean(props.method))

const type = ref<OrganizerPayoutMethodType>('bank')
const provider = ref<string | null>(null)
const name = ref('')
const accountHolder = ref('')
const identifier = ref('')
const isPrimary = ref(false)
const submitted = ref(false)
const touched = reactive({ name: false, accountHolder: false, identifier: false })

const typeOptions: { value: OrganizerPayoutMethodType, label: string, hint: string, icon: string }[] = [
  { value: 'bank', label: 'Bank account', hint: 'Settle to a business or personal account', icon: 'account_balance' },
  { value: 'wallet', label: 'Mobile wallet', hint: 'Settle to a mobile money number', icon: 'account_balance_wallet' }
]

const providerOptions = computed(() =>
  PAYOUT_PROVIDERS.filter(p => p.type === type.value).map(p => ({ label: p.label, value: p.value }))
)

watch(open, (value) => {
  if (!value) return
  submitted.value = false
  touched.name = touched.accountHolder = touched.identifier = false
  const m = props.method
  type.value = m?.type ?? 'bank'
  provider.value = m?.provider ?? null
  name.value = m?.name ?? ''
  accountHolder.value = m?.accountHolder ?? ''
  identifier.value = m?.description ?? ''
  isPrimary.value = m?.isPrimary ?? false
}, { immediate: true })

function selectType(next: OrganizerPayoutMethodType): void {
  if (type.value === next) return
  type.value = next
  provider.value = null
}

const providerModel = computed({
  get: () => provider.value,
  set: (value: string | null) => {
    const previousLabel = providerLabel(provider.value ?? undefined)
    provider.value = value
    const nextLabel = providerLabel(value ?? undefined)
    // Pre-fill the display name, but never overwrite something the organiser typed themselves.
    if (nextLabel && (!name.value.trim() || name.value === previousLabel) && !value?.startsWith('other')) {
      name.value = nextLabel
    }
  }
})

const nameError = computed(() => {
  const v = name.value.trim()
  if (!v) return 'Give this method a display name'
  if (v.length < 2) return 'Use at least 2 characters'
  return v.length > 80 ? 'Use 80 characters or fewer' : ''
})
const holderError = computed(() => {
  const v = accountHolder.value.trim()
  if (!v) return 'Enter the name the account is registered under'
  if (v.length < 2) return 'Use at least 2 characters'
  return v.length > 80 ? 'Use 80 characters or fewer' : ''
})
const identifierError = computed(() => {
  const invalid = validatePayoutIdentifier(type.value, identifier.value)
  if (invalid) return invalid
  const dup = findDuplicate({ type: type.value, description: identifier.value }, props.method?.id)
  return dup ? `Already saved as “${dup.name}”` : ''
})

const showName = computed(() => (touched.name || submitted.value) ? nameError.value : '')
const showHolder = computed(() => (touched.accountHolder || submitted.value) ? holderError.value : '')
const showIdentifier = computed(() => (touched.identifier || submitted.value) ? identifierError.value : '')

const hasErrors = computed(() => Boolean(nameError.value || holderError.value || identifierError.value))

/** The current primary cannot be demoted here: choose a different primary instead. */
const lockedPrimary = computed(() => Boolean(props.method?.isPrimary))

function submit(): void {
  submitted.value = true
  if (hasErrors.value) return
  // Wallet numbers are stored in a consistent international format (+255 755 000 000).
  // Lipa (till) numbers are stored as plain digits.
  const storedIdentifier = type.value === 'wallet'
    ? isLipaNumber(identifier.value)
      ? identifier.value.replace(/[\s-]/g, '')
      : parseValidPhone(identifier.value)?.formatInternational() ?? identifier.value.trim()
    : identifier.value.trim()
  emit('save', {
    type: type.value,
    provider: provider.value ?? undefined,
    name: name.value.trim(),
    accountHolder: accountHolder.value.trim(),
    description: storedIdentifier,
    isPrimary: isPrimary.value || lockedPrimary.value
  })
  open.value = false
}
</script>

<template>
  <AppModal
    v-model="open"
    max-width="md"
  >
    <form
      class="space-y-5"
      novalidate
      @submit.prevent="submit"
    >
      <header class="pr-8">
        <p class="text-xs font-semibold uppercase tracking-wide text-primary-500">
          Settlement
        </p>
        <h2 class="mt-1 text-xl font-bold text-slate-900 dark:text-white">
          {{ isEdit ? 'Edit payout method' : 'Add payout method' }}
        </h2>
        <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Saved in this browser until a payment provider is connected. No funds are transferred from this form.
        </p>
      </header>

      <div
        class="grid gap-3 sm:grid-cols-2"
        role="radiogroup"
        aria-label="Method type"
      >
        <button
          v-for="opt in typeOptions"
          :key="opt.value"
          type="button"
          role="radio"
          :aria-checked="type === opt.value"
          class="flex items-start gap-3 rounded-xl border px-4 py-3 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
          :class="type === opt.value
            ? 'border-primary-500 bg-primary-50 text-primary-700 dark:bg-primary-950/40 dark:text-primary-200'
            : 'border-slate-200 text-slate-600 hover:border-slate-300 dark:border-slate-700 dark:text-slate-300 dark:hover:border-slate-600'"
          @click="selectType(opt.value)"
        >
          <AppLucideIcon
            :name="opt.icon"
            class="mt-0.5 text-lg"
          />
          <span>
            <span class="block text-sm font-semibold">{{ opt.label }}</span>
            <span class="block text-[11px] opacity-80">{{ opt.hint }}</span>
          </span>
        </button>
      </div>

      <AppSingleSelect
        v-model="providerModel"
        :label="type === 'wallet' ? 'Wallet provider' : 'Bank'"
        :options="providerOptions"
        :placeholder="type === 'wallet' ? 'Choose a provider' : 'Choose a bank'"
        searchable
        :show-selected-chip="false"
      />

      <AppInput
        v-model="name"
        label="Display name"
        :placeholder="type === 'wallet' ? 'M-Pesa business line' : 'CRDB Business'"
        required
        :error="showName"
        hint="How this method appears in your workspace and payment instructions."
        @blur="touched.name = true"
      />

      <AppInput
        v-model="accountHolder"
        label="Account holder"
        placeholder="Karibu Events Ltd"
        autocomplete="off"
        required
        :error="showHolder"
        @blur="touched.accountHolder = true"
      />

      <AppInput
        v-model="identifier"
        :type="type === 'wallet' ? 'tel' : 'text'"
        :label="type === 'wallet' ? 'Phone or Lipa number' : 'Account number'"
        :placeholder="type === 'wallet' ? '0755 000 000 or Lipa number' : '0150 0000 0000'"
        autocomplete="off"
        required
        :error="showIdentifier"
        :hint="identifier && !identifierError
          ? `Will display as ${maskPayoutIdentifier(identifier)}`
          : (type === 'wallet' ? 'Use a mobile number, or a Lipa (till) number of 5 to 8 digits.' : undefined)"
        @blur="touched.identifier = true"
      />

      <AppCheckbox
        v-model="isPrimary"
        :disabled="lockedPrimary"
        label="Use as primary destination"
        :description="lockedPrimary
          ? 'This is already your primary method. Make another method primary to change it.'
          : 'Payouts are prepared for the primary method.'"
      />

      <div class="flex justify-end gap-2 pt-1">
        <AppButton
          color="neutral"
          @click="open = false"
        >
          Cancel
        </AppButton>
        <AppButton type="submit">
          {{ isEdit ? 'Save changes' : 'Save method' }}
        </AppButton>
      </div>
    </form>
  </AppModal>
</template>
