<script setup lang="ts">
/**
 * Region → district → ward drill-down for an event venue.
 * Edits the id fields of the bound venue; names and `city` are derived by the API.
 */
import { computed, onMounted, watch } from 'vue'
import type { DrillLocationRow } from '~/types/location'
import { formatRegionLabel, sortRegionsByPriority } from '~/utils/regionSelect'

interface VenueGeoIds {
  region_id?: number | null
  district_id?: number | null
  ward_id?: number | null
}

const props = defineProps<{
  modelValue: VenueGeoIds
  regionError?: string
}>()

const emit = defineEmits<{
  'update:modelValue': [value: VenueGeoIds]
}>()

const locationStore = useLocationStore()
const notifications = useNotifications()

function toOptions(rows: DrillLocationRow[]) {
  return rows.map(r => ({ label: formatRegionLabel(r.name), value: String(r.id) }))
}

function update(patch: VenueGeoIds) {
  emit('update:modelValue', {
    region_id: props.modelValue.region_id ?? null,
    district_id: props.modelValue.district_id ?? null,
    ward_id: props.modelValue.ward_id ?? null,
    ...patch
  })
}

const regionModel = computed({
  get: () => (props.modelValue.region_id != null ? String(props.modelValue.region_id) : null),
  set: (v: string | null) => {
    const next = v != null ? Number(v) : null
    if (next !== (props.modelValue.region_id ?? null)) {
      update({ region_id: next, district_id: null, ward_id: null })
    }
  }
})

const districtModel = computed({
  get: () => (props.modelValue.district_id != null ? String(props.modelValue.district_id) : null),
  set: (v: string | null) => {
    const next = v != null ? Number(v) : null
    if (next !== (props.modelValue.district_id ?? null)) {
      update({ district_id: next, ward_id: null })
    }
  }
})

const wardModel = computed({
  get: () => (props.modelValue.ward_id != null ? String(props.modelValue.ward_id) : null),
  set: (v: string | null) => {
    update({ ward_id: v != null ? Number(v) : null })
  }
})

onMounted(async () => {
  try {
    await locationStore.fetchRegions(false)
  }
  catch {
    notifications.error({
      title: 'Locations unavailable',
      description: 'Could not load regions. Check your connection and try again.'
    })
  }
})

watch(
  () => props.modelValue.region_id,
  async (id) => {
    if (id == null) {
      locationStore.districts = []
      locationStore.wards = []
      return
    }
    try {
      await locationStore.fetchDistricts(id)
    }
    catch {
      notifications.error({ title: 'Could not load districts' })
    }
  },
  { immediate: true }
)

watch(
  () => props.modelValue.district_id,
  async (id) => {
    if (id == null) {
      locationStore.wards = []
      return
    }
    try {
      await locationStore.fetchWards(id)
    }
    catch {
      notifications.error({ title: 'Could not load wards' })
    }
  },
  { immediate: true }
)

// Priority ordering matches the other region pickers.
const regionOpts = computed(() => toOptions(sortRegionsByPriority(locationStore.regions)))
const districtOpts = computed(() => toOptions(locationStore.districts))
const wardOpts = computed(() => toOptions(locationStore.wards))
</script>

<template>
  <div class="grid gap-6 sm:grid-cols-2">
    <AppSingleSelect
      v-model="regionModel"
      label="Region *"
      :options="regionOpts"
      :disabled="locationStore.loading"
      :searchable="regionOpts.length > 8"
      placeholder="Select region"
      :error="regionError"
    />

    <AppSingleSelect
      v-model="districtModel"
      label="District"
      :options="districtOpts"
      :disabled="modelValue.region_id == null || locationStore.loadingDistricts"
      :searchable="districtOpts.length > 8"
      placeholder="Select district"
    />

    <AppSingleSelect
      v-model="wardModel"
      label="Ward"
      :options="wardOpts"
      :disabled="modelValue.district_id == null || locationStore.loadingWards"
      :searchable="wardOpts.length > 8"
      placeholder="Select ward"
      class="sm:col-span-2"
    />
  </div>
</template>
