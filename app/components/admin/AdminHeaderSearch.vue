<script setup lang="ts">
import { onClickOutside, useDebounceFn } from '@vueuse/core'
import type { AdminSearchHit } from '~/types'

const adminHeaderSearch = useState<string>('adminHeaderSearch', () => '')
const adminStore = useAdminStore()
const router = useRouter()
const route = useRoute()

const props = defineProps<{
  placeholder?: string
}>()

const open = ref(false)
const root = ref<HTMLElement | null>(null)

onClickOutside(root, () => {
  open.value = false
})

const runSearch = useDebounceFn(async (q: string) => {
  if (q.trim().length < 2) {
    adminStore.clearSearch()
    return
  }
  await adminStore.search(q)
  open.value = true
}, 280)

watch(adminHeaderSearch, (q) => {
  void runSearch(q)
})

function iconFor(type: AdminSearchHit['type']): string {
  if (type === 'user') return 'i-lucide-user'
  if (type === 'event') return 'i-lucide-calendar'
  if (type === 'application') return 'i-lucide-building-2'
  if (type === 'registration') return 'i-lucide-ticket'
  return 'i-lucide-wallet'
}

function go(hit: AdminSearchHit) {
  open.value = false
  if (route.path !== hit.href) {
    void router.push(hit.href)
  }
}

const hits = computed(() => adminStore.searchHits)
</script>

<template>
  <div
    ref="root"
    class="relative w-full max-w-2xl"
  >
    <AppSearchInput
      v-model="adminHeaderSearch"
      size="md"
      :placeholder="props.placeholder || 'Search platform data...'"
    />
    <div
      v-if="open && adminHeaderSearch.trim().length >= 2"
      class="absolute z-50 mt-2 w-full overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-900"
    >
      <p
        v-if="adminStore.searchLoading"
        class="px-4 py-3 text-sm text-slate-500"
      >
        Searching…
      </p>
      <p
        v-else-if="hits.length === 0"
        class="px-4 py-3 text-sm text-slate-500"
      >
        No matches across users, events, applications, or payments.
      </p>
      <ul
        v-else
        class="max-h-80 overflow-y-auto py-1"
      >
        <li
          v-for="hit in hits"
          :key="`${hit.type}-${hit.id}`"
        >
          <button
            type="button"
            class="flex w-full items-start gap-3 px-4 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800"
            @click="go(hit)"
          >
            <span class="mt-0.5 text-slate-400">
              <AppLucideIcon
                :name="iconFor(hit.type)"
                :size="16"
              />
            </span>
            <span class="min-w-0">
              <span class="block truncate text-sm font-semibold text-slate-900 dark:text-white">
                {{ hit.title }}
              </span>
              <span class="block truncate text-xs text-slate-500">
                {{ hit.type }} · {{ hit.subtitle }}
              </span>
            </span>
          </button>
        </li>
      </ul>
    </div>
  </div>
</template>
