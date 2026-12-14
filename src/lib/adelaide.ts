/**
 * Pure Adelaide-timezone helpers for Muse Nails TTP.
 *
 * This module intentionally has NO imports (no Prisma, no server-only code)
 * so it is safe to import from both server routes and client components.
 * The availability engine (src/lib/availability.ts) imports and re-exports
 * these helpers for its own callers.
 */

// Adelaide timezone constant — we avoid relying on the system tz database
// and instead use Intl with the canonical IANA zone name.
export const ADELAIDE_TZ = "Australia/Adelaide";

/** Format a Date in Adelaide local time as HH:mm (24h). */
export function formatAdelaideTime(date: Date): string {
  return new Intl.DateTimeFormat("en-AU", {
    timeZone: ADELAIDE_TZ,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

/** Format a Date in Adelaide local time as yyyy-MM-dd. */
export function formatAdelaideDate(date: Date): string {
  return new Intl.DateTimeFormat("en-AU", {
    timeZone: ADELAIDE_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  })
    .format(date)
    .split("/")
    .reverse()
    .join("-");
}

/** Get the day-of-week (0=Sun..6=Sat) for a Date in Adelaide local time. */
export function adelaideDayOfWeek(date: Date): number {
  // Use Intl to get the weekday in Adelaide, then map to 0..6
  const weekday = new Intl.DateTimeFormat("en-US", {
    timeZone: ADELAIDE_TZ,
    weekday: "short",
  }).format(date);
  const map: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };
  return map[weekday] ?? 0;
}

/** Parse "HH:mm" into total minutes since midnight. */
export function parseTimeToMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

/**
 * Convert a yyyy-MM-dd date string + "HH:mm" Adelaide local wall-clock time
 * into a UTC Date (handles the +9:30 / +10:30 DST offset automatically).
 *
 * Exported as `adelaideDateToUtc` — also re-exported from
 * src/lib/availability.ts for server-side callers.
 */
export function adelaideDateToUtc(dateStr: string, hhmm: string): Date {
  // Construct in UTC with the nominal Adelaide offset, then correct using Intl.
  const [y, mo, d] = dateStr.split("-").map(Number);
  const [h, mi] = hhmm.split(":").map(Number);
  const target = new Date(Date.UTC(y, mo - 1, d, h, mi, 0, 0));
  // Compute the actual offset for that wall-clock time in Adelaide.
  const adelaideParts = new Intl.DateTimeFormat("en-US", {
    timeZone: ADELAIDE_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(target);
  const parts: Record<string, number> = {};
  for (const p of adelaideParts) {
    if (p.type !== "literal") {
      const v = p.type === "hour" && p.value === "24" ? 0 : Number(p.value);
      parts[p.type] = v;
    }
  }
  const asAdelaide = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second
  );
  // The offset is the difference between the "intended" UTC value and the
  // actual Adelaide wall-clock interpretation. Subtract it from target.
  const offsetMs = asAdelaide - target.getTime();
  // We want: target (interpreted as Adelaide wall-clock) → UTC.
  // UTC = Adelaide wall-clock − offset.
  return new Date(target.getTime() - offsetMs);
}
