import { computed, onMounted } from 'vue'
import { regionSelectOptions } from '~/utils/regionSelect'

/** Region names from the location catalog, with major cities listed first. */
export function useLocationRegionOptions() {
  const locationStore = useLocationStore()
  const notifications = useNotifications()

  onMounted(() => {
    locationStore.fetchRegions(false).catch(() => {
      notifications.error({
        title: 'Locations unavailable',
        description: 'Could not load regions. Check your connection and try again.',
      })
    })
  })

  const options = computed(() => regionSelectOptions(locationStore.regions))
  const loading = computed(() => locationStore.loading && locationStore.regions.length === 0)

  return { options, loading }
}
