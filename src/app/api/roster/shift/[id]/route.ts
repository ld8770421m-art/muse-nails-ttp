/**
 * Roster shift API (admin only)
 *  DELETE /api/roster/shift/[id] — remove a date-specific shift.
 */

import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ ok: false, error: "Unauthorized." }, { status: 401 });
  }

  const existing = await db.staffShift.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json(
      { ok: false, error: "Shift not found." },
      { status: 404 }
    );
  }

  await db.staffShift.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
