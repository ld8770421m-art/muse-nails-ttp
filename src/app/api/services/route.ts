/**
 * Services API (public)
 *  GET /api/services — list active services for the booking UI
 */

import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET() {
  const services = await db.service.findMany({
    where: { active: true },
    orderBy: { displayOrder: "asc" },
  });
  return NextResponse.json({
    ok: true,
    services: services.map((s) => ({
      slug: s.slug,
      name: s.name,
      description: s.description,
      priceCents: s.priceCents,
      durationMin: s.durationMin,
    })),
  });
}
