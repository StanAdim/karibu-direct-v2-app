<script setup lang="ts">
import type { OrganiserAction, OrganiserOverview } from '~/types/platformOrganiser'
import { resolveBackendMediaUrl } from '~/utils/mediaUrl'
import { safeHttpUrl } from '~/utils/safeUrl'
import {
  ACTION_META,
  HEALTH_META,
  RESTRICTION_LABELS,
  formatDate,
  formatNumber,
  formatPercent,
  formatRelative,
  formatRevenue
} from '~/utils/platformOrganiser'

const props = defineProps<{
  overview: OrganiserOverview
}>()

const emit = defineEmits<{
  action: [action: OrganiserAction]
  restrictions: []
  resend: []
}>()

const access = usePlatformOrganiserAccess()
const config = useRuntimeConfig()

const p = computed(() => props.overview.profile)
const acct = computed(() => props.overview.account)
const kpis = computed(() => props.overview.kpis)
const sub = computed(() => props.overview.subscription)
const health = computed(() => props.overview.health)

const location = computed(() =>
  [p.value.address, p.value.ward, p.value.district, p.value.region, p.value.country].filter(Boolean).join(', ')
)

function media(path: string | null | undefined): string | undefined {
  return resolveBackendMediaUrl(path, String(config.public.apiBase ?? ''))
}

const documents = computed(() => [
  { label: 'Business certificate', url: media(p.value.certificate_url) },
  { label: 'Business licence', url: media(p.value.business_license_url) },
  { label: 'Verification document', url: media(p.value.verification_document_url) }
])

const activeRestrictions = computed(() =>
  Object.entries(acct.value.restrictions ?? {})
    .filter(([, on]) => on)
    .map(([key]) => RESTRICTION_LABELS[key]?.label ?? key)
)

const available = computed(() => props.overview.available_actions ?? [])
const canResend = computed(() =>
  access.canUpdate.value && ['invited', 'pending_verification', 'pending_approval'].includes(props.overview.lifecycle)
  && !props.overview.onboarding.last_sign_in_at
)

const website = computed(() => safeHttpUrl(p.value.website))

const statCards = computed(() => [
  { label: 'Events', value: kpis.value.events.total, hint: `${kpis.value.events.published} published · ${kpis.value.events.completed} completed`, icon: 'i-lucide-calendar' },
  { label: 'Registrations', value: formatNumber(kpis.value.registrations), hint: `${formatNumber(kpis.value.participants)} participants`, icon: 'i-lucide-ticket' },
  { label: 'Check-ins', value: formatNumber(kpis.value.checked_in), icon: 'i-lucide-check-circle' },
  { label: 'Revenue', value: formatRevenue(kpis.value.revenue), icon: 'i-lucide-wallet' },
  { label: 'Capacity used', value: formatPercent(kpis.value.capacity.utilisation_percent), hint: `${formatNumber(kpis.value.capacity.tickets_sold)} of ${formatNumber(kpis.value.capacity.tickets_total)} tickets`, icon: 'i-lucide-layers' },
  { label: 'Team members', value: kpis.value.team_members, icon: 'i-lucide-users' }
])
</script>

<template>
  <div class="space-y-4">
    <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <AdminStatCard
        v-for="card in statCards"
        :key="card.label"
        :label="card.label"
        :value="card.value"
        :hint="card.hint"
        :icon="card.icon"
      />
    </div>

    <div class="grid gap-4 lg:grid-cols-3">
      <PlatformOrganiserPanel title="Organisation" class="lg:col-span-2">
        <dl class="grid gap-4 sm:grid-cols-2">
          <PlatformOrganiserField label="Name" :value="p.organization_name" />
          <PlatformOrganiserField label="Type" :value="p.organization_type" />
          <PlatformOrganiserField label="Registration number" :value="p.registration_number" />
          <PlatformOrganiserField label="Tax number" :value="p.tax_number" />
          <PlatformOrganiserField label="Email" :value="p.email" />
          <PlatformOrganiserField label="Phone" :value="p.phone_number" />
          <PlatformOrganiserField label="Website">
            <a
              v-if="website"
              :href="website"
              target="_blank"
              rel="noopener noreferrer"
              class="text-primary-600 hover:underline"
            >{{ p.website }}</a>
            <template v-else>
              —
            </template>
          </PlatformOrganiserField>
          <PlatformOrganiserField label="Address" :value="location" />
          <div class="sm:col-span-2">
            <PlatformOrganiserField label="Description" :value="p.description" />
          </div>
        </dl>
        <div class="mt-4 border-t border-slate-100 pt-3 dark:border-slate-800">
          <p class="mb-2 text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Profile documents
          </p>
          <ul class="flex flex-wrap gap-2">
            <li v-for="doc in documents" :key="doc.label">
              <a
                v-if="doc.url"
                :href="doc.url"
                target="_blank"
                rel="noopener noreferrer"
                class="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-primary-300 hover:text-primary-600 dark:border-slate-700 dark:text-slate-200"
              >
                <AppLucideIcon name="i-lucide-link" class="size-3.5" />
                {{ doc.label }}
              </a>
              <span
                v-else
                class="inline-flex items-center rounded-lg border border-dashed border-slate-200 px-2.5 py-1.5 text-xs text-slate-400 dark:border-slate-700"
              >{{ doc.label }}: not provided</span>
            </li>
          </ul>
        </div>
      </PlatformOrganiserPanel>

      <div class="space-y-4">
        <PlatformOrganiserPanel title="Account health">
          <div class="flex items-center justify-between">
            <PlatformOrganiserHealthBadge :level="health.level" :score="health.score" />
            <span class="text-xs text-slate-500 dark:text-slate-400">Active {{ formatRelative(overview.last_activity_at) }}</span>
          </div>
          <div class="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div
              class="h-full rounded-full"
              :class="HEALTH_META[health.level]?.bar"
              :style="{ width: `${health.score}%` }"
            />
          </div>
          <ul v-if="health.signals?.length" class="mt-3 space-y-1.5">
            <li
              v-for="signal in health.signals"
              :key="signal.code"
              class="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300"
            >
              <span
                class="mt-1 size-1.5 shrink-0 rounded-full"
                :class="signal.severity === 'critical' ? 'bg-red-500' : signal.severity === 'warning' ? 'bg-amber-500' : 'bg-sky-500'"
              />
              {{ signal.label }}
            </li>
          </ul>
          <p v-else class="mt-3 text-xs text-slate-500 dark:text-slate-400">
            No concerns detected.
          </p>
        </PlatformOrganiserPanel>

        <PlatformOrganiserPanel title="Subscription">
          <template v-if="sub">
            <p class="text-sm font-semibold text-slate-900 dark:text-white">
              {{ sub.plan_name }}
              <span v-if="sub.is_trial" class="ml-1 rounded bg-violet-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-violet-700">Trial</span>
            </p>
            <p class="text-xs capitalize text-slate-500 dark:text-slate-400">
              {{ sub.status.replace('_', ' ') }} · {{ sub.billing_cycle }}
            </p>
            <dl class="mt-3 grid grid-cols-2 gap-3">
              <PlatformOrganiserField label="Valid until" :value="formatDate(sub.current_period_end)" />
              <PlatformOrganiserField label="Credits left" :value="`${sub.credits_available} / ${sub.credits_allocated}`" />
            </dl>
            <div class="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <div class="h-full rounded-full bg-primary-500" :style="{ width: `${Math.min(sub.utilisation_percent ?? 0, 100)}%` }" />
            </div>
            <p class="mt-1 text-[11px] text-slate-500">
              {{ formatPercent(sub.utilisation_percent) }} utilised · onboarding fee {{ sub.onboarding_fee_paid ? 'paid' : 'unpaid' }}
            </p>
          </template>
          <p v-else class="text-sm text-slate-500 dark:text-slate-400">
            No subscription assigned.
          </p>
        </PlatformOrganiserPanel>
      </div>
    </div>

    <div class="grid gap-4 lg:grid-cols-3">
      <PlatformOrganiserPanel title="Owner &amp; onboarding" class="lg:col-span-2">
        <dl class="grid gap-4 sm:grid-cols-2">
          <PlatformOrganiserField label="Account owner" :value="overview.owner.full_name" />
          <PlatformOrganiserField label="Owner email" :value="overview.owner.email" />
          <PlatformOrganiserField label="Owner phone" :value="overview.owner.phone" />
          <PlatformOrganiserField label="Registered" :value="formatDate(overview.onboarding.registered_at, true)" />
          <PlatformOrganiserField label="Invitation sent" :value="formatDate(overview.onboarding.invited_at, true)" />
          <PlatformOrganiserField label="Last sign-in" :value="overview.onboarding.last_sign_in_at ? formatDate(overview.onboarding.last_sign_in_at, true) : 'Never'" />
          <PlatformOrganiserField label="Verified" :value="acct.verified_at ? `${formatDate(acct.verified_at, true)}${acct.verified_by ? ` by ${acct.verified_by}` : ''}` : 'Not verified'" />
          <PlatformOrganiserField label="Application decision" :value="overview.onboarding.reviewed_at ? `${formatDate(overview.onboarding.reviewed_at, true)}${overview.reviewed_by ? ` by ${overview.reviewed_by}` : ''}` : 'Pending'" />
          <div v-if="acct.verification_notes" class="sm:col-span-2">
            <PlatformOrganiserField label="Verification notes" :value="acct.verification_notes" />
          </div>
          <div v-if="p.rejection_reason" class="sm:col-span-2">
            <PlatformOrganiserField label="Decision reason" :value="p.rejection_reason" />
          </div>
          <div v-if="overview.lifecycle === 'suspended' && acct.suspension_reason" class="sm:col-span-2">
            <PlatformOrganiserField label="Suspended" :value="`${acct.suspension_reason} (${formatDate(acct.suspended_at, true)}${acct.suspended_by ? `, ${acct.suspended_by}` : ''})`" />
          </div>
          <div v-if="overview.lifecycle === 'deactivated' && acct.deactivation_reason" class="sm:col-span-2">
            <PlatformOrganiserField label="Deactivated" :value="`${acct.deactivation_reason} (${formatDate(acct.deactivated_at, true)})`" />
          </div>
          <div v-if="overview.lifecycle === 'archived' && acct.archive_reason" class="sm:col-span-2">
            <PlatformOrganiserField label="Archived" :value="`${acct.archive_reason} (${formatDate(acct.archived_at, true)})`" />
          </div>
        </dl>
        <div v-if="canResend" class="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
          <AppButton size="sm" color="neutral" icon="i-lucide-mail" @click="emit('resend')">
            Resend invitation
          </AppButton>
        </div>
      </PlatformOrganiserPanel>

      <div class="space-y-4">
        <PlatformOrganiserPanel title="Restrictions">
          <template v-if="access.can('suspend')" #actions>
            <AppButton size="sm" color="neutral" icon="i-lucide-lock" @click="emit('restrictions')">
              Configure
            </AppButton>
          </template>
          <ul v-if="activeRestrictions.length" class="space-y-1.5">
            <li v-for="r in activeRestrictions" :key="r" class="flex items-center gap-2 text-sm text-amber-700 dark:text-amber-300">
              <AppLucideIcon name="i-lucide-ban" class="size-4" />
              Blocked: {{ r }}
            </li>
          </ul>
          <p v-else class="text-sm text-slate-500 dark:text-slate-400">
            No restrictions applied.
          </p>
          <p v-if="acct.restriction_reason" class="mt-2 text-xs text-slate-500 dark:text-slate-400">
            Reason: {{ acct.restriction_reason }}
          </p>
        </PlatformOrganiserPanel>

        <PlatformOrganiserPanel v-if="available.length" title="Lifecycle actions">
          <div class="flex flex-wrap gap-2">
            <AppButton
              v-for="key in available"
              :key="key"
              size="sm"
              :color="ACTION_META[key].tone"
              :icon="ACTION_META[key].icon"
              @click="emit('action', key)"
            >
              {{ ACTION_META[key].label }}
            </AppButton>
          </div>
        </PlatformOrganiserPanel>
      </div>
    </div>
  </div>
</template>
