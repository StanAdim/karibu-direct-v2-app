export default defineNuxtRouteMiddleware((to) => {
  const authStore = useAuthStore()
  if (!authStore.isAuthenticated) {
    return navigateTo(loginUrlWithRedirect(to.fullPath), { replace: true })
  }

  const primaryRole = authStore.user?.primary_role?.name
  if (
    primaryRole !== 'Admin'
    && primaryRole !== 'Organizer'
    && primaryRole !== 'Attendee'
    && !authStore.user?.is_admin
  ) {
    const notifications = useNotifications()
    notifications.error({
      title: 'Access Denied',
      description: 'You do not have permission to access this area.'
    })

    return navigateTo('/', { replace: true })
  }
})
