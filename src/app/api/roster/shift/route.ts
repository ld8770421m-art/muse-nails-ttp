/**
 * Roster shift API (admin only)
 *  POST /api/roster/shift — add a date-specific shift.
 *
 *  Body: { staffId, date (yyyy-MM-dd), startTime, endTime, note? }
 *
 *  The date is stored as a UTC timestamp at Adelaide midnight
 *  (adelaideDateToUtc(date, "00:00") — same convention as Closure).
 *  Rejects 409 when an overlapping shift already exists for the same
 *  staff member on the same date.
 */

import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { adelaideDateToUtc, parseTimeToMinutes } from "@/lib/adelaide";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Regex is not enough — "2026-12-99" must not roll over into January. */
function isValidCalendarDate(dateStr: string): boolean {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

const createSchema = z.object({
  staffId: z.string().min(1),
  date: z.string().regex(DATE_RE, "Date must be yyyy-MM-dd."),
  startTime: z.string().regex(TIME_RE, "Start time must be HH:mm."),
  endTime: z.string().regex(TIME_RE, "End time must be HH:mm."),
  note: z.string().trim().max(200).optional(),
});

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ ok: false, error: "Unauthorized." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid JSON body." },
      { status: 400 }
    );
  }

  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error: "Missing or invalid fields.",
        fields: parsed.error.flatten().fieldErrors,
      },
      { status: 422 }
    );
  }
  const data = parsed.data;

  if (!isValidCalendarDate(data.date)) {
    return NextResponse.json(
      { ok: false, error: "That isn’t a real calendar date." },
      { status: 422 }
    );
  }

  const staff = await db.staff.findUnique({ where: { id: data.staffId } });
  if (!staff) {
    return NextResponse.json(
      { ok: false, error: "Staff member not found." },
      { status: 404 }
    );
  }

  if (parseTimeToMinutes(data.endTime) <= parseTimeToMinutes(data.startTime)) {
    return NextResponse.json(
      { ok: false, error: "End time must be after the start time." },
      { status: 422 }
    );
  }

  // The shift date as Adelaide midnight (UTC) — the storage convention.
  const date = adelaideDateToUtc(data.date, "00:00");

  // Duplicate-shift guard: reject when an overlapping shift already
  // exists for the same staff member on the same date.
  const sameDayShifts = await db.staffShift.findMany({
    where: { staffId: data.staffId, date },
  });
  const newStart = parseTimeToMinutes(data.startTime);
  const newEnd = parseTimeToMinutes(data.endTime);
  const clashes = sameDayShifts.some((sh) => {
    const s = parseTimeToMinutes(sh.startTime);
    const e = parseTimeToMinutes(sh.endTime);
    return s < newEnd && newStart < e;
  });
  if (clashes) {
    return NextResponse.json(
      {
        ok: false,
        error: `${staff.name} already has a shift overlapping those times on that date.`,
      },
      { status: 409 }
    );
  }

  const shift = await db.staffShift.create({
    data: {
      staffId: data.staffId,
      date,
      startTime: data.startTime,
      endTime: data.endTime,
      note: data.note || null,
    },
  });

  return NextResponse.json(
    {
      ok: true,
      shift: {
        id: shift.id,
        staffId: shift.staffId,
        date: shift.date.toISOString(),
        startTime: shift.startTime,
        endTime: shift.endTime,
        note: shift.note,
      },
    },
    { status: 201 }
  );
}
