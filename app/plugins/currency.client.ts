export default defineNuxtPlugin(async () => {
  const currency = useCurrencyStore()
  await currency.hydrate()
})
