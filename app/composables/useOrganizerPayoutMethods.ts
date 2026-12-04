export type OrganizerPayoutMethod = {
  id: string
  name: string
  description: string
  type: 'bank' | 'wallet'
  isPrimary: boolean
}

const STORAGE_KEY = 'karibcon.organizer.payoutMethods'

function readMethods(): OrganizerPayoutMethod[] {
  if (!import.meta.client) return []
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as OrganizerPayoutMethod[]
    return Array.isArray(parsed) ? parsed : []
  }
  catch {
    return []
  }
}

function writeMethods(methods: OrganizerPayoutMethod[]): void {
  if (!import.meta.client) return
  localStorage.setItem(STORAGE_KEY, JSON.stringify(methods))
}

export function useOrganizerPayoutMethods() {
  const methods = ref<OrganizerPayoutMethod[]>([])

  function load(): void {
    methods.value = readMethods()
  }

  function persist(): void {
    writeMethods(methods.value)
  }

  function addMethod(input: Omit<OrganizerPayoutMethod, 'id' | 'isPrimary'> & { isPrimary?: boolean }): OrganizerPayoutMethod {
    const created: OrganizerPayoutMethod = {
      ...input,
      id: crypto.randomUUID(),
      isPrimary: methods.value.length === 0 || Boolean(input.isPrimary)
    }
    const next = created.isPrimary
      ? methods.value.map(m => ({ ...m, isPrimary: false }))
      : [...methods.value]
    methods.value = [...next, created]
    persist()
    return created
  }

  function setPrimary(id: string): void {
    methods.value = methods.value.map(m => ({ ...m, isPrimary: m.id === id }))
    persist()
  }

  function removeMethod(id: string): void {
    const remaining = methods.value.filter(m => m.id !== id)
    if (remaining.length && !remaining.some(m => m.isPrimary)) {
      remaining[0]!.isPrimary = true
    }
    methods.value = remaining
    persist()
  }

  const primary = computed(() => methods.value.find(m => m.isPrimary) ?? methods.value[0] ?? null)

  onMounted(load)

  return {
    methods,
    primary,
    load,
    addMethod,
    setPrimary,
    removeMethod
  }
}
