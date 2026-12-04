export default defineNuxtRouteMiddleware(async () => {
  if (import.meta.server) return

  const authStore = useAuthStore()
  await authStore.initAuth()

  if (!authStore.isAuthenticated) {
    const route = useRoute()
    return navigateTo(loginUrlWithRedirect(route.fullPath), { replace: true })
  }
})
