/**
 * Booking [id] API (admin only)
 *  PATCH /api/booking/[id]   — change status (confirm, cancel, complete, no-show)
 *  DELETE /api/booking/[id]  — hard delete (admin only, for cleaning spam)
 */

import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

const patchSchema = z.object({
  status: z.enum(["PENDING", "CONFIRMED", "CANCELLED", "COMPLETED", "NO_SHOW"]),
  staffNotes: z.string().optional(),
});

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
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

  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: "Invalid status.", fields: parsed.error.flatten() },
      { status: 422 }
    );
  }

  const existing = await db.booking.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ ok: false, error: "Not found." }, { status: 404 });
  }

  const updates: Record<string, unknown> = {
    status: parsed.data.status,
    staffNotes: parsed.data.staffNotes ?? existing.staffNotes,
  };
  if (parsed.data.status === "CONFIRMED" && !existing.confirmedAt) {
    updates.confirmedAt = new Date();
  }
  if (parsed.data.status === "CANCELLED" && !existing.cancelledAt) {
    updates.cancelledAt = new Date();
  }

  const updated = await db.booking.update({
    where: { id },
    data: updates,
  });

  return NextResponse.json({ ok: true, booking: updated });
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ ok: false, error: "Unauthorized." }, { status: 401 });
  }

  await db.booking.delete({ where: { id } }).catch(() => null);
  return NextResponse.json({ ok: true });
}
