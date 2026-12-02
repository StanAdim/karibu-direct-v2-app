<script setup lang="ts">
import type { AnalyticsKpi } from '~/types'

const props = defineProps<{
  kpi: AnalyticsKpi
  loading?: boolean
}>()

const router = useRouter()

function onClick() {
  if (props.kpi.href) {
    void router.push(props.kpi.href)
  }
}

const trend = computed(() => {
  const n = props.kpi.change_percent
  if (n == null) return null
  if (n > 0) return { label: `+${n.toFixed(1)}%`, class: 'text-emerald-600 dark:text-emerald-400', icon: 'i-lucide-trending-up' }
  if (n < 0) return { label: `${n.toFixed(1)}%`, class: 'text-rose-600 dark:text-rose-400', icon: 'i-lucide-trending-down' }
  return { label: '0%', class: 'text-slate-500', icon: 'i-lucide-minus' }
})
</script>

<template>
  <button
    type="button"
    class="rounded-2xl border border-slate-200/80 bg-white p-5 text-left shadow-sm dark:border-slate-800 dark:bg-slate-900"
    :class="kpi.href ? 'transition hover:border-primary-300 hover:shadow-md dark:hover:border-primary-700' : 'cursor-default'"
    :disabled="!kpi.href"
    @click="onClick"
  >
    <p class="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
      {{ kpi.label }}
    </p>
    <div class="mt-2 flex items-end justify-between gap-3">
      <p
        v-if="loading"
        class="text-3xl font-bold text-slate-200 dark:text-slate-700"
      >
        —
      </p>
      <p
        v-else
        class="text-3xl font-bold tracking-tight text-slate-900 dark:text-white"
      >
        {{ kpi.display }}
      </p>
      <span
        v-if="trend"
        class="inline-flex items-center gap-1 text-xs font-bold"
        :class="trend.class"
      >
        <AppLucideIcon
          :name="trend.icon"
          :size="14"
        />
        {{ trend.label }}
      </span>
    </div>
    <p
      v-if="kpi.hint"
      class="mt-2 text-xs font-medium text-slate-500 dark:text-slate-400"
    >
      {{ kpi.hint }}
    </p>
  </button>
</template>
