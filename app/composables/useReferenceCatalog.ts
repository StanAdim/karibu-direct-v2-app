import type { MasterDataItem, MasterDataSelectOption } from '~/types'

const FALLBACK: Record<string, MasterDataSelectOption[]> = {
  venue_type: [
    { value: 'physical', label: 'In-person', icon: 'i-lucide-map-pin' },
    { value: 'virtual', label: 'Virtual', icon: 'i-lucide-video' },
    { value: 'hybrid', label: 'Hybrid', icon: 'i-lucide-monitor-smartphone' }
  ],
  session_type: [
    { value: 'keynote', label: 'Keynote', icon: 'i-lucide-mic-2' },
    { value: 'workshop', label: 'Workshop', icon: 'i-lucide-hammer' },
    { value: 'panel', label: 'Panel', icon: 'i-lucide-users' },
    { value: 'breakout', label: 'Breakout', icon: 'i-lucide-presentation' },
    { value: 'networking', label: 'Networking', icon: 'i-lucide-handshake' },
    { value: 'demo', label: 'Demo', icon: 'i-lucide-monitor-play' },
    { value: 'other', label: 'Other', icon: 'i-lucide-calendar' }
  ],
  checkpoint_type: [
    { value: 'entrance', label: 'Entrance' },
    { value: 'exit', label: 'Exit' },
    { value: 'room', label: 'Room' },
    { value: 'workshop', label: 'Workshop' },
    { value: 'exhibition', label: 'Exhibition' },
    { value: 'networking', label: 'Networking' },
    { value: 'food', label: 'Food' },
    { value: 'other', label: 'Other' }
  ],
  organization_type: [
    { value: 'company', label: 'Company' },
    { value: 'ngo', label: 'NGO' },
    { value: 'government', label: 'Government' },
    { value: 'community', label: 'Community' },
    { value: 'education', label: 'Education' },
    { value: 'other', label: 'Other' }
  ],
  ticket_kind: [
    { value: 'general', label: 'General admission' },
    { value: 'early_bird', label: 'Early bird' },
    { value: 'vip', label: 'VIP' },
    { value: 'student', label: 'Student' },
    { value: 'complimentary', label: 'Complimentary' },
    { value: 'group', label: 'Group' }
  ],
  speaker_role: [
    { value: 'speaker', label: 'Speaker' },
    { value: 'moderator', label: 'Moderator' },
    { value: 'panelist', label: 'Panelist' }
  ]
}

function toOptions(items: MasterDataItem[]): MasterDataSelectOption[] {
  return items.map(item => ({
    value: item.code,
    label: item.label,
    icon: item.icon,
    description: item.description
  }))
}

export function useReferenceCatalog(catalog: MaybeRefOrGetter<string>) {
  const store = useMasterDataStore()
  const key = computed(() => toValue(catalog))

  const items = computed(() => store.publicCache[key.value] ?? [])
  const loading = computed(() => Boolean(store.publicLoading[key.value]))
  const options = computed<MasterDataSelectOption[]>(() => {
    const live = toOptions(items.value)
    if (live.length) return live
    return FALLBACK[key.value] ?? FALLBACK.session_type ?? []
  })

  async function load(force = false): Promise<void> {
    await store.fetchPublicCatalog(key.value, force)
  }

  onMounted(() => {
    void load()
  })

  watch(key, () => {
    void load()
  })

  return { items, options, loading, load }
}
