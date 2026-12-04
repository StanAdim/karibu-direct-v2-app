<script setup lang="ts">
defineProps<{
  label: string
  value: string
  helper?: string
  icon?: string
  trend?: string | null
  trendNegative?: boolean
  accent?: boolean
  loading?: boolean
}>()
</script>

<template>
  <article
    class="rounded-2xl border p-5 shadow-sm"
    :class="accent
      ? 'border-primary-500/20 bg-primary-600 text-white shadow-primary-600/20 dark:bg-primary-700'
      : 'border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900'"
  >
    <div class="flex items-start justify-between gap-3">
      <div
        v-if="icon"
        class="flex h-10 w-10 items-center justify-center rounded-xl"
        :class="accent ? 'bg-white/15 text-white' : 'bg-primary-500/10 text-primary-500'"
      >
        <AppLucideIcon
          :name="icon"
          class="text-lg"
        />
      </div>
      <span
        v-if="trend"
        class="ml-auto rounded-full px-2 py-0.5 text-[11px] font-semibold"
        :class="accent
          ? 'bg-white/15 text-white'
          : trendNegative
            ? 'bg-red-50 text-red-600 dark:bg-red-950/40 dark:text-red-300'
            : 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-300'"
      >
        {{ trend }}
      </span>
    </div>
    <p
      class="mt-3 text-[11px] font-bold uppercase tracking-wide"
      :class="accent ? 'text-white/80' : 'text-slate-500 dark:text-slate-400'"
    >
      {{ label }}
    </p>
    <p
      v-if="loading"
      class="mt-2 h-8 w-28 animate-pulse rounded-lg"
      :class="accent ? 'bg-white/20' : 'bg-slate-100 dark:bg-slate-800'"
    />
    <p
      v-else
      class="mt-1 text-2xl font-bold tracking-tight"
      :class="accent ? 'text-white' : 'text-slate-900 dark:text-white'"
    >
      {{ value }}
    </p>
    <p
      v-if="helper"
      class="mt-2 text-xs"
      :class="accent ? 'text-white/80' : 'text-slate-500 dark:text-slate-400'"
    >
      {{ helper }}
    </p>
    <slot />
  </article>
</template>
