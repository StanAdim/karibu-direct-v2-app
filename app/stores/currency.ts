import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import type { CurrencyCatalog, ExchangeRateQuote, SupportedCurrency } from '~/types/currency'
import { DEFAULT_CURRENCY } from '~/types/currency'
import { formatMoney } from '~/utils/money'
import { unwrapResource } from '~/utils/unwrapApiResource'

const STORAGE_KEY = 'karibcon.displayCurrency'

function toNumber(value: string | number | null | undefined): number {
  if (typeof value === 'number') return value
  const n = Number(value)
  return Number.isFinite(n) ? n : 0
}

export const useCurrencyStore = defineStore('currency', () => {
  const catalog = ref<CurrencyCatalog | null>(null)
  const displayCurrency = ref(DEFAULT_CURRENCY)
  const loading = ref(false)
  const hydrated = ref(false)

  const currencies = computed(() => catalog.value?.currencies ?? [])
  const rates = computed(() => catalog.value?.rates ?? [])
  const defaultCurrency = computed(() => catalog.value?.default_currency || DEFAULT_CURRENCY)

  const tzsPerUnit = computed(() => {
    const book: Record<string, number> = { [DEFAULT_CURRENCY]: 1 }
    for (const rate of rates.value) {
      const inverse = toNumber(rate.inverse_rate)
      if (inverse > 0) book[rate.quote_currency.toUpperCase()] = inverse
    }
    return book
  })

  function convert(amount: number, fromCurrency: string, toCurrency = displayCurrency.value): {
    amount: number
    rate: number
    isEstimate: boolean
  } {
    const from = (fromCurrency || DEFAULT_CURRENCY).toUpperCase()
    const to = (toCurrency || DEFAULT_CURRENCY).toUpperCase()
    if (!Number.isFinite(amount)) return { amount: 0, rate: 1, isEstimate: false }
    if (from === to) return { amount, rate: 1, isEstimate: false }
    const sourceTzs = tzsPerUnit.value[from]
    const targetTzs = tzsPerUnit.value[to]
    if (!sourceTzs || !targetTzs) return { amount, rate: 1, isEstimate: false }
    const converted = (amount * sourceTzs) / targetTzs
    const digits = to === 'TZS' || to === 'UGX' || to === 'RWF' ? 0 : 2
    const factor = 10 ** digits
    const rounded = Math.round(converted * factor) / factor
    return { amount: rounded, rate: sourceTzs / targetTzs, isEstimate: true }
  }

  function formatFromSource(amount: number, sourceCurrency: string, display = displayCurrency.value): string {
    if (amount <= 0) return 'Free'
    const converted = convert(amount, sourceCurrency, display)
    return formatMoney(converted.amount, display)
  }

  function formatDisplayAmount(amount: number, sourceCurrency?: string | null): string {
    const source = (sourceCurrency || DEFAULT_CURRENCY).toUpperCase()
    const display = (displayCurrency.value || DEFAULT_CURRENCY).toUpperCase()
    const value = Number.isFinite(amount) ? amount : 0
    if (source === display) return formatMoney(value, display)
    const converted = convert(value, source, display)
    if (!converted.isEstimate) return formatMoney(value, source)
    return formatMoney(converted.amount, display)
  }

  function isEstimate(sourceCurrency: string, display = displayCurrency.value): boolean {
    return (sourceCurrency || DEFAULT_CURRENCY).toUpperCase() !== (display || DEFAULT_CURRENCY).toUpperCase()
  }

  function persist(code: string) {
    if (!import.meta.client) return
    try {
      localStorage.setItem(STORAGE_KEY, code)
    }
    catch {
      // ignore quota / private mode
    }
  }

  async function fetchCatalog(): Promise<void> {
    const api = useApi()
    loading.value = true
    try {
      const raw = await api.get<unknown>('/currencies', { suppressErrorToast: true })
      catalog.value = unwrapResource<CurrencyCatalog>(raw)
    }
    catch {
      catalog.value = catalog.value ?? {
        default_currency: DEFAULT_CURRENCY,
        currencies: [{
          code: DEFAULT_CURRENCY,
          name: 'Tanzanian Shilling',
          symbol: 'TSh',
          decimal_places: 0,
          is_default: true
        }],
        rates: []
      }
    }
    finally {
      loading.value = false
    }
  }

  function applyLocalPreference() {
    if (!import.meta.client) {
      displayCurrency.value = DEFAULT_CURRENCY
      return
    }
    let stored: string | null = null
    try {
      stored = localStorage.getItem(STORAGE_KEY)
    }
    catch {
      stored = null
    }
    const allowed = new Set(currencies.value.map(c => c.code.toUpperCase()))
    const next = (stored || DEFAULT_CURRENCY).toUpperCase()
    displayCurrency.value = allowed.size && !allowed.has(next) ? DEFAULT_CURRENCY : next
  }

  async function setDisplayCurrency(code: string, persistToProfile = true): Promise<void> {
    const next = code.toUpperCase()
    displayCurrency.value = next
    persist(next)
    if (!persistToProfile || !import.meta.client) return
    const auth = useAuthStore()
    if (!auth.isAuthenticated) return
    const profile = useUserProfileStore()
    profile.preferences.display_currency = next
    await profile.updatePreferences({ display_currency: next }, { silent: true })
  }

  async function hydrate(): Promise<void> {
    if (hydrated.value) return
    await fetchCatalog()
    const auth = useAuthStore()
    if (auth.isAuthenticated) {
      const profile = useUserProfileStore()
      if (!profile.profile.id) {
        await profile.fetchProfile()
      }
      const preferred = (profile.preferences.display_currency || DEFAULT_CURRENCY).toUpperCase()
      displayCurrency.value = preferred
      persist(preferred)
    }
    else {
      applyLocalPreference()
    }
    hydrated.value = true
  }

  function rateFor(code: string): ExchangeRateQuote | undefined {
    return rates.value.find(r => r.quote_currency.toUpperCase() === code.toUpperCase())
  }

  function currencyMeta(code: string): SupportedCurrency | undefined {
    return currencies.value.find(c => c.code.toUpperCase() === code.toUpperCase())
  }

  return {
    catalog,
    displayCurrency,
    loading,
    hydrated,
    currencies,
    rates,
    defaultCurrency,
    convert,
    formatFromSource,
    formatDisplayAmount,
    isEstimate,
    fetchCatalog,
    setDisplayCurrency,
    hydrate,
    applyLocalPreference,
    rateFor,
    currencyMeta
  }
})
