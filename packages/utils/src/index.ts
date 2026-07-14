export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** Normalize phone to E.164-ish digits with leading +. Indian default +91 when 10 digits. */
export function normalizePhone(input: string, defaultCountryCode = '91'): string {
  const digits = input.replace(/\D/g, '');
  if (digits.length === 10) {
    return `+${defaultCountryCode}${digits}`;
  }
  if (input.trim().startsWith('+')) {
    return `+${digits}`;
  }
  return `+${digits}`;
}

export function assertNever(value: never): never {
  throw new Error(`Unexpected value: ${String(value)}`);
}

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}
