import { resolveBackendMediaUrl } from '~/utils/mediaUrl'

/** Default placeholder when an event has no cover image (admin / organizer UI). */
export const DEFAULT_EVENT_COVER_FALLBACK =
  'https://images.unsplash.com/photo-1540039155733-5bb30b53aa14?w=1200&q=80&auto=format&fit=crop'

/** Wide event-page banner (hero). Matches CSS `aspect-[21/9]`. */
export const EVENT_WIDE_BANNER_ASPECT = 21 / 9

/** Square listing tile. Matches CSS `aspect-square`. */
export const EVENT_LISTING_BANNER_ASPECT = 1

type EventImageFields = {
  cover_image?: string | null
  listing_image?: string | null
}

/**
 * Resolves a stored cover path to a full URL: `http(s)://` values pass through;
 * relative paths are joined with `apiBase`; empty cover uses `fallbackUrl`.
 */
export function getEventCoverImageUrl(
  coverImage: string | undefined | null,
  apiBase: string,
  fallbackUrl: string = DEFAULT_EVENT_COVER_FALLBACK
): string {
  return resolveBackendMediaUrl(coverImage, apiBase) ?? fallbackUrl
}

/** Wide banner used on event detail / overview heroes. */
export function getEventWideBannerUrl(
  event: EventImageFields | string | null | undefined,
  apiBase: string,
  fallbackUrl: string = DEFAULT_EVENT_COVER_FALLBACK
): string {
  const path = typeof event === 'object' && event ? event.cover_image : event
  return getEventCoverImageUrl(path, apiBase, fallbackUrl)
}

/** Square image for event cards and listings; falls back to the wide banner. */
export function getEventListingImageUrl(
  event: EventImageFields | string | null | undefined,
  apiBase: string,
  fallbackUrl: string = DEFAULT_EVENT_COVER_FALLBACK
): string {
  if (typeof event === 'string' || event == null)
    return getEventCoverImageUrl(event, apiBase, fallbackUrl)
  return getEventCoverImageUrl(event.listing_image || event.cover_image, apiBase, fallbackUrl)
}
