/**
 * Slots API
 *  GET /api/slots?service=<slug>&date=yyyy-MM-dd[&staff=<slug>]
 *  Returns the available 30-min slots for the given Adelaide local date.
 *  If `staff` is provided, slots are computed for that technician only.
 */

import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSlotsForDate } from "@/lib/availability";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const serviceSlug = url.searchParams.get("service");
  const date = url.searchParams.get("date");
  const staffSlug = url.searchParams.get("staff");

  if (!serviceSlug || !date) {
    return NextResponse.json(
      { ok: false, error: "Both 'service' and 'date' are required." },
      { status: 400 }
    );
  }

  // Validate date format
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return NextResponse.json(
      { ok: false, error: "Date must be yyyy-MM-dd." },
      { status: 400 }
    );
  }

  const service = await db.service.findUnique({
    where: { slug: serviceSlug },
  });
  if (!service || !service.active) {
    return NextResponse.json(
      { ok: false, error: "Service not found." },
      { status: 404 }
    );
  }

  // Resolve the optional staff member.
  let staffId: string | null = null;
  if (staffSlug) {
    const staff = await db.staff.findUnique({
      where: { slug: staffSlug },
    });
    if (!staff || !staff.active) {
      return NextResponse.json(
        { ok: false, error: "Staff member not found." },
        { status: 404 }
      );
    }
    staffId = staff.id;
  }

  const slots = await getSlotsForDate(date, service, staffId);
  return NextResponse.json({
    ok: true,
    date,
    dayOfWeek: new Date(`${date}T12:00:00Z`).getUTCDay(),
    slots,
  });
}
