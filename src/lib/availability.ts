/**
 * Availability engine for Muse Nails TTP.
 *
 * The salon is open Tue–Sat 9:30–18:00 and Sun 10:00–16:00 (Adelaide time).
 * Bookings are stored in UTC; the engine converts to Adelaide local time
 * to determine open hours and slot generation.
 *
 * Slot generation rule:
 *  - Slots every 30 minutes on the half-hour from openTime to closeTime.
 *  - A slot is available if it fits entirely within the salon's open hours
 *    for that day AND no overlapping booking (status PENDING or CONFIRMED)
 *    conflicts with it, taking the chosen staff member into account:
 *      · Specific staff chosen — slot is available if THAT staff member has
 *        no overlapping booking (other staff's bookings don't block it).
 *      · "Any available" — slot is available if at least one active staff
 *        member has no overlapping booking. If no staff exist, fall back to
 *        the legacy behaviour (slot available if no overlapping booking).
 *  - Only future slots are returned (at least 2 hours lead time from now).
 *
 * Pure timezone helpers live in src/lib/adelaide.ts (client-safe) and are
 * re-exported here so existing server-side imports keep working.
 */

import { db } from "@/lib/db";
import type { Booking, OperatingHours, Service } from "@prisma/client";
import {
  ADELAIDE_TZ,
  adelaideDateToUtc,
  adelaideDayOfWeek,
  formatAdelaideDate,
  formatAdelaideTime,
  parseTimeToMinutes,
} from "@/lib/adelaide";

export {
  ADELAIDE_TZ,
  adelaideDateToUtc,
  adelaideDayOfWeek,
  formatAdelaideDate,
  formatAdelaideTime,
  parseTimeToMinutes,
} from "@/lib/adelaide";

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
 * @param dateStr   Adelaide local date as yyyy-MM-dd
 * @param service   The service being booked (used for slot duration & double-booking)
 * @param staffId   Optional staff id. If a specific technician is chosen, only
 *                  their bookings block a slot. If null/omitted ("Any
 *                  available"), a slot is available if at least one active
 *                  staff member is free — falling back to the legacy
 *                  "any overlapping booking blocks" rule when no staff exist.
 * @param excludeBookingId Optional booking id to ignore when checking
 *                  conflicts. Used when rescheduling an existing booking so
 *                  its own current slot doesn't block its new time.
 */
export async function getSlotsForDate(
  dateStr: string,
  service: Service,
  staffId?: string | null,
  excludeBookingId?: string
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
  const dayStart = adelaideDateToUtc(dateStr, "00:00");
  const closure = await db.closure.findFirst({
    where: { date: dayStart },
  });
  if (closure) return [];

  // Fetch existing bookings for that day (status PENDING or CONFIRMED).
  // When rescheduling, the booking being moved is excluded so it doesn't
  // conflict with itself.
  const existing: Booking[] = await db.booking.findMany({
    where: {
      AND: [
        { startAt: { gte: adelaideDateToUtc(dateStr, hours.openTime) } },
        { startAt: { lt: adelaideDateToUtc(dateStr, hours.closeTime) } },
        { status: { in: ["PENDING", "CONFIRMED"] } },
        ...(excludeBookingId ? [{ id: { not: excludeBookingId } }] : []),
      ],
    },
  });

  // Fetch the active staff roster (used for the "Any available" rule).
  const activeStaff = await db.staff.findMany({
    where: { active: true },
    select: { id: true },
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
    const startUtc = adelaideDateToUtc(dateStr, `${hh}:${mm}`);
    const endUtc = new Date(startUtc.getTime() + serviceDuration * 60 * 1000);
    const sStart = startUtc.getTime();
    const sEnd = endUtc.getTime();

    // Skip past slots with insufficient lead time.
    if (sStart - nowUtc.getTime() < minLeadMs) {
      slots.push({
        startAt: startUtc.toISOString(),
        endAt: endUtc.toISOString(),
        label: `${hh}:${mm}`,
        dateKey: dateStr,
        available: false,
      });
      continue;
    }

    const overlaps = (b: Booking): boolean => {
      const bStart = b.startAt.getTime();
      const bEnd = b.endAt.getTime();
      return sStart < bEnd && bStart < sEnd;
    };

    let available: boolean;
    if (staffId) {
      // A specific technician was chosen — only their bookings block the slot.
      available = !existing.some((b) => b.staffId === staffId && overlaps(b));
    } else if (activeStaff.length === 0) {
      // No staff set up yet — fall back to the legacy rule: any overlapping
      // booking blocks the slot.
      available = !existing.some((b) => overlaps(b));
    } else {
      // "Any available" — slot is available if at least one active staff
      // member has no overlapping booking.
      const bookedStaffIds = new Set(
        existing
          .filter((b) => b.staffId !== null && overlaps(b))
          .map((b) => b.staffId as string)
      );
      available = activeStaff.some((s) => !bookedStaffIds.has(s.id));
    }

    slots.push({
      startAt: startUtc.toISOString(),
      endAt: endUtc.toISOString(),
      label: `${hh}:${mm}`,
      dateKey: dateStr,
      available,
    });
  }

  return slots;
}

/**
 * Validate that a chosen slot is bookable.
 * Throws if the slot is in the past, outside hours, on a closed day,
 * or overlaps an existing booking (taking the chosen staff into account).
 *
 * @param excludeBookingId Optional booking id to ignore when checking
 *        conflicts (used when rescheduling that same booking).
 */
export async function assertSlotBookable(
  startAt: Date,
  endAt: Date,
  service: Service,
  staffId?: string | null,
  excludeBookingId?: string
): Promise<void> {
  const now = new Date();
  if (startAt.getTime() - now.getTime() < 2 * 60 * 60 * 1000) {
    throw new Error("That time is too soon — please pick a slot at least 2 hours from now.");
  }

  const dateStr = formatAdelaideDate(startAt);
  const slots = await getSlotsForDate(dateStr, service, staffId, excludeBookingId);
  const slot = slots.find(
    (s) => s.startAt === startAt.toISOString() && s.available
  );
  if (!slot) {
    throw new Error("That time is no longer available. Please pick another slot.");
  }
}
