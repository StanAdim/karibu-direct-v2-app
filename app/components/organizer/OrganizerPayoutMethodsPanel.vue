<script setup lang="ts">
/**
 * Self-contained management UI for payout destinations (add / edit / make primary / remove).
 * Shared by the Payments and Payouts pages; state lives in `useOrganizerPayoutMethods`.
 */
import {
  MAX_PAYOUT_METHODS,
  maskPayoutIdentifier,
  providerLabel,
  useOrganizerPayoutMethods,
  walletIdentifierLabel
} from '~/composables/useOrganizerPayoutMethods'
import type {
  OrganizerPayoutMethod,
  OrganizerPayoutMethodInput
} from '~/composables/useOrganizerPayoutMethods'

const notifications = useNotifications()
const { methods, loaded, canAddMore, addMethod, updateMethod, setPrimary, removeMethod } = useOrganizerPayoutMethods()

const modalOpen = ref(false)
const editing = ref<OrganizerPayoutMethod | null>(null)
const pendingRemoval = ref<OrganizerPayoutMethod | null>(null)

/** Primary first, then in the order they were added. */
const sorted = computed(() =>
  [...methods.value].sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary))
)

const removalOpen = computed({
  get: () => pendingRemoval.value !== null,
  set: (value: boolean) => {
    if (!value) pendingRemoval.value = null
  }
})

const removalMessage = computed(() => {
  const m = pendingRemoval.value
  if (!m) return ''
  const others = methods.value.length - 1
  const base = `${m.name} will be removed from this browser. Event payment instructions that already mention it are not changed.`
  if (m.isPrimary && others > 0) return `${base} Another saved method will become your primary destination.`
  if (m.isPrimary) return `${base} You will have no payout destination until you add another.`
  return base
})

function openAdd(): void {
  if (!canAddMore.value) {
    notifications.info(`You can save up to ${MAX_PAYOUT_METHODS} payout methods. Remove one to add another.`)
    return
  }
  editing.value = null
  modalOpen.value = true
}

function openEdit(method: OrganizerPayoutMethod): void {
  editing.value = method
  modalOpen.value = true
}

function onSave(payload: OrganizerPayoutMethodInput): void {
  if (editing.value) {
    const updated = updateMethod(editing.value.id, payload)
    if (updated) notifications.success(`${updated.name} updated`)
    else notifications.error('That payout method no longer exists')
    return
  }
  const created = addMethod(payload)
  notifications.success(created.isPrimary && methods.value.length > 1
    ? `${created.name} added and set as primary`
    : `${created.name} added`)
}

function makePrimary(method: OrganizerPayoutMethod): void {
  setPrimary(method.id)
  notifications.success(`${method.name} is now your primary payout method`)
}

function confirmRemove(): void {
  const m = pendingRemoval.value
  if (!m) return
  removeMethod(m.id)
  pendingRemoval.value = null
  notifications.success(`${m.name} removed`)
}

/** "phone number", "Lipa number" or "account number" for a saved method. */
function identifierNoun(method: OrganizerPayoutMethod): string {
  return method.type === 'wallet' ? walletIdentifierLabel(method.description) : 'account number'
}

function identifierLabel(method: OrganizerPayoutMethod): string {
  const noun = identifierNoun(method)
  return noun.charAt(0).toUpperCase() + noun.slice(1)
}

function copyIdentifier(method: OrganizerPayoutMethod): void {
  const label = identifierLabel(method)
  navigator.clipboard.writeText(method.description).then(
    () => notifications.success(`${label} copied`),
    () => notifications.error(`Could not copy ${label.toLowerCase()}`)
  )
}

function rowActions(method: OrganizerPayoutMethod) {
  return [
    { label: 'Edit details', icon: 'i-lucide-pencil', onSelect: () => openEdit(method) },
    {
      label: `Copy ${identifierNoun(method)}`,
      icon: 'i-lucide-copy',
      onSelect: () => copyIdentifier(method)
    },
    { label: 'Remove', icon: 'i-lucide-trash-2', danger: true, onSelect: () => { pendingRemoval.value = method } }
  ]
}

defineExpose({ openAdd })
</script>

<template>
  <section
    id="payout-methods"
    class="scroll-mt-24 space-y-3"
    aria-labelledby="payout-methods-title"
  >
    <div class="flex items-center justify-between gap-3">
      <div>
        <h2
          id="payout-methods-title"
          class="text-sm font-bold text-slate-900 dark:text-white"
        >
          Payout methods
        </h2>
        <p class="text-xs text-slate-500">
          {{ methods.length }} of {{ MAX_PAYOUT_METHODS }} saved
        </p>
      </div>
      <AppButton
        v-if="methods.length"
        color="neutral"
        size="sm"
        icon="add"
        :disabled="!canAddMore"
        @click="openAdd"
      >
        Add
      </AppButton>
    </div>

    <div
      v-if="!loaded"
      class="space-y-3"
      aria-hidden="true"
    >
      <div class="h-24 animate-pulse rounded-2xl bg-slate-100 dark:bg-slate-800" />
    </div>

    <template v-else>
      <article
        v-for="method in sorted"
        :key="method.id"
        class="rounded-2xl border bg-white p-4 shadow-sm transition dark:bg-slate-900"
        :class="method.isPrimary
          ? 'border-emerald-300/70 ring-1 ring-emerald-200/60 dark:border-emerald-800/70 dark:ring-emerald-900/50'
          : 'border-slate-200 dark:border-slate-800'"
      >
        <div class="flex items-start gap-3">
          <div
            class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
            :class="method.type === 'wallet' ? 'bg-emerald-500/10 text-emerald-600' : 'bg-sky-500/10 text-sky-600'"
          >
            <AppLucideIcon :name="method.type === 'wallet' ? 'account_balance_wallet' : 'account_balance'" />
          </div>

          <div class="min-w-0 flex-1">
            <div class="flex flex-wrap items-center gap-x-2 gap-y-1">
              <p class="truncate text-sm font-semibold text-slate-900 dark:text-white">
                {{ method.name }}
              </p>
              <span
                v-if="method.isPrimary"
                class="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"
              >
                Primary
              </span>
            </div>
            <p class="mt-0.5 text-[11px] font-medium uppercase tracking-wide text-slate-400">
              {{ providerLabel(method.provider) || (method.type === 'wallet' ? 'Mobile wallet' : 'Bank account') }}
            </p>
            <p
              v-if="method.accountHolder"
              class="mt-1.5 truncate text-xs text-slate-600 dark:text-slate-300"
            >
              {{ method.accountHolder }}
            </p>
            <p class="mt-0.5 text-xs tabular-nums text-slate-500">
              <RevealableMaskedText
                :value="method.description"
                :masked="maskPayoutIdentifier(method.description)"
                :label="identifierNoun(method)"
              />
            </p>
          </div>

          <TableRowActions
            :actions="rowActions(method)"
            :aria-label="`Actions for ${method.name}`"
          />
        </div>

        <div
          v-if="!method.isPrimary"
          class="mt-3 border-t border-slate-100 pt-3 dark:border-slate-800"
        >
          <AppButton
            color="neutral"
            size="sm"
            @click="makePrimary(method)"
          >
            Make primary
          </AppButton>
        </div>
      </article>

      <button
        v-if="!methods.length"
        type="button"
        class="flex w-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-4 py-8 text-center text-slate-600 transition hover:border-primary-400 hover:bg-primary-50/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        @click="openAdd"
      >
        <span class="flex h-10 w-10 items-center justify-center rounded-full bg-primary-500/10 text-primary-600">
          <AppLucideIcon name="add" />
        </span>
        <span class="text-sm font-semibold">Add a payout method</span>
        <span class="max-w-[16rem] text-xs text-slate-500">
          Choose a bank account or mobile wallet where your ticket revenue should settle.
        </span>
      </button>

      <p
        v-else-if="!canAddMore"
        class="text-xs text-amber-600 dark:text-amber-400"
      >
        Limit reached. Remove a method to add another.
      </p>
    </template>

    <OrganizerPayoutMethodModal
      v-model="modalOpen"
      :method="editing"
      @save="onSave"
    />

    <ConfirmModal
      v-model:open="removalOpen"
      title="Remove payout method?"
      :message="removalMessage"
      confirm-text="Remove"
      variant="danger"
      @confirm="confirmRemove"
    />
  </section>
</template>
