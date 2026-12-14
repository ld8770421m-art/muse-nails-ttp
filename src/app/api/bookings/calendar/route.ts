/**
 * Calendar bookings API (admin only)
 *  GET /api/bookings/calendar?start=YYYY-MM-DD&end=YYYY-MM-DD
 *
 * Returns bookings (with service, client, staff) whose startAt falls within
 * the Adelaide-local inclusive date range, plus the operating hours rows so
 * the calendar UI can render the correct time range for the week.
 */

import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { adelaideDateToUtc } from "@/lib/adelaide";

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

  const [bookings, hours] = await Promise.all([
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
  ]);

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
  });
}
