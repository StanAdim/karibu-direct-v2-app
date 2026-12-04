export default defineNuxtRouteMiddleware(async (to) => {
  if (import.meta.server) return

  const authStore = useAuthStore()
  await authStore.initAuth()

  if (authStore.isAuthenticated) {
    const next = safeInternalPath(to.query.redirect) || authStore.getDefaultRoute()
    return navigateTo(next, { replace: true })
  }
})
