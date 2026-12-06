export default defineNuxtRouteMiddleware((to) => {
  const required = to.meta.orgPermission
  if (!required || typeof required !== 'string') {
    return
  }
  const authStore = useAuthStore()
  if (authStore.isAdmin) {
    return
  }
  const permissions = authStore.user?.organization?.permissions || []
  if (permissions.includes(required)) {
    return
  }
  const notifications = useNotifications()
  notifications.error({
    title: 'Access denied',
    description: 'Your organisation role cannot open this page.'
  })
  return navigateTo('/organizer/dashboard', { replace: true })
})
