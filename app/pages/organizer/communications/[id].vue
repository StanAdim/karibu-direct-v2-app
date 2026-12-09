<script setup lang="ts">
definePageMeta({
  layout: 'organizer',
  middleware: ['organizer', 'org-permission'],
  orgPermission: 'org.communications.manage'
})

const route = useRoute()
const center = useNotificationCenterStore()
const toast = useNotifications()
const report = ref<Awaited<ReturnType<typeof center.fetchAnnouncement>> | null>(null)
const loading = ref(true)
const error = ref('')

async function load() {
  loading.value = true
  error.value = ''
  try {
    report.value = await center.fetchAnnouncement(String(route.params.id))
  }
  catch (cause) {
    error.value = cause instanceof Error ? cause.message : 'Could not load this announcement'
  }
  finally {
    loading.value = false
  }
}

onMounted(() => {
  void load()
})

async function cancel() {
  if (!report.value) return
  report.value = await center.cancelAnnouncement(report.value.id)
  toast.success('Announcement cancelled')
}
</script>

<template>
  <section class="space-y-4">
    <NuxtLink
      to="/organizer/communications"
      class="text-sm font-semibold text-primary-600"
    >
      Back to communications
    </NuxtLink>
    <p
      v-if="loading"
      class="rounded-2xl bg-white px-4 py-8 text-sm text-slate-500 dark:bg-slate-900"
    >
      Loading delivery report…
    </p>
    <div
      v-else-if="error"
      class="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-6 text-sm text-rose-700"
    >
      <p>{{ error }}</p>
      <button
        type="button"
        class="mt-3 font-semibold underline"
        @click="load"
      >
        Try again
      </button>
    </div>
    <template v-else-if="report">
      <div class="rounded-2xl bg-white p-4 ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800">
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p class="text-xs font-bold uppercase tracking-wide text-slate-400">
              {{ report.status }} · {{ report.priority }}
            </p>
            <h1 class="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
              {{ report.title }}
            </h1>
            <p class="mt-2 text-sm text-slate-600 dark:text-slate-300">
              {{ report.body }}
            </p>
          </div>
          <button
            v-if="report.status === 'draft' || report.status === 'scheduled'"
            type="button"
            class="rounded-xl bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-700"
            @click="cancel"
          >
            Cancel
          </button>
        </div>
        <dl class="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div>
            <dt class="text-xs text-slate-500">
              Recipients
            </dt>
            <dd class="text-lg font-bold">
              {{ report.recipient_count }}
            </dd>
          </div>
          <div>
            <dt class="text-xs text-slate-500">
              Read
            </dt>
            <dd class="text-lg font-bold">
              {{ report.read_count }}
            </dd>
          </div>
          <div>
            <dt class="text-xs text-slate-500">
              Read rate
            </dt>
            <dd class="text-lg font-bold">
              {{ report.read_rate }}%
            </dd>
          </div>
          <div>
            <dt class="text-xs text-slate-500">
              Audience
            </dt>
            <dd class="text-lg font-bold capitalize">
              {{ report.audience_type }}
            </dd>
          </div>
        </dl>
        <p
          v-if="report.failure_reason"
          class="mt-3 text-sm text-rose-600"
        >
          {{ report.failure_reason }}
        </p>
      </div>
      <div class="overflow-hidden rounded-2xl bg-white ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800">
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
            <tr v-if="!report.channel_stats.length">
              <td
                colspan="3"
                class="px-4 py-6 text-slate-500"
              >
                No delivery attempts yet.
              </td>
            </tr>
            <tr
              v-for="stat in report.channel_stats"
              :key="`${stat.channel}-${stat.status}`"
              class="border-t border-slate-100 dark:border-slate-800"
            >
              <td class="px-4 py-2 font-medium">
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
    </template>
  </section>
</template>
