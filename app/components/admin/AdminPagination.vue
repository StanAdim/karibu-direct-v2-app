<script setup lang="ts">
const props = defineProps<{
  page: number
  lastPage: number
  from: number
  to: number
  total: number
  noun?: string
}>()

const emit = defineEmits<{
  'page-change': [page: number]
}>()

function visiblePages(current: number, last: number): (number | 'ellipsis')[] {
  if (last <= 1) return [1]
  if (last <= 7) {
    return Array.from({ length: last }, (_, i) => i + 1)
  }
  const pages: (number | 'ellipsis')[] = []
  const push = (p: number | 'ellipsis') => {
    if (pages.length && pages[pages.length - 1] === p && p === 'ellipsis') return
    pages.push(p)
  }
  push(1)
  if (current > 3) push('ellipsis')
  for (let i = Math.max(2, current - 1); i <= Math.min(last - 1, current + 1); i++) {
    push(i)
  }
  if (current < last - 2) push('ellipsis')
  push(last)
  return pages
}

const pagesToShow = computed(() => visiblePages(props.page, props.lastPage))
</script>

<template>
  <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
    <p class="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
      Showing {{ from }}-{{ to }} of {{ total.toLocaleString() }} {{ noun || 'items' }}
    </p>
    <nav
      v-if="lastPage > 1"
      class="flex flex-wrap items-center justify-center gap-1"
      aria-label="Pagination"
    >
      <button
        type="button"
        class="rounded-lg px-3 py-1.5 text-sm font-bold text-slate-600 enabled:hover:bg-slate-100 disabled:opacity-40 dark:text-slate-300 dark:enabled:hover:bg-slate-800"
        :disabled="page <= 1"
        @click="emit('page-change', page - 1)"
      >
        ‹
      </button>
      <template
        v-for="(p, i) in pagesToShow"
        :key="i"
      >
        <span
          v-if="p === 'ellipsis'"
          class="px-2 text-slate-400"
        >…</span>
        <button
          v-else
          type="button"
          :class="[
            'min-w-[2.25rem] rounded-lg px-2 py-1.5 text-sm font-bold transition',
            p === page
              ? 'bg-primary-500 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
          ]"
          @click="emit('page-change', p)"
        >
          {{ p }}
        </button>
      </template>
      <button
        type="button"
        class="rounded-lg px-3 py-1.5 text-sm font-bold text-slate-600 enabled:hover:bg-slate-100 disabled:opacity-40 dark:text-slate-300 dark:enabled:hover:bg-slate-800"
        :disabled="page >= lastPage"
        @click="emit('page-change', page + 1)"
      >
        ›
      </button>
    </nav>
  </div>
</template>
