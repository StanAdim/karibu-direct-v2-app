<script setup lang="ts">
defineProps<{
  organizationId: string
  organizationName: string
}>()

const emit = defineEmits<{ changed: [] }>()
</script>

<template>
  <div class="space-y-4">
    <PlatformOrganiserNotesPanel :organization-id="organizationId" @changed="emit('changed')" />
    <PlatformOrganiserCommunicationsPanel
      :organization-id="organizationId"
      :organization-name="organizationName"
      @changed="emit('changed')"
    />
    <PlatformOrganiserSupportAccessPanel :organization-id="organizationId" @changed="emit('changed')" />
  </div>
</template>
