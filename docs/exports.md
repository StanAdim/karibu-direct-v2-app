# Exports in the web app

The API owns what can be exported (see `api/docs/exports.md`). The app only renders what
`GET /exports/catalog` returns, so a new dataset registered on the API appears in the export
dialog without any front-end change. A user only ever sees datasets and columns their role
allows.

## Pieces

| File | Role |
| --- | --- |
| `types/exports.ts` | API contracts and `ExportLaunchContext` |
| `stores/exports.ts` | Catalog, preview, create, history, cancel, retry, delete, signed download |
| `composables/useExportProgress.ts` | Polls one job until it finishes |
| `components/exports/ExportButton.vue` | Contextual button. Hidden when the user cannot export that dataset |
| `components/exports/ExportModal.vue` | Format, datasets, columns (reorder), filters, date range, selection scope, preview, generate, download |
| `components/exports/ExportCentre.vue` | History, live progress, download, retry, cancel, delete |
| `components/exports/ExportDetailsModal.vue` | One export: configuration, expiry, audit trail |
| `pages/admin/exports.vue`, `pages/organizer/exports.vue` | Export Centre routes |
| `utils/exportFormat.ts` | Labels, byte and expiry formatting, filter clean-up |

## Adding an export button to a page

```vue
<script setup lang="ts">
const exportContext = computed(() => ({
  dataset: 'participants',
  relatedDatasets: ['registrations', 'checkins'], // can be bundled into the same file
  title: 'Export participants',
  search: searchQuery.value || null,
  filters: { status: selectedStatus.value === 'all' ? undefined : [selectedStatus.value] },
  selectedIds: selectedRows.value, // optional: enables "selected records only"
  eventId: eventId.value // optional: locks the event filter
}))
</script>

<template>
  <ExportButton :context="exportContext" />
</template>
```

Pass what the listing already knows (search text, filters, date range). The dialog opens with
those values and lets the user change them, so "export what I see" is one click and "export
everything that matches" is the default, not just the current page.

## Download flow

1. `POST /exports` queues the job (idempotent per dialog attempt).
2. The dialog or the Export Centre polls `GET /exports/{id}`.
3. Download asks for `POST /exports/{id}/download-link`, which returns a short-lived, single-use
   signed URL. The browser fetches the file from that URL; the server re-checks the user's
   permission when the link is redeemed.

## Navigation and permissions

* Admin sidebar: "Export Centre" (`/admin/exports`).
* Organiser sidebar: "Exports" (`/organizer/exports`), shown with `org.export.view`; the page
  uses the `org-permission` middleware. Under a subscription hold it follows the other
  operational pages.
* Buttons appear only when the catalog reports `permissions.create` and the dataset is allowed.

## Not covered by automated tests

The app has no unit-test runner configured. The code is checked with ESLint and `vue-tsc`
only; the dialog and Export Centre have not been exercised in a browser.
