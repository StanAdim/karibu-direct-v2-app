<script setup lang="ts">
import type { ExportLaunchContext } from '~/types'

/**
 * Contextual "Export" action for listing pages. Hidden when the signed-in user cannot export
 * the dataset, so pages can drop it in without checking permissions themselves.
 */
interface Props {
  context: ExportLaunchContext
  label?: string
  size?: 'sm' | 'md'
  color?: 'primary' | 'neutral'
  disabled?: boolean
}

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<Props>(), {
  label: 'Export',
  size: 'sm',
  color: 'neutral',
  disabled: false
})

const emit = defineEmits<{ created: [job: import('~/types').ExportJob] }>()

const store = useExportStore()
const open = ref(false)

onMounted(() => {
  void store.fetchCatalog()
})

const available = computed(() => {
  const catalog = store.catalog
  if (!catalog?.permissions.create) return false
  return catalog.datasets.some(d => d.key === props.context.dataset)
})

const selectedCount = computed(() => props.context.selectedIds?.length ?? 0)
</script>

<template>
  <template v-if="available">
    <AppButton
      v-bind="$attrs"
      :color="color"
      :size="size"
      icon="file_download"
      :disabled="disabled"
      @click="open = true"
    >
      {{ label }}<template v-if="selectedCount"> ({{ selectedCount }})</template>
    </AppButton>
    <ExportModal v-model="open" :context="context" @created="emit('created', $event)" />
  </template>
</template>
