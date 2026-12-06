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
