<script setup lang="ts">
import AppButton from '~/components/ui/AppButton.vue'
import type { ExchangeRateQuote, SupportedCurrency } from '~/types/currency'
import { unwrapResource } from '~/utils/unwrapApiResource'
import { formatMoney } from '~/utils/money'

definePageMeta({
  layout: 'admin',
  middleware: 'admin'
})

const api = useApi()
const notifications = useNotifications()

const currencies = ref<SupportedCurrency[]>([])
const rates = ref<ExchangeRateQuote[]>([])
const loading = ref(false)
const savingRate = ref(false)
const refreshing = ref(false)

const rateForm = reactive({
  quote_currency: 'USD',
  inverse_rate: 2600
})

async function load() {
  loading.value = true
  try {
    const [cRaw, rRaw] = await Promise.all([
      api.get<unknown>('/admin/currencies'),
      api.get<unknown>('/admin/currencies/rates')
    ])
    currencies.value = unwrapResource<SupportedCurrency[]>(cRaw) ?? []
    rates.value = unwrapResource<ExchangeRateQuote[]>(rRaw) ?? []
  }
  finally {
    loading.value = false
  }
}

async function saveRate() {
  savingRate.value = true
  try {
    await api.post('/admin/currencies/rates', {
      quote_currency: rateForm.quote_currency,
      inverse_rate: rateForm.inverse_rate
    })
    notifications.success({ title: 'Rate stored', description: 'Past transactions keep their original snapshots.' })
    await load()
  }
  finally {
    savingRate.value = false
  }
}

async function refreshProvider() {
  refreshing.value = true
  try {
    await api.post('/admin/currencies/rates/refresh', {})
    notifications.success({ title: 'Rates refreshed' })
    await load()
  }
  finally {
    refreshing.value = false
  }
}

async function toggleActive(row: SupportedCurrency) {
  await api.patch(`/admin/currencies/${row.code}`, { is_active: !row.is_active })
  await load()
}

onMounted(() => void load())
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 class="text-2xl font-bold text-slate-900 dark:text-white">
          Currencies
        </h1>
        <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Platform settlement defaults to TZS. Display conversion never changes stored ticket or order amounts.
        </p>
      </div>
      <AppButton
        color="primary"
        :disabled="refreshing"
        @click="refreshProvider"
      >
        {{ refreshing ? 'Refreshing…' : 'Refresh from provider' }}
      </AppButton>
    </div>

    <div class="grid gap-6 lg:grid-cols-2">
      <div class="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div class="px-5 py-4 border-b border-slate-100 dark:border-slate-800">
          <h2 class="font-semibold text-slate-900 dark:text-white">
            Supported currencies
          </h2>
        </div>
        <div class="divide-y divide-slate-100 dark:divide-slate-800">
          <div
            v-for="c in currencies"
            :key="c.code"
            class="flex items-center justify-between gap-3 px-5 py-3"
          >
            <div>
              <p class="font-semibold text-slate-900 dark:text-white">
                {{ c.code }}
                <span class="ml-2 text-sm font-normal text-slate-500">{{ c.name }}</span>
              </p>
              <p class="text-xs text-slate-400">
                {{ c.symbol }} · {{ c.decimal_places }} decimal places
                <span v-if="c.is_default"> · default</span>
              </p>
            </div>
            <button
              type="button"
              class="text-xs font-semibold uppercase tracking-wide"
              :class="c.is_active ? 'text-emerald-600' : 'text-slate-400'"
              :disabled="c.code === 'TZS'"
              @click="toggleActive(c)"
            >
              {{ c.is_active ? 'Active' : 'Inactive' }}
            </button>
          </div>
          <p v-if="!loading && !currencies.length" class="px-5 py-6 text-sm text-slate-500">
            No currencies yet.
          </p>
        </div>
      </div>

      <div class="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div class="px-5 py-4 border-b border-slate-100 dark:border-slate-800">
          <h2 class="font-semibold text-slate-900 dark:text-white">
            Latest TZS rates
          </h2>
        </div>
        <div class="p-5 space-y-4">
          <div class="grid gap-3 sm:grid-cols-[1fr_auto_auto]">
            <select
              v-model="rateForm.quote_currency"
              class="rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm"
            >
              <option
                v-for="c in currencies.filter(x => x.code !== 'TZS')"
                :key="c.code"
                :value="c.code"
              >
                {{ c.code }}
              </option>
            </select>
            <input
              v-model.number="rateForm.inverse_rate"
              type="number"
              min="0"
              step="0.0001"
              class="rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm"
              aria-label="TZS per unit"
            >
            <AppButton
              size="sm"
              :disabled="savingRate"
              @click="saveRate"
            >
              Save
            </AppButton>
          </div>
          <p class="text-xs text-slate-500">
            Enter TZS per 1 unit of the quote currency (for example 2600 means 1 USD = TSh 2,600).
          </p>
          <ul class="divide-y divide-slate-100 dark:divide-slate-800">
            <li
              v-for="r in rates"
              :key="r.quote_currency"
              class="flex justify-between py-2 text-sm"
            >
              <span>
                1 {{ r.quote_currency }} = {{ formatMoney(Number(r.inverse_rate), 'TZS') }}
              </span>
              <span class="text-xs uppercase text-slate-400">
                {{ r.source }}
              </span>
            </li>
          </ul>
        </div>
      </div>
    </div>
  </div>
</template>
