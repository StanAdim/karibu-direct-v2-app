<script setup lang="ts">
interface Props {
  title: string
  value: string | number
  icon?: string
  materialIcon?: string
  trend?: {
    value: string | number
    direction: 'up' | 'down' | 'neutral'
  }
  subtitle?: string
  description?: string
  variant?: 'blue' | 'purple' | 'amber' | 'emerald' | 'slate' | 'primary'
  loading?: boolean
}

withDefaults(defineProps<Props>(), {
  icon: 'i-lucide-activity',
  variant: 'blue',
  loading: false
})

const variantClasses = {
  blue: 'bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400',
  purple: 'bg-purple-100 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400',
  amber: 'bg-amber-100 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400',
  emerald: 'bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400',
  slate: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400',
  primary: 'bg-primary-100 dark:bg-primary-900/30 text-primary-600 dark:text-primary-400'
}
</script>

<template>
  <div class="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
    <div class="flex items-start gap-3">
      <div class="size-11 shrink-0 rounded-xl flex items-center justify-center" :class="variantClasses[variant]">
        <AppLucideIcon v-if="materialIcon" :name="materialIcon" class="h-5 w-5" />
        <AppLucideIcon v-else :name="icon" class="h-5 w-5" />
      </div>

      <div class="min-w-0 flex-1 text-right">
        <div class="flex items-start justify-end gap-2">
          <span
            v-if="trend"
            class="text-xs font-bold flex items-center gap-1 shrink-0"
            :class="{
              'text-emerald-500': trend.direction === 'up',
              'text-red-500': trend.direction === 'down',
              'text-slate-400': trend.direction === 'neutral'
            }"
          >
            <AppLucideIcon
              v-if="trend.direction !== 'neutral'"
              :name="trend.direction === 'up' ? 'trending_up' : 'trending_down'"
              class="text-sm"
            />
            {{ trend.value }}
          </span>
          <p class="text-slate-500 dark:text-slate-400 text-sm font-medium leading-snug">{{ title }}</p>
        </div>

        <template v-if="loading">
          <USkeleton class="h-7 w-16 mt-1 ml-auto" />
          <USkeleton class="h-3 w-24 mt-2 ml-auto" />
        </template>
        <template v-else>
          <p class="text-2xl font-bold text-slate-900 dark:text-white mt-0.5 leading-tight">{{ value }}</p>
          <p v-if="subtitle || description" class="text-xs text-slate-400 mt-1">{{ subtitle || description }}</p>
        </template>
      </div>
    </div>
  </div>
</template>
