import { toE164Phone } from '~/utils/phone'

export type OrganizerPayoutMethodType = 'bank' | 'wallet'

export type OrganizerPayoutMethod = {
  id: string
  /** Display name, e.g. "CRDB Business" or "M-Pesa". */
  name: string
  /** Account number or wallet phone number as entered by the organiser. */
  description: string
  type: OrganizerPayoutMethodType
  isPrimary: boolean
  /** Name the account is registered under (shown to attendees in payment instructions). */
  accountHolder?: string
  /** Provider key from `PAYOUT_PROVIDERS`, or `other`. */
  provider?: string
  createdAt?: string
  updatedAt?: string
}

export type OrganizerPayoutMethodInput = {
  type: OrganizerPayoutMethodType
  name: string
  description: string
  accountHolder?: string
  provider?: string
  isPrimary?: boolean
}

export type PayoutProvider = {
  value: string
  label: string
  type: OrganizerPayoutMethodType
}

export const PAYOUT_PROVIDERS: PayoutProvider[] = [
  { value: 'mpesa', label: 'M-Pesa', type: 'wallet' },
  { value: 'tigopesa', label: 'Mixx by Yas (Tigo Pesa)', type: 'wallet' },
  { value: 'airtelmoney', label: 'Airtel Money', type: 'wallet' },
  { value: 'halopesa', label: 'HaloPesa', type: 'wallet' },
  { value: 'other_wallet', label: 'Other mobile wallet', type: 'wallet' },
  { value: 'crdb', label: 'CRDB Bank', type: 'bank' },
  { value: 'nmb', label: 'NMB Bank', type: 'bank' },
  { value: 'nbc', label: 'NBC Bank', type: 'bank' },
  { value: 'stanbic', label: 'Stanbic Bank', type: 'bank' },
  { value: 'equity', label: 'Equity Bank', type: 'bank' },
  { value: 'other_bank', label: 'Other bank', type: 'bank' }
]

export const MAX_PAYOUT_METHODS = 10

const STORAGE_KEY = 'karibcon.organizer.payoutMethods'
const STATE_KEY = 'organizer-payout-methods'

export function providerLabel(provider: string | undefined): string | null {
  return PAYOUT_PROVIDERS.find(p => p.value === provider)?.label ?? null
}

/**
 * Lipa number (merchant / till number, e.g. M-Pesa "Lipa Namba"): 5 to 8 digits, no country code.
 * Tanzanian phone numbers have 9 digits after the country code, so the two never overlap.
 */
export function isLipaNumber(value: string): boolean {
  return /^\d{5,8}$/.test(value.trim().replace(/[\s-]/g, ''))
}

/** Label for a wallet identifier: phone number or Lipa number. */
export function walletIdentifierLabel(value: string): 'phone number' | 'Lipa number' {
  return isLipaNumber(value) ? 'Lipa number' : 'phone number'
}

/** Normalised form of an account identifier, used to detect duplicates. */
export function normalizePayoutIdentifier(type: OrganizerPayoutMethodType, value: string): string {
  const trimmed = value.trim()
  if (type === 'wallet') {
    if (isLipaNumber(trimmed)) return trimmed.replace(/[\s-]/g, '')
    return toE164Phone(trimmed) ?? trimmed.replace(/[\s-]/g, '')
  }
  return trimmed.replace(/[\s-]/g, '').toUpperCase()
}

/** Shows only the last four digits of an account number / phone, e.g. `•••• 8829`. */
export function maskPayoutIdentifier(value: string): string {
  const digits = value.replace(/\D/g, '')
  // Legacy records may already be masked ("Ending in •••• 8829"): leave them untouched.
  if (digits.length <= 4) return value
  return `•••• ${digits.slice(-4)}`
}

/** Returns an error message, or `null` when the identifier is acceptable. */
export function validatePayoutIdentifier(type: OrganizerPayoutMethodType, value: string): string | null {
  const trimmed = value.trim()
  if (!trimmed) return type === 'wallet' ? 'Enter the wallet phone number or Lipa number' : 'Enter the account number'
  if (type === 'wallet') {
    if (isLipaNumber(trimmed) || toE164Phone(trimmed)) return null
    return 'Enter a valid phone number (0755 000 000 or +255 755 000 000) or a Lipa number (5 to 8 digits)'
  }
  const compact = trimmed.replace(/[\s-]/g, '')
  if (!/^[A-Za-z0-9]{6,34}$/.test(compact)) return 'Account number must be 6 to 34 letters or digits'
  return null
}

function readMethods(): OrganizerPayoutMethod[] {
  if (!import.meta.client) return []
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed.filter((m): m is OrganizerPayoutMethod =>
      Boolean(m) && typeof m === 'object'
      && typeof (m as OrganizerPayoutMethod).id === 'string'
      && typeof (m as OrganizerPayoutMethod).name === 'string'
      && ((m as OrganizerPayoutMethod).type === 'bank' || (m as OrganizerPayoutMethod).type === 'wallet')
    ).map(m => ({ ...m, description: m.description ?? '', isPrimary: Boolean(m.isPrimary) }))
  }
  catch {
    return []
  }
}

function writeMethods(methods: OrganizerPayoutMethod[]): void {
  if (!import.meta.client) return
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(methods))
  }
  catch {
    // Storage may be full or disabled (private mode); the in-memory list still works for this session.
  }
}

/** Guarantees exactly one primary method whenever the list is not empty. */
function withSinglePrimary(list: OrganizerPayoutMethod[]): OrganizerPayoutMethod[] {
  if (!list.length) return list
  const firstPrimary = list.findIndex(m => m.isPrimary)
  const keep = firstPrimary === -1 ? 0 : firstPrimary
  return list.map((m, i) => ({ ...m, isPrimary: i === keep }))
}

export function useOrganizerPayoutMethods() {
  // Shared between every page/component that uses payout methods so edits show up everywhere at once.
  const methods = useState<OrganizerPayoutMethod[]>(STATE_KEY, () => [])
  const loaded = useState<boolean>(`${STATE_KEY}-loaded`, () => false)

  function load(): void {
    methods.value = withSinglePrimary(readMethods())
    loaded.value = true
  }

  function persist(): void {
    writeMethods(methods.value)
  }

  /** Error message when `input` duplicates another saved method, otherwise `null`. */
  function findDuplicate(input: Pick<OrganizerPayoutMethodInput, 'type' | 'description'>, ignoreId?: string): OrganizerPayoutMethod | null {
    const key = normalizePayoutIdentifier(input.type, input.description)
    return methods.value.find(m =>
      m.id !== ignoreId
      && m.type === input.type
      && normalizePayoutIdentifier(m.type, m.description) === key
    ) ?? null
  }

  function addMethod(input: OrganizerPayoutMethodInput): OrganizerPayoutMethod {
    const now = new Date().toISOString()
    const created: OrganizerPayoutMethod = {
      id: crypto.randomUUID(),
      type: input.type,
      name: input.name.trim(),
      description: input.description.trim(),
      accountHolder: input.accountHolder?.trim() || undefined,
      provider: input.provider || undefined,
      isPrimary: methods.value.length === 0 || Boolean(input.isPrimary),
      createdAt: now,
      updatedAt: now
    }
    const rest = created.isPrimary
      ? methods.value.map(m => ({ ...m, isPrimary: false }))
      : methods.value
    methods.value = [...rest, created]
    persist()
    return created
  }

  function updateMethod(id: string, input: OrganizerPayoutMethodInput): OrganizerPayoutMethod | null {
    const existing = methods.value.find(m => m.id === id)
    if (!existing) return null
    const wantsPrimary = Boolean(input.isPrimary) || existing.isPrimary
    const updated: OrganizerPayoutMethod = {
      ...existing,
      type: input.type,
      name: input.name.trim(),
      description: input.description.trim(),
      accountHolder: input.accountHolder?.trim() || undefined,
      provider: input.provider || undefined,
      isPrimary: wantsPrimary,
      updatedAt: new Date().toISOString()
    }
    methods.value = withSinglePrimary(
      methods.value.map(m => m.id === id ? updated : (wantsPrimary ? { ...m, isPrimary: false } : m))
    )
    persist()
    return methods.value.find(m => m.id === id) ?? null
  }

  function setPrimary(id: string): void {
    if (!methods.value.some(m => m.id === id)) return
    methods.value = methods.value.map(m => ({ ...m, isPrimary: m.id === id }))
    persist()
  }

  function removeMethod(id: string): void {
    methods.value = withSinglePrimary(methods.value.filter(m => m.id !== id))
    persist()
  }

  const primary = computed(() => methods.value.find(m => m.isPrimary) ?? methods.value[0] ?? null)
  const canAddMore = computed(() => methods.value.length < MAX_PAYOUT_METHODS)

  onMounted(() => {
    if (!loaded.value) load()
  })

  return {
    methods,
    primary,
    loaded,
    canAddMore,
    load,
    findDuplicate,
    addMethod,
    updateMethod,
    setPrimary,
    removeMethod
  }
}
