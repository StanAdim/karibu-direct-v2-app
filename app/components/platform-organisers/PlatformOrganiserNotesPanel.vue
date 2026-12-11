<script setup lang="ts">
import type { OrganiserNote } from '~/types/platformOrganiser'
import { NOTE_KIND_LABELS, PRIORITY_BADGE, formatDate } from '~/utils/platformOrganiser'

const props = defineProps<{ organizationId: string }>()
const emit = defineEmits<{ changed: [] }>()

const store = usePlatformOrganisersStore()
const notifications = useNotifications()

const notes = ref<OrganiserNote[]>([])
const openIssues = ref(0)
const loading = ref(true)
const error = ref<string | null>(null)
const filter = ref<'all' | 'issues' | 'open'>('all')

const composing = ref(false)
const saving = ref(false)
const form = ref({ kind: 'note', subject: '', body: '', priority: 'normal', pinned: false })
const formErrors = ref<{ subject?: string, body?: string }>({})

const resolving = ref<OrganiserNote | null>(null)
const resolution = ref('')
const busyNote = ref<string | null>(null)

async function load(): Promise<void> {
  loading.value = true
  error.value = null
  try {
    const result = await store.fetchNotes(props.organizationId, {
      kind: filter.value === 'issues' ? 'support_issue' : undefined,
      status: filter.value === 'open' ? 'open' : undefined,
      size: 50
    })
    notes.value = result.data
    openIssues.value = result.meta?.open_issues ?? 0
  }
  catch {
    error.value = 'Could not load notes.'
  }
  finally {
    loading.value = false
  }
}

watch(filter, load)
onMounted(load)

function startCompose(): void {
  form.value = { kind: 'note', subject: '', body: '', priority: 'normal', pinned: false }
  formErrors.value = {}
  composing.value = true
}

async function save(): Promise<void> {
  const errs: typeof formErrors.value = {}
  if (form.value.subject.trim().length < 2) errs.subject = 'Enter a subject.'
  if (form.value.body.trim().length < 2) errs.body = 'Enter the note details.'
  formErrors.value = errs
  if (Object.keys(errs).length) return
  saving.value = true
  try {
    await store.createNote(props.organizationId, {
      ...form.value,
      subject: form.value.subject.trim(),
      body: form.value.body.trim()
    })
    composing.value = false
    notifications.success('Note added')
    await load()
    emit('changed')
  }
  catch {
    // Toast by useApi.
  }
  finally {
    saving.value = false
  }
}

async function patch(note: OrganiserNote, body: Record<string, unknown>): Promise<void> {
  busyNote.value = note.id
  try {
    await store.updateNote(props.organizationId, note.id, body)
    await load()
    emit('changed')
  }
  catch {
    // Toast by useApi.
  }
  finally {
    busyNote.value = null
  }
}

async function confirmResolve(): Promise<void> {
  if (!resolving.value) return
  await patch(resolving.value, { status: 'resolved', resolution: resolution.value.trim() || null })
  resolving.value = null
  resolution.value = ''
}

function startResolve(note: OrganiserNote): void {
  resolving.value = note
  resolution.value = ''
}
</script>

<template>
  <PlatformOrganiserPanel
    title="Internal notes & support history"
    description="Visible to platform staff only. Open issues also lower the account health score."
  >
    <template #actions>
      <div class="inline-flex overflow-hidden rounded-lg border border-slate-200 text-xs dark:border-slate-700">
        <button
          v-for="f in ([['all', 'All'], ['issues', 'Issues'], ['open', 'Open']] as const)"
          :key="f[0]"
          type="button"
          class="px-2.5 py-1 font-semibold"
          :class="filter === f[0] ? 'bg-primary-500 text-white' : 'text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800'"
          @click="filter = f[0]"
        >
          {{ f[1] }}
        </button>
      </div>
      <AppButton size="sm" icon="i-lucide-plus" @click="startCompose">
        Add note
      </AppButton>
    </template>

    <p v-if="openIssues" class="mb-3 rounded-lg bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 dark:bg-amber-900/10 dark:text-amber-200">
      {{ openIssues }} open support {{ openIssues === 1 ? 'issue' : 'issues' }}
    </p>

    <PlatformOrganiserSkeleton v-if="loading && !notes.length" :rows="3" />
    <div v-else-if="error" class="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-900/10 dark:text-red-300">
      {{ error }}
      <AppButton size="sm" color="neutral" @click="load">
        Retry
      </AppButton>
    </div>
    <EmptyState
      v-else-if="!notes.length"
      icon="i-lucide-scroll-text"
      title="No notes yet"
      description="Record calls, support issues and context for the next administrator."
    />
    <ul v-else class="space-y-3" :class="loading ? 'opacity-60' : ''">
      <li
        v-for="n in notes"
        :key="n.id"
        class="rounded-xl border p-3"
        :class="n.pinned ? 'border-primary-200 bg-primary-50/40 dark:border-primary-900/50 dark:bg-primary-900/10' : 'border-slate-200 dark:border-slate-700'"
      >
        <div class="flex flex-wrap items-start justify-between gap-2">
          <div class="min-w-0">
            <p class="flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <AppLucideIcon v-if="n.pinned" name="i-lucide-star" class="size-3.5 text-primary-500" />
              {{ n.subject }}
              <span class="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-slate-600 dark:bg-slate-800 dark:text-slate-300">{{ NOTE_KIND_LABELS[n.kind] ?? n.kind }}</span>
              <span class="rounded px-1.5 py-0.5 text-[10px] font-bold uppercase" :class="PRIORITY_BADGE[n.priority]">{{ n.priority }}</span>
              <span
                v-if="n.kind === 'support_issue'"
                class="rounded px-1.5 py-0.5 text-[10px] font-bold uppercase"
                :class="n.status === 'resolved' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'"
              >{{ n.status }}</span>
            </p>
            <p class="text-xs text-slate-500 dark:text-slate-400">
              {{ n.author ?? 'Unknown' }} · {{ formatDate(n.created_at, true) }}
            </p>
          </div>
          <div class="flex gap-1">
            <AppButton size="sm" color="neutral" :loading="busyNote === n.id" @click="patch(n, { pinned: !n.pinned })">
              {{ n.pinned ? 'Unpin' : 'Pin' }}
            </AppButton>
            <AppButton v-if="n.kind === 'support_issue' && n.status === 'open'" size="sm" color="success" @click="startResolve(n)">
              Resolve
            </AppButton>
            <AppButton v-else-if="n.kind === 'support_issue'" size="sm" color="neutral" :loading="busyNote === n.id" @click="patch(n, { status: 'open' })">
              Reopen
            </AppButton>
          </div>
        </div>
        <p class="mt-2 whitespace-pre-line text-sm text-slate-700 dark:text-slate-200">
          {{ n.body }}
        </p>
        <p v-if="n.resolution" class="mt-2 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs text-emerald-800 dark:bg-emerald-900/10 dark:text-emerald-200">
          Resolved by {{ n.resolved_by ?? 'staff' }}: {{ n.resolution }}
        </p>
      </li>
    </ul>

    <AppModal v-model="composing" max-width="lg">
      <form class="space-y-3" novalidate @submit.prevent="save">
        <h2 class="pr-8 text-lg font-bold text-slate-900 dark:text-white">
          Add a note
        </h2>
        <div class="grid gap-3 sm:grid-cols-2">
          <div class="flex flex-col gap-1.5">
            <label class="ml-1 text-sm font-semibold text-slate-700 dark:text-slate-300">Type</label>
            <select v-model="form.kind" class="min-h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100">
              <option v-for="(label, key) in NOTE_KIND_LABELS" :key="key" :value="key">
                {{ label }}
              </option>
            </select>
          </div>
          <div class="flex flex-col gap-1.5">
            <label class="ml-1 text-sm font-semibold text-slate-700 dark:text-slate-300">Priority</label>
            <select v-model="form.priority" class="min-h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100">
              <option value="low">
                Low
              </option>
              <option value="normal">
                Normal
              </option>
              <option value="high">
                High
              </option>
              <option value="urgent">
                Urgent
              </option>
            </select>
          </div>
        </div>
        <AppInput v-model="form.subject" label="Subject" required :error="formErrors.subject" />
        <PlatformOrganiserTextarea v-model="form.body" label="Details" required :rows="5" :error="formErrors.body" />
        <AppCheckbox v-model="form.pinned" label="Pin to the top" />
        <div class="flex justify-end gap-2">
          <AppButton color="neutral" :disabled="saving" @click="composing = false">
            Cancel
          </AppButton>
          <AppButton type="submit" :loading="saving">
            Save note
          </AppButton>
        </div>
      </form>
    </AppModal>

    <AppModal :model-value="resolving !== null" max-width="md" @update:model-value="!$event && (resolving = null)">
      <form class="space-y-3" @submit.prevent="confirmResolve">
        <h2 class="pr-8 text-lg font-bold text-slate-900 dark:text-white">
          Resolve issue
        </h2>
        <PlatformOrganiserTextarea v-model="resolution" label="Resolution" :rows="3" hint="What was done? Optional but helpful for the next admin." />
        <div class="flex justify-end gap-2">
          <AppButton color="neutral" @click="resolving = null">
            Cancel
          </AppButton>
          <AppButton type="submit" color="success">
            Mark resolved
          </AppButton>
        </div>
      </form>
    </AppModal>
  </PlatformOrganiserPanel>
</template>
