import { useNotificationCenterStore } from '~/stores/notificationCenter'

export default defineNuxtPlugin(() => {
  const auth = useAuthStore()
  const center = useNotificationCenterStore()

  watch(
    () => auth.isAuthenticated,
    (authenticated) => {
      if (authenticated) center.connect()
      else center.disconnect()
    },
    { immediate: true }
  )
})
