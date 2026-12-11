<script setup lang="ts">
import { unwrapResource } from '~/utils/unwrapApiResource'
import type { TenantAccessGrantRow, TenantDirectoryRow } from '~/stores/governance'

definePageMeta({
  layout: 'admin',
  middleware: 'admin'
})

const exportContext = {
  dataset: 'tenant_access_grants',
  relatedDatasets: ['tenant_governance_audit', 'tenant_agreements'],
  title: 'Export governance records',
  name: `Tenant governance ${new Date().toISOString().slice(0, 10)}`
}

const api = useApi()
const notifications = useNotifications()
const tenants = ref<TenantDirectoryRow[]>([])
const tenantTable = useClientTablePage(tenants, 10)
const grants = ref<TenantAccessGrantRow[]>([])
const scopes = ref<string[]>([])
const loading = ref(false)
const saving = ref(false)

const form = reactive({
  organization_id: '',
  grantee_user_id: '',
  purpose: '',
  scopes: ['tenant.read'] as string[],
  expires_in_days: 7
})

async function load() {
  loading.value = true
  try {
    const raw = await api.get<{
      data: { tenants: TenantDirectoryRow[], grants: TenantAccessGrantRow[], grant_scopes: string[] }
    }>('/admin/governance/tenants')
    const data = unwrapResource(raw) as {
      tenants: TenantDirectoryRow[]
      grants: TenantAccessGrantRow[]
      grant_scopes: string[]
    }
    tenants.value = data.tenants
    grants.value = data.grants
    scopes.value = data.grant_scopes
  }
  finally {
    loading.value = false
  }
}

function toggleScope(scope: string) {
  if (form.scopes.includes(scope)) {
    form.scopes = form.scopes.filter(item => item !== scope)
  }
  else {
    form.scopes = [...form.scopes, scope]
  }
}

async function createGrant() {
  saving.value = true
  try {
    await api.post('/admin/governance/access-grants', {
      organization_id: form.organization_id.trim(),
      grantee_user_id: form.grantee_user_id.trim(),
      purpose: form.purpose.trim(),
      scopes: form.scopes,
      expires_in_days: Number(form.expires_in_days)
    })
    notifications.success({ title: 'Access grant recorded' })
    form.purpose = ''
    await load()
  }
  catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Could not create the grant'
    notifications.error({ title: 'Grant failed', description: message })
  }
  finally {
    saving.value = false
  }
}

async function revoke(grantId: string) {
  await api.post(`/admin/governance/access-grants/${grantId}/revoke`)
  await load()
}

onMounted(() => {
  void load()
})
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 class="text-2xl font-bold text-slate-900 dark:text-white">
          Tenant governance
        </h1>
        <p class="mt-1 max-w-3xl text-sm text-slate-600 dark:text-slate-400">
          Platform-wide operations stay available. Opening one tenant’s analytics, exports, or private files
          needs a grant that names the organisation, the person, the purpose, and an expiry.
          Accepting the tenant agreement is the organisation owner’s act, not an admin override.
        </p>
      </div>
      <ExportButton :context="exportContext" />
    </div>

    <section class="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
      <h2 class="text-sm font-bold uppercase tracking-wide text-slate-500">
        Record an access grant
      </h2>
      <form
        class="mt-4 grid gap-3 md:grid-cols-2"
        @submit.prevent="createGrant"
      >
        <label class="text-sm">
          <span class="mb-1 block font-semibold">Organisation id</span>
          <input
            v-model="form.organization_id"
            required
            class="w-full rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-950"
          >
        </label>
        <label class="text-sm">
          <span class="mb-1 block font-semibold">Grantee user id</span>
          <input
            v-model="form.grantee_user_id"
            required
            class="w-full rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-950"
          >
        </label>
        <label class="text-sm md:col-span-2">
          <span class="mb-1 block font-semibold">Purpose</span>
          <input
            v-model="form.purpose"
            required
            minlength="8"
            class="w-full rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-950"
            placeholder="Support case, billing dispute, or restoration"
          >
        </label>
        <fieldset class="text-sm">
          <legend class="mb-1 font-semibold">
            Scopes
          </legend>
          <label
            v-for="scope in scopes"
            :key="scope"
            class="mr-4 inline-flex items-center gap-2"
          >
            <input
              type="checkbox"
              :checked="form.scopes.includes(scope)"
              @change="toggleScope(scope)"
            >
            {{ scope }}
          </label>
        </fieldset>
        <label class="text-sm">
          <span class="mb-1 block font-semibold">Expires in days</span>
          <input
            v-model.number="form.expires_in_days"
            type="number"
            min="1"
            max="90"
            required
            class="w-full rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-950"
          >
        </label>
        <div class="md:col-span-2">
          <AppButton
            type="submit"
            :disabled="form.scopes.length === 0"
            :loading="saving"
          >
            Create grant
          </AppButton>
        </div>
      </form>
    </section>

    <section class="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <table class="min-w-full text-left text-sm">
        <thead class="text-xs uppercase tracking-wide text-slate-500">
          <tr>
            <th class="px-4 py-3">
              Organisation
            </th>
            <th class="px-4 py-3">
              Agreement
            </th>
            <th class="px-4 py-3">
              Grants
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="row in tenantTable.rows"
            :key="row.organization_id"
            class="border-t border-slate-100 dark:border-slate-800"
          >
            <td class="px-4 py-3">
              <p class="font-semibold text-slate-900 dark:text-white">
                {{ row.organization_name }}
              </p>
              <p class="text-xs text-slate-500">
                {{ row.organization_id }}
              </p>
            </td>
            <td class="px-4 py-3">
              {{ row.agreement_accepted ? 'Accepted' : 'Required' }}
            </td>
            <td class="px-4 py-3">
              {{ row.active_grants }}
            </td>
          </tr>
          <tr v-if="!loading && tenants.length === 0">
            <td
              colspan="3"
              class="px-4 py-6 text-slate-500"
            >
              No organisations yet.
            </td>
          </tr>
        </tbody>
      </table>
      <div
        v-if="tenantTable.total > 0"
        class="border-t border-slate-100 px-4 py-3 dark:border-slate-800"
      >
        <AdminPagination
          :page="tenantTable.page"
          :last-page="tenantTable.lastPage"
          :from="tenantTable.from"
          :to="tenantTable.to"
          :total="tenantTable.total"
          noun="organisations"
          @page-change="tenantTable.onPageChange"
        />
      </div>
    </section>

    <section class="space-y-2">
      <h2 class="text-sm font-bold uppercase tracking-wide text-slate-500">
        Grants
      </h2>
      <article
        v-for="grant in grants"
        :key="grant.id"
        class="flex flex-col gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center sm:justify-between"
      >
        <div>
          <p class="font-semibold">
            {{ grant.purpose }}
          </p>
          <p class="text-slate-500">
            {{ grant.scopes.join(', ') }} · org {{ grant.organization_id }} · user {{ grant.grantee_user_id }}
          </p>
        </div>
        <AppButton
          v-if="!grant.revoked_at"
          type="button"
          color="neutral"
          @click="revoke(grant.id)"
        >
          Revoke
        </AppButton>
        <span
          v-else
          class="text-xs font-semibold uppercase text-slate-500"
        >Revoked</span>
      </article>
    </section>
  </div>
</template>
