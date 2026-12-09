import { defineStore } from 'pinia'
import type {
  BillingCatalog,
  BillingCycle,
  OrganizerBillingWorkspace,
  OrganizerSubscription,
  SubscriptionAddOn,
  SubscriptionCheckout,
  SubscriptionInvoice,
  SubscriptionNotice,
  SubscriptionPlan,
  CreditLedgerEntry,
  RevenueSummary
} from '~/types'
import { useApi } from '~/composables/useApi'
import { unwrapList, unwrapResource } from '~/utils/unwrapApiResource'

export const useSubscriptionStore = defineStore('subscriptions', () => {
  const api = useApi()
  const catalog = ref<BillingCatalog | null>(null)
  const current = ref<OrganizerSubscription | null>(null)
  const workspace = ref<OrganizerBillingWorkspace | null>(null)
  const invoices = ref<SubscriptionInvoice[]>([])
  const creditHistory = ref<CreditLedgerEntry[]>([])
  const revenue = ref<RevenueSummary | null>(null)
  const notices = ref<SubscriptionNotice[]>([])
  const adminSubs = ref<OrganizerSubscription[]>([])
  const adminTotal = ref(0)
  const loading = ref(false)
  const workspaceLoaded = ref(false)

  async function fetchPublicCatalog(): Promise<BillingCatalog> {
    const raw = await api.get<unknown>('/billing/catalog', { suppressErrorToast: true })
    catalog.value = unwrapResource<BillingCatalog>(raw)
    return catalog.value
  }

  async function fetchAdminCatalog(): Promise<BillingCatalog> {
    const raw = await api.get<unknown>('/admin/subscriptions/catalog')
    catalog.value = unwrapResource<BillingCatalog>(raw)
    return catalog.value
  }

  async function fetchCurrent(): Promise<OrganizerSubscription> {
    const raw = await api.get<unknown>('/organizer/subscription')
    current.value = unwrapResource<OrganizerSubscription>(raw)
    return current.value
  }

  async function fetchWorkspace(): Promise<OrganizerBillingWorkspace | null> {
    try {
      const raw = await api.get<unknown>('/organizer/subscription/workspace', {
        suppressErrorToast: true
      })
      workspace.value = unwrapResource<OrganizerBillingWorkspace>(raw)
      return workspace.value
    }
    catch {
      workspace.value = null
      return null
    }
    finally {
      workspaceLoaded.value = true
    }
  }

  async function fetchInvoices(): Promise<SubscriptionInvoice[]> {
    const raw = await api.get<unknown>('/organizer/subscription/invoices', {
      suppressErrorToast: true
    })
    invoices.value = unwrapResource<SubscriptionInvoice[]>(raw) || []
    return invoices.value
  }

  async function fetchNotices(): Promise<SubscriptionNotice[]> {
    const raw = await api.get<unknown>('/organizer/subscription/notices', {
      suppressErrorToast: true
    })
    notices.value = unwrapResource<SubscriptionNotice[]>(raw) || []
    return notices.value
  }

  async function fetchCreditHistory(): Promise<CreditLedgerEntry[]> {
    const raw = await api.get<unknown>('/organizer/subscription/credits', {
      suppressErrorToast: true
    })
    creditHistory.value = unwrapResource<CreditLedgerEntry[]>(raw) || []
    return creditHistory.value
  }

  async function fetchRevenue(): Promise<RevenueSummary> {
    const raw = await api.get<unknown>('/admin/subscriptions/revenue')
    revenue.value = unwrapResource<RevenueSummary>(raw)
    return revenue.value
  }

  async function checkout(body: {
    plan_id?: string
    billing_cycle?: BillingCycle
    validity_months?: number
    add_on_ids?: string[]
    extra_credits?: number
    promo_code?: string
    action?: string
  }): Promise<SubscriptionCheckout> {
    const raw = await api.post<unknown>('/organizer/subscription/checkout', body)
    return unwrapResource<SubscriptionCheckout>(raw)
  }

  async function cancelAtPeriodEnd(): Promise<OrganizerSubscription> {
    const raw = await api.post<unknown>('/organizer/subscription/cancel', {})
    current.value = unwrapResource<OrganizerSubscription>(raw)
    return current.value
  }

  async function completeStub(orderId: string): Promise<{ order_id: string; status: string }> {
    const raw = await api.post<unknown>(`/payments/${orderId}/complete-stub`, {})
    return unwrapResource(raw)
  }

  async function initiatePayment(orderId: string, provider = 'stub') {
    return api.post('/payments/initiate', { order_id: orderId, provider })
  }

  async function savePlan(plan: Partial<SubscriptionPlan> & { id?: string; slug?: string }) {
    if (plan.id) {
      const raw = await api.patch<unknown>(`/admin/subscriptions/plans/${plan.id}`, plan)
      return unwrapResource<SubscriptionPlan>(raw)
    }
    const raw = await api.post<unknown>('/admin/subscriptions/plans', plan)
    return unwrapResource<SubscriptionPlan>(raw)
  }

  async function saveAddOn(addon: Partial<SubscriptionAddOn> & { id?: string; slug?: string }) {
    if (addon.id) {
      const raw = await api.patch<unknown>(`/admin/subscriptions/addons/${addon.id}`, addon)
      return unwrapResource<SubscriptionAddOn>(raw)
    }
    const raw = await api.post<unknown>('/admin/subscriptions/addons', addon)
    return unwrapResource<SubscriptionAddOn>(raw)
  }

  async function fetchOrganizerSubscriptions(params?: {
    page?: number
    size?: number
    status?: string
    search?: string
    plan_id?: string
  }) {
    loading.value = true
    try {
      const raw = await api.get<unknown>('/admin/subscriptions/organizers', {
        params: {
          page: params?.page ?? 1,
          size: params?.size ?? 12,
          ...(params?.status ? { status: params.status } : {}),
          ...(params?.search ? { search: params.search } : {}),
          ...(params?.plan_id ? { plan_id: params.plan_id } : {})
        },
        suppressErrorToast: true
      })
      const list = unwrapList<OrganizerSubscription>(raw)
      adminSubs.value = list.data
      const pagination = (raw as { meta?: { pagination?: { total?: number } } })?.meta?.pagination
      adminTotal.value = Number(pagination?.total ?? list.data.length)
      return list
    }
    finally {
      loading.value = false
    }
  }

  async function assignOrganizer(body: {
    organizer_id: string
    plan_id: string
    billing_cycle?: BillingCycle
    status?: string
    custom_limits?: Record<string, number | null>
    notes?: string
    extend_days?: number
  }) {
    const raw = await api.post<unknown>('/admin/subscriptions/organizers', body)
    return unwrapResource<OrganizerSubscription>(raw)
  }

  async function patchOrganizer(id: string, body: Record<string, unknown>) {
    const raw = await api.patch<unknown>(`/admin/subscriptions/organizers/${id}`, body)
    return unwrapResource<OrganizerSubscription>(raw)
  }

  async function adminTrialAction(
    body: {
      organizer_id?: string
      plan_id?: string
      action: 'grant' | 'extend' | 'revoke' | 'terminate'
      duration_unit?: 'days' | 'months'
      duration_value?: number
      extend_days?: number
      start_immediately?: boolean
      override_eligibility?: boolean
      notes?: string
    },
    subscriptionId?: string
  ) {
    const path = subscriptionId
      ? `/admin/subscriptions/organizers/${subscriptionId}/trial`
      : '/admin/subscriptions/trials'
    const raw = await api.post<unknown>(path, body)
    return unwrapResource<OrganizerSubscription>(raw)
  }

  return {
    catalog,
    current,
    workspace,
    invoices,
    notices,
    adminSubs,
    adminTotal,
    loading,
    workspaceLoaded,
    fetchPublicCatalog,
    fetchAdminCatalog,
    fetchCurrent,
    fetchWorkspace,
    fetchInvoices,
    fetchNotices,
    fetchCreditHistory,
    fetchRevenue,
    creditHistory,
    revenue,
    checkout,
    cancelAtPeriodEnd,
    completeStub,
    initiatePayment,
    savePlan,
    saveAddOn,
    fetchOrganizerSubscriptions,
    assignOrganizer,
    patchOrganizer,
    adminTrialAction
  }
})
