/**
 * Hours API
 *  GET   /api/hours   — list all weekly operating hours (public)
 *  PATCH /api/hours   — upsert one day's hours (admin only)
 */

import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

const patchSchema = z.object({
  dayOfWeek: z.number().int().min(0).max(6),
  openTime: z.string().regex(TIME_RE, "Use HH:mm (24-hour)."),
  closeTime: z.string().regex(TIME_RE, "Use HH:mm (24-hour)."),
  isActive: z.boolean(),
});

export async function GET() {
  const hours = await db.operatingHours.findMany({
    orderBy: { dayOfWeek: "asc" },
  });
  return NextResponse.json({
    ok: true,
    hours: hours.map((h) => ({
      id: h.id,
      dayOfWeek: h.dayOfWeek,
      openTime: h.openTime,
      closeTime: h.closeTime,
      isActive: h.isActive,
    })),
  });
}

export async function PATCH(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json(
      { ok: false, error: "Unauthorized." },
      { status: 401 }
    );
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

  const parsed = patchSchema.safeParse(body);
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

  const { dayOfWeek, openTime, closeTime, isActive } = parsed.data;

  // closeTime must be later than openTime.
  const [oh, om] = openTime.split(":").map(Number);
  const [ch, cm] = closeTime.split(":").map(Number);
  if (oh * 60 + om >= ch * 60 + cm) {
    return NextResponse.json(
      { ok: false, error: "Close time must be later than open time." },
      { status: 422 }
    );
  }

  const updated = await db.operatingHours.upsert({
    where: { dayOfWeek },
    update: { openTime, closeTime, isActive },
    create: { dayOfWeek, openTime, closeTime, isActive },
  });

  return NextResponse.json({ ok: true, hours: updated });
}
