<script setup lang="ts">
import { RESTRICTION_LABELS } from '~/utils/platformOrganiser'

/** Configure per-account restrictions (blocks specific capabilities without suspending). */
const props = defineProps<{
  modelValue: boolean
  organizationId: string
  restrictions: Record<string, boolean>
}>()

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  saved: []
}>()

const store = usePlatformOrganisersStore()
const notifications = useNotifications()
const draft = ref<Record<string, boolean>>({})

watch(() => props.modelValue, (open) => {
  if (!open) return
  draft.value = Object.fromEntries(
    Object.keys(RESTRICTION_LABELS).map(key => [key, Boolean(props.restrictions?.[key])])
  )
})

const changed = computed(() =>
  Object.keys(RESTRICTION_LABELS).some(key => Boolean(props.restrictions?.[key]) !== Boolean(draft.value[key]))
)

async function save(reason: string): Promise<void> {
  await store.saveRestrictions(props.organizationId, draft.value, reason)
  notifications.success('Restrictions updated')
}
</script>

<template>
  <PlatformOrganiserReasonDialog
    :model-value="modelValue"
    title="Account restrictions"
    description="Tick the capabilities to block. The organiser can still sign in and use everything else."
    icon="i-lucide-lock"
    confirm-label="Save restrictions"
    :blocker="changed ? null : 'Change at least one restriction.'"
    :handler="save"
    @update:model-value="emit('update:modelValue', $event)"
    @done="emit('saved')"
  >
    <div class="space-y-2 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
      <AppCheckbox
        v-for="(meta, key) in RESTRICTION_LABELS"
        :key="key"
        :model-value="draft[key] ?? false"
        :label="`Block: ${meta.label}`"
        :description="meta.description"
        @update:model-value="draft = { ...draft, [key]: $event }"
      />
    </div>
  </PlatformOrganiserReasonDialog>
</template>
