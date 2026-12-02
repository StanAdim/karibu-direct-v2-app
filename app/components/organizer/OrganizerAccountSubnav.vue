<script setup lang="ts">
import ProfileSubnav from '~/components/profile/ProfileSubnav.vue'
</script>

<template>
  <ProfileSubnav
    leading-to="/organizer/organization"
    leading-label="My Organization"
    leading-icon="i-lucide-building"
    profile-to="/organizer/profile"
    preferences-to="/organizer/profile/setting"
    activity-to="/organizer/profile/activity"
  />
</template>
