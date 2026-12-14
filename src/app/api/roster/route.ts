/**
 * Roster API (admin only)
 *  GET /api/roster — the full roster picture in one call:
 *    · staff   — every staff member (incl. inactive) with their weekly
 *                StaffPattern rows
 *    · shifts  — StaffShift rows for the next 60 days (with staff name)
 *    · timeOff — StaffTimeOff rows for the next 60 days (with staff name)
 *
 * Used by the admin Roster page fallback refresh and any client tooling
 * that needs the whole roster at once.
 */

import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { adelaideDateToUtc, formatAdelaideDate } from "@/lib/adelaide";

function addDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + days);
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
}

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ ok: false, error: "Unauthorized." }, { status: 401 });
  }

  // Next 60 days (plus a one-day look-back so entries added for "today"
  // still show up in the list).
  const todayKey = formatAdelaideDate(new Date());
  const startUtc = adelaideDateToUtc(addDays(todayKey, -1), "00:00");
  const endUtc = adelaideDateToUtc(addDays(todayKey, 60), "00:00");

  const [staff, shifts, timeOff] = await Promise.all([
    db.staff.findMany({
      orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
      include: { patterns: true },
    }),
    db.staffShift.findMany({
      where: { date: { gte: startUtc, lte: endUtc } },
      include: { staff: true },
      orderBy: [{ date: "asc" }, { startTime: "asc" }],
    }),
    db.staffTimeOff.findMany({
      where: { date: { gte: startUtc, lte: endUtc } },
      include: { staff: true },
      orderBy: { date: "asc" },
    }),
  ]);

  return NextResponse.json({
    ok: true,
    staff: staff.map((s) => ({
      id: s.id,
      name: s.name,
      slug: s.slug,
      color: s.color,
      active: s.active,
      displayOrder: s.displayOrder,
      patterns: s.patterns
        .map((p) => ({
          dayOfWeek: p.dayOfWeek,
          startTime: p.startTime,
          endTime: p.endTime,
        }))
        .sort((a, b) => a.dayOfWeek - b.dayOfWeek),
    })),
    shifts: shifts.map((sh) => ({
      id: sh.id,
      staffId: sh.staffId,
      staffName: sh.staff.name,
      date: sh.date.toISOString(),
      startTime: sh.startTime,
      endTime: sh.endTime,
      note: sh.note,
    })),
    timeOff: timeOff.map((off) => ({
      id: off.id,
      staffId: off.staffId,
      staffName: off.staff.name,
      date: off.date.toISOString(),
      reason: off.reason,
    })),
  });
}
