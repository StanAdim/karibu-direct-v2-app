<script setup lang="ts">
import type { ExportCatalogColumn } from '~/types'

interface Props {
  columns: ExportCatalogColumn[]
  /** Ordered keys of the columns that will be exported. */
  modelValue: string[]
}

const props = defineProps<Props>()
const emit = defineEmits<{ 'update:modelValue': [value: string[]] }>()

const byKey = computed(() => new Map(props.columns.map(column => [column.key, column])))
const selected = computed(() =>
  props.modelValue.map(key => byKey.value.get(key)).filter((c): c is ExportCatalogColumn => Boolean(c))
)
const available = computed(() => props.columns.filter(column => !props.modelValue.includes(column.key)))

const filterText = ref('')
const visibleAvailable = computed(() => {
  const needle = filterText.value.trim().toLowerCase()
  if (!needle) return available.value
  return available.value.filter(c => c.label.toLowerCase().includes(needle) || c.key.toLowerCase().includes(needle))
})

const SENSITIVITY_LABEL: Record<string, string> = {
  pii: 'Personal',
  financial: 'Financial',
  restricted: 'Restricted'
}

function add(key: string) {
  emit('update:modelValue', [...props.modelValue, key])
}

function remove(key: string) {
  emit('update:modelValue', props.modelValue.filter(k => k !== key))
}

function move(index: number, delta: -1 | 1) {
  const target = index + delta
  if (target < 0 || target >= props.modelValue.length) return
  const next = [...props.modelValue]
  const [item] = next.splice(index, 1)
  next.splice(target, 0, item!)
  emit('update:modelValue', next)
}

function selectAll() {
  emit('update:modelValue', props.columns.map(c => c.key))
}

function selectDefaults() {
  const defaults = props.columns.filter(c => c.default).map(c => c.key)
  emit('update:modelValue', defaults.length ? defaults : props.columns.map(c => c.key))
}

function clearAll() {
  emit('update:modelValue', [])
}
</script>

<template>
  <div class="space-y-3">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <p class="text-xs text-slate-500 dark:text-slate-400">
        {{ modelValue.length }} of {{ columns.length }} columns selected. Use the arrows to change their order.
      </p>
      <div class="flex gap-1.5">
        <button type="button" class="rounded-lg px-2 py-1 text-xs font-semibold text-primary-600 hover:bg-primary-50 dark:hover:bg-primary-900/20" @click="selectDefaults">
          Defaults
        </button>
        <button type="button" class="rounded-lg px-2 py-1 text-xs font-semibold text-primary-600 hover:bg-primary-50 dark:hover:bg-primary-900/20" @click="selectAll">
          All
        </button>
        <button type="button" class="rounded-lg px-2 py-1 text-xs font-semibold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800" @click="clearAll">
          None
        </button>
      </div>
    </div>

    <div class="grid gap-3 md:grid-cols-2">
      <div class="rounded-xl border border-slate-200 dark:border-slate-700">
        <div class="border-b border-slate-100 px-3 py-2 dark:border-slate-800">
          <input
            v-model="filterText"
            type="search"
            placeholder="Find a column"
            aria-label="Find a column"
            class="w-full bg-transparent text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none dark:text-slate-100"
          >
        </div>
        <ul class="max-h-56 divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800" aria-label="Available columns">
          <li v-if="!visibleAvailable.length" class="px-3 py-4 text-center text-xs text-slate-400">
            {{ available.length ? 'No column matches.' : 'Every column is selected.' }}
          </li>
          <li v-for="column in visibleAvailable" :key="column.key">
            <button
              type="button"
              class="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm hover:bg-slate-50 dark:hover:bg-slate-800/60"
              @click="add(column.key)"
            >
              <span class="min-w-0 truncate text-slate-700 dark:text-slate-200">{{ column.label }}</span>
              <span class="flex shrink-0 items-center gap-2">
                <span
                  v-if="SENSITIVITY_LABEL[column.sensitivity]"
                  class="rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 dark:bg-amber-900/30 dark:text-amber-400"
                >
                  {{ SENSITIVITY_LABEL[column.sensitivity] }}
                </span>
                <AppLucideIcon name="add" class="size-3.5 text-slate-400" />
              </span>
            </button>
          </li>
        </ul>
      </div>

      <div class="rounded-xl border border-primary-200 bg-primary-50/30 dark:border-primary-900/50 dark:bg-primary-900/10">
        <ol class="max-h-64 divide-y divide-primary-100 overflow-y-auto dark:divide-primary-900/40" aria-label="Columns to export, in order">
          <li v-if="!selected.length" class="px-3 py-4 text-center text-xs text-slate-400">
            Pick at least one column.
          </li>
          <li v-for="(column, index) in selected" :key="column.key" class="flex items-center gap-1 px-2 py-1.5">
            <span class="w-5 shrink-0 text-center text-[11px] font-semibold tabular-nums text-slate-400">{{ index + 1 }}</span>
            <span class="min-w-0 flex-1 truncate text-sm text-slate-800 dark:text-slate-100">{{ column.label }}</span>
            <button
              type="button"
              class="rounded p-1 text-slate-400 hover:bg-white hover:text-slate-700 disabled:opacity-30 dark:hover:bg-slate-800"
              :disabled="index === 0"
              :aria-label="`Move ${column.label} up`"
              @click="move(index, -1)"
            >
              <AppLucideIcon name="arrow_upward" class="size-3.5" />
            </button>
            <button
              type="button"
              class="rounded p-1 text-slate-400 hover:bg-white hover:text-slate-700 disabled:opacity-30 dark:hover:bg-slate-800"
              :disabled="index === selected.length - 1"
              :aria-label="`Move ${column.label} down`"
              @click="move(index, 1)"
            >
              <AppLucideIcon name="arrow_downward" class="size-3.5" />
            </button>
            <button
              type="button"
              class="rounded p-1 text-slate-400 hover:bg-white hover:text-red-600 dark:hover:bg-slate-800"
              :aria-label="`Remove ${column.label}`"
              @click="remove(column.key)"
            >
              <AppLucideIcon name="close" class="size-3.5" />
            </button>
          </li>
        </ol>
      </div>
    </div>
  </div>
</template>
