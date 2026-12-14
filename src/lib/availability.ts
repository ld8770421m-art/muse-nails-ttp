/**
 * Availability engine for Muse Nails TTP.
 *
 * The salon's trading days & hours come from the OperatingHours table
 * (e.g. Tue–Sat 9:00–18:00, Sun 10:00–16:00 — Adelaide time), and individual
 * dates can be closed via the Closure table. Bookings are stored in UTC; the
 * engine converts to Adelaide local time to determine open hours and slot
 * generation.
 *
 * Rosters (which technician is actually working):
 *  - Each active staff member has an optional weekly StaffPattern
 *    (one row per day-of-week they work), optional date-specific
 *    StaffShift rows that override/extend the pattern for one date, and
 *    optional StaffTimeOff rows that cancel the pattern for one date.
 *  - resolveStaffWindow() turns those three inputs into a single
 *    working window (in minutes since Adelaide midnight).
 *
 * Slot generation rule:
 *  - Slots every 30 minutes on the half-hour from openTime to closeTime,
 *    clipped to the staff member's working window when a specific
 *    technician is chosen.
 *  - A slot is available only if it fits entirely within the salon's open
 *    hours for that day (and the technician's window) AND the roster has
 *    spare capacity at that time:
 *      · Specific staff chosen — the slot must sit inside their resolved
 *        window and no other booking for THAT staff member may overlap it
 *        (null-staff "Any available" bookings don't block a specific
 *        technician — they may be served by someone else).
 *      · "Any available" — capacity is the number of active staff whose
 *        window covers the whole slot; every overlapping booking (whether
 *        it named a technician or not) consumes one unit of that capacity.
 *        A slot is available when capacity > bookings already consuming it.
 *      · Legacy fallback — while NO StaffPattern and NO StaffShift rows
 *        exist anywhere (fresh deployments before rosters are set up),
 *        "Any available" keeps the original behaviour: a slot is available
 *        iff no overlapping booking exists at all.
 *  - Days where no active staff member is rostered produce no slots.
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

/** The resolved working window for one staff member on one date, in minutes
 *  since Adelaide midnight — or null when they aren't working that day. */
export type StaffWindow = { startMin: number; endMin: number } | null;

/**
 * Pure roster resolver: pattern → shift → time-off, in that priority.
 *
 *  - A StaffTimeOff row for the date cancels everything (returns null).
 *  - A StaffShift for the date overrides the weekly pattern.
 *  - Otherwise the weekly StaffPattern applies (null if none exists).
 */
export function resolveStaffWindow(
  pattern: { startTime: string; endTime: string } | null,
  shift: { startTime: string; endTime: string } | null,
  timeOff: boolean
): StaffWindow {
  if (timeOff) return null;
  if (shift)
    return {
      startMin: parseTimeToMinutes(shift.startTime),
      endMin: parseTimeToMinutes(shift.endTime),
    };
  if (pattern)
    return {
      startMin: parseTimeToMinutes(pattern.startTime),
      endMin: parseTimeToMinutes(pattern.endTime),
    };
  return null;
}

/** Minutes since midnight → "HH:mm" (zero-padded). */
function minutesToHHMM(min: number): string {
  const hh = Math.floor(min / 60)
    .toString()
    .padStart(2, "0");
  const mm = (min % 60).toString().padStart(2, "0");
  return `${hh}:${mm}`;
}

/**
 * Compute available slots for a given Adelaide local date (yyyy-MM-dd).
 *
 * @param dateStr   Adelaide local date as yyyy-MM-dd
 * @param service   The service being booked (used for slot duration & double-booking)
 * @param staffId   Optional staff id. If a specific technician is chosen, slots
 *                  are clipped to their roster window and only their bookings
 *                  block a slot. If null/omitted ("Any available"), a slot is
 *                  available while the number of rostered technicians covering
 *                  it exceeds the overlapping bookings — falling back to the
 *                  legacy "any overlapping booking blocks" rule while no
 *                  rosters are configured at all.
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

  // Now build 30-min slots.
  const slotStep = 30; // minutes
  const serviceDuration = service.durationMin;
  const nowUtc = new Date();
  const minLeadMs = 2 * 60 * 60 * 1000; // 2 hours lead time

  const overlaps = (b: Booking, sStart: number, sEnd: number): boolean => {
    const bStart = b.startAt.getTime();
    const bEnd = b.endAt.getTime();
    return sStart < bEnd && bStart < sEnd;
  };

  const slots: Slot[] = [];
  const pushSlot = (t: number, startUtc: Date, available: boolean) => {
    const endUtc = new Date(startUtc.getTime() + serviceDuration * 60 * 1000);
    slots.push({
      startAt: startUtc.toISOString(),
      endAt: endUtc.toISOString(),
      label: minutesToHHMM(t),
      dateKey: dateStr,
      available,
    });
  };

  /* ---------------------------------------------------------------
     Specific technician chosen — clip the slot range to their
     resolved roster window; only THEIR bookings block a slot.
  ---------------------------------------------------------------- */
  if (staffId) {
    const staff = await db.staff.findUnique({ where: { id: staffId } });
    if (!staff || !staff.active) return [];

    const [pattern, shift, timeOff] = await Promise.all([
      db.staffPattern.findUnique({
        where: { staffId_dayOfWeek: { staffId, dayOfWeek: dow } },
      }),
      db.staffShift.findFirst({ where: { staffId, date: dayStart } }),
      db.staffTimeOff.findFirst({ where: { staffId, date: dayStart } }),
    ]);

    const window = resolveStaffWindow(pattern, shift, timeOff !== null);
    if (!window) return [];

    const rangeStart = Math.max(openMin, window.startMin);
    const rangeEnd = Math.min(closeMin, window.endMin);

    for (let t = rangeStart; t + serviceDuration <= rangeEnd; t += slotStep) {
      const startUtc = adelaideDateToUtc(dateStr, minutesToHHMM(t));
      const sStart = startUtc.getTime();
      const sEnd = sStart + serviceDuration * 60 * 1000;

      const leadOk = sStart - nowUtc.getTime() >= minLeadMs;
      // Only this technician's bookings block the slot; "Any available"
      // (null-staff) bookings don't — they can be served by someone else.
      const conflict = existing.some(
        (b) => b.staffId === staffId && overlaps(b, sStart, sEnd)
      );

      pushSlot(t, startUtc, leadOk && !conflict);
    }

    return slots;
  }

  /* ---------------------------------------------------------------
     "Any available" — capacity model across all active staff.
  ---------------------------------------------------------------- */
  const [activeStaff, patterns, shifts, timeOffRows, patternCount, shiftCount] =
    await Promise.all([
      db.staff.findMany({
        where: { active: true },
        orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
      }),
      db.staffPattern.findMany({ where: { dayOfWeek: dow } }),
      db.staffShift.findMany({ where: { date: dayStart } }),
      db.staffTimeOff.findMany({ where: { date: dayStart } }),
      db.staffPattern.count(),
      db.staffShift.count(),
    ]);

  // Legacy fallback: while NO rosters are configured anywhere, keep the
  // original behaviour (any overlapping booking blocks the slot) so
  // existing deployments keep working before the salon sets up rosters.
  const useLegacy = patternCount === 0 && shiftCount === 0;

  // Resolve each active staff member's window for this date.
  const windows = new Map<string, StaffWindow>();
  for (const s of activeStaff) {
    windows.set(
      s.id,
      resolveStaffWindow(
        patterns.find((p) => p.staffId === s.id) ?? null,
        shifts.find((sh) => sh.staffId === s.id) ?? null,
        timeOffRows.some((off) => off.staffId === s.id)
      )
    );
  }

  // Rosters exist but nobody is rostered on this date — no slots at all.
  if (!useLegacy && ![...windows.values()].some((w) => w !== null)) {
    return [];
  }

  for (let t = openMin; t + serviceDuration <= closeMin; t += slotStep) {
    const startUtc = adelaideDateToUtc(dateStr, minutesToHHMM(t));
    const sStart = startUtc.getTime();
    const sEnd = sStart + serviceDuration * 60 * 1000;

    const leadOk = sStart - nowUtc.getTime() >= minLeadMs;

    let available: boolean;
    if (useLegacy) {
      // Legacy rule: any overlapping booking blocks the slot.
      available = !existing.some((b) => overlaps(b, sStart, sEnd));
    } else {
      // Capacity = active staff whose window covers the WHOLE slot.
      // Each overlapping booking (named technician or "any") consumes
      // exactly one unit of that capacity.
      let capacity = 0;
      for (const s of activeStaff) {
        const w = windows.get(s.id);
        if (w && w.startMin <= t && t + serviceDuration <= w.endMin) {
          capacity += 1;
        }
      }
      const consumed = existing.filter((b) => overlaps(b, sStart, sEnd)).length;
      available = capacity > consumed;
    }

    pushSlot(t, startUtc, available && leadOk);
  }

  return slots;
}

/**
 * Validate that a chosen slot is bookable.
 * Throws if the slot is in the past, outside hours, on a closed day,
 * outside the chosen technician's roster, or overlaps an existing booking
 * (taking the chosen staff into account).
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
