<script setup lang="ts">
/**
 * Branded checkbox. Uses the global native checkbox styling from `main.css`
 * and adds optional label / description, indeterminate state and v-model support.
 */
interface Props {
  modelValue?: boolean | null
  label?: string
  description?: string
  indeterminate?: boolean
  disabled?: boolean
  required?: boolean
  id?: string
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: false,
  indeterminate: false,
  disabled: false,
  required: false
})

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
}>()

const inputRef = ref<HTMLInputElement | null>(null)
const uid = useId()
const inputId = computed(() => props.id ?? uid)

watchEffect(() => {
  if (inputRef.value) inputRef.value.indeterminate = props.indeterminate
})

function onChange(event: Event) {
  emit('update:modelValue', (event.target as HTMLInputElement).checked)
}

const slots = useSlots()
const hasText = computed(() => !!props.label || !!props.description || !!slots.default)
</script>

<template>
  <label
    v-if="hasText"
    :for="inputId"
    :class="[
      'inline-flex items-start gap-2.5',
      disabled ? 'cursor-not-allowed' : 'cursor-pointer'
    ]"
  >
    <input
      :id="inputId"
      ref="inputRef"
      type="checkbox"
      class="mt-0.5"
      :checked="!!modelValue"
      :disabled="disabled"
      :required="required"
      @change="onChange"
    >
    <span class="flex flex-col">
      <span class="text-sm font-medium text-slate-800 dark:text-slate-100">
        <slot>{{ label }}</slot>
      </span>
      <span
        v-if="description"
        class="text-xs text-slate-500 dark:text-slate-400"
      >{{ description }}</span>
    </span>
  </label>

  <!-- No text: render the bare input so it can live inside a parent <label>. -->
  <input
    v-else
    :id="inputId"
    ref="inputRef"
    type="checkbox"
    :checked="!!modelValue"
    :disabled="disabled"
    :required="required"
    @change="onChange"
  >
</template>
