<script setup lang="ts">
import { MIN_REASON_LENGTH, type ActionTone } from '~/utils/platformOrganiser'

/**
 * Confirmation dialog for sensitive administrative operations. Captures the reason that is
 * stored in the immutable audit log and runs the supplied handler; on failure the dialog stays
 * open (the API composable already surfaces the error toast).
 */
interface Props {
  modelValue: boolean
  title: string
  description?: string
  tone?: ActionTone
  confirmLabel?: string
  icon?: string
  reasonRequired?: boolean
  hideReason?: boolean
  reasonLabel?: string
  reasonPlaceholder?: string
  /** Extra validation message shown instead of submitting (from slot fields). */
  blocker?: string | null
  handler: (reason: string) => Promise<unknown>
}

const props = withDefaults(defineProps<Props>(), {
  description: undefined,
  tone: 'primary',
  confirmLabel: 'Confirm',
  icon: undefined,
  reasonRequired: true,
  hideReason: false,
  reasonLabel: 'Reason',
  reasonPlaceholder: 'Explain why this is being done. This is recorded in the audit log.',
  blocker: null
})

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  done: [result: unknown]
}>()

const reason = ref('')
const touched = ref(false)
const busy = ref(false)

watch(() => props.modelValue, (open) => {
  if (open) {
    reason.value = ''
    touched.value = false
  }
})

const trimmed = computed(() => reason.value.trim())
const reasonError = computed(() => {
  if (!touched.value) return ''
  if (!props.hideReason && props.reasonRequired && trimmed.value.length < MIN_REASON_LENGTH) {
    return `Enter at least ${MIN_REASON_LENGTH} characters.`
  }
  return ''
})

const buttonColor = computed(() => (props.tone === 'neutral' ? 'primary' : props.tone))

async function submit(): Promise<void> {
  touched.value = true
  if (!props.hideReason && props.reasonRequired && trimmed.value.length < MIN_REASON_LENGTH) return
  if (props.blocker) return
  busy.value = true
  try {
    const result = await props.handler(trimmed.value)
    emit('update:modelValue', false)
    emit('done', result)
  }
  catch {
    // Error toast is raised by useApi; keep the dialog open so the admin can retry.
  }
  finally {
    busy.value = false
  }
}
</script>

<template>
  <AppModal
    :model-value="modelValue"
    max-width="md"
    @update:model-value="!busy && emit('update:modelValue', $event)"
  >
    <form class="space-y-4" @submit.prevent="submit">
      <div class="flex items-start gap-3 pr-8">
        <span
          v-if="icon"
          class="flex size-10 shrink-0 items-center justify-center rounded-full"
          :class="tone === 'danger'
            ? 'bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-300'
            : tone === 'success'
              ? 'bg-emerald-100 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-300'
              : 'bg-primary-100 text-primary-600 dark:bg-primary-900/30 dark:text-primary-300'"
        >
          <AppLucideIcon :name="icon" class="size-5" />
        </span>
        <div class="min-w-0">
          <h2 class="text-lg font-bold text-slate-900 dark:text-white">
            {{ title }}
          </h2>
          <p v-if="description" class="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {{ description }}
          </p>
        </div>
      </div>

      <slot />

      <PlatformOrganiserTextarea
        v-if="!hideReason"
        v-model="reason"
        :label="reasonLabel"
        :placeholder="reasonPlaceholder"
        :required="reasonRequired"
        :error="reasonError"
        :rows="3"
        :hint="reasonRequired ? undefined : 'Optional'"
      />

      <p v-if="blocker && touched" class="text-sm text-red-600 dark:text-red-400">
        {{ blocker }}
      </p>

      <div class="flex justify-end gap-2 pt-1">
        <AppButton color="neutral" :disabled="busy" @click="emit('update:modelValue', false)">
          Cancel
        </AppButton>
        <AppButton type="submit" :color="buttonColor" :loading="busy">
          {{ confirmLabel }}
        </AppButton>
      </div>
    </form>
  </AppModal>
</template>
