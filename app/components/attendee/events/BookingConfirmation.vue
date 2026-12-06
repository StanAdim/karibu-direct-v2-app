<script setup lang="ts">
import QRCode from 'qrcode'
import type { Ticket } from '~/types'
import AppButton from '~/components/ui/AppButton.vue'

const props = defineProps<{
  tickets: Ticket[]
  title?: string
  subtitle?: string
}>()

const qrUrls = ref<Record<string, string>>({})

watch(
  () => props.tickets.map(t => `${t.id}:${t.qr_code || t.ticket_number}`).join('|'),
  async () => {
    const next: Record<string, string> = {}
    for (const ticket of props.tickets) {
      const payload = ticket.qr_code || ticket.ticket_number
      if (!payload) continue
      try {
        next[ticket.id] = await QRCode.toDataURL(payload, {
          errorCorrectionLevel: payload.length < 120 ? 'H' : 'M',
          margin: 2,
          width: 280,
        })
      }
      catch {
        /* skip unreadable payload */
      }
    }
    qrUrls.value = next
  },
  { immediate: true },
)
</script>

<template>
  <div class="rounded-2xl border border-emerald-500/25 bg-emerald-50/70 dark:bg-emerald-950/20 p-5 space-y-4">
    <div class="flex items-start gap-3">
      <AppLucideIcon name="check_circle" class="text-2xl text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
      <div>
        <h2 class="text-lg font-bold text-slate-900 dark:text-white">
          {{ title || 'Tickets confirmed' }}
        </h2>
        <p class="text-sm text-slate-600 dark:text-slate-400 mt-1">
          {{ subtitle || 'Each QR is a signed pass. Staff verify it and check you in at the door.' }}
        </p>
      </div>
    </div>

    <ul class="space-y-3">
      <li
        v-for="ticket in tickets"
        :key="ticket.id"
        class="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col sm:flex-row gap-4"
      >
        <div
          v-if="qrUrls[ticket.id]"
          class="size-28 shrink-0 rounded-lg bg-white p-1 border border-slate-100 dark:border-slate-800"
        >
          <img :src="qrUrls[ticket.id]" alt="Ticket QR code" class="h-full w-full object-contain">
        </div>
        <div class="min-w-0 flex-1 space-y-1">
          <p class="text-xs font-semibold uppercase tracking-wide text-primary-600 dark:text-primary-400">
            {{ ticket.ticket_type_name || 'Ticket' }}
          </p>
          <p class="font-mono text-sm font-bold text-slate-900 dark:text-white break-all">
            {{ ticket.ticket_number }}
          </p>
          <p
            v-if="ticket.confirmation_code"
            class="text-xs text-slate-500"
          >
            Confirmation {{ ticket.confirmation_code }}
          </p>
          <p class="text-sm text-slate-600 dark:text-slate-400">
            {{ ticket.event?.title }}
          </p>
        </div>
      </li>
    </ul>

    <AppButton to="/attendee/tickets" color="primary" block icon="i-lucide-ticket">
      View My Tickets
    </AppButton>
  </div>
</template>
