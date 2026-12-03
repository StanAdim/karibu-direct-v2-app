<script setup lang="ts">
import type { Event, EventStatus } from '~/types'
import { getEventListingImageUrl } from '~/utils/eventImage'
import { getFullName } from '~/types'
import { format } from 'date-fns'

interface Props {
  events: Event[]
  loading?: boolean
  actionLoadingId?: string | null
}

const props = withDefaults(defineProps<Props>(), {
  loading: false,
  actionLoadingId: null
})

const emit = defineEmits<{
  view: [event: Event]
  approve: [event: Event]
  reject: [event: Event]
  delete: [event: Event]
  feature: [event: Event]
  unfeature: [event: Event]
}>()

function formatSubmitted(iso: string): string {
  try {
    return format(new Date(iso), 'MMM d, yyyy, HH:mm')
  }
  catch {
    return '—'
  }
}

function formatEventTime(iso: string): string {
  try {
    return format(new Date(iso), 'hh:mm a')
  }
  catch {
    return ''
  }
}

function venueLine(event: Event): string {
  const v = event.venue
  const place = v?.name || v?.city || (v?.type === 'virtual' ? 'Online' : 'TBD')
  const t = formatEventTime(event.start_date)
  return t ? `${place} • ${t}` : place
}

function organizerName(event: Event): string {
  return event.organizer ? getFullName(event.organizer) : 'Unknown organizer'
}

/** API may return category id strings or nested `{ id, name, slug }` objects. */
function firstCategoryParts(event: Event): { display: string; matchText: string } {
  const c = event.categories?.[0] as unknown
  if (c == null || c === '') {
    return { display: 'GENERAL', matchText: '' }
  }
  if (typeof c === 'string') {
    return {
      display: c.replace(/-/g, ' ').toUpperCase(),
      matchText: c.toLowerCase()
    }
  }
  if (typeof c === 'object' && c !== null) {
    const o = c as { id?: unknown; name?: unknown; slug?: unknown }
    const name = typeof o.name === 'string' ? o.name.trim() : ''
    const slug = typeof o.slug === 'string' ? o.slug.trim() : ''
    const id = typeof o.id === 'string' ? o.id.trim() : ''
    const matchText = [slug, name, id].filter(Boolean).join(' ').toLowerCase()
    const displayBase = name || slug.replace(/-/g, ' ') || 'GENERAL'
    return {
      display: displayBase.toUpperCase(),
      matchText
    }
  }
  const s = String(c)
  return {
    display: s.replace(/-/g, ' ').toUpperCase(),
    matchText: s.toLowerCase()
  }
}

function primaryCategory(event: Event): string {
  return firstCategoryParts(event).display
}

function categoryPillClass(event: Event): string {
  const raw = firstCategoryParts(event).matchText
  if (raw.includes('night') || raw.includes('club') || raw.includes('music')) {
    return 'bg-primary-100 text-primary-700 dark:bg-primary-950/60 dark:text-primary-300'
  }
  if (raw.includes('conference') || raw.includes('tech') || raw.includes('summit')) {
    return 'bg-sky-100 text-sky-800 dark:bg-sky-950/50 dark:text-sky-300'
  }
  if (raw.includes('social') || raw.includes('network')) {
    return 'bg-pink-100 text-pink-800 dark:bg-pink-950/50 dark:text-pink-300'
  }
  return 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
}

type ReviewLabel = 'PENDING' | 'REJECTED' | 'LIVE' | 'ENDED'

function reviewStatus(event: Event): { label: ReviewLabel; dotClass: string; textClass: string } {
  switch (event.status) {
    case 'draft':
      return {
        label: 'PENDING',
        dotClass: 'bg-amber-400',
        textClass: 'text-amber-700 dark:text-amber-400'
      }
    case 'published':
      return {
        label: 'LIVE',
        dotClass: 'bg-emerald-500',
        textClass: 'text-emerald-700 dark:text-emerald-400'
      }
    case 'cancelled':
      return {
        label: 'REJECTED',
        dotClass: 'bg-rose-500',
        textClass: 'text-rose-700 dark:text-rose-400'
      }
    case 'completed':
      return {
        label: 'ENDED',
        dotClass: 'bg-slate-400',
        textClass: 'text-slate-600 dark:text-slate-400'
      }
    case 'archived':
    default:
      return {
        label: 'ENDED',
        dotClass: 'bg-slate-400',
        textClass: 'text-slate-600 dark:text-slate-400'
      }
  }
}

function canModerate(status: EventStatus): boolean {
  return status === 'draft'
}

function canFeature(event: Event): boolean {
  return event.status === 'published' && event.visibility === 'public'
}
const config = useRuntimeConfig()

function getEventImage(event: Event): string {
  return getEventListingImageUrl(event, String(config.public.apiBase))
}
</script>

<template>
  <div class="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
    <div class="overflow-x-auto">
      <table class="min-w-[920px] w-full border-collapse text-left">
        <thead>
          <tr class="bg-primary-50/70 dark:bg-primary-950/30">
            <th class="px-3 py-2.5 text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300">
              Event name
            </th>
            <th class="px-3 py-2.5 text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300">
              Organizer
            </th>
            <th class="px-3 py-2.5 text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300">
              Submitted date
            </th>
            <th class="px-3 py-2.5 text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300">
              Category
            </th>
            <th class="px-3 py-2.5 text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300">
              Review status
            </th>
            <th class="px-3 py-2.5 text-right text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300">
              Action
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="loading">
            <td
              colspan="6"
              class="px-3 py-10"
            >
              <LoadingState text="Loading submissions..." />
            </td>
          </tr>
          <tr v-else-if="events.length === 0">
            <td
              colspan="6"
              class="px-3 py-8"
            >
              <EmptyState
                icon="i-lucide-calendar-days"
                title="No submissions match"
                description="Try adjusting filters or sync to refresh the queue."
              />
            </td>
          </tr>
          <tr
            v-for="(event, index) in events"
            v-else
            :key="event.id"
            :class="[
              'border-t border-slate-100 transition-colors dark:border-slate-800',
              index % 2 === 0 ? 'bg-white dark:bg-slate-900' : 'bg-slate-50/40 dark:bg-slate-900/80'
            ]"
          >
            <td class="px-3 py-2.5 align-middle">
              <div class="flex items-center gap-3">
                <div class="size-12 shrink-0 overflow-hidden rounded-lg bg-slate-100 dark:bg-slate-800">
                  <img
                    v-if="event.listing_image || event.cover_image"
                    :src="getEventImage(event)"
                    :alt="event.title"
                    class="h-full w-full object-cover"
                  >
                  <div
                    v-else
                    class="flex h-full items-center justify-center"
                  >
                    <AppLucideIcon
                      name="i-lucide-image"
                      :size="20"
                      class="text-slate-400"
                    />
                  </div>
                </div>
                <div class="min-w-0">
                  <p class="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
                    {{ event.title }}
                    <span
                      v-if="event.is_featured"
                      class="inline-flex items-center rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                    >
                      Featured
                      <template v-if="event.featured_order">
                        · {{ event.featured_order }}
                      </template>
                    </span>
                  </p>
                  <p class="text-xs font-medium text-slate-500 dark:text-slate-400">
                    {{ venueLine(event) }}
                  </p>
                </div>
              </div>
            </td>
            <td class="px-3 py-2.5 align-middle">
              <div class="flex items-center gap-2">
                <AppAvatar
                  :src="event.organizer?.avatar"
                  :alt="organizerName(event)"
                  size="sm"
                  class="ring-2 ring-white dark:ring-slate-800"
                />
                <span class="text-sm font-semibold text-slate-800 dark:text-slate-200">
                  {{ organizerName(event) }}
                </span>
              </div>
            </td>
            <td class="px-3 py-2.5 align-middle text-sm font-medium text-slate-600 dark:text-slate-400 whitespace-nowrap">
              {{ formatSubmitted(event.created_at) }}
            </td>
            <td class="px-3 py-2.5 align-middle">
              <span
                class="inline-flex rounded-full px-3 py-1 text-[10px] font-bold tracking-wide"
                :class="categoryPillClass(event)"
              >
                {{ primaryCategory(event) }}
              </span>
            </td>
            <td class="px-3 py-2.5 align-middle">
              <div class="flex items-center gap-2">
                <span
                  class="h-2 w-2 shrink-0 rounded-full"
                  :class="reviewStatus(event).dotClass"
                />
                <span
                  class="text-xs font-bold tracking-wide"
                  :class="reviewStatus(event).textClass"
                >
                  {{ reviewStatus(event).label }}
                </span>
              </div>
            </td>
            <td class="px-3 py-2.5 align-middle text-right">
              <TableRowActions
                :actions="[
                  { label: 'View', icon: 'i-lucide-eye', to: `/admin/events/${event.id}` },
                  {
                    label: actionLoadingId === `${event.id}-approve` ? 'Publishing…' : 'Publish',
                    icon: 'i-lucide-check',
                    disabled: !canModerate(event.status) || actionLoadingId === `${event.id}-approve`,
                    onSelect: () => emit('approve', event)
                  },
                  event.is_featured
                    ? {
                        label: actionLoadingId === `${event.id}-unfeature` ? 'Removing…' : 'Unfeature',
                        icon: 'i-lucide-star',
                        disabled: actionLoadingId === `${event.id}-unfeature`,
                        onSelect: () => emit('unfeature', event)
                      }
                    : {
                        label: actionLoadingId === `${event.id}-feature` ? 'Featuring…' : 'Feature on landing',
                        icon: 'i-lucide-star',
                        disabled: !canFeature(event) || actionLoadingId === `${event.id}-feature`,
                        onSelect: () => emit('feature', event)
                      },
                  {
                    label: actionLoadingId === `${event.id}-reject` ? 'Cancelling…' : 'Cancel',
                    icon: 'i-lucide-x',
                    danger: true,
                    disabled: event.status === 'cancelled' || actionLoadingId === `${event.id}-reject`,
                    onSelect: () => emit('reject', event)
                  },
                  {
                    label: 'Delete',
                    icon: 'i-lucide-trash-2',
                    danger: true,
                    onSelect: () => emit('delete', event)
                  }
                ]"
              />
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>
