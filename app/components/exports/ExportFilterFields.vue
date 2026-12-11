<script setup lang="ts">
import type { ExportCatalogFilter } from '~/types'

interface Props {
  filters: ExportCatalogFilter[]
  modelValue: Record<string, unknown>
  /** Filters fixed by the page the export was opened from (e.g. the current event). */
  lockedKeys?: string[]
  eventOptions?: Array<{ value: string, label: string }>
}

const props = withDefaults(defineProps<Props>(), {
  lockedKeys: () => [],
  eventOptions: () => []
})

const emit = defineEmits<{ 'update:modelValue': [value: Record<string, unknown>] }>()

const visible = computed(() => props.filters.filter(f => !props.lockedKeys.includes(f.key)))

function set(key: string, value: unknown) {
  emit('update:modelValue', { ...props.modelValue, [key]: value })
}

function asList(key: string): string[] {
  const value = props.modelValue[key]
  return Array.isArray(value) ? value.map(String) : []
}

function toggle(key: string, option: string) {
  const current = asList(key)
  set(key, current.includes(option) ? current.filter(v => v !== option) : [...current, option])
}

function rangePart(key: string, part: 'from' | 'to'): string {
  const value = props.modelValue[key] as Record<string, string> | undefined
  return value?.[part] ?? ''
}

function setRange(key: string, part: 'from' | 'to', value: string | number) {
  const current = (props.modelValue[key] as Record<string, string> | undefined) ?? {}
  set(key, { ...current, [part]: String(value ?? '') })
}

function boolValue(key: string): string {
  const value = props.modelValue[key]
  if (value === true || value === 'true') return 'true'
  if (value === false || value === 'false') return 'false'
  return ''
}

function setBool(key: string, value: string | null) {
  set(key, value === 'true' ? true : value === 'false' ? false : undefined)
}

function selectOptions(filter: ExportCatalogFilter) {
  return [{ label: 'Any', value: '' }, ...filter.options.map(o => ({ label: o.label, value: o.value }))]
}

const BOOLEAN_OPTIONS = [
  { label: 'Any', value: '' },
  { label: 'Yes', value: 'true' },
  { label: 'No', value: 'false' }
]

function isEventPicker(filter: ExportCatalogFilter): boolean {
  return filter.kind === 'event' && props.eventOptions.length > 0
}

function isRange(filter: ExportCatalogFilter): boolean {
  return filter.kind === 'date_range' || filter.kind === 'number_range' || filter.op === 'range'
}

function textList(key: string): string {
  return asList(key).join(', ')
}

function setTextList(key: string, raw: string | number) {
  const items = String(raw).split(',').map(v => v.trim()).filter(Boolean)
  set(key, items)
}
</script>

<template>
  <div v-if="visible.length" class="grid gap-4 sm:grid-cols-2">
    <div
      v-for="filter in visible"
      :key="filter.key"
      :class="[
        'space-y-1.5',
        (filter.kind === 'multiselect' && filter.options.length > 0) ? 'sm:col-span-2' : ''
      ]"
    >
      <template v-if="isRange(filter)">
        <p class="ml-1 text-sm font-semibold text-slate-700 dark:text-slate-300">
          {{ filter.label }}
        </p>
        <div class="grid grid-cols-2 gap-2">
          <AppInput
            :model-value="rangePart(filter.key, 'from')"
            :type="filter.kind === 'date_range' ? 'date' : 'number'"
            placeholder="From"
            size="md"
            @update:model-value="setRange(filter.key, 'from', $event)"
          />
          <AppInput
            :model-value="rangePart(filter.key, 'to')"
            :type="filter.kind === 'date_range' ? 'date' : 'number'"
            placeholder="To"
            size="md"
            @update:model-value="setRange(filter.key, 'to', $event)"
          />
        </div>
      </template>

      <template v-else-if="filter.kind === 'boolean'">
        <AppSingleSelect
          :model-value="boolValue(filter.key)"
          :label="filter.label"
          size="sm"
          :options="BOOLEAN_OPTIONS"
          :show-selected-chip="false"
          @update:model-value="setBool(filter.key, $event)"
        />
      </template>

      <template v-else-if="filter.kind === 'multiselect' && filter.options.length">
        <p class="ml-1 text-sm font-semibold text-slate-700 dark:text-slate-300">
          {{ filter.label }}
        </p>
        <div class="flex flex-wrap gap-1.5">
          <button
            v-for="option in filter.options"
            :key="option.value"
            type="button"
            :aria-pressed="asList(filter.key).includes(option.value)"
            :class="[
              'rounded-full border px-3 py-1 text-xs font-semibold transition-colors',
              asList(filter.key).includes(option.value)
                ? 'border-primary-500 bg-primary-500 text-white'
                : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
            ]"
            @click="toggle(filter.key, option.value)"
          >
            {{ option.label }}
          </button>
        </div>
      </template>

      <template v-else-if="filter.kind === 'select' && filter.options.length">
        <AppSingleSelect
          :model-value="String(modelValue[filter.key] ?? '')"
          :label="filter.label"
          size="sm"
          :options="selectOptions(filter)"
          :show-selected-chip="false"
          @update:model-value="set(filter.key, $event || undefined)"
        />
      </template>

      <template v-else-if="isEventPicker(filter)">
        <AppSingleSelect
          :model-value="String(modelValue[filter.key] ?? '')"
          :label="filter.label"
          size="sm"
          :options="[{ label: 'All events', value: '' }, ...eventOptions.map(o => ({ label: o.label, value: o.value }))]"
          searchable
          :show-selected-chip="false"
          @update:model-value="set(filter.key, $event || undefined)"
        />
      </template>

      <template v-else-if="filter.kind === 'multiselect'">
        <AppInput
          :model-value="textList(filter.key)"
          :label="filter.label"
          placeholder="Comma-separated values"
          size="md"
          @update:model-value="setTextList(filter.key, $event)"
        />
      </template>

      <template v-else>
        <AppInput
          :model-value="String(modelValue[filter.key] ?? '')"
          :label="filter.label"
          :hint="filter.description ?? undefined"
          size="md"
          @update:model-value="set(filter.key, String($event))"
        />
      </template>
    </div>
  </div>
  <p v-else class="text-sm text-slate-500 dark:text-slate-400">
    This dataset has no extra filters.
  </p>
</template>
