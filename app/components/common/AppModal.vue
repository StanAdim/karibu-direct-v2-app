<script setup lang="ts">
interface Props {
  modelValue: boolean
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl' | '4xl' | '5xl'
  align?: 'center' | 'top'
}

const props = withDefaults(defineProps<Props>(), {
  maxWidth: 'xl',
  align: 'center'
})

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  close: []
}>()

/** Skip leave animation when tearing down for route/layout changes (avoids parentNode crashes). */
const instant = ref(false)
/** Keep Teleport mounted until leave finishes (or instantly when `instant`). */
const present = ref(props.modelValue)

const isOpen = computed({
  get: () => props.modelValue,
  set: (value: boolean) => {
    emit('update:modelValue', value)
    if (!value) emit('close')
  }
})

watch(
  () => props.modelValue,
  (open) => {
    if (open) {
      instant.value = false
      present.value = true
    }
    else if (instant.value) {
      present.value = false
    }
  }
)

function closeInstant() {
  if (!props.modelValue && !present.value) return
  instant.value = true
  if (props.modelValue) {
    emit('update:modelValue', false)
    emit('close')
  }
  present.value = false
}

function onAfterLeave() {
  if (!props.modelValue) present.value = false
  instant.value = false
}

const maxWidthClass = computed(() => {
  switch (props.maxWidth) {
    case 'sm':
      return 'max-w-md'
    case 'md':
      return 'max-w-lg'
    case 'lg':
      return 'max-w-2xl'
    case '2xl':
      return 'max-w-3xl'
    case '3xl':
      return 'max-w-4xl'
    case '4xl':
      return 'max-w-5xl'
    case '5xl':
      return 'max-w-7xl'
    case 'xl':
    default:
      return 'max-w-xl md:max-w-2xl lg:max-w-3xl'
  }
})

const alignmentClass = computed(() => {
  return props.align === 'top' ? 'items-start py-10' : 'items-center py-6'
})

const route = useRoute()
watch(
  () => route.fullPath,
  () => {
    closeInstant()
  }
)

onBeforeUnmount(() => {
  closeInstant()
})
</script>

<template>
  <Teleport
    v-if="present"
    to="body"
  >
    <Transition
      :name="instant ? undefined : 'fade'"
      appear
      @after-leave="onAfterLeave"
    >
      <div
        v-if="isOpen"
        class="fixed inset-0 z-50 flex justify-center overflow-y-auto overscroll-contain px-4 sm:px-4 lg:px-6"
      >
        <div
          class="fixed inset-0 bg-black/40 backdrop-blur-sm"
          @click="isOpen = false"
        />

        <div
          :class="[
            'relative z-10 flex min-h-screen w-full',
            alignmentClass
          ]"
          @click.self="isOpen = false"
        >
          <div
            :class="[
              'mx-auto w-full',
              maxWidthClass
            ]"
          >
            <div
              class="relative overflow-hidden rounded-3xl bg-white/95 backdrop-blur-xl shadow-2xl ring-1 ring-black/5 dark:bg-slate-900/95 dark:ring-white/10"
            >
              <button
                type="button"
                class="absolute right-3 top-3 inline-flex h-7 w-7 items-center justify-center rounded-full bg-white/90 text-slate-500 shadow-sm ring-1 ring-slate-200/80 transition hover:bg-slate-50 hover:text-slate-700 dark:bg-slate-800/90 dark:text-slate-300 dark:ring-slate-700 dark:hover:bg-slate-700"
                aria-label="Close"
                @click="isOpen = false"
              >
                <AppLucideIcon
                  name="close"
                  class="text-base"
                />
              </button>

              <div class="p-4 sm:p-5 lg:p-6">
                <slot />
              </div>
            </div>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
