<script setup lang="ts">
import { getLegalDocument } from '~/utils/legalDocuments'

definePageMeta({
  layout: 'public',
})

const document = getLegalDocument('privacy')
</script>

<template>
  <PublicContentPage
    :title="document.title"
    :eyebrow="document.eyebrow"
    :subtitle="`Last updated ${document.lastUpdatedLabel}`"
  >
    <p class="text-base leading-relaxed text-slate-700 dark:text-slate-200">
      {{ document.summary }}
    </p>
    <LegalDocumentBody :document="document" />
  </PublicContentPage>
</template>
