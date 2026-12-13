/**
 * Availability engine for Muse Nails TTP.
 *
 * The salon is open Tue–Sat 9:30–18:00 and Sun 10:00–16:00 (Adelaide time).
 * Bookings are stored in UTC; the engine converts to Adelaide local time
 * to determine open hours and slot generation.
 *
 * Slot generation rule:
 *  - Slots every 30 minutes on the half-hour from openTime to closeTime.
 *  - A slot is available if no overlapping booking (status PENDING or CONFIRMED)
 *    exists for the same start time, AND the slot fits entirely within the
 *    salon's open hours for that day.
 *  - Only future slots are returned (at least 2 hours lead time from now).
 */

import { db } from "@/lib/db";
import type { Booking, OperatingHours, Service } from "@prisma/client";

// Adelaide timezone constant — used for slot computation.
// We avoid relying on the system tz database and instead use Intl with the
// canonical IANA zone name.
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
function parseTimeToMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

/** Convert a yyyy-MM-dd date string + "HH:mm" Adelaide local time into a UTC Date. */
function adelaideToUtc(dateStr: string, hhmm: string): Date {
  // Adelaide is UTC+9:30 (or +10:30 during DST). We let the runtime resolve
  // this by constructing the date as if it were Adelaide local, then reading
  // its UTC equivalent.
  const [y, mo, d] = dateStr.split("-").map(Number);
  const [h, mi] = hhmm.split(":").map(Number);
  // Construct in UTC with the nominal Adelaide offset, then correct using Intl.
  // The cleanest cross-runtime way: use the formatToParts trick.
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

export type Slot = {
  /** ISO UTC string */
  startAt: string;
  /** ISO UTC string */
  endAt: string;
  /** Adelaide local HH:mm */
  label: string;
  /** ISO yyyy-MM-dd (Adelaide) */
  dateKey: string;
  available: boolean;
};

/**
 * Compute available slots for a given Adelaide local date (yyyy-MM-dd).
 *
 * @param dateStr Adelaide local date as yyyy-MM-dd
 * @param service The service being booked (used for slot duration & double-booking)
 */
export async function getSlotsForDate(
  dateStr: string,
  service: Service
): Promise<Slot[]> {
  // Fetch operating hours for that weekday.
  const dow = adelaideDayOfWeek(new Date(`${dateStr}T12:00:00Z`));
  const hours: OperatingHours | null = await db.operatingHours.findUnique({
    where: { dayOfWeek: dow },
  });
  if (!hours || !hours.isActive) return [];

  const openMin = parseTimeToMinutes(hours.openTime);
  const closeMin = parseTimeToMinutes(hours.closeTime);

  // Check for closures (e.g. public holidays).
  const dayStart = adelaideToUtc(dateStr, "00:00");
  const closure = await db.closure.findFirst({
    where: { date: dayStart },
  });
  if (closure) return [];

  // Fetch existing bookings for that day (status PENDING or CONFIRMED).
  const dayBegin = adelaideToUtc(dateStr, hours.openTime);
  const dayEnd = adelaideToUtc(dateStr, hours.closeTime);
  const existing: Booking[] = await db.booking.findMany({
    where: {
      AND: [
        { startAt: { gte: dayBegin } },
        { startAt: { lt: dayEnd } },
        { status: { in: ["PENDING", "CONFIRMED"] } },
      ],
    },
  });

  // Now build 30-min slots.
  const slots: Slot[] = [];
  const slotStep = 30; // minutes
  const serviceDuration = service.durationMin;
  const nowUtc = new Date();
  const minLeadMs = 2 * 60 * 60 * 1000; // 2 hours lead time

  for (let t = openMin; t + serviceDuration <= closeMin; t += slotStep) {
    const hh = Math.floor(t / 60)
      .toString()
      .padStart(2, "0");
    const mm = (t % 60).toString().padStart(2, "0");
    const startUtc = adelaideToUtc(dateStr, `${hh}:${mm}`);
    const endUtc = new Date(startUtc.getTime() + serviceDuration * 60 * 1000);

    // Skip past slots with insufficient lead time.
    if (startUtc.getTime() - nowUtc.getTime() < minLeadMs) {
      slots.push({
        startAt: startUtc.toISOString(),
        endAt: endUtc.toISOString(),
        label: `${hh}:${mm}`,
        dateKey: dateStr,
        available: false,
      });
      continue;
    }

    // Check overlap with existing bookings.
    const overlaps = existing.some((b) => {
      const bStart = b.startAt.getTime();
      const bEnd = b.endAt.getTime();
      const sStart = startUtc.getTime();
      const sEnd = endUtc.getTime();
      return sStart < bEnd && bStart < sEnd;
    });

    slots.push({
      startAt: startUtc.toISOString(),
      endAt: endUtc.toISOString(),
      label: `${hh}:${mm}`,
      dateKey: dateStr,
      available: !overlaps,
    });
  }

  return slots;
}

/**
 * Validate that a chosen slot is bookable.
 * Throws if the slot is in the past, outside hours, on a closed day,
 * or overlaps an existing booking.
 */
export async function assertSlotBookable(
  startAt: Date,
  endAt: Date,
  service: Service
): Promise<void> {
  const now = new Date();
  if (startAt.getTime() - now.getTime() < 2 * 60 * 60 * 1000) {
    throw new Error("That time is too soon — please pick a slot at least 2 hours from now.");
  }

  const dateStr = formatAdelaideDate(startAt);
  const slots = await getSlotsForDate(dateStr, service);
  const slot = slots.find(
    (s) => s.startAt === startAt.toISOString() && s.available
  );
  if (!slot) {
    throw new Error("That time is no longer available. Please pick another slot.");
  }
}
