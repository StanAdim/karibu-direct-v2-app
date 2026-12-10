<script setup lang="ts">
import {
  addDays,
  format,
  startOfMonth,
  startOfWeek
} from 'date-fns'

/**
 * Custom date & time picker (popover + calendar + time columns).
 * Drop-in replacement for `<input type="datetime-local">`:
 * the model value is a `YYYY-MM-DDTHH:mm` string (or '' when empty).
 * With `dateOnly` it mirrors `<input type="date">` and the value is `YYYY-MM-DD`.
 *
 * Intentionally styled with plain Tailwind classes (not Nuxt UI theme tokens)
 * so it renders correctly with this app's design system.
 */
interface Props {
  modelValue?: string | null
  label?: string
  hint?: string
  error?: string
  placeholder?: string
  required?: boolean
  disabled?: boolean
  /** Hide the time columns and only pick a date (value becomes `YYYY-MM-DD`). */
  dateOnly?: boolean
  /** Earliest selectable date (`YYYY-MM-DD` or datetime string). */
  min?: string
  /** Latest selectable date (`YYYY-MM-DD` or datetime string). */
  max?: string
  /** Default time (24h `HH:mm`) applied when a date is picked and no value exists yet. */
  defaultTime?: string
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: '',
  placeholder: 'Pick date & time',
  required: false,
  disabled: false,
  dateOnly: false,
  defaultTime: '09:00'
})

const emit = defineEmits<{
  'update:modelValue': [value: string]
  blur: []
}>()

const open = ref(false)
const view = ref<'days' | 'months'>('days')
const viewYear = ref(new Date().getFullYear())
const viewMonth = ref(new Date().getMonth())

interface Parts { year: number, month: number, day: number, hour: number, minute: number }

const VALUE_RE = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/
const pad = (n: number) => String(n).padStart(2, '0')

function parse(value?: string | null): Parts | null {
  if (!value) return null
  const m = VALUE_RE.exec(value)
  if (!m) return null
  return {
    year: Number(m[1]),
    month: Number(m[2]),
    day: Number(m[3]),
    hour: Number(m[4] ?? 0),
    minute: Number(m[5] ?? 0)
  }
}

function serialize(p: Parts): string {
  const date = `${p.year}-${pad(p.month)}-${pad(p.day)}`
  // dateOnly mirrors <input type="date"> (YYYY-MM-DD); otherwise <input type="datetime-local">.
  return props.dateOnly ? date : `${date}T${pad(p.hour)}:${pad(p.minute)}`
}

const dayKey = (d: Date) => format(d, 'yyyy-MM-dd')
const dayKeyOf = (value?: string) => (value && VALUE_RE.test(value) ? value.slice(0, 10) : null)

const parts = computed(() => parse(props.modelValue))
const selectedKey = computed(() => {
  const p = parts.value
  return p ? `${p.year}-${pad(p.month)}-${pad(p.day)}` : null
})
const minKey = computed(() => dayKeyOf(props.min))
const maxKey = computed(() => dayKeyOf(props.max))
const todayKey = computed(() => dayKey(new Date()))

const displayValue = computed(() => {
  const p = parts.value
  if (!p) return ''
  const d = new Date(p.year, p.month - 1, p.day, p.hour, p.minute)
  return format(d, props.dateOnly ? 'MMM d, yyyy' : 'MMM d, yyyy, h:mm a')
})

/* ---------------------------- calendar grid ---------------------------- */

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']
const MONTHS = Array.from({ length: 12 }, (_, i) => format(new Date(2000, i, 1), 'MMM'))

const monthLabel = computed(() => format(new Date(viewYear.value, viewMonth.value, 1), 'MMMM yyyy'))

const days = computed(() => {
  const first = startOfWeek(startOfMonth(new Date(viewYear.value, viewMonth.value, 1)))
  return Array.from({ length: 42 }, (_, i) => {
    const date = addDays(first, i)
    const key = dayKey(date)
    return {
      date,
      key,
      label: date.getDate(),
      inMonth: date.getMonth() === viewMonth.value,
      isToday: key === todayKey.value,
      selected: key === selectedKey.value,
      disabled: (!!minKey.value && key < minKey.value) || (!!maxKey.value && key > maxKey.value)
    }
  })
})

function shiftMonth(delta: number) {
  const d = new Date(viewYear.value, viewMonth.value + delta, 1)
  viewYear.value = d.getFullYear()
  viewMonth.value = d.getMonth()
}

function pickMonth(index: number) {
  viewMonth.value = index
  view.value = 'days'
}

function syncViewToValue() {
  const p = parts.value
  const base = p ? new Date(p.year, p.month - 1, p.day) : new Date()
  viewYear.value = base.getFullYear()
  viewMonth.value = base.getMonth()
  view.value = 'days'
}

/* ------------------------------ value logic ----------------------------- */

function defaultParts(): Pick<Parts, 'hour' | 'minute'> {
  const [h = '9', mi = '0'] = props.defaultTime.split(':')
  return { hour: Number(h) || 0, minute: Number(mi) || 0 }
}

function commit(p: Parts) {
  emit('update:modelValue', serialize(p))
}

function pickDay(day: { date: Date, disabled: boolean }) {
  if (day.disabled) return
  const time = props.dateOnly ? { hour: 0, minute: 0 } : (parts.value ?? defaultParts())
  const d = day.date
  commit({ year: d.getFullYear(), month: d.getMonth() + 1, day: d.getDate(), ...time })
  if (d.getMonth() !== viewMonth.value || d.getFullYear() !== viewYear.value) {
    viewYear.value = d.getFullYear()
    viewMonth.value = d.getMonth()
  }
  if (props.dateOnly) open.value = false
}

/** Date to attach a time to when none is chosen yet (today, or nearest allowed day). */
function baseParts(): Parts {
  if (parts.value) return parts.value
  let d = new Date()
  const key = dayKey(d)
  if (minKey.value && key < minKey.value) d = new Date(`${minKey.value}T00:00`)
  else if (maxKey.value && key > maxKey.value) d = new Date(`${maxKey.value}T00:00`)
  return { year: d.getFullYear(), month: d.getMonth() + 1, day: d.getDate(), ...defaultParts() }
}

const hours12 = Array.from({ length: 12 }, (_, i) => i + 1)
const minutes = Array.from({ length: 60 }, (_, i) => i)

const currentHour12 = computed(() => (parts.value ? (parts.value.hour % 12) || 12 : null))
const currentPeriod = computed<'AM' | 'PM' | null>(() =>
  parts.value ? (parts.value.hour >= 12 ? 'PM' : 'AM') : null
)

function setHour12(h12: number) {
  const base = baseParts()
  commit({ ...base, hour: (h12 % 12) + (base.hour >= 12 ? 12 : 0) })
}
function setMinute(minute: number) {
  commit({ ...baseParts(), minute })
}
function setPeriod(period: 'AM' | 'PM') {
  const base = baseParts()
  commit({ ...base, hour: (base.hour % 12) + (period === 'PM' ? 12 : 0) })
}

function setNow() {
  const now = new Date()
  const key = dayKey(now)
  if ((minKey.value && key < minKey.value) || (maxKey.value && key > maxKey.value)) return
  commit({
    year: now.getFullYear(),
    month: now.getMonth() + 1,
    day: now.getDate(),
    hour: props.dateOnly ? 0 : now.getHours(),
    minute: props.dateOnly ? 0 : now.getMinutes()
  })
  syncViewToValue()
}

function clear() {
  emit('update:modelValue', '')
  open.value = false
}

/* ------------------------------ open / scroll --------------------------- */

const hourCol = ref<HTMLElement | null>(null)
const minuteCol = ref<HTMLElement | null>(null)

function scrollSelectedIntoView() {
  for (const col of [hourCol.value, minuteCol.value]) {
    const el = col?.querySelector<HTMLElement>('[data-selected="true"]')
    if (col && el) col.scrollTop = el.offsetTop - col.clientHeight / 2 + el.clientHeight / 2
  }
}

watch(open, async (isOpen) => {
  if (isOpen) {
    syncViewToValue()
    await nextTick()
    requestAnimationFrame(scrollSelectedIntoView)
  } else {
    emit('blur')
  }
})

/* -------------------------------- styling ------------------------------- */

const navBtn = 'ui-pressable-off inline-flex size-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white'

function dayClass(day: { inMonth: boolean, isToday: boolean, selected: boolean, disabled: boolean }) {
  return [
    'ui-pressable-off relative inline-flex size-9 items-center justify-center rounded-lg text-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500',
    day.selected
      ? 'bg-primary-500 font-semibold text-white shadow-sm hover:bg-primary-600'
      : day.disabled
        ? 'cursor-not-allowed text-slate-300 dark:text-slate-600'
        : [
            'hover:bg-slate-100 dark:hover:bg-slate-800',
            day.inMonth ? 'text-slate-900 dark:text-slate-100' : 'text-slate-400 dark:text-slate-500',
            day.isToday ? 'font-semibold text-primary-600 ring-1 ring-inset ring-primary-300 dark:text-primary-400 dark:ring-primary-700' : ''
          ]
  ]
}

const timeItemClass = (selected: boolean) => [
  'ui-pressable-off flex h-8 w-full shrink-0 items-center justify-center rounded-lg text-sm tabular-nums transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500',
  selected
    ? 'bg-primary-500 font-semibold text-white shadow-sm'
    : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
]

const footerBtn = 'ui-pressable-off inline-flex h-8 items-center justify-center rounded-lg px-3 text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 disabled:cursor-not-allowed disabled:opacity-40'
</script>

<template>
  <div class="flex flex-col gap-1.5">
    <label
      v-if="label"
      class="ml-1 text-sm font-semibold text-slate-700 dark:text-slate-300"
    >
      {{ label }}
      <span v-if="required" class="text-red-500">*</span>
    </label>

    <UPopover
      v-model:open="open"
      :content="{ align: 'start', side: 'bottom', sideOffset: 6, collisionPadding: 12 }"
      :ui="{ content: 'z-50 max-w-[calc(100vw-1.5rem)] overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-xl ring-0 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100' }"
    >
      <button
        type="button"
        :disabled="disabled"
        :aria-label="label || placeholder"
        :class="[
          'ui-pressable-off flex w-full min-h-10 items-center gap-2 rounded-xl border bg-white px-3 py-2 text-left text-sm transition-colors hover:border-slate-300 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent disabled:cursor-not-allowed disabled:opacity-60 dark:bg-slate-800 dark:hover:border-slate-600',
          error ? 'border-red-500 focus:ring-red-500' : 'border-slate-200 dark:border-slate-700',
          displayValue ? 'text-slate-900 dark:text-slate-100' : 'text-slate-400 dark:text-slate-500'
        ]"
      >
        <UIcon name="i-lucide-calendar" class="size-4 shrink-0 text-slate-400" />
        <span class="flex-1 truncate">{{ displayValue || placeholder }}</span>
      </button>

      <template #content>
        <div class="flex flex-col">
          <div class="flex flex-col sm:flex-row">
            <!-- Calendar -->
            <div class="w-[19.5rem] max-w-full p-3">
              <template v-if="view === 'days'">
                <div class="mb-2 flex items-center justify-between gap-1">
                  <button type="button" :class="navBtn" aria-label="Previous month" @click="shiftMonth(-1)">
                    <UIcon name="i-lucide-chevron-left" class="size-4" />
                  </button>
                  <button
                    type="button"
                    class="ui-pressable-off inline-flex h-8 items-center gap-1 rounded-lg px-2 text-sm font-semibold text-slate-900 transition-colors hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 dark:text-white dark:hover:bg-slate-800"
                    @click="view = 'months'"
                  >
                    {{ monthLabel }}
                    <UIcon name="i-lucide-chevrons-up-down" class="size-3.5 text-slate-400" />
                  </button>
                  <button type="button" :class="navBtn" aria-label="Next month" @click="shiftMonth(1)">
                    <UIcon name="i-lucide-chevron-right" class="size-4" />
                  </button>
                </div>

                <div class="grid grid-cols-7 gap-y-0.5 text-center">
                  <span
                    v-for="w in WEEKDAYS"
                    :key="w"
                    class="pb-1 text-xs font-medium text-slate-400 dark:text-slate-500"
                  >{{ w }}</span>

                  <button
                    v-for="day in days"
                    :key="day.key"
                    type="button"
                    :disabled="day.disabled"
                    :aria-label="format(day.date, 'EEEE, MMMM d, yyyy')"
                    :aria-pressed="day.selected"
                    :class="dayClass(day)"
                    @click="pickDay(day)"
                  >
                    {{ day.label }}
                  </button>
                </div>
              </template>

              <template v-else>
                <div class="mb-2 flex items-center justify-between gap-1">
                  <button type="button" :class="navBtn" aria-label="Previous year" @click="viewYear--">
                    <UIcon name="i-lucide-chevron-left" class="size-4" />
                  </button>
                  <span class="text-sm font-semibold text-slate-900 dark:text-white">{{ viewYear }}</span>
                  <button type="button" :class="navBtn" aria-label="Next year" @click="viewYear++">
                    <UIcon name="i-lucide-chevron-right" class="size-4" />
                  </button>
                </div>
                <div class="grid grid-cols-3 gap-2">
                  <button
                    v-for="(m, i) in MONTHS"
                    :key="m"
                    type="button"
                    :class="[
                      'ui-pressable-off h-11 rounded-lg text-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500',
                      i === viewMonth
                        ? 'bg-primary-500 font-semibold text-white'
                        : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
                    ]"
                    @click="pickMonth(i)"
                  >
                    {{ m }}
                  </button>
                </div>
              </template>
            </div>

            <!-- Time columns -->
            <div
              v-if="!dateOnly"
              class="relative h-44 border-t border-slate-200 sm:h-auto sm:w-[12.5rem] sm:border-l sm:border-t-0 dark:border-slate-700"
            >
              <div class="absolute inset-0 grid grid-cols-3 divide-x divide-slate-200 dark:divide-slate-700">
                <div ref="hourCol" class="flex flex-col gap-1 overflow-y-auto p-1.5" role="listbox" aria-label="Hour">
                  <button
                    v-for="h in hours12"
                    :key="h"
                    type="button"
                    role="option"
                    :aria-selected="currentHour12 === h"
                    :data-selected="currentHour12 === h"
                    :class="timeItemClass(currentHour12 === h)"
                    @click="setHour12(h)"
                  >
                    {{ pad(h) }}
                  </button>
                </div>

                <div ref="minuteCol" class="flex flex-col gap-1 overflow-y-auto p-1.5" role="listbox" aria-label="Minute">
                  <button
                    v-for="m in minutes"
                    :key="m"
                    type="button"
                    role="option"
                    :aria-selected="parts?.minute === m"
                    :data-selected="parts?.minute === m"
                    :class="timeItemClass(parts?.minute === m)"
                    @click="setMinute(m)"
                  >
                    {{ pad(m) }}
                  </button>
                </div>

                <div class="flex flex-col gap-1 p-1.5" role="listbox" aria-label="AM or PM">
                  <button
                    v-for="p in (['AM', 'PM'] as const)"
                    :key="p"
                    type="button"
                    role="option"
                    :aria-selected="currentPeriod === p"
                    :class="timeItemClass(currentPeriod === p)"
                    @click="setPeriod(p)"
                  >
                    {{ p }}
                  </button>
                </div>
              </div>
            </div>
          </div>

          <!-- Footer -->
          <div class="flex items-center justify-between gap-2 border-t border-slate-200 bg-slate-50/70 px-3 py-2 dark:border-slate-700 dark:bg-slate-800/40">
            <div class="flex items-center gap-1">
              <button
                type="button"
                :disabled="!parts"
                :class="[footerBtn, 'text-slate-600 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-700']"
                @click="clear"
              >
                Clear
              </button>
              <button
                type="button"
                :class="[footerBtn, 'text-primary-600 hover:bg-primary-500/10 dark:text-primary-400']"
                @click="setNow"
              >
                {{ dateOnly ? 'Today' : 'Now' }}
              </button>
            </div>
            <button
              type="button"
              :class="[footerBtn, 'bg-primary-500 text-white shadow-sm hover:bg-primary-600']"
              @click="open = false"
            >
              Done
            </button>
          </div>
        </div>
      </template>
    </UPopover>

    <p
      v-if="hint && !error"
      class="ml-1 text-xs text-slate-500 dark:text-slate-400"
    >
      {{ hint }}
    </p>
    <p v-if="error" class="ml-1 text-xs text-red-500">
      {{ error }}
    </p>
  </div>
</template>
