<script setup lang="ts">
import type { TicketType } from '~/types'
import TicketQuantitySelector from '~/components/attendee/events/TicketQuantitySelector.vue'
import BookingSummary from '~/components/attendee/events/BookingSummary.vue'
import { remainingForTicket } from '~/composables/useAttendeeEventBooking'
import type { PublicTicketSelection } from '~/composables/usePublicTicketSelection'

const props = defineProps<{
  ticketTypes: TicketType[]
  loading?: boolean
  selection: PublicTicketSelection
  /** Short availability / status text for a ticket row. */
  statusNote: (t: TicketType) => string
}>()

const { formatFromSource } = useCurrency()

function price(t: TicketType): string {
  return Number(t.price) > 0 ? formatFromSource(Number(t.price), t.currency) : 'Free'
}

function isLow(t: TicketType): boolean {
  const left = remainingForTicket(t)
  return left > 0 && left <= 15
}

const anyOnSale = computed(() => props.ticketTypes.some(t => props.selection.isPurchasable(t.id)))
const lineCount = computed(() => props.selection.totalTickets)
</script>

<template>
  <div class="mt-4 space-y-4">
    <div v-if="loading" class="space-y-3" aria-busy="true">
      <div v-for="n in 2" :key="n" class="h-[4.5rem] animate-pulse rounded-2xl bg-slate-100 dark:bg-slate-800/70" />
    </div>

    <template v-else-if="ticketTypes.length">
      <ul class="space-y-3">
        <li
          v-for="t in ticketTypes"
          :key="t.id"
          class="rounded-2xl border px-4 py-3 transition-colors"
          :class="[
            !selection.isPurchasable(t.id)
              ? 'border-slate-200/70 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-900/40'
              : (selection.quantities[t.id] ?? 0) > 0
                ? 'border-primary-500 bg-primary-500/[0.06] ring-1 ring-primary-500/25'
                : 'border-slate-200/80 hover:border-primary-500/40 dark:border-slate-700/80',
          ]"
        >
          <div class="flex items-start justify-between gap-3">
            <div class="min-w-0">
              <p class="font-semibold text-slate-900 dark:text-white">
                {{ t.name }}
              </p>
              <p v-if="t.description" class="mt-0.5 line-clamp-2 text-xs text-slate-500 dark:text-slate-400">
                {{ t.description }}
              </p>
              <p
                class="mt-1 text-xs font-medium"
                :class="!selection.isPurchasable(t.id) ? 'text-slate-500' : isLow(t) ? 'text-amber-700 dark:text-amber-400' : 'text-slate-500'"
              >
                {{ statusNote(t) }}
              </p>
            </div>
            <p class="shrink-0 font-bold tabular-nums text-slate-900 dark:text-white">
              {{ price(t) }}
            </p>
          </div>

          <div class="mt-3 flex items-center justify-between gap-3">
            <PublicProgressBar
              class="flex-1"
              :value="remainingForTicket(t)"
              :max="t.quantity || 1"
            />
            <TicketQuantitySelector
              v-if="selection.isPurchasable(t.id)"
              :model-value="selection.quantities[t.id] ?? 0"
              :max="selection.maxFor(t)"
              @update:model-value="selection.setQuantity(t.id, $event)"
            />
            <span
              v-else
              class="rounded-full bg-slate-200/70 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:bg-slate-800 dark:text-slate-400"
            >
              Unavailable
            </span>
          </div>
          <p
            v-if="selection.isPurchasable(t.id) && selection.maxFor(t) > 0 && (selection.quantities[t.id] ?? 0) >= selection.maxFor(t)"
            class="mt-2 text-[11px] text-slate-500 dark:text-slate-400"
          >
            Maximum for this ticket reached.
          </p>
        </li>
      </ul>

      <p v-if="!anyOnSale" class="rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
        Tickets aren&apos;t on sale right now. Check back soon.
      </p>

      <template v-if="anyOnSale">
        <Transition
          enter-active-class="transition duration-200 ease-out"
          enter-from-class="opacity-0 -translate-y-1"
          leave-active-class="transition duration-150 ease-in"
          leave-to-class="opacity-0"
        >
          <div v-if="lineCount > 0" class="space-y-3">
            <BookingSummary dense :lines="selection.lines" :types-by-id="selection.typesById" />
            <p
              v-if="selection.mixedCart"
              class="rounded-xl border border-amber-200/80 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-900/40 dark:bg-amber-950/25 dark:text-amber-100"
            >
              Free tickets are confirmed first, then you&apos;ll pay for the rest.
            </p>
          </div>
        </Transition>

        <div
          v-if="selection.canResume"
          class="rounded-xl border border-primary-500/30 bg-primary-500/10 px-3 py-2 text-xs text-slate-700 dark:text-slate-200"
        >
          You already have a reservation in progress for these tickets.
          <NuxtLink :to="selection.bookingPath" class="font-bold text-primary-600 hover:underline dark:text-primary-400">
            Resume checkout
          </NuxtLink>
        </div>

        <button
          type="button"
          class="public-focus-ring inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-primary-500 px-6 text-sm font-bold text-white shadow-lg shadow-primary-500/25 transition hover:bg-primary-600 disabled:cursor-not-allowed disabled:opacity-60 disabled:shadow-none disabled:hover:bg-primary-500"
          :disabled="lineCount === 0 || selection.continuing"
          @click="selection.continueToBooking()"
        >
          <AppLucideIcon v-if="selection.continuing" name="progress_activity" spin />
          {{ selection.continuing ? 'Working…' : selection.ctaLabel }}
          <AppLucideIcon v-if="!selection.continuing && lineCount > 0" name="arrow_forward" class="text-sm" />
        </button>

        <div class="flex items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
          <p v-if="!selection.isAuthenticated && lineCount > 0">
            New here?
            <NuxtLink :to="selection.signUpUrl" class="font-bold text-primary-600 hover:underline dark:text-primary-400">
              Create an account
            </NuxtLink>
            — your tickets stay selected.
          </p>
          <p v-else-if="lineCount === 0">
            Choose how many tickets you&apos;d like.
          </p>
          <p v-else>
            You&apos;ll add attendee details next.
          </p>
          <button
            v-if="lineCount > 0"
            type="button"
            class="public-focus-ring shrink-0 font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
            @click="selection.clear()"
          >
            Clear
          </button>
        </div>
      </template>
    </template>

    <p v-else class="text-sm text-slate-500 dark:text-slate-400">
      Ticket types will appear here when the organizer opens sales.
    </p>
  </div>
</template>
