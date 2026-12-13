/**
 * Slots API
 *  GET /api/slots?service=<slug>&date=yyyy-MM-dd
 *  Returns the available 30-min slots for the given Adelaide local date.
 */

import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSlotsForDate } from "@/lib/availability";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const serviceSlug = url.searchParams.get("service");
  const date = url.searchParams.get("date");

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

  const service = await db.service.findUnique({ where: { slug: serviceSlug } });
  if (!service || !service.active) {
    return NextResponse.json(
      { ok: false, error: "Service not found." },
      { status: 404 }
    );
  }

  const slots = await getSlotsForDate(date, service);
  return NextResponse.json({
    ok: true,
    date,
    dayOfWeek: new Date(`${date}T12:00:00Z`).getUTCDay(),
    slots,
  });
}
