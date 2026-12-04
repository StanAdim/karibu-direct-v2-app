import type { Ref } from 'vue'
import { ref } from 'vue'
import { useApi } from '~/composables/useApi'
import { unwrapResource } from '~/utils/unwrapApiResource'

export interface CheckoutOrderItem {
  id: string
  ticket_type_id: string
  quantity: number
  unit_price: number
  total: number
}

export interface CheckoutPayment {
  id: string
  provider: string
  status: string
  transaction_reference: string | null
  paid_at: string | null
}

export interface CheckoutOrderPayload {
  id: string
  event_id: string | null
  status: string
  subtotal: number
  fees: number
  total: number
  currency: string
  settlement_currency?: string
  payable_amount?: number
  display_currency?: string
  display_subtotal?: number | null
  display_fees?: number | null
  display_total?: number | null
  fx_rate?: string | null
  fx_source?: string | null
  fx_effective_at?: string | null
  fx_is_estimate?: boolean
  expires_at: string
  items: CheckoutOrderItem[]
  payments?: CheckoutPayment[]
}

export interface PaymentInitiateResult {
  order_id: string
  payment_id: string
  instructions: Record<string, unknown>
}

export function latestPayment(order: CheckoutOrderPayload | null): CheckoutPayment | null {
  const payments = order?.payments ?? []
  if (!payments.length) return null
  return payments[payments.length - 1] ?? null
}

/** UI phase derived only from backend order + payment rows. */
export function paymentPhaseFromOrder(order: CheckoutOrderPayload | null):
  'loading' | 'pending' | 'processing' | 'success' | 'failed' | 'expired' | 'cancelled' | 'unknown' {
  if (!order) return 'loading'
  if (order.status === 'paid') return 'success'
  if (order.status === 'expired') return 'expired'
  if (order.status === 'cancelled') return 'cancelled'
  if (order.status === 'failed') return 'failed'
  const pay = latestPayment(order)
  if (pay?.status === 'failed') return 'failed'
  if (pay?.status === 'success' && order.status !== 'paid') return 'processing'
  if (pay?.status === 'pending') return 'processing'
  if (order.status === 'pending') return 'pending'
  return 'unknown'
}

export function useCheckout() {
  const api = useApi()
  const order = ref<CheckoutOrderPayload | null>(null)
  const loading = ref(false)
  const error = ref<string | null>(null)

  async function fetchOrder(orderId: string): Promise<CheckoutOrderPayload | null> {
    loading.value = true
    error.value = null
    try {
      const raw = await api.get<unknown>(`/orders/${orderId}`, { suppressErrorToast: true })
      const data = unwrapResource<CheckoutOrderPayload>(raw)
      order.value = data ?? null
      return order.value
    }
    catch (e: unknown) {
      error.value = normalizeFetchError(e).message || 'Failed to load order'
      order.value = null
      return null
    }
    finally {
      loading.value = false
    }
  }

  async function initiatePayment(orderId: string, provider: string, idempotencyKey?: string): Promise<PaymentInitiateResult> {
    const raw = await api.post<unknown>('/payments/initiate', {
      order_id: orderId,
      provider,
      idempotency_key: idempotencyKey,
    })
    const data = unwrapResource<PaymentInitiateResult>(raw)
    if (!data?.order_id || !data?.payment_id) {
      throw new Error('Payment did not start')
    }
    return data
  }

  async function completeStubPayment(orderId: string): Promise<{ order_id: string; status: string }> {
    const raw = await api.post<unknown>(`/payments/${orderId}/complete-stub`, {})
    const data = unwrapResource<{ order_id: string; status: string }>(raw)
    if (!data?.order_id) {
      throw new Error('Could not complete payment')
    }
    return data
  }

  return {
    order: order as Ref<CheckoutOrderPayload | null>,
    loading,
    error,
    fetchOrder,
    initiatePayment,
    completeStubPayment,
  }
}
