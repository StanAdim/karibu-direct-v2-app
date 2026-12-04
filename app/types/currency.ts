export const DEFAULT_CURRENCY = 'TZS'

export interface SupportedCurrency {
  code: string
  name: string
  symbol: string
  decimal_places: number
  is_default?: boolean
  locale_hints?: string[]
  is_active?: boolean
  sort_order?: number
}

export interface ExchangeRateQuote {
  base_currency: string
  quote_currency: string
  rate: string | number
  inverse_rate: string | number
  source: string
  effective_date: string
  fetched_at: string
  is_fallback?: boolean
}

export interface CurrencyCatalog {
  default_currency: string
  currencies: SupportedCurrency[]
  rates: ExchangeRateQuote[]
}

export interface ConvertedMoney {
  amount: number
  currency: string
  sourceAmount: number
  sourceCurrency: string
  isEstimate: boolean
}
