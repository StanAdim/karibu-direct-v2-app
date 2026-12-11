<script setup lang="ts">
import type {
  OrganiserCreatePayload,
  OrganiserEditPayload,
  OrganiserProfile
} from '~/types/platformOrganiser'
import { MIN_REASON_LENGTH } from '~/utils/platformOrganiser'

/** Create (and invite) an organiser, or edit an existing organisation profile. */
const props = defineProps<{
  modelValue: boolean
  mode: 'create' | 'edit'
  profile?: OrganiserProfile | null
}>()

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  saved: [id: string]
}>()

const store = usePlatformOrganisersStore()
const notifications = useNotifications()

const ORG_TYPES = ['Company', 'NGO', 'Government', 'Association', 'Individual', 'Other']
const IDENTITY_FIELDS = ['organization_name', 'registration_number', 'organization_type'] as const

interface FormState {
  organization_name: string
  organization_type: string
  registration_number: string
  tax_number: string
  description: string
  phone_number: string
  email: string
  website: string
  country: string
  region: string
  district: string
  address: string
  owner_first_name: string
  owner_last_name: string
  owner_email: string
  owner_phone: string
  approve_now: boolean
  send_invitation: boolean
  plan_id: string
  note: string
  reason: string
}

function blank(): FormState {
  return {
    organization_name: '',
    organization_type: 'Company',
    registration_number: '',
    tax_number: '',
    description: '',
    phone_number: '',
    email: '',
    website: '',
    country: 'Tanzania',
    region: '',
    district: '',
    address: '',
    owner_first_name: '',
    owner_last_name: '',
    owner_email: '',
    owner_phone: '',
    approve_now: false,
    send_invitation: true,
    plan_id: '',
    note: '',
    reason: ''
  }
}

const form = ref<FormState>(blank())
const errors = ref<Partial<Record<keyof FormState, string>>>({})
const saving = ref(false)
const isEdit = computed(() => props.mode === 'edit')

const planOptions = computed(() => [
  { label: 'No plan (assign later)', value: '' },
  ...(store.facets?.plans ?? []).map(p => ({ label: p.name, value: p.id }))
])

watch(() => props.modelValue, async (open) => {
  if (!open) return
  errors.value = {}
  form.value = blank()
  if (isEdit.value && props.profile) {
    const p = props.profile
    Object.assign(form.value, {
      organization_name: p.organization_name,
      organization_type: p.organization_type,
      registration_number: p.registration_number,
      tax_number: p.tax_number ?? '',
      description: p.description,
      phone_number: p.phone_number,
      email: p.email,
      website: p.website ?? '',
      country: p.country,
      region: p.region ?? '',
      district: p.district ?? '',
      address: p.address ?? ''
    })
  }
  else if (!store.facets) {
    try {
      await store.fetchFacets()
    }
    catch {
      // Plans are optional on create; the directory page will surface load errors.
    }
  }
})

/** Identity fields changed on edit need an audit reason. */
const identityChanged = computed(() => {
  const p = props.profile
  if (!isEdit.value || !p) return false
  return IDENTITY_FIELDS.some(key => form.value[key].trim() !== (p[key] ?? ''))
})

function validate(): boolean {
  const f = form.value
  const next: Partial<Record<keyof FormState, string>> = {}
  const required: Array<[keyof FormState, string]> = [
    ['organization_name', 'Organisation name is required'],
    ['registration_number', 'Registration number is required'],
    ['phone_number', 'Phone number is required'],
    ['email', 'Organisation email is required'],
    ['country', 'Country is required']
  ]
  for (const [key, message] of required) {
    if (!String(f[key]).trim()) next[key] = message
  }
  if (f.organization_name.trim().length === 1) next.organization_name = 'Name is too short'
  if (f.description.trim().length < 10) next.description = 'Describe the organisation (at least 10 characters)'
  const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  if (f.email && !emailRe.test(f.email.trim())) next.email = 'Enter a valid email address'
  if (f.website.trim() && !/^https?:\/\//i.test(f.website.trim())) next.website = 'Start with http:// or https://'
  if (!isEdit.value) {
    if (!f.owner_first_name.trim()) next.owner_first_name = 'First name is required'
    if (!f.owner_last_name.trim()) next.owner_last_name = 'Last name is required'
    if (!emailRe.test(f.owner_email.trim())) next.owner_email = 'Enter a valid owner email'
  }
  if (identityChanged.value && f.reason.trim().length < MIN_REASON_LENGTH) {
    next.reason = `Changing name, type or registration needs a reason (min ${MIN_REASON_LENGTH} characters)`
  }
  errors.value = next
  return Object.keys(next).length === 0
}

function nullable(value: string): string | null {
  const text = value.trim()
  return text ? text : null
}

async function submit(): Promise<void> {
  if (!validate()) return
  const f = form.value
  saving.value = true
  try {
    const shared = {
      organization_name: f.organization_name.trim(),
      organization_type: f.organization_type.trim() || 'Company',
      registration_number: f.registration_number.trim(),
      tax_number: nullable(f.tax_number),
      description: f.description.trim(),
      phone_number: f.phone_number.trim(),
      email: f.email.trim(),
      website: nullable(f.website),
      country: f.country.trim(),
      region: nullable(f.region),
      district: nullable(f.district),
      address: nullable(f.address)
    }
    if (isEdit.value && props.profile) {
      const payload: OrganiserEditPayload = { ...shared, reason: nullable(f.reason) ?? undefined }
      await store.update(props.profile.id, payload)
      notifications.success('Organiser profile updated')
      emit('saved', props.profile.id)
    }
    else {
      const payload: OrganiserCreatePayload = {
        ...shared,
        owner_first_name: f.owner_first_name.trim(),
        owner_last_name: f.owner_last_name.trim(),
        owner_email: f.owner_email.trim(),
        owner_phone: nullable(f.owner_phone),
        approve_now: f.approve_now,
        send_invitation: f.send_invitation,
        plan_id: nullable(f.plan_id),
        note: nullable(f.note)
      }
      const created = await store.create(payload)
      notifications.success(
        created.invitation?.sent
          ? 'Organiser created and invitation sent'
          : 'Organiser created'
      )
      emit('saved', created.id)
    }
    emit('update:modelValue', false)
  }
  catch {
    // useApi already raised the error toast; keep the form open for corrections.
  }
  finally {
    saving.value = false
  }
}
</script>

<template>
  <AppModal
    :model-value="modelValue"
    max-width="2xl"
    align="top"
    @update:model-value="!saving && emit('update:modelValue', $event)"
  >
    <form class="space-y-6" novalidate @submit.prevent="submit">
      <div class="pr-8">
        <h2 class="text-xl font-bold text-slate-900 dark:text-white">
          {{ isEdit ? 'Edit organiser profile' : 'Create organiser' }}
        </h2>
        <p class="mt-1 text-sm text-slate-600 dark:text-slate-400">
          {{ isEdit
            ? 'Update organisation details. Every change is recorded in the audit trail.'
            : 'Register an organisation and its owner. The owner receives an invitation to set a password and sign in.' }}
        </p>
      </div>

      <fieldset class="space-y-3">
        <legend class="mb-1 text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
          Organisation
        </legend>
        <div class="grid gap-3 sm:grid-cols-2">
          <AppInput v-model="form.organization_name" label="Organisation name" required :error="errors.organization_name" />
          <div class="flex flex-col gap-1.5">
            <label class="ml-1 text-sm font-semibold text-slate-700 dark:text-slate-300">Type</label>
            <select
              v-model="form.organization_type"
              class="min-h-10 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-primary-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              <option v-for="t in ORG_TYPES" :key="t" :value="t">
                {{ t }}
              </option>
              <option v-if="form.organization_type && !ORG_TYPES.includes(form.organization_type)" :value="form.organization_type">
                {{ form.organization_type }}
              </option>
            </select>
          </div>
          <AppInput v-model="form.registration_number" label="Registration number" required :error="errors.registration_number" />
          <AppInput v-model="form.tax_number" label="Tax number" />
          <AppInput v-model="form.email" type="email" label="Organisation email" required :error="errors.email" />
          <AppInput v-model="form.phone_number" type="tel" label="Phone" required :error="errors.phone_number" />
          <AppInput v-model="form.website" type="url" label="Website" placeholder="https://" :error="errors.website" class="sm:col-span-2" />
        </div>
        <PlatformOrganiserTextarea
          v-model="form.description"
          label="Description"
          required
          :rows="3"
          :error="errors.description"
        />
      </fieldset>

      <fieldset class="space-y-3">
        <legend class="mb-1 text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
          Address
        </legend>
        <div class="grid gap-3 sm:grid-cols-3">
          <AppInput v-model="form.country" label="Country" required :error="errors.country" />
          <AppInput v-model="form.region" label="Region" />
          <AppInput v-model="form.district" label="District" />
        </div>
        <AppInput v-model="form.address" label="Street address" />
      </fieldset>

      <fieldset v-if="!isEdit" class="space-y-3">
        <legend class="mb-1 text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
          Account owner
        </legend>
        <div class="grid gap-3 sm:grid-cols-2">
          <AppInput v-model="form.owner_first_name" label="First name" required :error="errors.owner_first_name" />
          <AppInput v-model="form.owner_last_name" label="Last name" required :error="errors.owner_last_name" />
          <AppInput v-model="form.owner_email" type="email" label="Owner email" required :error="errors.owner_email" />
          <AppInput v-model="form.owner_phone" type="tel" label="Owner phone" />
        </div>
      </fieldset>

      <fieldset v-if="!isEdit" class="space-y-3">
        <legend class="mb-1 text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
          Onboarding
        </legend>
        <AppSingleSelect
          v-model="form.plan_id"
          label="Starting subscription"
          :options="planOptions"
          :show-selected-chip="false"
        />
        <AppCheckbox
          v-model="form.send_invitation"
          label="Send invitation email now"
          description="The owner receives a link to set a password. You can resend it later."
        />
        <AppCheckbox
          v-model="form.approve_now"
          label="Approve and verify immediately"
          description="Skips the review queue. Leave off to review the organisation first."
        />
        <PlatformOrganiserTextarea v-model="form.note" label="Internal note" :rows="2" hint="Visible to platform staff only." />
      </fieldset>

      <PlatformOrganiserTextarea
        v-if="isEdit"
        v-model="form.reason"
        label="Reason for change"
        :rows="2"
        :required="identityChanged"
        :error="errors.reason"
        :hint="identityChanged ? 'Required because name, type or registration is changing.' : 'Optional for contact and address changes.'"
      />

      <div class="flex justify-end gap-2">
        <AppButton color="neutral" :disabled="saving" @click="emit('update:modelValue', false)">
          Cancel
        </AppButton>
        <AppButton type="submit" :loading="saving">
          {{ isEdit ? 'Save changes' : 'Create organiser' }}
        </AppButton>
      </div>
    </form>
  </AppModal>
</template>
