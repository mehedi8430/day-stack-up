const timeZoneCache = new Map<string, boolean>();

export function isValidTimeZone(value: string): boolean {
  const normalized = value.trim();
  if (!normalized) return false;

  const cached = timeZoneCache.get(normalized);
  if (cached !== undefined) return cached;

  let valid = true;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: normalized });
  } catch {
    valid = false;
  }

  timeZoneCache.set(normalized, valid);
  return valid;
}
