<script setup lang="ts">
definePageMeta({
  layout: 'admin',
  middleware: 'admin'
})

const store = useAdminStore()

onMounted(() => {
  void store.fetchHealth()
  void store.fetchSettings()
})

const health = computed(() => store.health)

function tone(status?: string) {
  if (status === 'healthy') return 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
  if (status === 'degraded') return 'bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300'
  return 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300'
}

async function toggleMaintenance() {
  const next = !store.settings?.maintenance_mode
  await store.saveSettings({ maintenance_mode: next })
  await store.fetchHealth()
}
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 class="text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
          System health
        </h1>
        <p class="mt-1 text-sm font-medium text-slate-500 dark:text-slate-400">
          Infrastructure checks and maintenance controls for operators.
        </p>
      </div>
      <AppButton
        color="neutral"
        type="button"
        icon="i-lucide-refresh-cw"
        :disabled="store.healthLoading"
        @click="store.fetchHealth()"
      >
        Recheck
      </AppButton>
    </div>

    <div
      class="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900"
    >
      <p class="text-xs font-bold uppercase tracking-wide text-slate-500">
        Overall status
      </p>
      <p
        class="mt-2 inline-flex rounded-full px-3 py-1 text-sm font-bold capitalize"
        :class="tone(health?.status)"
      >
        {{ store.healthLoading ? 'Checking…' : (health?.status || 'unknown') }}
      </p>
    </div>

    <div class="grid gap-4 md:grid-cols-3">
      <div
        v-for="c in health?.components || []"
        :key="c.name"
        class="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
      >
        <div class="flex items-center justify-between gap-2">
          <p class="text-sm font-bold capitalize text-slate-900 dark:text-white">
            {{ c.name }}
          </p>
          <span
            class="h-2.5 w-2.5 rounded-full"
            :class="c.healthy ? 'bg-emerald-500' : 'bg-rose-500'"
          />
        </div>
        <p class="mt-3 text-sm font-medium text-slate-500">
          {{ c.message }}
        </p>
      </div>
      <div
        v-if="store.healthLoading && !health"
        class="rounded-2xl border border-dashed border-slate-200 p-5 text-sm text-slate-500 dark:border-slate-700"
      >
        Checking dependencies…
      </div>
    </div>

    <div class="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 class="text-lg font-bold text-slate-900 dark:text-white">
            Maintenance mode
          </h2>
          <p class="mt-1 text-sm font-medium text-slate-500">
            Blocks ticket checkout and free registration for non-admin accounts.
          </p>
        </div>
        <AppButton
          :color="store.settings?.maintenance_mode ? 'neutral' : 'primary'"
          type="button"
          :disabled="store.settingsSaving"
          @click="toggleMaintenance"
        >
          {{ store.settings?.maintenance_mode ? 'Disable maintenance' : 'Enable maintenance' }}
        </AppButton>
      </div>
    </div>
  </div>
</template>
