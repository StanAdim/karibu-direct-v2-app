<script setup lang="ts">
import type { DeliveryAnalytics, FailedDelivery } from '~/types/notification'

definePageMeta({
  layout: 'admin',
  middleware: ['admin']
})

const exportContext = {
  dataset: 'delivery_report',
  relatedDatasets: ['notifications', 'announcements', 'failed_messages', 'communication_engagement'],
  title: 'Export communications',
  name: `Communications ${new Date().toISOString().slice(0, 10)}`
}

const center = useNotificationCenterStore()
const toast = useNotifications()
const title = ref('')
const body = ref('')
const userIds = ref('')
const sending = ref(false)
const loading = ref(true)
const error = ref('')
const analytics = ref<DeliveryAnalytics | null>(null)
const failed = ref<FailedDelivery[]>([])
const failedTotal = ref(0)

async function load() {
  loading.value = true
  error.value = ''
  try {
    const [stats, failures] = await Promise.all([
      center.fetchAnalytics(),
      center.fetchFailedDeliveries({ page: 1, size: 20 })
    ])
    analytics.value = stats
    failed.value = failures.items
    failedTotal.value = failures.total
  }
  catch (cause) {
    error.value = cause instanceof Error ? cause.message : 'Could not load communication analytics'
  }
  finally {
    loading.value = false
  }
}

onMounted(() => {
  void load()
})

async function send() {
  sending.value = true
  try {
    const audience = userIds.value.trim()
      ? { type: 'users', user_ids: userIds.value.split(/[\s,]+/).filter(Boolean) }
      : { type: 'platform' }
    await center.broadcast({
      title: title.value,
      body: body.value,
      channels: ['in_app'],
      priority: 'high',
      category: 'announcement',
      audience
    })
    toast.success('Platform announcement sent')
    title.value = ''
    body.value = ''
    userIds.value = ''
    await load()
  }
  catch (cause) {
    toast.error(cause instanceof Error ? cause.message : 'Could not send announcement')
  }
  finally {
    sending.value = false
  }
}
</script>

<template>
  <section class="space-y-4">
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 class="text-2xl font-bold text-slate-900 dark:text-white">
          Platform communications
        </h1>
        <p class="mt-1 text-sm text-slate-500">
          Broadcast to the whole platform or to specific accounts.
        </p>
      </div>
      <ExportButton :context="exportContext" />
    </div>
    <p
      v-if="loading"
      class="text-sm text-slate-500"
    >
      Loading analytics…
    </p>
    <div
      v-else-if="error"
      class="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-4 text-sm text-rose-700"
    >
      <p>{{ error }}</p>
      <button
        type="button"
        class="mt-2 font-semibold underline"
        @click="load"
      >
        Try again
      </button>
    </div>
    <dl
      v-else-if="analytics"
      class="grid grid-cols-2 gap-3 sm:grid-cols-4"
    >
      <div class="rounded-2xl bg-white p-4 ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800">
        <dt class="text-xs text-slate-500">
          Notifications
        </dt>
        <dd class="text-2xl font-bold">
          {{ analytics.notifications }}
        </dd>
      </div>
      <div class="rounded-2xl bg-white p-4 ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800">
        <dt class="text-xs text-slate-500">
          Unread
        </dt>
        <dd class="text-2xl font-bold">
          {{ analytics.unread }}
        </dd>
      </div>
      <div class="rounded-2xl bg-white p-4 ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800">
        <dt class="text-xs text-slate-500">
          Read
        </dt>
        <dd class="text-2xl font-bold">
          {{ analytics.read }}
        </dd>
      </div>
      <div class="rounded-2xl bg-white p-4 ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800">
        <dt class="text-xs text-slate-500">
          Read rate
        </dt>
        <dd class="text-2xl font-bold">
          {{ analytics.read_rate }}%
        </dd>
      </div>
    </dl>
    <form
      class="space-y-3 rounded-2xl bg-white p-4 ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800"
      @submit.prevent="send"
    >
      <input
        v-model="title"
        required
        placeholder="Title"
        class="w-full rounded-xl bg-slate-50 px-3 py-2 text-sm dark:bg-slate-800"
      >
      <textarea
        v-model="body"
        required
        rows="4"
        placeholder="Message"
        class="w-full rounded-xl bg-slate-50 px-3 py-2 text-sm dark:bg-slate-800"
      />
      <textarea
        v-model="userIds"
        rows="2"
        placeholder="Optional user ids. Leave empty to message every active account."
        class="w-full rounded-xl bg-slate-50 px-3 py-2 text-sm dark:bg-slate-800"
      />
      <button
        type="submit"
        class="rounded-xl bg-primary-500 px-4 py-2 text-sm font-bold text-white disabled:opacity-60"
        :disabled="sending"
      >
        {{ sending ? 'Sending…' : 'Send announcement' }}
      </button>
    </form>
    <div
      v-if="analytics?.deliveries.length"
      class="overflow-hidden rounded-2xl bg-white ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800"
    >
      <table class="w-full text-left text-sm">
        <thead class="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-800">
          <tr>
            <th class="px-4 py-2">
              Channel
            </th>
            <th class="px-4 py-2">
              Status
            </th>
            <th class="px-4 py-2">
              Count
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="stat in analytics.deliveries"
            :key="`${stat.channel}-${stat.status}`"
            class="border-t border-slate-100 dark:border-slate-800"
          >
            <td class="px-4 py-2">
              {{ stat.channel }}
            </td>
            <td class="px-4 py-2">
              {{ stat.status }}
            </td>
            <td class="px-4 py-2">
              {{ stat.count }}
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <div class="overflow-hidden rounded-2xl bg-white ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800">
      <div class="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3 dark:border-slate-800">
        <div>
          <h2 class="text-sm font-semibold text-slate-900 dark:text-white">
            Failed deliveries
          </h2>
          <p class="text-xs text-slate-500">
            {{ failedTotal }} message{{ failedTotal === 1 ? '' : 's' }} needing attention
          </p>
        </div>
      </div>
      <p
        v-if="!failed.length"
        class="px-4 py-6 text-sm text-slate-500"
      >
        No failed deliveries right now.
      </p>
      <table
        v-else
        class="w-full text-left text-sm"
      >
        <thead class="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-800">
          <tr>
            <th class="px-4 py-2">
              Recipient
            </th>
            <th class="px-4 py-2">
              Message
            </th>
            <th class="px-4 py-2">
              Channel
            </th>
            <th class="px-4 py-2">
              Error
            </th>
            <th class="px-4 py-2">
              Attempts
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="row in failed"
            :key="row.id"
            class="border-t border-slate-100 dark:border-slate-800"
          >
            <td class="px-4 py-2">
              {{ row.notification?.email || row.notification?.id || '—' }}
            </td>
            <td class="px-4 py-2">
              {{ row.notification?.title || '—' }}
            </td>
            <td class="px-4 py-2">
              {{ row.channel }}
            </td>
            <td class="max-w-xs truncate px-4 py-2 text-rose-600">
              {{ row.last_error || 'Unknown' }}
            </td>
            <td class="px-4 py-2">
              {{ row.attempt_count }}/{{ row.max_attempts }}
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>
