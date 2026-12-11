<script setup lang="ts">
import type { OrganiserCommunication } from '~/types/platformOrganiser'
import { formatDate, humanize } from '~/utils/platformOrganiser'

const props = defineProps<{
  organizationId: string
  organizationName: string
}>()

const emit = defineEmits<{ changed: [] }>()

const store = usePlatformOrganisersStore()

const items = ref<OrganiserCommunication[]>([])
const loading = ref(true)
const error = ref<string | null>(null)
const messageOpen = ref(false)
const messageMode = ref<'message' | 'reminder'>('message')

async function load(): Promise<void> {
  loading.value = true
  error.value = null
  try {
    items.value = (await store.fetchCommunications(props.organizationId, { size: 30 })).data
  }
  catch {
    error.value = 'Could not load communications.'
  }
  finally {
    loading.value = false
  }
}

onMounted(load)

function compose(mode: 'message' | 'reminder'): void {
  messageMode.value = mode
  messageOpen.value = true
}

async function onSent(): Promise<void> {
  await load()
  emit('changed')
}

const DELIVERY_BADGE: Record<string, string> = {
  sent: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300',
  delivered: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300',
  pending: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300',
  queued: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300',
  failed: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300'
}
</script>

<template>
  <PlatformOrganiserPanel title="Communications" description="Everything sent to this organiser from the platform, with delivery status.">
    <template #actions>
      <AppButton size="sm" color="neutral" icon="i-lucide-bell" @click="compose('reminder')">
        Send reminder
      </AppButton>
      <AppButton size="sm" icon="i-lucide-send" @click="compose('message')">
        Send message
      </AppButton>
    </template>

    <PlatformOrganiserSkeleton v-if="loading && !items.length" :rows="3" />
    <div v-else-if="error" class="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-900/10 dark:text-red-300">
      {{ error }}
      <AppButton size="sm" color="neutral" @click="load">
        Retry
      </AppButton>
    </div>
    <EmptyState
      v-else-if="!items.length"
      icon="i-lucide-send"
      title="No communications yet"
      description="Messages, reminders and announcements sent to this organiser appear here."
    />
    <ul v-else class="divide-y divide-slate-100 dark:divide-slate-800">
      <li v-for="c in items" :key="c.id" class="py-3">
        <div class="flex flex-wrap items-start justify-between gap-2">
          <div class="min-w-0">
            <p class="text-sm font-semibold text-slate-900 dark:text-white">
              {{ c.title }}
              <span v-if="c.kind" class="ml-1 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-slate-600 dark:bg-slate-800 dark:text-slate-300">{{ humanize(c.kind) }}</span>
            </p>
            <p class="text-xs text-slate-500 dark:text-slate-400">
              To {{ c.recipient.name ?? c.recipient.email }} · by {{ c.sent_by ?? 'System' }} · {{ formatDate(c.created_at, true) }}
            </p>
          </div>
          <span
            class="rounded-full px-2 py-0.5 text-[11px] font-semibold"
            :class="c.read_at ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'"
          >{{ c.read_at ? `Read ${formatDate(c.read_at)}` : 'Unread' }}</span>
        </div>
        <p class="mt-1 line-clamp-2 text-sm text-slate-600 dark:text-slate-300">
          {{ c.body }}
        </p>
        <div v-if="c.deliveries.length" class="mt-2 flex flex-wrap gap-2">
          <span
            v-for="(d, i) in c.deliveries"
            :key="i"
            class="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold"
            :class="DELIVERY_BADGE[d.status] ?? 'bg-slate-100 text-slate-600'"
            :title="d.error ?? undefined"
          >
            {{ humanize(d.channel) }}: {{ d.status }}<template v-if="d.attempts > 1">
              ({{ d.attempts }} tries)
            </template>
          </span>
        </div>
      </li>
    </ul>

    <PlatformOrganiserMessageModal
      v-model="messageOpen"
      :mode="messageMode"
      :organization-id="organizationId"
      :organization-name="organizationName"
      @sent="onSent"
    />
  </PlatformOrganiserPanel>
</template>
