/**
 * Roster pattern API (admin only)
 *  PUT /api/roster/pattern — upsert (or remove) one weekly roster cell.
 *
 *  Body (upsert):  { staffId, dayOfWeek, startTime, endTime }
 *  Body (remove):  { staffId, dayOfWeek, remove: true }
 *
 *  Times are Adelaide local "HH:mm". Upserts on the unique
 *  (staffId, dayOfWeek) pair. Removing a pattern row that doesn't exist
 *  is a no-op (still ok).
 */

import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { parseTimeToMinutes } from "@/lib/adelaide";

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

const schema = z.object({
  staffId: z.string().min(1),
  dayOfWeek: z.number().int().min(0).max(6),
  // Optional so { staffId, dayOfWeek, remove: true } is accepted without
  // times; required (checked below) for a normal upsert.
  startTime: z.string().regex(TIME_RE, "Start time must be HH:mm.").optional(),
  endTime: z.string().regex(TIME_RE, "End time must be HH:mm.").optional(),
  remove: z.boolean().optional(),
});

const DAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

export async function PUT(request: Request) {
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

  const parsed = schema.safeParse(body);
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

  const staff = await db.staff.findUnique({ where: { id: data.staffId } });
  if (!staff) {
    return NextResponse.json(
      { ok: false, error: "Staff member not found." },
      { status: 404 }
    );
  }

  // Remove mode — delete the pattern row for that day (no-op if absent).
  if (data.remove) {
    await db.staffPattern.deleteMany({
      where: { staffId: data.staffId, dayOfWeek: data.dayOfWeek },
    });
    return NextResponse.json({
      ok: true,
      removed: true,
      day: DAY_NAMES[data.dayOfWeek],
    });
  }

  if (!data.startTime || !data.endTime) {
    return NextResponse.json(
      { ok: false, error: "Both startTime and endTime are required." },
      { status: 422 }
    );
  }
  const { startTime, endTime } = data;

  if (parseTimeToMinutes(endTime) <= parseTimeToMinutes(startTime)) {
    return NextResponse.json(
      { ok: false, error: "End time must be after the start time." },
      { status: 422 }
    );
  }

  const pattern = await db.staffPattern.upsert({
    where: {
      staffId_dayOfWeek: {
        staffId: data.staffId,
        dayOfWeek: data.dayOfWeek,
      },
    },
    update: {
      startTime,
      endTime,
    },
    create: {
      staffId: data.staffId,
      dayOfWeek: data.dayOfWeek,
      startTime,
      endTime,
    },
  });

  return NextResponse.json({
    ok: true,
    pattern: {
      staffId: pattern.staffId,
      dayOfWeek: pattern.dayOfWeek,
      startTime: pattern.startTime,
      endTime: pattern.endTime,
    },
  });
}
