<script setup lang="ts">
import AppModal from '~/components/common/AppModal.vue'
import AppButton from '~/components/ui/AppButton.vue'
import type { Event } from '~/types'
import { cropImageFileToAspect } from '~/utils/cropImage'
import { normalizeFetchError } from '~/utils/normalizeFetchError'
import {
  EVENT_LISTING_BANNER_ASPECT,
  EVENT_WIDE_BANNER_ASPECT,
  getEventListingImageUrl,
  getEventWideBannerUrl
} from '~/utils/eventImage'

const props = defineProps<{
  modelValue: boolean
  event: Event
}>()

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  updated: [event: Event]
}>()

const eventsStore = useEventsStore()
const notifications = useNotifications()
const config = useRuntimeConfig()

const isOpen = computed({
  get: () => props.modelValue,
  set: (value: boolean) => emit('update:modelValue', value)
})

const wideInputRef = ref<HTMLInputElement | null>(null)
const listingInputRef = ref<HTMLInputElement | null>(null)
const uploadingWide = ref(false)
const uploadingListing = ref(false)

const widePreview = computed(() =>
  getEventWideBannerUrl(props.event, String(config.public.apiBase ?? ''))
)
const listingPreview = computed(() =>
  getEventListingImageUrl(props.event, String(config.public.apiBase ?? ''))
)

async function onFilePicked(
  kind: 'wide' | 'listing',
  nativeEvent: globalThis.Event
) {
  const input = nativeEvent.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file)
    return

  const isWide = kind === 'wide'
  const uploading = isWide ? uploadingWide : uploadingListing
  uploading.value = true
  try {
    const cropped = await cropImageFileToAspect(
      file,
      isWide ? EVENT_WIDE_BANNER_ASPECT : EVENT_LISTING_BANNER_ASPECT,
      { maxWidth: isWide ? 1920 : 1080 }
    )
    const updated = isWide
      ? await eventsStore.uploadEventCover(props.event.id, cropped)
      : await eventsStore.uploadEventListingImage(props.event.id, cropped)
    emit('updated', updated)
    notifications.success(isWide ? 'Wide banner updated' : 'Listing tile updated')
  }
  catch (error: unknown) {
    const detail = normalizeFetchError(error).message
    notifications.error({
      title: isWide ? 'Could not update the wide banner' : 'Could not update the listing image',
      description: detail
    })
  }
  finally {
    uploading.value = false
  }
}
</script>

<template>
  <AppModal
    v-model="isOpen"
    max-width="2xl"
  >
    <div class="space-y-5 pr-8">
      <div>
        <h2 class="text-lg font-bold text-slate-900 dark:text-white">
          Event banners
        </h2>
        <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Upload two images with fixed aspect ratios. Files are cropped to fit before saving.
        </p>
      </div>

      <input
        ref="wideInputRef"
        type="file"
        accept="image/jpeg,image/png,image/webp"
        class="sr-only"
        @change="onFilePicked('wide', $event)"
      >
      <input
        ref="listingInputRef"
        type="file"
        accept="image/jpeg,image/png,image/webp"
        class="sr-only"
        @change="onFilePicked('listing', $event)"
      >

      <div class="grid gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(10rem,14rem)] lg:items-start">
        <section class="space-y-2">
          <div class="flex items-center justify-between gap-2">
            <div>
              <h3 class="text-sm font-semibold text-slate-900 dark:text-white">
                Wide banner
              </h3>
              <p class="text-xs text-slate-500 dark:text-slate-400">
                21:9 · event page and overview header
              </p>
            </div>
            <AppButton
              size="sm"
              color="neutral"
              icon="photo_camera"
              :disabled="uploadingWide"
              @click="wideInputRef?.click()"
            >
              {{ uploadingWide ? 'Uploading…' : 'Upload' }}
            </AppButton>
          </div>
          <button
            type="button"
            class="relative block w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-100 aspect-[21/9] dark:border-slate-700 dark:bg-slate-800"
            :disabled="uploadingWide"
            @click="wideInputRef?.click()"
          >
            <img
              :src="widePreview"
              :alt="`${event.title} wide banner`"
              class="absolute inset-0 h-full w-full object-cover"
            >
            <div
              v-if="uploadingWide"
              class="absolute inset-0 flex items-center justify-center bg-black/40"
            >
              <AppLucideIcon
                name="progress_activity"
                class="animate-spin text-2xl text-white"
              />
            </div>
          </button>
        </section>

        <section class="space-y-2">
          <div class="flex items-center justify-between gap-2">
            <div>
              <h3 class="text-sm font-semibold text-slate-900 dark:text-white">
                Listing tile
              </h3>
              <p class="text-xs text-slate-500 dark:text-slate-400">
                1:1 · event cards and lists
              </p>
            </div>
            <AppButton
              size="sm"
              color="neutral"
              icon="photo_camera"
              :disabled="uploadingListing"
              @click="listingInputRef?.click()"
            >
              {{ uploadingListing ? 'Uploading…' : 'Upload' }}
            </AppButton>
          </div>
          <button
            type="button"
            class="relative mx-auto block w-full max-w-[14rem] overflow-hidden rounded-xl border border-slate-200 bg-slate-100 aspect-square dark:border-slate-700 dark:bg-slate-800"
            :disabled="uploadingListing"
            @click="listingInputRef?.click()"
          >
            <img
              :src="listingPreview"
              :alt="`${event.title} listing tile`"
              class="absolute inset-0 h-full w-full object-cover"
            >
            <div
              v-if="uploadingListing"
              class="absolute inset-0 flex items-center justify-center bg-black/40"
            >
              <AppLucideIcon
                name="progress_activity"
                class="animate-spin text-2xl text-white"
              />
            </div>
          </button>
        </section>
      </div>

      <div class="flex justify-end border-t border-slate-200 pt-4 dark:border-slate-700">
        <AppButton
          color="neutral"
          size="sm"
          @click="isOpen = false"
        >
          Done
        </AppButton>
      </div>
    </div>
  </AppModal>
</template>
