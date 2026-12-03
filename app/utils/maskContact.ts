/** Mask email for display, matching `api/app/utils/helpers.py` `mask_email`. */
export function maskEmail(email: string): string {
  const parts = email.split('@')
  if (parts.length !== 2) return email

  const [local, domain] = parts
  const localLen = local.length

  if (localLen <= 2) {
    const maskedLocal = localLen ? local[0] + '*'.repeat(localLen - 1) : local
    return `${maskedLocal}@${domain}`
  }

  if (localLen <= 4) {
    return `${local.slice(0, 2)}${'*'.repeat(localLen - 2)}@${domain}`
  }

  const midStart = Math.max(2, Math.floor(localLen / 2) - 1)
  const midEnd = Math.min(localLen - 1, midStart + 2)
  const prefix = local.slice(0, 2)
  const middle = local.slice(midStart, midEnd)
  const suffix = local.slice(-1)
  const leftMask = '*'.repeat(Math.max(2, midStart - 2))
  const rightMask = '*'.repeat(Math.max(3, (localLen - 1) - midEnd))

  return `${prefix}${leftMask}${middle}${rightMask}${suffix}@${domain}`
}

/** Mask phone for display, matching `api/app/utils/helpers.py` `mask_phone`. */
export function maskPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '')
  if (digits.length < 4) return phone
  return '*'.repeat(digits.length - 4) + digits.slice(-4)
}
