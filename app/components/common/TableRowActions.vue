<script setup lang="ts">
import { onClickOutside } from '@vueuse/core'

export interface TableRowActionItem {
  label: string
  icon?: string
  to?: string
  danger?: boolean
  disabled?: boolean
  onSelect?: () => void
}

const props = withDefaults(
  defineProps<{
    actions: TableRowActionItem[]
    ariaLabel?: string
  }>(),
  {
    ariaLabel: 'Open actions'
  }
)

const open = ref(false)
const triggerRef = ref<HTMLElement | null>(null)
const panelRef = ref<HTMLElement | null>(null)
const panelStyle = ref<Record<string, string>>({})

function updatePosition(): void {
  const el = triggerRef.value
  if (!el) return
  const r = el.getBoundingClientRect()
  const width = 208
  const gap = 4
  let left = r.right - width
  if (left < 8) left = 8
  if (left + width > window.innerWidth - 8) {
    left = Math.max(8, window.innerWidth - width - 8)
  }
  let top = r.bottom + gap
  const estimatedHeight = Math.min(320, 12 + props.actions.length * 40)
  if (top + estimatedHeight > window.innerHeight - 8) {
    top = Math.max(8, r.top - estimatedHeight - gap)
  }
  panelStyle.value = {
    position: 'fixed',
    top: `${top}px`,
    left: `${left}px`,
    width: `${width}px`,
    zIndex: '80'
  }
}

function toggle(): void {
  open.value = !open.value
  if (open.value) {
    void nextTick(updatePosition)
  }
}

function close(): void {
  open.value = false
}

function run(action: TableRowActionItem): void {
  if (action.disabled) return
  close()
  action.onSelect?.()
}

onClickOutside(panelRef, close, { ignore: [triggerRef] })

function onWindowChange(): void {
  if (open.value) updatePosition()
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') close()
}

onMounted(() => {
  window.addEventListener('scroll', onWindowChange, true)
  window.addEventListener('resize', onWindowChange)
  window.addEventListener('keydown', onKeydown)
})

onBeforeUnmount(() => {
  open.value = false
})

onUnmounted(() => {
  window.removeEventListener('scroll', onWindowChange, true)
  window.removeEventListener('resize', onWindowChange)
  window.removeEventListener('keydown', onKeydown)
})

const route = useRoute()
watch(
  () => route.fullPath,
  () => {
    if (open.value) close()
  }
)
</script>

<template>
  <div
    class="relative inline-flex justify-end"
    @click.stop
  >
    <button
      ref="triggerRef"
      type="button"
      class="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
      :aria-expanded="open"
      :aria-haspopup="true"
      :aria-label="ariaLabel"
      @click.stop="toggle"
    >
      <span
        class="text-lg font-bold leading-none tracking-widest"
        aria-hidden="true"
      >…</span>
    </button>

    <Teleport
      v-if="open"
      to="body"
    >
      <div
        ref="panelRef"
        class="max-h-[min(24rem,calc(100vh-16px))] overflow-y-auto rounded-xl border border-slate-200 bg-white py-1 shadow-xl dark:border-slate-700 dark:bg-slate-900"
        role="menu"
        :style="panelStyle"
        @click.stop
      >
        <p
          v-if="actions.length === 0"
          class="px-3 py-2.5 text-sm text-slate-500"
        >
          No actions
        </p>
        <template
          v-for="(action, index) in actions"
          :key="`${action.label}-${index}`"
        >
          <NuxtLink
            v-if="action.to && !action.disabled"
            :to="action.to"
            role="menuitem"
            class="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm font-medium transition hover:bg-slate-50 dark:hover:bg-slate-800"
            :class="action.danger ? 'text-rose-600 dark:text-rose-400' : 'text-slate-700 dark:text-slate-200'"
            @click="close"
          >
            <AppLucideIcon
              v-if="action.icon"
              :name="action.icon"
              class="text-base"
              :class="action.danger ? 'text-rose-600 dark:text-rose-400' : 'text-slate-500'"
            />
            {{ action.label }}
          </NuxtLink>
          <button
            v-else
            type="button"
            role="menuitem"
            class="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm font-medium transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:hover:bg-slate-800"
            :class="action.danger ? 'text-rose-600 dark:text-rose-400' : 'text-slate-700 dark:text-slate-200'"
            :disabled="action.disabled"
            @click="run(action)"
          >
            <AppLucideIcon
              v-if="action.icon"
              :name="action.icon"
              class="text-base"
              :class="action.danger ? 'text-rose-600 dark:text-rose-400' : 'text-slate-500'"
            />
            {{ action.label }}
          </button>
        </template>
      </div>
    </Teleport>
  </div>
</template>
