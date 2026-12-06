export function useDisplayMoney() {
  const currency = useCurrencyStore()

  function formatMoney(amount: number, sourceCurrency?: string | null): string {
    return currency.formatDisplayAmount(amount, sourceCurrency)
  }

  return { formatMoney }
}
