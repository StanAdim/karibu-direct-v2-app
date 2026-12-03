<script setup lang="ts">
import AppModal from '~/components/common/AppModal.vue'
import AppButton from '~/components/ui/AppButton.vue'
import type { LegalDocumentKind } from '~/utils/legalDocuments'
import { getLegalDocument } from '~/utils/legalDocuments'

const props = withDefaults(defineProps<{
  modelValue: boolean
  kind: LegalDocumentKind
  showAgree?: boolean
  agreeLabel?: string
}>(), {
  showAgree: false,
  agreeLabel: 'I understand'
})

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  acknowledge: [kind: LegalDocumentKind]
}>()

const isOpen = computed({
  get: () => props.modelValue,
  set: (value: boolean) => emit('update:modelValue', value)
})

const document = computed(() => getLegalDocument(props.kind))
const bodyRef = ref<HTMLElement | null>(null)
const activeSectionId = ref(document.value.sections[0]?.id ?? '')

watch(
  () => [props.modelValue, props.kind] as const,
  ([open]) => {
    if (open) {
      activeSectionId.value = document.value.sections[0]?.id ?? ''
      nextTick(() => {
        if (bodyRef.value) bodyRef.value.scrollTop = 0
      })
    }
  }
)

function scrollToSection(id: string) {
  activeSectionId.value = id
  const root = bodyRef.value
  const target = root?.querySelector<HTMLElement>(`#${CSS.escape(id)}`)
  if (root && target) {
    root.scrollTo({ top: target.offsetTop - 8, behavior: 'smooth' })
  }
}

function close() {
  isOpen.value = false
}

function acknowledge() {
  emit('acknowledge', props.kind)
  close()
}
</script>

<template>
  <AppModal
    v-model="isOpen"
    max-width="3xl"
    align="top"
  >
    <div class="-mx-4 -mb-4 -mt-4 flex max-h-[min(86vh,880px)] flex-col sm:-mx-5 sm:-mb-5 sm:-mt-5 lg:-mx-6 lg:-mb-6 lg:-mt-6">
      <header class="shrink-0 border-b border-slate-200/80 px-5 pb-4 pr-14 pt-5 dark:border-slate-800 sm:px-6 sm:pt-6">
        <div class="flex items-start gap-3">
          <div class="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-primary-50 text-primary-600 shadow-sm dark:bg-primary-500/15 dark:text-primary-300">
            <AppLucideIcon
              :name="document.icon"
              class="text-xl"
            />
          </div>
          <div class="min-w-0">
            <p class="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary-600 dark:text-primary-400">
              {{ document.eyebrow }}
            </p>
            <h2 class="mt-1 text-xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-2xl">
              {{ document.title }}
            </h2>
            <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Last updated {{ document.lastUpdatedLabel }}
            </p>
          </div>
        </div>
        <p class="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          {{ document.summary }}
        </p>
      </header>

      <div class="flex min-h-0 flex-1 flex-col lg:flex-row">
        <nav
          class="hidden shrink-0 border-b border-slate-200/80 px-4 py-3 dark:border-slate-800 lg:block lg:w-56 lg:overflow-y-auto lg:border-b-0 lg:border-r lg:px-4 lg:py-4"
          aria-label="Document sections"
        >
          <p class="mb-2 px-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Contents
          </p>
          <ul class="space-y-0.5">
            <li
              v-for="section in document.sections"
              :key="section.id"
            >
              <button
                type="button"
                :class="[
                  'w-full rounded-lg px-2 py-1.5 text-left text-xs leading-snug transition-colors',
                  activeSectionId === section.id
                    ? 'bg-primary-50 font-semibold text-primary-700 dark:bg-primary-500/15 dark:text-primary-200'
                    : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800/80 dark:hover:text-slate-200'
                ]"
                @click="scrollToSection(section.id)"
              >
                {{ section.title }}
              </button>
            </li>
          </ul>
        </nav>

        <div
          ref="bodyRef"
          class="min-h-0 flex-1 overflow-y-auto px-5 py-4 sm:px-6"
        >
          <LegalDocumentBody
            :document="document"
            compact
          />
        </div>
      </div>

      <footer class="flex shrink-0 flex-col gap-3 border-t border-slate-200/80 bg-slate-50/90 px-5 py-4 dark:border-slate-800 dark:bg-slate-900/80 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <NuxtLink
          :to="document.pagePath"
          class="text-xs font-medium text-slate-500 underline-offset-2 hover:text-primary-600 hover:underline dark:text-slate-400 dark:hover:text-primary-400"
          @click="close"
        >
          Open full page
        </NuxtLink>
        <div class="flex flex-col-reverse gap-2 sm:flex-row sm:items-center">
          <AppButton
            color="neutral"
            size="sm"
            @click="close"
          >
            Close
          </AppButton>
          <AppButton
            v-if="showAgree"
            size="sm"
            @click="acknowledge"
          >
            {{ agreeLabel }}
          </AppButton>
        </div>
      </footer>
    </div>
  </AppModal>
</template>
