<script setup lang="ts">
import type { OrganizerPayoutMethod } from '~/composables/useOrganizerPayoutMethods'

const open = defineModel<boolean>({ default: false })

const emit = defineEmits<{
  save: [payload: Omit<OrganizerPayoutMethod, 'id'>]
}>()

const type = ref<'bank' | 'wallet'>('bank')
const name = ref('')
const description = ref('')
const isPrimary = ref(false)

watch(open, (value) => {
  if (value) {
    type.value = 'bank'
    name.value = ''
    description.value = ''
    isPrimary.value = false
  }
})

const canSave = computed(() => name.value.trim().length >= 2 && description.value.trim().length >= 2)

function submit(): void {
  if (!canSave.value) return
  emit('save', {
    type: type.value,
    name: name.value.trim(),
    description: description.value.trim(),
    isPrimary: isPrimary.value
  })
  open.value = false
}
</script>

<template>
  <AppModal
    v-model="open"
    max-width="md"
  >
    <div class="space-y-4">
      <header>
        <p class="text-xs font-semibold uppercase tracking-wide text-primary-500">
          Settlement
        </p>
        <h2 class="mt-1 text-xl font-bold text-slate-900 dark:text-white">
          Add payout method
        </h2>
        <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Saved on this device until a payment provider is connected. No funds are transferred from this form.
        </p>
      </header>

      <div class="grid gap-3 sm:grid-cols-2">
        <button
          type="button"
          class="rounded-xl border px-4 py-3 text-left text-sm font-semibold transition"
          :class="type === 'bank'
            ? 'border-primary-500 bg-primary-50 text-primary-700 dark:bg-primary-950/40 dark:text-primary-200'
            : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'"
          @click="type = 'bank'"
        >
          Bank account
        </button>
        <button
          type="button"
          class="rounded-xl border px-4 py-3 text-left text-sm font-semibold transition"
          :class="type === 'wallet'
            ? 'border-primary-500 bg-primary-50 text-primary-700 dark:bg-primary-950/40 dark:text-primary-200'
            : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'"
          @click="type = 'wallet'"
        >
          Mobile wallet
        </button>
      </div>

      <label class="block space-y-1 text-sm">
        <span class="font-medium text-slate-700 dark:text-slate-200">Display name</span>
        <input
          v-model="name"
          type="text"
          maxlength="80"
          placeholder="Chase Business · or M-Pesa"
          class="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none ring-primary-500/30 focus:ring-2 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
        >
      </label>

      <label class="block space-y-1 text-sm">
        <span class="font-medium text-slate-700 dark:text-slate-200">
          {{ type === 'wallet' ? 'Phone number' : 'Masked account' }}
        </span>
        <input
          v-model="description"
          type="text"
          maxlength="80"
          :placeholder="type === 'wallet' ? '+255 7XX XXX XXX' : 'Ending in •••• 8829'"
          class="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none ring-primary-500/30 focus:ring-2 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
        >
      </label>

      <label class="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200">
        <input
          v-model="isPrimary"
          type="checkbox"
          class="rounded border-slate-300 text-primary-600 focus:ring-primary-500"
        >
        Set as primary destination
      </label>

      <div class="flex justify-end gap-2">
        <AppButton
          color="neutral"
          @click="open = false"
        >
          Cancel
        </AppButton>
        <AppButton
          :disabled="!canSave"
          @click="submit"
        >
          Save method
        </AppButton>
      </div>
    </div>
  </AppModal>
</template>
