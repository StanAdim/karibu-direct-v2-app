<script setup lang="ts">
definePageMeta({
  layout: 'organizer',
  middleware: 'organizer'
})

const store = useGovernanceStore()
const notifications = useNotifications()
const accepting = ref(false)

onMounted(() => {
  void store.fetchStatus()
})

const status = computed(() => store.status)

const acceptedLabel = computed(() => {
  if (!status.value?.accepted) return null
  const version = status.value.agreement_version
  if (!status.value.accepted_at) return `v${version} accepted`
  return `v${version} · ${new Date(status.value.accepted_at).toLocaleString()}`
})

async function accept() {
  accepting.value = true
  try {
    await store.acceptAgreement()
    notifications.success({
      title: 'Agreement accepted',
      description: 'Your organisation can manage events, team access, and billing again.'
    })
  }
  catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Could not record acceptance'
    notifications.error({ title: 'Acceptance failed', description: message })
  }
  finally {
    accepting.value = false
  }
}
</script>

<template>
  <div class="mx-auto max-w-5xl space-y-4">
    <div class="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
      <div class="min-w-0">
        <h1 class="text-xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-2xl">
          Tenant responsibilities
        </h1>
        <p class="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
          KaribCon operates the platform.
          {{ status?.organization_name || 'Your organisation' }} remains responsible for its
          events, people, content, and commercial commitments.
        </p>
      </div>

      <div class="flex shrink-0 flex-wrap items-center gap-2">
        <NuxtLink
          to="/tenant-agreement"
          class="text-sm font-semibold text-primary-600 hover:text-primary-700"
        >
          Read agreement
        </NuxtLink>
        <AppButton
          v-if="status?.agreement_required && status.can_accept"
          class="hidden sm:inline-flex"
          type="button"
          size="sm"
          :loading="accepting"
          @click="accept"
        >
          Accept v{{ status.agreement_version }}
        </AppButton>
        <span
          v-else-if="status?.accepted"
          class="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200"
        >
          {{ acceptedLabel }}
        </span>
      </div>
    </div>

    <div
      v-if="status?.agreement_required"
      class="flex flex-col gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-950 sm:flex-row sm:items-center sm:justify-between dark:border-amber-900/40 dark:bg-amber-950/40 dark:text-amber-100"
    >
      <p>
        <span class="font-semibold">Agreement v{{ status.agreement_version }} not accepted.</span>
        Event, team, content, and subscription changes stay blocked
        <span v-if="!status.can_accept"> — ask the organisation owner to accept it here</span>.
      </p>
      <AppButton
        v-if="status.can_accept"
        class="shrink-0 sm:hidden"
        size="sm"
        type="button"
        :loading="accepting"
        @click="accept"
      >
        Accept tenant agreement
      </AppButton>
    </div>

    <div class="grid gap-3 lg:grid-cols-2">
      <section class="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <h2 class="text-xs font-bold uppercase tracking-wide text-slate-500">
          Your organisation
        </h2>
        <ul class="mt-2 space-y-1.5 text-sm text-slate-700 dark:text-slate-200">
          <li
            v-for="item in status?.tenant_responsibilities || []"
            :key="item"
            class="flex gap-2"
          >
            <span
              class="mt-2 h-1 w-1 shrink-0 rounded-full bg-slate-400"
              aria-hidden="true"
            />
            <span>{{ item }}</span>
          </li>
        </ul>
      </section>

      <section class="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <h2 class="text-xs font-bold uppercase tracking-wide text-slate-500">
          KaribCon
        </h2>
        <ul class="mt-2 space-y-1.5 text-sm text-slate-700 dark:text-slate-200">
          <li
            v-for="item in status?.provider_responsibilities || []"
            :key="item"
            class="flex gap-2"
          >
            <span
              class="mt-2 h-1 w-1 shrink-0 rounded-full bg-slate-400"
              aria-hidden="true"
            />
            <span>{{ item }}</span>
          </li>
        </ul>
      </section>
    </div>

    <section
      v-if="status?.separation?.length"
      class="rounded-xl border border-slate-200 bg-slate-50/80 px-4 py-3 dark:border-slate-800 dark:bg-slate-900/60"
    >
      <h2 class="text-xs font-bold uppercase tracking-wide text-slate-500">
        Separation
      </h2>
      <ul class="mt-2 grid gap-x-4 gap-y-1 text-sm text-slate-600 dark:text-slate-300 sm:grid-cols-2">
        <li
          v-for="item in status.separation"
          :key="item"
          class="flex gap-2"
        >
          <span
            class="mt-2 h-1 w-1 shrink-0 rounded-full bg-slate-400"
            aria-hidden="true"
          />
          <span>{{ item }}</span>
        </li>
      </ul>
    </section>

    <section class="rounded-xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
      <div class="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2 class="text-xs font-bold uppercase tracking-wide text-slate-500">
          Explicit access to your records
        </h2>
        <p class="text-xs text-slate-500 dark:text-slate-400">
          Another account can open private records only while a grant is active.
        </p>
      </div>

      <ul
        v-if="status?.access_grants?.length"
        class="mt-2 divide-y divide-slate-100 dark:divide-slate-800"
      >
        <li
          v-for="grant in status.access_grants"
          :key="grant.id"
          class="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 py-1.5 text-sm"
        >
          <span class="font-semibold text-slate-800 dark:text-slate-100">{{ grant.purpose }}</span>
          <span class="text-slate-500">
            {{ grant.scopes.join(', ') }} · until {{ new Date(grant.expires_at).toLocaleString() }}
          </span>
        </li>
      </ul>
      <p
        v-else
        class="mt-2 text-sm text-slate-500"
      >
        No active grants.
      </p>
    </section>
  </div>
</template>
