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
  <div class="max-w-3xl space-y-6">
    <div>
      <h1 class="text-2xl font-bold text-slate-900 dark:text-white">
        Tenant responsibilities
      </h1>
      <p class="mt-1 text-sm text-slate-600 dark:text-slate-400">
        KaribCon operates the platform. {{ status?.organization_name || 'Your organisation' }}
        remains responsible for its events, people, content, and commercial commitments.
      </p>
    </div>

    <div
      v-if="status?.agreement_required"
      class="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-4 text-sm text-amber-950 dark:border-amber-900/40 dark:bg-amber-950/40 dark:text-amber-100"
    >
      <p class="font-semibold">
        The current tenant agreement ({{ status.agreement_version }}) is not accepted.
      </p>
      <p class="mt-1">
        Event, team, content, and subscription changes stay blocked until an organisation owner accepts it.
      </p>
      <AppButton
        v-if="status.can_accept"
        class="mt-3"
        type="button"
        :disabled="accepting"
        @click="accept"
      >
        Accept tenant agreement
      </AppButton>
      <p
        v-else
        class="mt-2 font-medium"
      >
        Ask the organisation owner to accept it from this page.
      </p>
    </div>

    <div
      v-else-if="status?.accepted"
      class="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-950 dark:border-emerald-900/40 dark:bg-emerald-950/30 dark:text-emerald-100"
    >
      Version {{ status.agreement_version }} was accepted
      <span v-if="status.accepted_at"> on {{ new Date(status.accepted_at).toLocaleString() }}</span>.
    </div>

    <section class="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
      <h2 class="text-sm font-bold uppercase tracking-wide text-slate-500">
        What stays with your organisation
      </h2>
      <ul class="mt-3 list-disc space-y-1.5 pl-5 text-sm text-slate-700 dark:text-slate-200">
        <li
          v-for="item in status?.tenant_responsibilities || []"
          :key="item"
        >
          {{ item }}
        </li>
      </ul>
    </section>

    <section class="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
      <h2 class="text-sm font-bold uppercase tracking-wide text-slate-500">
        What stays with KaribCon
      </h2>
      <ul class="mt-3 list-disc space-y-1.5 pl-5 text-sm text-slate-700 dark:text-slate-200">
        <li
          v-for="item in status?.provider_responsibilities || []"
          :key="item"
        >
          {{ item }}
        </li>
      </ul>
    </section>

    <section class="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
      <h2 class="text-sm font-bold uppercase tracking-wide text-slate-500">
        Explicit access to your records
      </h2>
      <p class="mt-2 text-sm text-slate-600 dark:text-slate-300">
        Another account can open this organisation’s private records only while an access grant is active.
      </p>
      <ul
        v-if="status?.access_grants?.length"
        class="mt-3 space-y-2 text-sm"
      >
        <li
          v-for="grant in status.access_grants"
          :key="grant.id"
          class="rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-800"
        >
          <span class="font-semibold">{{ grant.purpose }}</span>
          <span class="text-slate-500"> · {{ grant.scopes.join(', ') }} · until {{ new Date(grant.expires_at).toLocaleString() }}</span>
        </li>
      </ul>
      <p
        v-else
        class="mt-3 text-sm text-slate-500"
      >
        No active grants.
      </p>
      <NuxtLink
        to="/tenant-agreement"
        class="mt-4 inline-block text-sm font-semibold text-primary-600"
      >
        Read the tenant agreement
      </NuxtLink>
    </section>
  </div>
</template>
