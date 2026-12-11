<script setup lang="ts">
/**
 * Edits per-organiser limit overrides. A key that is absent uses the plan default, `null` means
 * unlimited and a number is an explicit cap.
 */
const model = defineModel<Record<string, number | null>>({ default: () => ({}) })

defineProps<{
  keys: Array<{ key: string, label: string, unit: string }>
}>()

function mode(key: string): 'default' | 'unlimited' | 'custom' {
  if (!(key in model.value)) return 'default'
  return model.value[key] === null ? 'unlimited' : 'custom'
}

function setMode(key: string, next: string): void {
  const copy: Record<string, number | null> = Object.fromEntries(
    Object.entries(model.value).filter(([k]) => k !== key)
  )
  if (next === 'unlimited') copy[key] = null
  else if (next === 'custom') copy[key] = typeof model.value[key] === 'number' ? model.value[key] : 0
  model.value = copy
}

function setValue(key: string, raw: string): void {
  const n = Math.max(0, Math.floor(Number(raw)))
  model.value = { ...model.value, [key]: Number.isFinite(n) ? n : 0 }
}
</script>

<template>
  <div class="space-y-2">
    <div
      v-for="item in keys"
      :key="item.key"
      class="grid items-center gap-2 rounded-xl bg-slate-50 p-2.5 sm:grid-cols-[1fr_9rem_7rem] dark:bg-slate-800/60"
    >
      <div>
        <p class="text-sm font-semibold text-slate-800 dark:text-slate-100">
          {{ item.label }}
        </p>
        <p class="text-[11px] text-slate-500 dark:text-slate-400">
          {{ item.unit }}
        </p>
      </div>
      <select
        :value="mode(item.key)"
        class="min-h-9 rounded-lg border border-slate-200 bg-white px-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
        :aria-label="`${item.label} limit mode`"
        @change="setMode(item.key, ($event.target as HTMLSelectElement).value)"
      >
        <option value="default">
          Plan default
        </option>
        <option value="custom">
          Custom limit
        </option>
        <option value="unlimited">
          Unlimited
        </option>
      </select>
      <input
        v-if="mode(item.key) === 'custom'"
        type="number"
        min="0"
        step="1"
        :value="model[item.key] ?? 0"
        class="min-h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
        :aria-label="`${item.label} value`"
        @input="setValue(item.key, ($event.target as HTMLInputElement).value)"
      >
      <span v-else />
    </div>
  </div>
</template>
