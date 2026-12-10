<script setup lang="ts">
import AppButton from '~/components/ui/AppButton.vue'
import EventOverviewSection from '~/components/organizer/events/overview/EventOverviewSection.vue'

export interface OverviewTicketRow {
  id: string
  name: string
  price: number
  currency: string
  quantity: number
  sold_count: number
  reserved_count: number
  status: string
}

const props = withDefaults(defineProps<{
  tickets: OverviewTicketRow[]
  canManage?: boolean
}>(), {
  canManage: false
})

const route = useRoute()
const notifications = useNotifications()
const ticketTable = useClientTablePage(computed(() => props.tickets), 8)

watch(() => props.tickets.map(ticket => ticket.id).join('|'), () => {
  ticketTable.reset()
})

const manageLabel = computed(() => (props.canManage ? 'Manage tickets' : 'View tickets'))

function openTicketTypes(): void {
  void navigateTo({
    path: route.path,
    query: { ...route.query, tab: 'ticket_types' }
  })
}

function copyTicketName(name: string): void {
  void navigator.clipboard.writeText(name).then(
    () => notifications.success('Ticket name copied'),
    () => notifications.error('Could not copy ticket name')
  )
}

function formatMoney(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency: currency.toUpperCase() }).format(amount)
  }
  catch {
    return `${amount} ${currency}`
  }
}

function remaining(ticket: OverviewTicketRow): number {
  return Math.max(0, ticket.quantity - ticket.sold_count - ticket.reserved_count)
}

function statusClass(status: string): string {
  const s = status.toLowerCase()
  if (s === 'available')
    return 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-200'
  if (s === 'sold_out')
    return 'bg-amber-500/15 text-amber-900 dark:text-amber-200'
  if (s === 'expired' || s === 'hidden' || s === 'unavailable')
    return 'bg-gray-200/90 text-gray-700 dark:bg-gray-800 dark:text-gray-300'
  return 'bg-gray-200/90 text-gray-700 dark:bg-gray-800 dark:text-gray-300'
}
</script>

<template>
  <EventOverviewSection
    title="Ticket types"
    icon="i-lucide-ticket"
  >
    <template #action>
      <button
        v-if="tickets.length"
        type="button"
        class="text-xs font-semibold text-primary-600 hover:underline dark:text-primary-300"
        @click="openTicketTypes"
      >
        {{ manageLabel }}
      </button>
    </template>

    <div
      v-if="!tickets.length"
      class="rounded-lg border border-dashed border-gray-200 px-4 py-6 text-center dark:border-gray-700"
    >
      <p class="text-sm font-medium text-on-surface">
        No ticket types yet
      </p>
      <p class="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-on-surface-variant">
        <template v-if="canManage">
          Add a ticket type to set price, quantity, and when sales are open.
        </template>
        <template v-else>
          Ticket types for this event have not been configured.
        </template>
      </p>
      <AppButton
        v-if="canManage"
        size="sm"
        class="mt-3"
        icon="i-lucide-ticket"
        @click="openTicketTypes"
      >
        Manage tickets
      </AppButton>
    </div>

    <div
      v-else
      class="hidden overflow-x-auto md:block"
    >
      <table class="w-full min-w-[460px] text-left text-xs">
        <thead>
          <tr class="border-b border-gray-200 text-[10px] font-semibold uppercase tracking-wide text-on-surface-variant dark:border-gray-800">
            <th class="pb-2 pr-3 font-semibold">
              Name
            </th>
            <th class="pb-2 pr-3 font-semibold">
              Price
            </th>
            <th class="pb-2 pr-3 font-semibold">
              Availability
            </th>
            <th class="pb-2 font-semibold">
              Status
            </th>
            <th class="pb-2 text-right font-semibold">
              <span class="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody class="divide-y divide-gray-100 dark:divide-gray-800">
          <tr
            v-for="tt in ticketTable.rows"
            :key="tt.id"
            class="text-on-surface"
          >
            <td class="max-w-[200px] truncate py-2.5 pr-3 font-medium">
              {{ tt.name }}
            </td>
            <td class="py-2.5 pr-3 tabular-nums">
              {{ formatMoney(tt.price, tt.currency) }}
            </td>
            <td class="py-2.5 pr-3">
              <p class="tabular-nums">
                {{ tt.sold_count.toLocaleString() }} sold
                <span class="text-on-surface-variant">/ {{ tt.quantity.toLocaleString() }}</span>
              </p>
              <p class="text-[10px] text-on-surface-variant">
                {{ remaining(tt).toLocaleString() }} available
              </p>
            </td>
            <td class="py-2.5">
              <span
                class="inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold capitalize"
                :class="statusClass(tt.status)"
              >
                {{ tt.status.replace(/_/g, ' ') }}
              </span>
            </td>
            <td class="py-2.5 text-right">
              <TableRowActions
                :actions="[
                  { label: manageLabel, icon: 'i-lucide-ticket', onSelect: openTicketTypes },
                  { label: 'Copy name', icon: 'i-lucide-copy', onSelect: () => copyTicketName(tt.name) }
                ]"
              />
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <ul
      v-if="tickets.length"
      class="space-y-2 md:hidden"
    >
      <li
        v-for="tt in ticketTable.rows"
        :key="`m-${tt.id}`"
        class="rounded-lg border border-gray-100 bg-gray-50/80 p-3 dark:border-gray-800 dark:bg-gray-950/50"
      >
        <div class="flex items-start justify-between gap-2">
          <p class="text-sm font-semibold text-on-surface">
            {{ tt.name }}
          </p>
          <span
            class="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold capitalize"
            :class="statusClass(tt.status)"
          >
            {{ tt.status.replace(/_/g, ' ') }}
          </span>
        </div>
        <dl class="mt-2 grid grid-cols-3 gap-2 text-[11px]">
          <div>
            <dt class="text-on-surface-variant">
              Price
            </dt>
            <dd class="font-medium tabular-nums text-on-surface">
              {{ formatMoney(tt.price, tt.currency) }}
            </dd>
          </div>
          <div>
            <dt class="text-on-surface-variant">
              Sold
            </dt>
            <dd class="font-medium tabular-nums text-on-surface">
              {{ tt.sold_count.toLocaleString() }} / {{ tt.quantity.toLocaleString() }}
            </dd>
          </div>
          <div>
            <dt class="text-on-surface-variant">
              Available
            </dt>
            <dd class="font-medium tabular-nums text-on-surface">
              {{ remaining(tt).toLocaleString() }}
            </dd>
          </div>
        </dl>
      </li>
    </ul>
    <div
      v-if="ticketTable.lastPage > 1"
      class="mt-3"
    >
      <AdminPagination
        :page="ticketTable.page"
        :last-page="ticketTable.lastPage"
        :from="ticketTable.from"
        :to="ticketTable.to"
        :total="ticketTable.total"
        noun="ticket types"
        @page-change="ticketTable.onPageChange"
      />
    </div>
  </EventOverviewSection>
</template>
