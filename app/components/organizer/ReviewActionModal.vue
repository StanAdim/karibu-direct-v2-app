<script setup lang="ts">
import type { AdminReviewAction } from '~/types/organizer'

const props = defineProps<{
  modelValue: boolean
  loading?: boolean
  organizationName?: string
}>()

const emit = defineEmits<{
  'update:modelValue': [v: boolean]
  submit: [payload: { action: AdminReviewAction; comment: string }]
}>()

const action = ref<AdminReviewAction>('APPROVE')
const comment = ref('')

watch(
  () => props.modelValue,
  (open) => {
    if (open) {
      action.value = 'APPROVE'
      comment.value = ''
    }
  }
)

function close(): void {
  emit('update:modelValue', false)
}

function submit(): void {
  emit('submit', {
    action: action.value,
    comment: comment.value.trim()
  })
}

const needsComment = computed(
  () => action.value === 'REJECT' || action.value === 'REQUEST_CHANGES'
)

const canSubmit = computed(() => {
  if (!needsComment.value) return true
  return comment.value.trim().length > 0
})

const consequence = computed(() => {
  if (action.value === 'APPROVE') {
    return 'Approves the organization, provisions workspace access, and notifies the applicant.'
  }
  if (action.value === 'REQUEST_CHANGES') {
    return 'Keeps the application open and asks the applicant to revise before another review.'
  }
  return 'Rejects the application. The applicant is notified with your comment.'
})

const submitLabel = computed(() => {
  if (props.loading) return 'Saving…'
  if (action.value === 'APPROVE') return 'Approve application'
  if (action.value === 'REQUEST_CHANGES') return 'Request changes'
  return 'Reject application'
})
</script>

<template>
  <AppModal
    :model-value="modelValue"
    max-width="lg"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <div class="max-h-[85vh] overflow-y-auto p-5 sm:p-6">
      <h2
        id="review-modal-title"
        class="text-lg font-bold text-slate-900 dark:text-white"
      >
        Review application
      </h2>
      <p
        v-if="organizationName"
        class="mt-1 text-sm text-slate-600 dark:text-slate-400"
      >
        {{ organizationName }}
      </p>

      <div
        class="mt-5 space-y-3"
        role="group"
        aria-labelledby="review-modal-title"
      >
        <label
          class="flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors"
          :class="action === 'APPROVE'
            ? 'border-emerald-300 bg-emerald-50/70 dark:border-emerald-800 dark:bg-emerald-950/30'
            : 'border-slate-200 dark:border-slate-700'"
        >
          <input
            v-model="action"
            type="radio"
            value="APPROVE"
            class="mt-1"
          >
          <span>
            <span class="block text-sm font-semibold text-slate-900 dark:text-white">Approve</span>
            <span class="mt-0.5 block text-xs text-slate-500">Grant organizer access</span>
          </span>
        </label>
        <label
          class="flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors"
          :class="action === 'REQUEST_CHANGES'
            ? 'border-amber-300 bg-amber-50/70 dark:border-amber-800 dark:bg-amber-950/30'
            : 'border-slate-200 dark:border-slate-700'"
        >
          <input
            v-model="action"
            type="radio"
            value="REQUEST_CHANGES"
            class="mt-1"
          >
          <span>
            <span class="block text-sm font-semibold text-slate-900 dark:text-white">Request changes</span>
            <span class="mt-0.5 block text-xs text-slate-500">Send back for edits</span>
          </span>
        </label>
        <label
          class="flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors"
          :class="action === 'REJECT'
            ? 'border-rose-300 bg-rose-50/70 dark:border-rose-800 dark:bg-rose-950/30'
            : 'border-slate-200 dark:border-slate-700'"
        >
          <input
            v-model="action"
            type="radio"
            value="REJECT"
            class="mt-1"
          >
          <span>
            <span class="block text-sm font-semibold text-slate-900 dark:text-white">Reject</span>
            <span class="mt-0.5 block text-xs text-slate-500">Close the application</span>
          </span>
        </label>
      </div>

      <p class="mt-4 rounded-xl bg-slate-50 px-3 py-2 text-xs font-medium text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
        {{ consequence }}
      </p>

      <div class="mt-4">
        <label
          for="review-comment"
          class="text-xs font-bold uppercase tracking-wide text-slate-500"
        >
          Comment
          <span
            v-if="needsComment"
            class="text-red-500"
          >*</span>
        </label>
        <textarea
          id="review-comment"
          v-model="comment"
          rows="4"
          :required="needsComment"
          class="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:ring-2 focus:ring-primary-500/30 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          :placeholder="needsComment ? 'Required for this action' : 'Optional note for the applicant'"
        />
      </div>

      <div class="mt-6 flex flex-wrap justify-end gap-2">
        <AppButton
          color="neutral"
          type="button"
          @click="close"
        >
          Cancel
        </AppButton>
        <AppButton
          type="button"
          :disabled="!canSubmit"
          :loading="loading"
          @click="submit"
        >
          {{ submitLabel }}
        </AppButton>
      </div>
    </div>
  </AppModal>
</template>
