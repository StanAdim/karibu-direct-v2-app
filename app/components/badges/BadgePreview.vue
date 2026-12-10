<script setup lang="ts">
import type { BadgeContent, BadgeTemplate } from '~/types'
import { resolveApiUploadUrl } from '~/utils/mediaUrl'
import QRCode from 'qrcode'

const props = withDefaults(defineProps<{
  template: Pick<BadgeTemplate, 'width_mm' | 'height_mm' | 'background_color' | 'accent_color' | 'text_color' | 'font_family' | 'logo_url' | 'background_url' | 'fields'>
  content: BadgeContent
  maxWidth?: number
}>(), {
  maxWidth: 320
})

const config = useRuntimeConfig()
const qrUrl = ref('')
const accent = computed(() => props.template.accent_color || '#6E35D9')
const widthPx = computed(() => props.maxWidth)
const heightPx = computed(() => Math.round(props.maxWidth * (140 / 90)))
const mark = computed(() => resolveApiUploadUrl(props.template.logo_url || props.content.event_logo, String(config.public.apiBase)))
const initial = computed(() => (props.content.event_name || 'K').trim().charAt(0).toUpperCase())
const role = computed(() => (props.content.category || props.content.ticket_type || 'Participant').toUpperCase())
const venueLines = computed(() => (props.content.venue || props.content.country || '').split('\n').map(line => line.trim()).filter(Boolean))

watch(() => props.content.qr_payload, async (payload) => {
  qrUrl.value = payload ? await QRCode.toDataURL(payload, { margin: 0, width: 280 }) : ''
}, { immediate: true })
</script>

<template>
  <div
    class="relative overflow-hidden bg-white text-slate-900 shadow-md"
    :style="{ width: `${widthPx}px`, height: `${heightPx}px`, borderRadius: `${widthPx * 0.06}px` }"
  >
    <div
      class="absolute right-0 top-0 h-[16%] w-[32%]"
      :style="{ backgroundColor: accent, clipPath: 'polygon(100% 0, 0 0, 100% 100%)' }"
    />
    <div
      class="absolute bottom-0 left-0 h-[16%] w-[34%]"
      :style="{ backgroundColor: accent, clipPath: 'polygon(0 100%, 0 0, 100% 100%)' }"
    />

    <div class="absolute inset-x-0 top-[3.2%] flex justify-center">
      <div class="h-[3.2%] min-h-[10px] w-[18%] rounded-full border-2 border-slate-200 bg-white" />
    </div>

    <div class="absolute inset-x-[10%] top-[9%] flex flex-col items-center text-center">
      <img v-if="mark" :src="mark" alt="" class="h-9 w-9 object-contain">
      <div
        v-else
        class="flex h-9 w-9 items-center justify-center rounded-full text-sm font-bold text-white"
        :style="{ backgroundColor: accent }"
      >
        {{ initial }}
      </div>
      <p class="mt-2 max-w-full truncate text-[11px] font-extrabold uppercase tracking-wide">
        {{ content.event_name }}
      </p>
      <div class="relative mt-3 h-px w-3/5" :style="{ backgroundColor: accent }">
        <span class="absolute left-1/2 top-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full" :style="{ backgroundColor: accent }" />
      </div>
    </div>

    <div class="absolute inset-x-[8%] top-[36%] text-center">
      <p class="truncate text-xl font-black uppercase leading-tight tracking-tight">
        {{ content.full_name }}
      </p>
      <p class="mt-2 text-[11px] font-bold uppercase tracking-[0.22em]" :style="{ color: accent }">
        {{ role }}
      </p>
      <p v-if="content.title" class="mt-2 truncate text-[12px] text-slate-600">
        {{ content.title }}
      </p>
      <p v-if="content.organisation" class="truncate text-[12px] text-slate-600">
        {{ content.organisation }}
      </p>
    </div>

    <div class="absolute inset-x-[10%] top-[62%] h-px bg-slate-200" />

    <div class="absolute bottom-[12%] left-[8%] right-[8%] flex items-end justify-between gap-3">
      <div class="min-w-0 space-y-2 text-[10px] font-medium uppercase leading-tight text-slate-600">
        <p v-if="content.event_dates" class="flex items-start gap-1.5">
          <span class="mt-0.5 h-1.5 w-1.5 shrink-0 rounded-full" :style="{ backgroundColor: accent }" />
          <span>{{ content.event_dates }}</span>
        </p>
        <p v-if="venueLines.length" class="flex items-start gap-1.5">
          <span class="mt-0.5 h-1.5 w-1.5 shrink-0 rounded-full" :style="{ backgroundColor: accent }" />
          <span>
            <span v-for="line in venueLines" :key="line" class="block">{{ line }}</span>
          </span>
        </p>
      </div>
      <img v-if="qrUrl" :src="qrUrl" alt="Badge QR code" class="h-[72px] w-[72px] shrink-0 bg-white">
    </div>

    <p
      class="absolute inset-x-[12%] bottom-[4.5%] truncate text-center text-[9px] font-bold uppercase tracking-[0.18em]"
      :style="{ color: accent }"
    >
      {{ role }}
    </p>
  </div>
</template>
