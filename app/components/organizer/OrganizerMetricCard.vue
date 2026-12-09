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
    class="rounded-xl border p-4 shadow-sm"
    :class="accent
      ? 'border-primary-500/20 bg-primary-600 text-white shadow-primary-600/20 dark:bg-primary-700'
      : 'border-primary-500/10 bg-white dark:border-slate-800 dark:bg-slate-900'"
  >
    <div class="flex items-start gap-3">
      <div
        v-if="icon"
        class="flex size-11 shrink-0 items-center justify-center rounded-xl"
        :class="accent ? 'bg-white/15 text-white' : 'bg-primary-500/10 text-primary-500'"
      >
        <AppLucideIcon
          :name="icon"
          class="text-xl"
        />
      </div>
      <div class="min-w-0 flex-1 text-right">
        <div class="flex items-start justify-end gap-2">
          <span
            v-if="trend"
            class="rounded-full px-2 py-1 text-xs font-bold"
            :class="accent
              ? 'bg-white/15 text-white'
              : trendNegative
                ? 'bg-red-500/10 text-red-500'
                : 'bg-emerald-500/10 text-emerald-500'"
          >
            {{ trend }}
          </span>
          <p
            class="text-sm font-medium"
            :class="accent ? 'text-white/80' : 'text-slate-500 dark:text-slate-400'"
          >
            {{ label }}
          </p>
        </div>
        <p
          v-if="loading"
          class="ml-auto mt-1 h-6 w-24 animate-pulse rounded"
          :class="accent ? 'bg-white/20' : 'bg-slate-100 dark:bg-slate-800'"
        />
        <p
          v-else
          class="mt-0.5 truncate text-xl font-bold tracking-tight"
          :class="accent ? 'text-white' : 'text-slate-900 dark:text-white'"
        >
          {{ value }}
        </p>
        <p
          v-if="helper"
          class="mt-2 text-xs"
          :class="accent ? 'text-white/80' : 'text-slate-400'"
        >
          {{ helper }}
        </p>
        <slot />
      </div>
    </div>
  </article>
</template>
