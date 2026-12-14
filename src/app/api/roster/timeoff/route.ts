/**
 * Roster time-off API (admin only)
 *  POST /api/roster/timeoff — mark a day off for one staff member.
 *
 *  Body: { staffId, date (yyyy-MM-dd), reason? }
 *
 *  The date is stored as a UTC timestamp at Adelaide midnight
 *  (adelaideDateToUtc(date, "00:00") — same convention as Closure).
 *  A day off cancels the weekly pattern AND any shift for that date.
 */

import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { adelaideDateToUtc } from "@/lib/adelaide";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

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
  reason: z.string().trim().max(200).optional(),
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

  const date = adelaideDateToUtc(data.date, "00:00");

  // Guard against duplicate rows for the same staff + date.
  const existing = await db.staffTimeOff.findFirst({
    where: { staffId: data.staffId, date },
  });
  if (existing) {
    return NextResponse.json(
      {
        ok: false,
        error: `${staff.name} is already marked off on that date.`,
      },
      { status: 409 }
    );
  }

  const timeOff = await db.staffTimeOff.create({
    data: {
      staffId: data.staffId,
      date,
      reason: data.reason || null,
    },
  });

  return NextResponse.json(
    {
      ok: true,
      timeOff: {
        id: timeOff.id,
        staffId: timeOff.staffId,
        date: timeOff.date.toISOString(),
        reason: timeOff.reason,
      },
    },
    { status: 201 }
  );
}
