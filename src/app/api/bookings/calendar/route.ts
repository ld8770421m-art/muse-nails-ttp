/**
 * Calendar bookings API (admin only)
 *  GET /api/bookings/calendar?start=YYYY-MM-DD&end=YYYY-MM-DD
 *
 * Returns bookings (with service, client, staff) whose startAt falls within
 * the Adelaide-local inclusive date range, plus the operating hours rows so
 * the calendar UI can render the correct time range for the week, and a
 * `rosteredByDay` map of which ACTIVE staff are rostered each day (from the
 * weekly patterns / date shifts / time off) so the week view can show
 * roster dots in the day headers.
 */

import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { adelaideDateToUtc } from "@/lib/adelaide";
import { resolveStaffWindow } from "@/lib/availability";

function addDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + days);
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
}

export async function GET(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ ok: false, error: "Unauthorized." }, { status: 401 });
  }

  const url = new URL(request.url);
  const start = url.searchParams.get("start");
  const end = url.searchParams.get("end");

  if (!start || !end) {
    return NextResponse.json(
      { ok: false, error: "Both 'start' and 'end' (yyyy-MM-dd) are required." },
      { status: 400 }
    );
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || !/^\d{4}-\d{2}-\d{2}$/.test(end)) {
    return NextResponse.json(
      { ok: false, error: "Dates must be yyyy-MM-dd." },
      { status: 400 }
    );
  }

  // Inclusive start (Adelaide midnight), exclusive end (end date + 1 day).
  const rangeStartUtc = adelaideDateToUtc(start, "00:00");
  const rangeEndUtc = adelaideDateToUtc(addDays(end, 1), "00:00");

  const [bookings, hours, rosterStaff, patterns, rosterShifts, rosterTimeOff] =
    await Promise.all([
      db.booking.findMany({
        where: {
          AND: [
            { startAt: { gte: rangeStartUtc } },
            { startAt: { lt: rangeEndUtc } },
          ],
        },
        include: {
          service: true,
          client: true,
          staff: true,
        },
        orderBy: { startAt: "asc" },
      }),
      db.operatingHours.findMany({ orderBy: { dayOfWeek: "asc" } }),
      db.staff.findMany({
        where: { active: true },
        orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
      }),
      db.staffPattern.findMany(),
      db.staffShift.findMany({
        where: { date: { gte: rangeStartUtc, lt: rangeEndUtc } },
      }),
      db.staffTimeOff.findMany({
        where: { date: { gte: rangeStartUtc, lt: rangeEndUtc } },
      }),
    ]);

  // Which active staff are rostered on each Adelaide date key in the range
  // (covers the week view's 7 days and the month grid's full span).
  const rosteredByDay: Record<
    string,
    { staffId: string; staffName: string; color: string }[]
  > = {};
  {
    let cursor = start;
    let guard = 0;
    while (cursor <= end && guard < 100) {
      const dow = new Date(`${cursor}T12:00:00Z`).getUTCDay();
      const dayStart = adelaideDateToUtc(cursor, "00:00");
      const entries: { staffId: string; staffName: string; color: string }[] =
        [];
      for (const s of rosterStaff) {
        const pattern =
          patterns.find(
            (p) => p.staffId === s.id && p.dayOfWeek === dow
          ) ?? null;
        const shift =
          rosterShifts.find(
            (sh) =>
              sh.staffId === s.id && sh.date.getTime() === dayStart.getTime()
          ) ?? null;
        const off = rosterTimeOff.some(
          (o) => o.staffId === s.id && o.date.getTime() === dayStart.getTime()
        );
        const window = resolveStaffWindow(pattern, shift, off);
        if (window) {
          entries.push({
            staffId: s.id,
            staffName: s.name,
            color: s.color ?? "#4A7C59",
          });
        }
      }
      if (entries.length > 0) rosteredByDay[cursor] = entries;
      cursor = addDays(cursor, 1);
      guard += 1;
    }
  }

  return NextResponse.json({
    ok: true,
    bookings: bookings.map((b) => ({
      id: b.id,
      startAt: b.startAt.toISOString(),
      endAt: b.endAt.toISOString(),
      status: b.status,
      clientName: b.client.name,
      clientEmail: b.client.email,
      clientPhone: b.client.phone,
      serviceName: b.service.name,
      serviceDurationMin: b.service.durationMin,
      staffId: b.staffId,
      staffName: b.staff?.name ?? null,
      staffColor: b.staff?.color ?? null,
      clientMessage: b.clientMessage,
    })),
    hours: hours.map((h) => ({
      dayOfWeek: h.dayOfWeek,
      openTime: h.openTime,
      closeTime: h.closeTime,
      isActive: h.isActive,
    })),
    rosteredByDay,
  });
}
