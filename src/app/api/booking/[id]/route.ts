/**
 * Booking [id] API (admin only)
 *  PATCH /api/booking/[id]   — change status, reschedule (startAt), or both
 *  DELETE /api/booking/[id]  — hard delete (admin only, for cleaning spam)
 *
 * Rescheduling rules (when startAt is provided):
 *  - The booking must be PENDING or CONFIRMED.
 *  - The new slot is validated with the availability engine
 *    (assertSlotBookable), taking the booking's staff member into account:
 *      · Within operating hours for that Adelaide day, on a non-closed day.
 *      · At least 2 hours lead time (engine rule for future slots).
 *      · If a staff member is assigned, they must be free at the new time;
 *        if unassigned, at least one active staff member must be free.
 *    The booking being moved is excluded from the overlap check so it
 *    never conflicts with itself (excludeBookingId threading).
 *  - The end time is always recalculated from the service duration.
 */

import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { assertSlotBookable } from "@/lib/availability";

const patchSchema = z.object({
  status: z
    .enum(["PENDING", "CONFIRMED", "CANCELLED", "COMPLETED", "NO_SHOW"])
    .optional(),
  staffNotes: z.string().optional(),
  startAt: z.string().datetime().optional(), // ISO UTC — reschedule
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
      { ok: false, error: "Invalid update.", fields: parsed.error.flatten() },
      { status: 422 }
    );
  }

  const existing = await db.booking.findUnique({
    where: { id },
    include: { service: true, staff: true },
  });
  if (!existing) {
    return NextResponse.json({ ok: false, error: "Not found." }, { status: 404 });
  }

  const updates: Record<string, unknown> = {};

  // --- Reschedule (startAt provided) ---
  if (parsed.data.startAt) {
    if (existing.status !== "PENDING" && existing.status !== "CONFIRMED") {
      return NextResponse.json(
        {
          ok: false,
          error: "Only pending or confirmed bookings can be rescheduled.",
        },
        { status: 409 }
      );
    }

    const newStart = new Date(parsed.data.startAt);
    const newEnd = new Date(
      newStart.getTime() + existing.service.durationMin * 60 * 1000
    );

    // Validate through the live availability engine. The booking's own
    // row is excluded (excludeBookingId) so moving it doesn't trip over
    // its current slot.
    try {
      await assertSlotBookable(
        newStart,
        newEnd,
        existing.service,
        existing.staffId,
        id
      );
    } catch (err) {
      return NextResponse.json(
        {
          ok: false,
          error:
            err instanceof Error
              ? err.message
              : "That time is no longer available. Please pick another slot.",
        },
        { status: 409 }
      );
    }

    updates.startAt = newStart;
    updates.endAt = newEnd;
  }

  // --- Status change (optional, can accompany a reschedule) ---
  if (parsed.data.status) {
    updates.status = parsed.data.status;
    if (parsed.data.status === "CONFIRMED" && !existing.confirmedAt) {
      updates.confirmedAt = new Date();
    }
    if (parsed.data.status === "CANCELLED" && !existing.cancelledAt) {
      updates.cancelledAt = new Date();
    }
  }

  if (parsed.data.staffNotes !== undefined) {
    updates.staffNotes = parsed.data.staffNotes;
  }

  if (Object.keys(updates).length === 0) {
    return NextResponse.json(
      { ok: false, error: "Nothing to update." },
      { status: 422 }
    );
  }

  const updated = await db.booking.update({
    where: { id },
    data: updates,
    include: { service: true, client: true, staff: true },
  });

  return NextResponse.json({
    ok: true,
    booking: {
      id: updated.id,
      status: updated.status,
      startAt: updated.startAt.toISOString(),
      endAt: updated.endAt.toISOString(),
      clientName: updated.client.name,
      clientEmail: updated.client.email,
      serviceName: updated.service.name,
      staffName: updated.staff?.name ?? null,
    },
  });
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
