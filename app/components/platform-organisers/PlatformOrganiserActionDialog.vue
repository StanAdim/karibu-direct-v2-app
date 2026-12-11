<script setup lang="ts">
import type { OrganiserAction } from '~/types/platformOrganiser'
import { ACTION_META } from '~/utils/platformOrganiser'

/** Runs one lifecycle transition (verify, approve, reject, suspend, …) with its specific options. */
const props = defineProps<{
  modelValue: boolean
  action: OrganiserAction | null
  organizationId: string
  organizationName: string
}>()

interface TransitionResult { id: string, lifecycle: string, previous: string }

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  done: [result: TransitionResult]
}>()

const store = usePlatformOrganisersStore()
const meta = computed(() => (props.action ? ACTION_META[props.action] : null))

const notify = ref(true)
const verifyNow = ref(false)
const suspendSubscription = ref(false)
const restoreSubscription = ref(false)
const checks = ref<Record<string, boolean>>({})

const VERIFY_CHECKS = [
  { key: 'registration_confirmed', label: 'Registration number confirmed' },
  { key: 'documents_reviewed', label: 'Supporting documents reviewed' },
  { key: 'contact_confirmed', label: 'Contact details confirmed' }
]

watch(() => props.modelValue, (open) => {
  if (!open) return
  notify.value = true
  verifyNow.value = false
  suspendSubscription.value = false
  restoreSubscription.value = false
  checks.value = {}
})

function onDone(result: unknown): void {
  emit('done', result as TransitionResult)
}

async function run(reason: string): Promise<unknown> {
  if (!props.action) return null
  if (props.action === 'verify') {
    return store.transition(props.organizationId, 'verify', {
      notes: reason || null,
      checks: checks.value
    })
  }
  return store.transition(props.organizationId, props.action, {
    reason: reason || null,
    notify: notify.value,
    verify_now: props.action === 'approve' ? verifyNow.value : false,
    suspend_subscription: props.action === 'suspend' ? suspendSubscription.value : false,
    restore_subscription: props.action === 'reinstate' ? restoreSubscription.value : false
  })
}
</script>

<template>
  <PlatformOrganiserReasonDialog
    v-if="meta"
    :model-value="modelValue"
    :title="`${meta.label}: ${organizationName}`"
    :description="meta.description"
    :tone="meta.tone"
    :icon="meta.icon"
    :confirm-label="meta.confirmLabel"
    :reason-required="meta.reasonRequired"
    :reason-label="action === 'verify' ? 'Verification notes' : 'Reason'"
    :handler="run"
    @update:model-value="emit('update:modelValue', $event)"
    @done="onDone"
  >
    <div v-if="action === 'verify'" class="space-y-2 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
      <p class="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
        Checks completed
      </p>
      <AppCheckbox
        v-for="item in VERIFY_CHECKS"
        :key="item.key"
        :model-value="checks[item.key] ?? false"
        :label="item.label"
        @update:model-value="checks = { ...checks, [item.key]: $event }"
      />
    </div>

    <div v-if="action === 'approve'" class="space-y-2">
      <AppCheckbox
        v-model="verifyNow"
        label="Also mark the organisation as verified"
        description="Use when verification was completed outside the platform."
      />
    </div>
    <AppCheckbox
      v-if="action === 'suspend'"
      v-model="suspendSubscription"
      label="Also suspend subscription access"
      description="Blocks paid features until the subscription is restored."
    />
    <AppCheckbox
      v-if="action === 'reinstate'"
      v-model="restoreSubscription"
      label="Also restore subscription access"
    />
    <AppCheckbox
      v-if="action !== 'verify'"
      v-model="notify"
      label="Notify the organiser"
      description="Send an in-app and email notice of this decision."
    />
  </PlatformOrganiserReasonDialog>
</template>
