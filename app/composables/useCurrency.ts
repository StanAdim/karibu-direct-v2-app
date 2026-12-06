export function useCurrency() {
  const store = useCurrencyStore()
  return {
    displayCurrency: computed(() => store.displayCurrency),
    currencies: computed(() => store.currencies),
    defaultCurrency: computed(() => store.defaultCurrency),
    loading: computed(() => store.loading),
    formatFromSource: store.formatFromSource,
    formatDisplayAmount: store.formatDisplayAmount,
    convert: store.convert,
    isEstimate: store.isEstimate,
    setDisplayCurrency: store.setDisplayCurrency,
    hydrate: store.hydrate
  }
}
