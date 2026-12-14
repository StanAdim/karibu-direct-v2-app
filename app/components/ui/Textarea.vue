<script setup lang="ts">
interface Props {
  modelValue?: string | null
  placeholder?: string
  label?: string
  labelHint?: string
  hint?: string
  error?: string
  required?: boolean
  disabled?: boolean
  readonly?: boolean
  rows?: number
  maxlength?: number
}

withDefaults(defineProps<Props>(), {
  modelValue: '',
  required: false,
  disabled: false,
  readonly: false,
  rows: 3
})

const emit = defineEmits<{
  'update:modelValue': [value: string]
  blur: [event: FocusEvent]
  focus: [event: FocusEvent]
}>()

function onInput(event: Event) {
  const target = event.target as HTMLTextAreaElement | null
  if (!target) return
  emit('update:modelValue', target.value)
}
</script>

<template>
  <div class="flex flex-col gap-1.5">
    <div
      v-if="label"
      class="flex items-baseline justify-between gap-3 ml-1"
    >
      <label class="text-sm font-semibold text-slate-700 dark:text-slate-300">
        {{ label }}
        <span v-if="required" class="text-red-500">*</span>
      </label>
      <div
        v-if="$slots['label-hint'] || labelHint"
        class="shrink-0 text-[11px] text-slate-400 dark:text-slate-500"
      >
        <slot name="label-hint">
          {{ labelHint }}
        </slot>
      </div>
    </div>

    <textarea
      :value="modelValue ?? ''"
      :placeholder="placeholder"
      :rows="rows"
      :maxlength="maxlength"
      :disabled="disabled"
      :readonly="readonly"
      :class="[
        'block w-full min-h-10 resize-y rounded-xl border bg-white px-3 py-2 text-left text-sm text-slate-900 transition-colors placeholder:text-slate-400 hover:border-slate-300 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent disabled:cursor-not-allowed disabled:opacity-60 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500 dark:hover:border-slate-600',
        error
          ? 'border-red-500 focus:ring-red-500'
          : 'border-slate-200 dark:border-slate-700'
      ]"
      @input="onInput"
      @blur="$emit('blur', $event)"
      @focus="$emit('focus', $event)"
    />

    <p
      v-if="hint && !error"
      class="text-xs text-slate-500 dark:text-slate-400 ml-1"
    >
      {{ hint }}
    </p>

    <p
      v-if="error"
      class="text-xs text-red-500 ml-1"
    >
      {{ error }}
    </p>
  </div>
</template>
