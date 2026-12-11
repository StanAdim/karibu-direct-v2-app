<script setup lang="ts">
import type { OrganiserDashboard } from '~/types/platformOrganiser'
import { formatDate } from '~/utils/platformOrganiser'

type Point = OrganiserDashboard['trend'][number]

const props = defineProps<{
  points: Point[]
}>()

type SeriesKey = 'organisers' | 'events' | 'registrations'
const SERIES: Array<{ key: SeriesKey, label: string, color: string }> = [
  { key: 'registrations', label: 'Registrations', color: '#0ea5e9' },
  { key: 'events', label: 'Events created', color: '#8b5cf6' },
  { key: 'organisers', label: 'New organisers', color: '#10b981' }
]

const visible = ref<Record<SeriesKey, boolean>>({ organisers: true, events: true, registrations: true })
const hover = ref<number | null>(null)

const W = 640
const H = 200
const PAD = { top: 12, right: 12, bottom: 24, left: 36 }

const max = computed(() => {
  let top = 0
  for (const p of props.points) {
    for (const s of SERIES) if (visible.value[s.key]) top = Math.max(top, p[s.key])
  }
  return Math.max(top, 1)
})

function x(index: number): number {
  const span = Math.max(props.points.length - 1, 1)
  return PAD.left + (index / span) * (W - PAD.left - PAD.right)
}

function y(value: number): number {
  return PAD.top + (1 - value / max.value) * (H - PAD.top - PAD.bottom)
}

const paths = computed(() => SERIES.map(s => ({
  ...s,
  d: props.points.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(p[s.key]).toFixed(1)}`).join(' ')
})))

const ticks = computed(() => [0, 0.5, 1].map(f => ({ value: Math.round(max.value * f), y: y(max.value * f) })))

const labelIndexes = computed(() => {
  const n = props.points.length
  if (n <= 1) return [0]
  const step = Math.max(1, Math.floor((n - 1) / 4))
  const out: number[] = []
  for (let i = 0; i < n; i += step) out.push(i)
  const last = out[out.length - 1] ?? 0
  if (last !== n - 1 && n - 1 - last >= step / 2) out.push(n - 1)
  return out
})

function onMove(event: MouseEvent): void {
  const el = event.currentTarget as SVGElement
  const rect = el.getBoundingClientRect()
  const ratio = (event.clientX - rect.left) / rect.width
  const px = ratio * W
  const span = W - PAD.left - PAD.right
  const index = Math.round(((px - PAD.left) / span) * Math.max(props.points.length - 1, 1))
  hover.value = Math.min(Math.max(index, 0), props.points.length - 1)
}

const hovered = computed(() => (hover.value === null ? null : props.points[hover.value] ?? null))
</script>

<template>
  <div>
    <div class="mb-2 flex flex-wrap gap-3">
      <label
        v-for="s in SERIES"
        :key="s.key"
        class="flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300"
      >
        <input v-model="visible[s.key]" type="checkbox" class="sr-only">
        <span
          class="size-2.5 rounded-full transition"
          :style="{ backgroundColor: visible[s.key] ? s.color : '#cbd5e1' }"
        />
        <span :class="visible[s.key] ? '' : 'line-through opacity-60'">{{ s.label }}</span>
      </label>
    </div>

    <div class="relative">
      <svg
        :viewBox="`0 0 ${W} ${H}`"
        class="h-52 w-full"
        role="img"
        aria-label="Organiser activity trend"
        @mousemove="onMove"
        @mouseleave="hover = null"
      >
        <g>
          <line
            v-for="t in ticks"
            :key="t.value"
            :x1="PAD.left"
            :x2="W - PAD.right"
            :y1="t.y"
            :y2="t.y"
            class="stroke-slate-200 dark:stroke-slate-700"
            stroke-dasharray="3 3"
          />
          <text
            v-for="t in ticks"
            :key="`l${t.value}`"
            :x="PAD.left - 6"
            :y="t.y + 3"
            text-anchor="end"
            class="fill-slate-400 text-[10px]"
          >{{ t.value }}</text>
        </g>
        <path
          v-for="p in paths"
          v-show="visible[p.key]"
          :key="p.key"
          :d="p.d"
          fill="none"
          :stroke="p.color"
          stroke-width="2"
          stroke-linejoin="round"
          stroke-linecap="round"
        />
        <g v-if="hover !== null && hovered">
          <line
            :x1="x(hover)"
            :x2="x(hover)"
            :y1="PAD.top"
            :y2="H - PAD.bottom"
            class="stroke-slate-300 dark:stroke-slate-600"
          />
          <template v-for="s in SERIES" :key="s.key">
            <circle
              v-if="visible[s.key]"
              :cx="x(hover)"
              :cy="y(hovered[s.key])"
              r="3.5"
              :fill="s.color"
            />
          </template>
        </g>
        <text
          v-for="i in labelIndexes"
          :key="`x${i}`"
          :x="x(i)"
          :y="H - 6"
          text-anchor="middle"
          class="fill-slate-400 text-[10px]"
        >{{ points[i]?.date.slice(5) }}</text>
      </svg>

      <div
        v-if="hovered"
        class="pointer-events-none absolute right-2 top-2 rounded-lg border border-slate-200 bg-white/95 px-3 py-2 text-xs shadow-md dark:border-slate-700 dark:bg-slate-900/95"
      >
        <p class="mb-1 font-bold text-slate-900 dark:text-white">
          {{ formatDate(hovered.date) }}
        </p>
        <p v-for="s in SERIES" :key="s.key" class="flex items-center justify-between gap-4 text-slate-600 dark:text-slate-300">
          <span>{{ s.label }}</span>
          <span class="font-semibold tabular-nums">{{ hovered[s.key] }}</span>
        </p>
      </div>
    </div>
  </div>
</template>
