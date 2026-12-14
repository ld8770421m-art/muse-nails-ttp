/**
 * Closures API
 *  GET   /api/closures   — list all closures, ordered by date (public)
 *  POST  /api/closures   — create a closure (admin only)
 *
 * Date strings (yyyy-MM-dd) are converted to a UTC Date at Adelaide
 * midnight, using the same offset trick as `src/lib/availability.ts` so
 * that the stored Date lines up with how the booking engine queries them.
 */

import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { ADELAIDE_TZ } from "@/lib/availability";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const createSchema = z.object({
  date: z.string().regex(DATE_RE, "Date must be yyyy-MM-dd."),
  reason: z.string().trim().optional(),
});

/** Convert a yyyy-MM-dd date string to a UTC Date at Adelaide midnight. */
export function adelaideMidnight(dateStr: string): Date {
  const [y, mo, d] = dateStr.split("-").map(Number);
  // Construct as if Adelaide local at 00:00, then compute the UTC equivalent
  // by comparing against what Intl reports for that wall-clock instant.
  const target = new Date(Date.UTC(y, mo - 1, d, 0, 0, 0, 0));
  const adelaideParts = new Intl.DateTimeFormat("en-US", {
    timeZone: ADELAIDE_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(target);
  const parts: Record<string, number> = {};
  for (const p of adelaideParts) {
    if (p.type !== "literal") {
      const v = p.type === "hour" && p.value === "24" ? 0 : Number(p.value);
      parts[p.type] = v;
    }
  }
  const asAdelaide = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second
  );
  const offsetMs = asAdelaide - target.getTime();
  return new Date(target.getTime() - offsetMs);
}

export async function GET() {
  const closures = await db.closure.findMany({
    orderBy: { date: "asc" },
  });
  return NextResponse.json({
    ok: true,
    closures: closures.map((c) => ({
      id: c.id,
      date: c.date.toISOString(),
      reason: c.reason,
    })),
  });
}

export async function POST(request: Request) {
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

  const date = adelaideMidnight(parsed.data.date);

  // The Closure model has @unique on date — check first so we can return a
  // friendly 409 instead of letting Prisma throw.
  const existing = await db.closure.findFirst({ where: { date } });
  if (existing) {
    return NextResponse.json(
      { ok: false, error: "The salon is already marked closed on that date." },
      { status: 409 }
    );
  }

  const closure = await db.closure.create({
    data: {
      date,
      reason: parsed.data.reason || null,
    },
  });

  return NextResponse.json({ ok: true, closure }, { status: 201 });
}
