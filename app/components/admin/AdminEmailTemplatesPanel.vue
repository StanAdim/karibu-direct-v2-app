<script setup lang="ts">
import type { EmailTemplateSetting, EmailTemplateVariable } from '~/types'

const SUBJECT_MAX = 300
const BODY_MAX = 20000
const PLACEHOLDER_RE = /\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g

const props = defineProps<{
  /** Working copy (may contain unsaved edits). */
  modelValue: EmailTemplateSetting[]
  /** Last saved copy, used to flag modified templates and to revert. */
  saved: EmailTemplateSetting[]
  /** Validation messages keyed by template id. */
  errors?: Record<string, string>
}>()

const emit = defineEmits<{
  'update:modelValue': [value: EmailTemplateSetting[]]
}>()

const adminStore = useAdminStore()
const authStore = useAuthStore()
const notifications = useNotifications()
const { confirm, isOpen, options, handleConfirm, handleCancel } = useConfirmDialog()

const viewModes = ['edit', 'preview'] as const
const openId = ref<string | null>(null)
const mode = ref<'edit' | 'preview'>('edit')
const defaults = ref<EmailTemplateSetting[]>([])
const variables = ref<EmailTemplateVariable[]>([])
const defaultsLoaded = ref(false)

const testTo = ref('')
const testing = ref(false)
const lastTestResult = ref<{ id: string; to: string } | null>(null)

const subjectEl = ref<HTMLInputElement | null>(null)
const bodyEl = ref<HTMLTextAreaElement | null>(null)
const lastFocused = ref<'subject' | 'body'>('body')

onMounted(async () => {
  testTo.value = authStore.user?.email || ''
  const data = await adminStore.fetchEmailTemplateDefaults()
  if (data) {
    defaults.value = data.templates
    variables.value = data.variables
  }
  defaultsLoaded.value = true
})

const variableNames = computed(() => new Set(variables.value.map(v => v.name)))
const sampleMap = computed(() => Object.fromEntries(variables.value.map(v => [v.name, v.sample])))

function savedFor(id: string): EmailTemplateSetting | undefined {
  return props.saved.find(t => t.id === id)
}

function defaultFor(id: string): EmailTemplateSetting | undefined {
  return defaults.value.find(t => t.id === id)
}

function isModified(tpl: EmailTemplateSetting): boolean {
  const base = savedFor(tpl.id)
  return !base || base.subject !== tpl.subject || base.body !== tpl.body
}

function isCustomised(tpl: EmailTemplateSetting): boolean {
  const def = defaultFor(tpl.id)
  return !!def && (def.subject !== tpl.subject || def.body !== tpl.body)
}

function patch(id: string, change: Partial<Pick<EmailTemplateSetting, 'subject' | 'body'>>) {
  emit(
    'update:modelValue',
    props.modelValue.map(t => (t.id === id ? { ...t, ...change } : t))
  )
}

function toggle(id: string) {
  openId.value = openId.value === id ? null : id
  mode.value = 'edit'
}

function usedPlaceholders(tpl: EmailTemplateSetting): string[] {
  const found = new Set<string>()
  for (const text of [tpl.subject, tpl.body]) {
    for (const m of text.matchAll(PLACEHOLDER_RE)) found.add(m[1]!)
  }
  return [...found]
}

function unknownPlaceholders(tpl: EmailTemplateSetting): string[] {
  if (!variables.value.length) return []
  return usedPlaceholders(tpl).filter(name => !variableNames.value.has(name))
}

function fill(text: string): string {
  return text.replace(PLACEHOLDER_RE, (whole, name: string) => sampleMap.value[name] ?? whole)
}

function token(name: string): string {
  return '{{' + name + '}}'
}

function insertVariable(tpl: EmailTemplateSetting, name: string) {
  const inserted = token(name)
  const field = lastFocused.value
  const el = field === 'subject' ? subjectEl.value : bodyEl.value
  const current = tpl[field]
  const start = el?.selectionStart ?? current.length
  const end = el?.selectionEnd ?? current.length
  const next = current.slice(0, start) + inserted + current.slice(end)
  patch(tpl.id, field === 'subject' ? { subject: next } : { body: next })
  nextTick(() => {
    el?.focus()
    const pos = start + inserted.length
    el?.setSelectionRange(pos, pos)
  })
}

function revert(tpl: EmailTemplateSetting) {
  const base = savedFor(tpl.id)
  if (base) patch(tpl.id, { subject: base.subject, body: base.body })
}

async function restoreDefault(tpl: EmailTemplateSetting) {
  const def = defaultFor(tpl.id)
  if (!def) return
  const ok = await confirm({
    title: 'Restore default template',
    message: `Replace the subject and body of “${tpl.title}” with the built-in default? Save settings to apply.`,
    confirmText: 'Restore default',
    variant: 'warning'
  })
  if (!ok) return
  patch(tpl.id, { subject: def.subject, body: def.body })
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

async function sendTest(tpl: EmailTemplateSetting) {
  const to = testTo.value.trim()
  if (!EMAIL_RE.test(to)) {
    notifications.error({ title: 'Enter a valid email', description: 'Provide the address that should receive the test.' })
    return
  }
  if (!tpl.subject.trim()) {
    notifications.error({ title: 'Subject required', description: 'Add a subject before sending a test.' })
    return
  }
  testing.value = true
  lastTestResult.value = null
  try {
    // Sends the current (even unsaved) edits so changes can be previewed before saving.
    await adminStore.sendTestEmail({
      to_email: to,
      template_id: tpl.id,
      title: tpl.title,
      subject: tpl.subject,
      body: tpl.body
    })
    lastTestResult.value = { id: tpl.id, to }
    notifications.success({ title: 'Test email sent', description: `Sent to ${to}. Placeholders use sample data.` })
  }
  catch {
    /* toast from api */
  }
  finally {
    testing.value = false
  }
}

const fieldClass = 'w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none ring-primary-500/30 focus:border-primary-500 focus:ring-2 dark:border-slate-700 dark:bg-slate-800 dark:text-white'
</script>

<template>
  <div>
    <div class="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h2 class="text-lg font-bold text-slate-900 dark:text-white">
          Email templates
        </h2>
        <p class="mt-1 text-sm font-medium text-slate-500 dark:text-slate-400">
          Copy used in transactional messages. Edit, preview with sample data, and send yourself a test before saving.
        </p>
      </div>
    </div>

    <p
      v-if="!modelValue.length"
      class="mt-6 rounded-xl border border-dashed border-slate-200 px-4 py-8 text-center text-sm font-medium text-slate-500 dark:border-slate-700"
    >
      No email templates configured.
    </p>

    <ul class="mt-5 space-y-3">
      <li
        v-for="tpl in modelValue"
        :key="tpl.id"
        :class="[
          'rounded-2xl border transition-colors',
          openId === tpl.id
            ? 'border-primary-200 bg-primary-50/20 dark:border-primary-900/60 dark:bg-primary-950/10'
            : 'border-slate-100 dark:border-slate-800'
        ]"
      >
        <div class="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div class="min-w-0">
            <div class="flex flex-wrap items-center gap-2">
              <p class="font-bold text-slate-900 dark:text-white">
                {{ tpl.title }}
              </p>
              <span
                v-if="isModified(tpl)"
                class="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-800 dark:bg-amber-900/40 dark:text-amber-300"
              >Unsaved</span>
              <span
                v-else-if="isCustomised(tpl)"
                class="rounded-full bg-primary-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-primary-700 dark:bg-primary-900/40 dark:text-primary-300"
              >Customised</span>
              <span
                v-if="errors?.[tpl.id]"
                class="rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-red-700 dark:bg-red-900/40 dark:text-red-300"
              >Needs attention</span>
            </div>
            <p class="mt-0.5 text-sm font-medium text-slate-500">
              {{ tpl.description }}
            </p>
            <p
              v-if="openId !== tpl.id"
              class="mt-1 truncate text-xs font-semibold text-slate-400"
            >
              Subject: {{ tpl.subject || '—' }}
            </p>
          </div>
          <button
            type="button"
            class="shrink-0 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-700 shadow-sm hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            :aria-expanded="openId === tpl.id"
            :aria-controls="`tpl-editor-${tpl.id}`"
            @click="toggle(tpl.id)"
          >
            {{ openId === tpl.id ? 'Close' : 'Customize' }}
          </button>
        </div>

        <div
          v-if="openId === tpl.id"
          :id="`tpl-editor-${tpl.id}`"
          class="space-y-4 border-t border-slate-100 p-4 dark:border-slate-800"
        >
          <div
            class="inline-flex rounded-xl bg-slate-100 p-1 dark:bg-slate-800"
            role="tablist"
            aria-label="Template view"
          >
            <button
              v-for="m in viewModes"
              :key="m"
              type="button"
              role="tab"
              :aria-selected="mode === m"
              :class="[
                'rounded-lg px-4 py-1.5 text-xs font-bold capitalize transition',
                mode === m
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white'
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
              ]"
              @click="mode = m"
            >
              {{ m }}
            </button>
          </div>

          <div
            v-if="mode === 'edit'"
            class="space-y-4"
          >
            <div>
              <div class="flex items-center justify-between">
                <label
                  :for="`tpl-subject-${tpl.id}`"
                  class="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400"
                >Subject</label>
                <span
                  :class="['text-[11px] font-semibold', tpl.subject.length > SUBJECT_MAX ? 'text-red-600' : 'text-slate-400']"
                >{{ tpl.subject.length }}/{{ SUBJECT_MAX }}</span>
              </div>
              <input
                :id="`tpl-subject-${tpl.id}`"
                ref="subjectEl"
                :value="tpl.subject"
                type="text"
                :maxlength="SUBJECT_MAX"
                :class="[fieldClass, 'mt-1.5 font-semibold', errors?.[tpl.id] ? 'border-red-400' : '']"
                placeholder="Subject"
                :aria-invalid="!!errors?.[tpl.id]"
                @focus="lastFocused = 'subject'"
                @input="patch(tpl.id, { subject: ($event.target as HTMLInputElement).value })"
              >
              <p
                v-if="errors?.[tpl.id]"
                class="mt-1 text-xs font-semibold text-red-600"
                role="alert"
              >
                {{ errors?.[tpl.id] }}
              </p>
            </div>

            <div>
              <div class="flex items-center justify-between">
                <label
                  :for="`tpl-body-${tpl.id}`"
                  class="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400"
                >Body</label>
                <span
                  :class="['text-[11px] font-semibold', tpl.body.length > BODY_MAX ? 'text-red-600' : 'text-slate-400']"
                >{{ tpl.body.length }}/{{ BODY_MAX }}</span>
              </div>
              <textarea
                :id="`tpl-body-${tpl.id}`"
                ref="bodyEl"
                :value="tpl.body"
                rows="8"
                :maxlength="BODY_MAX"
                :class="[fieldClass, 'mt-1.5 leading-relaxed']"
                placeholder="Body. Leave a blank line between paragraphs."
                @focus="lastFocused = 'body'"
                @input="patch(tpl.id, { body: ($event.target as HTMLTextAreaElement).value })"
              />
            </div>

            <div v-if="variables.length">
              <p class="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Insert placeholder
                <span class="font-medium normal-case tracking-normal text-slate-400">(into the {{ lastFocused }})</span>
              </p>
              <div class="mt-2 flex flex-wrap gap-1.5">
                <button
                  v-for="v in variables"
                  :key="v.name"
                  type="button"
                  :title="`Sample: ${v.sample}`"
                  class="rounded-lg border border-slate-200 bg-white px-2 py-1 font-mono text-xs font-semibold text-slate-700 hover:border-primary-300 hover:bg-primary-50 hover:text-primary-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-primary-700"
                  @click="insertVariable(tpl, v.name)"
                >
                  {{ token(v.name) }}
                </button>
              </div>
            </div>

            <p
              v-if="unknownPlaceholders(tpl).length"
              class="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300"
              role="status"
            >
              <AppLucideIcon name="i-lucide-alert-triangle" class="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                Unknown placeholder{{ unknownPlaceholders(tpl).length > 1 ? 's' : '' }}:
                {{ unknownPlaceholders(tpl).map(token).join(', ') }}.
                They will be sent as written.
              </span>
            </p>
          </div>

          <div
            v-else
            class="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900"
          >
            <div class="border-b border-slate-100 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-800/50">
              <p class="text-[11px] font-bold uppercase tracking-wide text-slate-400">
                Subject
              </p>
              <p class="mt-0.5 text-sm font-bold text-slate-900 dark:text-white">
                {{ fill(tpl.subject) || '—' }}
              </p>
            </div>
            <div class="space-y-3 px-4 py-4 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              <p
                v-for="(para, i) in fill(tpl.body).split(/\n{2,}/).filter(p => p.trim())"
                :key="i"
                class="whitespace-pre-line"
              >
                {{ para }}
              </p>
              <p
                v-if="!tpl.body.trim()"
                class="italic text-slate-400"
              >
                (empty body)
              </p>
            </div>
            <p class="border-t border-slate-100 bg-slate-50 px-4 py-2 text-[11px] font-semibold text-slate-400 dark:border-slate-800 dark:bg-slate-800/50">
              Preview uses sample data. Real emails are wrapped in the branded layout.
            </p>
          </div>

          <div class="flex flex-col gap-2 rounded-xl border border-slate-100 bg-slate-50/60 p-3 dark:border-slate-800 dark:bg-slate-800/30 sm:flex-row sm:items-center">
            <input
              v-model="testTo"
              type="email"
              autocomplete="email"
              placeholder="Send a test to (email address)"
              :class="[fieldClass, 'min-w-0 flex-1 font-semibold']"
              :aria-label="`Test recipient for ${tpl.title}`"
              @keydown.enter.prevent="sendTest(tpl)"
            >
            <button
              type="button"
              class="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-primary-200 bg-primary-50 px-4 py-2 text-sm font-bold text-primary-700 hover:bg-primary-100 disabled:opacity-50 dark:border-primary-900 dark:bg-primary-950/30 dark:text-primary-300"
              :disabled="testing"
              @click="sendTest(tpl)"
            >
              <AppLucideIcon
                :name="testing ? 'i-lucide-loader-2' : 'i-lucide-send'"
                :class="['h-4 w-4', testing ? 'animate-spin' : '']"
              />
              {{ testing ? 'Sending…' : 'Send test email' }}
            </button>
          </div>
          <p
            v-if="lastTestResult && lastTestResult.id === tpl.id"
            class="text-xs font-semibold text-emerald-700 dark:text-emerald-400"
            role="status"
          >
            Test sent to {{ lastTestResult.to }}. Check the inbox (and spam folder).
          </p>

          <div class="flex flex-wrap items-center justify-between gap-3">
            <p class="text-xs font-medium text-slate-500">
              Tests send the current text, including unsaved edits. Save settings to make changes live.
            </p>
            <div class="flex items-center gap-3">
              <button
                type="button"
                class="text-sm font-bold text-slate-600 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-40 dark:text-slate-400 dark:hover:text-white"
                :disabled="!isModified(tpl)"
                @click="revert(tpl)"
              >
                Revert changes
              </button>
              <button
                type="button"
                class="text-sm font-bold text-slate-600 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-40 dark:text-slate-400 dark:hover:text-white"
                :disabled="!defaultFor(tpl.id) || !isCustomised(tpl)"
                @click="restoreDefault(tpl)"
              >
                Restore default
              </button>
            </div>
          </div>
        </div>
      </li>
    </ul>

    <ConfirmModal
      :open="isOpen"
      :title="options?.title || ''"
      :message="options?.message || ''"
      :confirm-text="options?.confirmText"
      :variant="options?.variant"
      @update:open="handleCancel"
      @confirm="handleConfirm"
      @cancel="handleCancel"
    />
  </div>
</template>
