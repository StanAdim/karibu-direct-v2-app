<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { onClickOutside } from '@vueuse/core'

type SelectOption = {
  label: string
  value: string
  disabled?: boolean
  icon?: string | null
}

const model = defineModel<string | null>({ default: null })

const props = withDefaults(
  defineProps<{
    label?: string
    hint?: string
    error?: string
    disabled?: boolean
    placeholder?: string
    options: SelectOption[]
    showSelectedChip?: boolean
    searchable?: boolean
    searchPlaceholder?: string
    /** Omit the label row for compact toolbars (hero, inline filters). */
    hideLabel?: boolean
    /**
     * Control height/padding. Defaults to `sm` when `hideLabel` (filter/toolbar),
     * otherwise `md` for form fields.
     */
    size?: 'sm' | 'md'
  }>(),
  {
    label: 'Select item',
    hint: undefined,
    error: undefined,
    disabled: false,
    placeholder: 'Select an option',
    showSelectedChip: true,
    searchable: false,
    searchPlaceholder: 'Search options...',
    hideLabel: false
  }
)

/** Filters/toolbars (`hideLabel`) render compact unless size is set explicitly. */
const resolvedSize = computed(() => props.size ?? (props.hideLabel ? 'sm' : 'md'))
const isCompact = computed(() => resolvedSize.value === 'sm')

const triggerClass = computed(() =>
  isCompact.value
    ? 'min-h-9 rounded-xl px-2.5 py-1.5 text-xs'
    : 'min-h-11 rounded-xl px-3 py-2 text-sm'
)

const triggerIconClass = computed(() =>
  isCompact.value ? 'h-3.5 w-3.5 shrink-0' : 'h-4 w-4 shrink-0'
)

const open = ref(false)
const triggerRef = ref<HTMLElement | null>(null)
const panelRef = ref<HTMLElement | null>(null)
const searchQuery = ref('')
const panelStyle = ref<Record<string, string>>({})

function close() {
  open.value = false
  searchQuery.value = ''
}

function updatePosition() {
  const el = triggerRef.value
  if (!el) return
  const r = el.getBoundingClientRect()
  const gap = 4
  const width = Math.max(r.width, 160)
  const maxHeight = 224
  let left = r.left
  if (left + width > window.innerWidth - 8) {
    left = Math.max(8, window.innerWidth - width - 8)
  }
  if (left < 8) left = 8
  let top = r.bottom + gap
  if (top + maxHeight > window.innerHeight - 8 && r.top > maxHeight + gap + 8) {
    top = Math.max(8, r.top - maxHeight - gap)
  }
  panelStyle.value = {
    position: 'fixed',
    top: `${top}px`,
    left: `${left}px`,
    width: `${width}px`,
    zIndex: '2147483646'
  }
}

watch(open, (isOpen) => {
  if (isOpen) void nextTick(updatePosition)
})

onClickOutside(panelRef, close, { ignore: [triggerRef] })

function onWindowChange() {
  if (open.value) updatePosition()
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') close()
}

onMounted(() => {
  window.addEventListener('scroll', onWindowChange, true)
  window.addEventListener('resize', onWindowChange)
  window.addEventListener('keydown', onKeydown)
})

onBeforeUnmount(() => {
  open.value = false
})

onUnmounted(() => {
  window.removeEventListener('scroll', onWindowChange, true)
  window.removeEventListener('resize', onWindowChange)
  window.removeEventListener('keydown', onKeydown)
})

const route = useRoute()
watch(
  () => route.fullPath,
  () => {
    if (open.value) close()
  }
)

const selectedOption = computed(() => {
  const selected = model.value
  if (selected == null) return null
  return props.options.find(option => option.value === selected) ?? null
})

const displayText = computed(() => selectedOption.value?.label ?? props.placeholder)
const filteredOptions = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  if (!q) return props.options
  return props.options.filter(option =>
    option.label.toLowerCase().includes(q)
    || option.value.toLowerCase().includes(q)
  )
})

function selectOption(option: SelectOption) {
  if (props.disabled || option.disabled) return
  model.value = option.value
  searchQuery.value = ''
  open.value = false
}

function clearSelection() {
  if (props.disabled) return
  model.value = null
}

function toggleOpen() {
  open.value = !open.value
  if (!open.value) {
    searchQuery.value = ''
  }
}
</script>

<template>
  <div class="flex flex-col gap-1.5">
    <label
      v-if="!hideLabel"
      class="text-sm font-semibold text-slate-700 dark:text-slate-300 ml-1"
    >
      {{ label }}
    </label>
    <p
      v-if="hint"
      class="text-xs text-slate-500 dark:text-slate-400 ml-1"
    >
      {{ hint }}
    </p>

    <div class="relative">
      <button
        ref="triggerRef"
        type="button"
        class="relative flex w-full items-center justify-between gap-2 border border-slate-200 bg-white text-left text-slate-900 transition-colors hover:border-slate-300 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:border-slate-600"
        :disabled="disabled"
        :class="[
          triggerClass,
          error ? 'border-red-500 dark:border-red-500' : ''
        ]"
        :aria-expanded="open"
        aria-haspopup="listbox"
        @click="toggleOpen"
      >
        <span
          class="flex min-w-0 items-center gap-2"
          :class="selectedOption ? 'text-slate-900 dark:text-slate-100' : 'text-slate-500'"
        >
          <AppLucideIcon
            v-if="selectedOption?.icon"
            :name="selectedOption.icon"
            :class="[triggerIconClass, 'text-slate-500 dark:text-slate-400']"
          />
          <span class="truncate">{{ displayText }}</span>
        </span>
        <AppLucideIcon
          name="i-lucide-chevron-down"
          class="text-slate-400 transition-transform"
          :class="[triggerIconClass, { 'rotate-180': open }]"
        />
      </button>

      <Teleport
        v-if="open"
        to="body"
      >
          <div
            ref="panelRef"
            class="app-single-select-panel max-h-56 overflow-y-auto rounded-xl border border-slate-200 bg-white py-1 shadow-xl dark:border-slate-700 dark:bg-slate-800"
            role="listbox"
            :style="panelStyle"
          >
          <div
            v-if="searchable"
            class="sticky top-0 z-10 border-b border-slate-200 bg-white px-2 pb-2 pt-1 dark:border-slate-700 dark:bg-slate-800"
          >
            <input
              v-model="searchQuery"
              type="text"
              :placeholder="searchPlaceholder"
              class="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-900 outline-none transition-colors focus:border-primary-400 focus:ring-2 focus:ring-primary-500/20 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
            >
          </div>

          <p
            v-if="options.length === 0"
            class="px-3 py-2 text-xs text-slate-500 dark:text-slate-400"
          >
            No options available.
          </p>
          <p
            v-else-if="filteredOptions.length === 0"
            class="px-3 py-2 text-xs text-slate-500 dark:text-slate-400"
          >
            No matching options.
          </p>

          <button
            v-for="option in filteredOptions"
            :key="option.value"
            type="button"
            class="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm text-slate-800 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:text-slate-100 dark:hover:bg-slate-700/80"
            :disabled="option.disabled"
            @click="selectOption(option)"
          >
            <span class="flex min-w-0 items-center gap-2">
              <AppLucideIcon
                v-if="option.icon"
                :name="option.icon"
                class="h-4 w-4 shrink-0 text-slate-500 dark:text-slate-400"
              />
              <span class="truncate">{{ option.label }}</span>
            </span>
            <AppLucideIcon
              v-if="model === option.value"
              name="i-lucide-check"
              class="h-4 w-4 text-primary-600 dark:text-primary-400"
            />
          </button>
          </div>
      </Teleport>
    </div>

    <div
      v-if="selectedOption && showSelectedChip"
      class="flex flex-wrap gap-1.5 ml-0.5"
    >
      <span class="inline-flex items-center gap-1 rounded-md bg-primary-50 px-2 py-0.5 text-xs font-medium text-primary-800 dark:bg-primary-950 dark:text-primary-200">
        {{ selectedOption.label }}
        <button
          type="button"
          class="rounded p-0.5 hover:bg-primary-100 dark:hover:bg-primary-900"
          :disabled="disabled"
          aria-label="Clear selection"
          @click="clearSelection"
        >
          <AppLucideIcon
            name="i-lucide-x"
            class="h-3 w-3"
          />
        </button>
      </span>
    </div>

    <p
      v-if="error"
      class="text-xs text-red-500 ml-1"
    >
      {{ error }}
    </p>
  </div>
</template>
