/**
 * Staff [slug] API (admin only)
 *  PATCH   /api/staff/[slug]  — update a staff member
 *  DELETE  /api/staff/[slug]  — hard delete (refuses if bookings exist)
 */

import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

const HEX_RE = /^#[0-9a-f]{6}$/i;

const patchSchema = z.object({
  name: z.string().trim().min(1).optional(),
  bio: z.string().trim().nullable().optional(),
  color: z
    .string()
    .regex(HEX_RE, "Colour must be a hex like #4a7c59.")
    .nullable()
    .optional(),
  active: z.boolean().optional(),
  displayOrder: z.number().int().optional(),
});

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;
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

  const existing = await db.staff.findUnique({ where: { slug } });
  if (!existing) {
    return NextResponse.json(
      { ok: false, error: "Staff member not found." },
      { status: 404 }
    );
  }

  const updated = await db.staff.update({
    where: { slug },
    data: parsed.data,
  });

  return NextResponse.json({ ok: true, staff: updated });
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json(
      { ok: false, error: "Unauthorized." },
      { status: 401 }
    );
  }

  const existing = await db.staff.findUnique({ where: { slug } });
  if (!existing) {
    return NextResponse.json(
      { ok: false, error: "Staff member not found." },
      { status: 404 }
    );
  }

  const bookingCount = await db.booking.count({
    where: { staffId: existing.id },
  });

  if (bookingCount > 0) {
    return NextResponse.json(
      {
        ok: false,
        error: `${existing.name} has ${bookingCount} booking${
          bookingCount === 1 ? "" : "s"
        } and can’t be deleted. Consider hiding them instead by switching “Active” off.`,
      },
      { status: 409 }
    );
  }

  await db.staff.delete({ where: { slug } });

  return NextResponse.json({ ok: true });
}
