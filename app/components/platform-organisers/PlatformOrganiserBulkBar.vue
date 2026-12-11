<script setup lang="ts">
import type { OrganiserBulkResult } from '~/types/platformOrganiser'
import { ACTION_META, ACTION_ORDER, type OrganiserActionMeta } from '~/utils/platformOrganiser'

const props = defineProps<{
  selectedIds: string[]
}>()

const emit = defineEmits<{
  clear: []
  done: []
}>()

const store = usePlatformOrganisersStore()
const access = usePlatformOrganiserAccess()

type BulkKey = string
interface BulkOption {
  key: BulkKey
  label: string
  meta?: OrganiserActionMeta
}

const options = computed<BulkOption[]>(() => {
  const list: BulkOption[] = ACTION_ORDER
    .filter(key => ACTION_META[key].bulk && access.canRun(key))
    .map(key => ({ key, label: ACTION_META[key].label, meta: ACTION_META[key] }))
  if (access.canManageSupport.value) {
    list.push(
      { key: 'remind:onboarding', label: 'Send onboarding reminder' },
      { key: 'remind:verification', label: 'Send verification reminder' },
      { key: 'remind:subscription_expiry', label: 'Send subscription expiry warning' },
      { key: 'notify', label: 'Send announcement' }
    )
  }
  return list
})

const choice = ref<string>('')
const open = ref(false)
const results = ref<OrganiserBulkResult | null>(null)
const resultsOpen = ref(false)
const title = ref('')
const body = ref('')

const actionOptions = computed(() =>
  options.value.map(o => ({ value: o.key, label: o.label }))
)
const choiceModel = computed({
  get: () => choice.value || null,
  set: (value: string | null) => {
    choice.value = value ?? ''
  }
})

const current = computed(() => options.value.find(o => o.key === choice.value) ?? null)
const isReminder = computed(() => choice.value.startsWith('remind:'))
const isAnnouncement = computed(() => choice.value === 'notify')

watch(open, (value) => {
  if (value) {
    title.value = ''
    body.value = ''
  }
})

const blocker = computed(() => {
  if (isAnnouncement.value && (title.value.trim().length < 2 || body.value.trim().length < 2)) {
    return 'Enter a title and a message.'
  }
  return null
})

function start(): void {
  if (!current.value) return
  open.value = true
}

async function run(reason: string): Promise<OrganiserBulkResult> {
  const key = choice.value
  const extra: Record<string, unknown> = { reason: reason || null }
  let action = key
  if (isReminder.value) {
    action = 'remind'
    extra.remind_kind = key.split(':')[1]
  }
  else if (isAnnouncement.value) {
    action = 'notify'
    extra.title = title.value.trim()
    extra.body = body.value.trim()
  }
  return store.bulk(action, props.selectedIds, extra)
}

function onDone(result: unknown): void {
  results.value = result as OrganiserBulkResult
  resultsOpen.value = true
  choice.value = ''
  emit('done')
}

const failures = computed(() => (results.value?.results ?? []).filter(r => !r.ok))
</script>

<template>
  <div
    v-if="selectedIds.length"
    class="flex flex-wrap items-center gap-3 rounded-xl border border-primary-200 bg-primary-50/70 px-3 py-2 dark:border-primary-900/50 dark:bg-primary-900/10"
  >
    <p class="text-sm font-semibold text-primary-900 dark:text-primary-100">
      {{ selectedIds.length }} selected
    </p>
    <AppSingleSelect
      v-model="choiceModel"
      class="min-w-[14rem]"
      hide-label
      label="Bulk action"
      placeholder="Choose an action…"
      :options="actionOptions"
      :show-selected-chip="false"
    />
    <AppButton size="sm" :disabled="!choice" @click="start">
      Apply
    </AppButton>
    <button
      type="button"
      class="ml-auto text-xs font-semibold text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
      @click="emit('clear')"
    >
      Clear selection
    </button>

    <PlatformOrganiserReasonDialog
      v-if="current"
      v-model="open"
      :title="`${current.label} (${selectedIds.length})`"
      :description="current.meta?.description ?? (isAnnouncement ? 'Send the same notice to every selected organiser.' : 'Send a reminder to each selected organiser.')"
      :tone="current.meta?.tone ?? 'primary'"
      :icon="current.meta?.icon ?? 'i-lucide-send'"
      :confirm-label="current.meta ? current.meta.confirmLabel : 'Send'"
      :reason-required="current.meta?.reasonRequired ?? false"
      :hide-reason="!current.meta"
      :blocker="blocker"
      :handler="run"
      @done="onDone"
    >
      <div v-if="isAnnouncement" class="space-y-3">
        <AppInput v-model="title" label="Title" required />
        <PlatformOrganiserTextarea v-model="body" label="Message" required :rows="4" />
      </div>
      <p v-if="isReminder" class="text-sm text-slate-600 dark:text-slate-400">
        Organisers the reminder does not apply to are listed in the results with the reason.
      </p>
    </PlatformOrganiserReasonDialog>

    <AppModal v-model="resultsOpen" max-width="md">
      <div v-if="results" class="space-y-3">
        <h2 class="pr-8 text-lg font-bold text-slate-900 dark:text-white">
          Bulk action complete
        </h2>
        <p class="text-sm text-slate-600 dark:text-slate-400">
          {{ results.succeeded }} succeeded<template v-if="results.failed">, {{ results.failed }} failed</template>.
        </p>
        <ul v-if="failures.length" class="max-h-64 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-700">
          <li v-for="item in failures" :key="item.id" class="px-3 py-2 text-sm">
            <p class="font-semibold text-slate-900 dark:text-white">
              {{ item.name ?? item.id }}
            </p>
            <p class="text-xs text-red-600 dark:text-red-400">
              {{ item.error }}
            </p>
          </li>
        </ul>
        <div class="flex justify-end">
          <AppButton @click="resultsOpen = false">
            Done
          </AppButton>
        </div>
      </div>
    </AppModal>
  </div>
</template>
