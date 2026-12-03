<script setup lang="ts">
import type { LegalDocument } from '~/utils/legalDocuments'

defineProps<{
  document: LegalDocument
  compact?: boolean
}>()
</script>

<template>
  <div :class="compact ? 'space-y-6' : 'space-y-8'">
    <section
      v-for="section in document.sections"
      :id="section.id"
      :key="section.id"
      class="scroll-mt-4"
    >
      <h3
        :class="[
          'font-semibold tracking-tight text-slate-900 dark:text-slate-50',
          compact ? 'text-sm' : 'text-base md:text-lg'
        ]"
      >
        {{ section.title }}
      </h3>
      <div class="mt-2 space-y-3">
        <template
          v-for="(block, index) in section.blocks"
          :key="`${section.id}-${index}`"
        >
          <p
            v-if="block.type === 'p'"
            class="text-sm leading-relaxed text-slate-600 dark:text-slate-300"
          >
            {{ block.text }}
          </p>
          <ul
            v-else-if="block.type === 'ul'"
            class="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-slate-600 dark:text-slate-300"
          >
            <li
              v-for="item in block.items"
              :key="item"
            >
              {{ item }}
            </li>
          </ul>
          <p
            v-else
            class="rounded-xl border border-primary-200/70 bg-primary-50/80 px-3 py-2 text-xs leading-relaxed text-primary-900 dark:border-primary-500/20 dark:bg-primary-500/10 dark:text-primary-100"
          >
            {{ block.text }}
          </p>
        </template>
      </div>
    </section>
  </div>
</template>
