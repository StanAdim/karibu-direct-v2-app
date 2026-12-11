<script setup lang="ts">
interface Props {
  modelValue: string
  length?: number
  disabled?: boolean
  invalid?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  length: 6,
  disabled: false,
  invalid: false
})

const emit = defineEmits<{
  'update:modelValue': [value: string]
  complete: [value: string]
}>()

const inputs = ref<HTMLInputElement[]>([])
const digits = computed(() => Array.from({ length: props.length }, (_, i) => props.modelValue[i] ?? ''))

function setInput(el: unknown, index: number) {
  if (el instanceof HTMLInputElement) inputs.value[index] = el
}

function commit(value: string) {
  const clean = value.replace(/\D/g, '').slice(0, props.length)
  emit('update:modelValue', clean)
  if (clean.length === props.length) emit('complete', clean)
}

function focusAt(index: number) {
  const target = inputs.value[Math.max(0, Math.min(index, props.length - 1))]
  target?.focus()
  target?.select()
}

function onInput(index: number, event: Event) {
  const raw = (event.target as HTMLInputElement).value.replace(/\D/g, '')
  if (!raw) {
    commit(props.modelValue.slice(0, index) + props.modelValue.slice(index + 1))
    return
  }
  // Typing or browser autofill may deliver several digits at once.
  const next = props.modelValue.slice(0, index) + raw + props.modelValue.slice(index + 1)
  commit(next)
  focusAt(Math.min(index + raw.length, props.length - 1))
}

function onKeydown(index: number, event: KeyboardEvent) {
  if (event.key === 'Backspace' && !digits.value[index] && index > 0) {
    event.preventDefault()
    commit(props.modelValue.slice(0, index - 1))
    focusAt(index - 1)
  }
  else if (event.key === 'ArrowLeft') {
    event.preventDefault()
    focusAt(index - 1)
  }
  else if (event.key === 'ArrowRight') {
    event.preventDefault()
    focusAt(index + 1)
  }
}

function onPaste(event: ClipboardEvent) {
  const pasted = event.clipboardData?.getData('text') ?? ''
  event.preventDefault()
  commit(pasted)
  focusAt(Math.min(pasted.replace(/\D/g, '').length, props.length - 1))
}

function focus() {
  focusAt(Math.min(props.modelValue.length, props.length - 1))
}

defineExpose({ focus })
</script>

<template>
  <div
    class="flex justify-center gap-2 sm:gap-3"
    role="group"
    aria-label="Verification code"
  >
    <input
      v-for="(digit, index) in digits"
      :key="index"
      :ref="(el) => setInput(el, index)"
      :value="digit"
      type="text"
      inputmode="numeric"
      pattern="[0-9]*"
      maxlength="6"
      :autocomplete="index === 0 ? 'one-time-code' : 'off'"
      :disabled="disabled"
      :aria-label="`Digit ${index + 1} of ${length}`"
      :aria-invalid="invalid || undefined"
      :class="[
        'h-12 w-10 sm:h-14 sm:w-12 rounded-xl border bg-white text-center text-xl font-semibold tabular-nums text-slate-900 outline-none transition dark:bg-slate-900 dark:text-white',
        'focus:ring-2 focus:ring-primary-500/30 focus:border-primary-500 disabled:opacity-50',
        invalid ? 'border-red-400 dark:border-red-500' : 'border-slate-300 dark:border-slate-600'
      ]"
      @input="onInput(index, $event)"
      @keydown="onKeydown(index, $event)"
      @paste="onPaste"
      @focus="($event.target as HTMLInputElement).select()"
    >
  </div>
</template>
