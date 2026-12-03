import { parsePhoneNumberFromString, type CountryCode } from 'libphonenumber-js'

/** Default numbering plan for local numbers without a + prefix (app is TZ-first). */
const DEFAULT_COUNTRY: CountryCode = 'TZ'

export function parseValidPhone(input: string, defaultCountry: CountryCode = DEFAULT_COUNTRY) {
  const parsed = parsePhoneNumberFromString(input.trim(), defaultCountry)
  if (!parsed?.isValid()) return null
  return parsed
}

export function isValidPhoneNumberInput(input: string, defaultCountry: CountryCode = DEFAULT_COUNTRY): boolean {
  return parseValidPhone(input, defaultCountry) != null
}

/** Canonical E.164 (e.g. +255712345678), or null if the number is not valid. */
export function toE164Phone(input: string, defaultCountry: CountryCode = DEFAULT_COUNTRY): string | null {
  return parseValidPhone(input, defaultCountry)?.number ?? null
}
