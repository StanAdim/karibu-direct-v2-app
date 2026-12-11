<script setup lang="ts">
import type { OrganiserTimelineItem } from '~/types/platformOrganiser'
import { ACTIVITY_CATEGORIES, categoryIcon, formatDate, humanize } from '~/utils/platformOrganiser'

const props = defineProps<{ organizationId: string }>()

const store = usePlatformOrganisersStore()

const items = ref<OrganiserTimelineItem[]>([])
const category = ref('')
const page = ref(1)
const hasMore = ref(false)
const loading = ref(true)
const loadingMore = ref(false)
const error = ref<string | null>(null)
const size = 25

async function load(reset = true): Promise<void> {
  if (reset) {
    page.value = 1
    loading.value = true
  }
  else {
    loadingMore.value = true
  }
  error.value = null
  try {
    const result = await store.fetchActivity(props.organizationId, {
      category: category.value || undefined,
      page: page.value,
      size
    })
    items.value = reset ? result.items : [...items.value, ...result.items]
    hasMore.value = result.has_more
  }
  catch {
    error.value = 'Could not load activity.'
  }
  finally {
    loading.value = false
    loadingMore.value = false
  }
}

function more(): void {
  page.value += 1
  void load(false)
}

watch(category, () => {
  void load(true)
})
onMounted(() => load(true))

/** Group by calendar day for a readable timeline. */
const grouped = computed(() => {
  const groups: Array<{ day: string, entries: OrganiserTimelineItem[] }> = []
  for (const item of items.value) {
    const day = formatDate(item.at)
    const last = groups[groups.length - 1]
    if (last && last.day === day) last.entries.push(item)
    else groups.push({ day, entries: [item] })
  }
  return groups
})

const HIDDEN_DETAIL_KEYS = new Set(['reason', 'from', 'to'])

function details(item: OrganiserTimelineItem): Array<[string, string]> {
  return Object.entries(item.detail ?? {})
    .filter(([key, value]) => !HIDDEN_DETAIL_KEYS.has(key) && value !== null && value !== '' && typeof value !== 'object')
    .map(([key, value]) => [humanize(key), String(value)])
}

function time(value: string): string {
  return new Date(value).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
}
</script>

<template>
  <PlatformOrganiserPanel title="Activity &amp; audit trail" description="Administrative changes, sign-ins and organiser operations. Audit entries are immutable.">
    <div class="mb-4 flex flex-wrap gap-2">
      <button
        v-for="c in ACTIVITY_CATEGORIES"
        :key="c.value"
        type="button"
        class="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition"
        :class="category === c.value
          ? 'border-primary-500 bg-primary-50 text-primary-700 dark:bg-primary-900/20 dark:text-primary-300'
          : 'border-slate-200 text-slate-600 hover:border-slate-300 dark:border-slate-700 dark:text-slate-300'"
        @click="category = c.value"
      >
        <AppLucideIcon :name="c.icon" class="size-3.5" />
        {{ c.label }}
      </button>
    </div>

    <PlatformOrganiserSkeleton v-if="loading" :rows="6" />
    <div v-else-if="error" class="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-900/10 dark:text-red-300">
      {{ error }}
      <AppButton size="sm" color="neutral" @click="load(true)">
        Retry
      </AppButton>
    </div>
    <EmptyState
      v-else-if="!items.length"
      icon="i-lucide-activity"
      title="No activity"
      description="Nothing has been recorded for this filter yet."
    />
    <div v-else class="space-y-5">
      <section v-for="g in grouped" :key="g.day">
        <h4 class="mb-2 text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
          {{ g.day }}
        </h4>
        <ol class="relative space-y-3 border-l border-slate-200 pl-5 dark:border-slate-700">
          <li v-for="item in g.entries" :key="`${item.source}-${item.id}`" class="relative">
            <span class="absolute -left-[31px] flex size-6 items-center justify-center rounded-full bg-slate-100 text-slate-500 ring-4 ring-white dark:bg-slate-800 dark:ring-slate-900">
              <AppLucideIcon :name="categoryIcon(item.category)" class="size-3" />
            </span>
            <div class="flex flex-wrap items-baseline justify-between gap-2">
              <p class="text-sm font-semibold text-slate-900 dark:text-white">
                {{ humanize(item.action) }}
                <span v-if="item.from || item.to" class="font-normal text-slate-500 dark:text-slate-400">
                  · {{ humanize(item.from) || '—' }} → {{ humanize(item.to) || '—' }}
                </span>
              </p>
              <span class="text-xs tabular-nums text-slate-400">{{ time(item.at) }}</span>
            </div>
            <p class="text-xs text-slate-500 dark:text-slate-400">
              {{ item.actor.name ?? 'System' }}<template v-if="item.ip_address">
                · {{ item.ip_address }}
              </template> · {{ humanize(item.category) }}
            </p>
            <p v-if="item.reason" class="mt-1 rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs text-slate-700 dark:bg-slate-800/60 dark:text-slate-200">
              “{{ item.reason }}”
            </p>
            <dl v-if="details(item).length" class="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-[11px] text-slate-500">
              <div v-for="[k, v] in details(item)" :key="k" class="flex gap-1">
                <dt class="font-semibold">
                  {{ k }}:
                </dt>
                <dd class="break-all">
                  {{ v }}
                </dd>
              </div>
            </dl>
          </li>
        </ol>
      </section>

      <div v-if="hasMore" class="flex justify-center">
        <AppButton color="neutral" size="sm" :loading="loadingMore" @click="more">
          Load more
        </AppButton>
      </div>
    </div>
  </PlatformOrganiserPanel>
</template>
