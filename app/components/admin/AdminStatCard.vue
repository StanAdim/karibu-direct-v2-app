<script setup lang="ts">
withDefaults(defineProps<{
  label: string
  value: number | string
  loading?: boolean
  hint?: string
  hintIcon?: string
  icon?: string
  iconWrap?: string
  clickable?: boolean
}>(), {
  loading: false,
  clickable: false
})

defineEmits<{
  click: []
}>()
</script>

<template>
  <component
    :is="clickable ? 'button' : 'div'"
    type="button"
    class="rounded-xl border border-slate-200/80 bg-white p-3.5 text-left shadow-sm dark:border-slate-800 dark:bg-slate-900"
    :class="clickable ? 'transition hover:border-primary-300 hover:shadow-md dark:hover:border-primary-700' : ''"
    @click="$emit('click')"
  >
    <div class="flex items-start justify-between gap-3">
      <div class="min-w-0">
        <p class="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
          {{ label }}
        </p>
        <p
          v-if="loading"
          class="mt-1 text-2xl font-bold text-slate-200 dark:text-slate-700"
        >
          —
        </p>
        <p
          v-else
          class="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-white"
        >
          {{ typeof value === 'number' ? value.toLocaleString() : value }}
        </p>
        <p
          v-if="hint"
          class="mt-1 flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400"
        >
          <AppLucideIcon
            v-if="hintIcon"
            :name="hintIcon"
            :size="14"
            class="shrink-0"
          />
          {{ hint }}
        </p>
      </div>
      <div
        v-if="icon"
        class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
        :class="iconWrap || 'bg-primary-100 text-primary-600 dark:bg-primary-950/50 dark:text-primary-400'"
      >
        <AppLucideIcon
          :name="icon"
          :size="18"
        />
      </div>
    </div>
    <slot />
  </component>
</template>
