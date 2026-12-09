<script setup lang="ts">
import type { BadgeContent, BadgeField, BadgeTemplate } from '~/types'
import { resolveApiUploadUrl } from '~/utils/mediaUrl'
import QRCode from 'qrcode'

const props = withDefaults(defineProps<{
  template: Pick<BadgeTemplate, 'width_mm' | 'height_mm' | 'background_color' | 'accent_color' | 'text_color' | 'font_family' | 'logo_url' | 'background_url' | 'fields'>
  content: BadgeContent
  editable?: boolean
  maxWidth?: number
}>(), {
  editable: false,
  maxWidth: 360
})

const emit = defineEmits<{
  move: [key: string, x: number, y: number]
}>()

const config = useRuntimeConfig()
const qrUrl = ref('')

const scale = computed(() => props.maxWidth / Math.max(props.template.width_mm, 1))
const widthPx = computed(() => props.template.width_mm * scale.value)
const heightPx = computed(() => props.template.height_mm * scale.value)

function media(url: string | null | undefined): string | undefined {
  return resolveApiUploadUrl(url, String(config.public.apiBase))
}

const background = computed(() => media(props.template.background_url))
const values = computed(() => props.content as unknown as Record<string, string | null>)

watch(() => props.content.qr_payload, async (payload) => {
  qrUrl.value = payload ? await QRCode.toDataURL(payload, { margin: 0, width: 280 }) : ''
}, { immediate: true })

function fieldStyle(field: BadgeField) {
  return {
    left: `${field.x}%`,
    top: `${field.y}%`,
    width: `${field.w}%`,
    height: `${field.h}%`,
    textAlign: field.align as 'left' | 'center' | 'right',
    fontWeight: field.weight === 'bold' ? '700' : '500',
    color: props.template.text_color,
    fontFamily: props.template.font_family || 'inherit'
  }
}

function onPointerDown(event: PointerEvent, field: BadgeField) {
  if (!props.editable) return
  const card = (event.currentTarget as HTMLElement).parentElement
  if (!card) return
  const rect = card.getBoundingClientRect()
  const move = (ev: PointerEvent) => {
    const x = Math.min(100 - field.w, Math.max(0, ((ev.clientX - rect.left) / rect.width) * 100 - field.w / 2))
    const y = Math.min(100 - field.h, Math.max(0, ((ev.clientY - rect.top) / rect.height) * 100 - field.h / 2))
    emit('move', field.key, Math.round(x * 10) / 10, Math.round(y * 10) / 10)
  }
  const up = () => {
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', up)
  }
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', up)
}
</script>

<template>
  <div
    class="relative overflow-hidden rounded-2xl border border-slate-200 shadow-sm"
    :style="{
      width: `${widthPx}px`,
      height: `${heightPx}px`,
      backgroundColor: template.background_color,
      backgroundImage: background ? `url(${background})` : undefined,
      backgroundSize: 'cover',
      backgroundPosition: 'center'
    }"
  >
    <div class="absolute inset-x-0 top-0 h-2" :style="{ backgroundColor: template.accent_color }" />
    <template v-for="field in template.fields" :key="field.key">
      <div
        v-if="field.visible"
        class="absolute flex items-center overflow-hidden px-0.5 text-[11px] leading-tight"
        :class="editable ? 'cursor-grab rounded ring-1 ring-transparent hover:ring-primary-400' : ''"
        :style="fieldStyle(field)"
        @pointerdown="onPointerDown($event, field)"
      >
        <img
          v-if="field.key === 'qr' && qrUrl"
          :src="qrUrl"
          alt="Badge QR code"
          class="mx-auto h-full w-auto object-contain"
        >
        <img
          v-else-if="field.key === 'logo' && media(template.logo_url)"
          :src="media(template.logo_url)"
          alt=""
          class="h-full w-full object-contain"
        >
        <img
          v-else-if="field.key === 'event_logo' && media(content.event_logo)"
          :src="media(content.event_logo)"
          alt=""
          class="h-full w-full object-contain"
        >
        <span v-else-if="field.key !== 'qr' && field.key !== 'logo' && field.key !== 'event_logo'" class="w-full truncate">
          {{ values[field.key] || field.label }}
        </span>
      </div>
    </template>
  </div>
</template>
