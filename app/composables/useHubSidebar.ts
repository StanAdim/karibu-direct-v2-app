export type HubSidebarId = 'admin' | 'organizer' | 'attendee'

export function useHubSidebar(hub: HubSidebarId) {
  const cookie = useCookie<boolean>(`kc-sidebar-${hub}-open`, {
    default: () => true,
    sameSite: 'lax',
    maxAge: 60 * 60 * 24 * 365
  })

  const isSidebarOpen = computed({
    get: () => cookie.value !== false,
    set: (open: boolean) => {
      cookie.value = open
    }
  })

  function toggleSidebar() {
    isSidebarOpen.value = !isSidebarOpen.value
  }

  const contentOffsetClass = computed(() =>
    isSidebarOpen.value ? 'lg:pl-[272px]' : 'lg:pl-[4.75rem]'
  )

  const fixedLeftClass = computed(() =>
    isSidebarOpen.value ? 'lg:left-[272px]' : 'lg:left-[4.75rem]'
  )

  return {
    isSidebarOpen,
    toggleSidebar,
    contentOffsetClass,
    fixedLeftClass
  }
}
