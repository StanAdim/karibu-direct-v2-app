/** Major regions shown first in city/location selects; remaining regions follow A–Z. */
export const PRIORITY_REGION_NAMES = [
  'dar es salaam',
  'arusha',
  'mwanza',
  'dodoma',
  'tanga',
  'morogoro',
  'mbeya',
] as const

const SMALL_WORDS = new Set(['es', 'of', 'and', 'the'])

export function formatRegionLabel(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .map((word, index) => {
      if (index > 0 && SMALL_WORDS.has(word)) return word
      return word.charAt(0).toUpperCase() + word.slice(1)
    })
    .join(' ')
}

export function sortRegionsByPriority<T extends { name: string }>(rows: T[]): T[] {
  const rank = new Map<string, number>(PRIORITY_REGION_NAMES.map((name, index) => [name, index]))
  return [...rows].sort((a, b) => {
    const aKey = a.name.trim().toLowerCase()
    const bKey = b.name.trim().toLowerCase()
    const aRank = rank.get(aKey)
    const bRank = rank.get(bKey)
    if (aRank != null && bRank != null) return aRank - bRank
    if (aRank != null) return -1
    if (bRank != null) return 1
    return formatRegionLabel(a.name).localeCompare(formatRegionLabel(b.name))
  })
}

export function regionSelectOptions(rows: { name: string }[]): { label: string; value: string }[] {
  const seen = new Set<string>()
  const options: { label: string; value: string }[] = []
  for (const row of sortRegionsByPriority(rows)) {
    const label = formatRegionLabel(row.name)
    if (!label || seen.has(label.toLowerCase())) continue
    seen.add(label.toLowerCase())
    options.push({ label, value: label })
  }
  return options
}
