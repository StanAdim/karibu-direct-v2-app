import { defineStore } from 'pinia'
import type {
  OrganizerAttendees,
  OrganizerFinance,
  OrganizerTxStatus,
  OrganizerTxType
} from '~/types'
import { unwrapResource } from '~/utils/unwrapApiResource'

export type OrganizerFinanceQuery = {
  page?: number
  size?: number
  tx_type?: OrganizerTxType | 'all'
  status?: OrganizerTxStatus | 'all'
  search?: string
  days?: number
  event_id?: string
  ticket_type_id?: string
}

export type OrganizerAttendeeQuery = {
  page?: number
  size?: number
  event_id?: string
  search?: string
  status?: string
  checked_in?: boolean
  ticket_type_id?: string
}

export const useOrganizerFinanceStore = defineStore('organizerFinance', () => {
  const api = useApi()

  const finances = ref<OrganizerFinance | null>(null)
  const financesLoading = ref(false)
  const financesError = ref<string | null>(null)

  const attendees = ref<OrganizerAttendees | null>(null)
  const attendeesLoading = ref(false)
  const attendeesError = ref<string | null>(null)

  async function fetchFinances(query: OrganizerFinanceQuery = {}): Promise<void> {
    financesLoading.value = true
    financesError.value = null
    try {
      const raw = await api.get<OrganizerFinance | { data: OrganizerFinance }>('/organizer/finances', {
        params: {
          page: query.page ?? 1,
          size: query.size ?? 10,
          ...(query.tx_type && query.tx_type !== 'all' ? { tx_type: query.tx_type } : {}),
          ...(query.status && query.status !== 'all' ? { status: query.status } : {}),
          ...(query.search ? { search: query.search } : {}),
          ...(query.days ? { days: query.days } : {}),
          ...(query.event_id && query.event_id !== 'all' ? { event_id: query.event_id } : {}),
          ...(query.ticket_type_id && query.ticket_type_id !== 'all' ? { ticket_type_id: query.ticket_type_id } : {})
        },
        suppressErrorToast: true
      })
      finances.value = unwrapResource(raw)
    }
    catch (err: unknown) {
      finances.value = null
      financesError.value = (err as { message?: string })?.message || 'Unable to load payments'
    }
    finally {
      financesLoading.value = false
    }
  }

  async function fetchAttendees(query: OrganizerAttendeeQuery = {}): Promise<void> {
    attendeesLoading.value = true
    attendeesError.value = null
    try {
      const raw = await api.get<OrganizerAttendees | { data: OrganizerAttendees }>('/organizer/attendees', {
        params: {
          page: query.page ?? 1,
          size: query.size ?? 10,
          ...(query.event_id && query.event_id !== 'all' ? { event_id: query.event_id } : {}),
          ...(query.search ? { search: query.search } : {}),
          ...(query.status && query.status !== 'all' ? { status: query.status } : {}),
          ...(query.checked_in === true || query.checked_in === false ? { checked_in: query.checked_in } : {}),
          ...(query.ticket_type_id && query.ticket_type_id !== 'all' ? { ticket_type_id: query.ticket_type_id } : {})
        },
        suppressErrorToast: true
      })
      attendees.value = unwrapResource(raw)
    }
    catch (err: unknown) {
      attendees.value = null
      attendeesError.value = (err as { message?: string })?.message || 'Unable to load attendees'
    }
    finally {
      attendeesLoading.value = false
    }
  }

  return {
    finances,
    financesLoading,
    financesError,
    attendees,
    attendeesLoading,
    attendeesError,
    fetchFinances,
    fetchAttendees
  }
})
