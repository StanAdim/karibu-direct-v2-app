import { DEFAULT_CURRENCY } from '~/types/currency'

const ZERO_DECIMAL = new Set(['TZS', 'UGX', 'RWF', 'JPY', 'KRW'])

export function currencyDecimalPlaces(code?: string | null): number {
  const cur = (code || DEFAULT_CURRENCY).toUpperCase()
  return ZERO_DECIMAL.has(cur) ? 0 : 2
}

export function formatMoney(amount: number, currency = DEFAULT_CURRENCY): string {
  const code = (currency || DEFAULT_CURRENCY).toUpperCase()
  const digits = currencyDecimalPlaces(code)
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency: code,
      currencyDisplay: code === 'TZS' ? 'narrowSymbol' : 'symbol',
      minimumFractionDigits: digits,
      maximumFractionDigits: digits
    }).format(amount)
  }
  catch {
    const sign = amount < 0 ? '-' : ''
    const abs = Math.abs(amount).toLocaleString('en-US', {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits
    })
    if (code === 'TZS') return `${sign}${abs} TSh`
    return `${sign}${abs} ${code}`
  }
}

export function suggestCurrencyFromLocale(
  locale = typeof navigator !== 'undefined' ? navigator.language : 'en-TZ',
  hints: Record<string, string[]> = {}
): string {
  const normalized = locale.replace('_', '-')
  const region = normalized.split('-')[1]?.toUpperCase()
  for (const [code, values] of Object.entries(hints)) {
    if (values.some(v => v.toUpperCase() === region || v.toUpperCase() === normalized.toUpperCase())) {
      return code
    }
  }
  const regionMap: Record<string, string> = {
    TZ: 'TZS',
    KE: 'KES',
    UG: 'UGX',
    RW: 'RWF',
    US: 'USD',
    GB: 'GBP',
    ZA: 'ZAR',
    AE: 'AED',
    IN: 'INR'
  }
  if (region && regionMap[region]) return regionMap[region]
  if (normalized.toLowerCase().startsWith('en-us')) return 'USD'
  return DEFAULT_CURRENCY
}
