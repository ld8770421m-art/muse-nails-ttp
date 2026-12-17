/**
 * Public booking cancellation API
 *  POST /api/booking/cancel — body: { token }
 *
 * The cancel token (a 48-char random hex string unique per booking)
 * IS the authorisation — no login required. Only PENDING or CONFIRMED
 * bookings in the future can be cancelled by the client.
 */

import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { formatAdelaideDate, formatAdelaideTime } from "@/lib/availability";
import { sendOwnerCancellation, sendClientCancellation } from "@/lib/email";

const cancelSchema = z.object({
  token: z.string().min(10),
});

function money(cents: number): string {
  return new Intl.NumberFormat("en-AU", {
    style: "currency",
    currency: "AUD",
  }).format(cents / 100);
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid JSON body." },
      { status: 400 }
    );
  }

  const parsed = cancelSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: "A cancellation token is required." },
      { status: 422 }
    );
  }

  const booking = await db.booking.findUnique({
    where: { cancelToken: parsed.data.token },
    include: { service: true, client: true, staff: true },
  });

  if (!booking) {
    return NextResponse.json(
      { ok: false, error: "This cancellation link isn't valid." },
      { status: 404 }
    );
  }

  if (booking.status === "CANCELLED") {
    return NextResponse.json(
      { ok: false, error: "This booking was already cancelled.", already: true },
      { status: 409 }
    );
  }

  if (booking.status === "COMPLETED" || booking.status === "NO_SHOW") {
    return NextResponse.json(
      { ok: false, error: "This appointment has already been, so it can't be cancelled." },
      { status: 409 }
    );
  }

  // Can't cancel past or imminent appointments.
  if (booking.startAt.getTime() < Date.now()) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "This appointment time has already passed, so it can't be cancelled online. Please contact the studio if you need help.",
      },
      { status: 409 }
    );
  }

  const updated = await db.booking.update({
    where: { id: booking.id },
    data: { status: "CANCELLED", cancelledAt: new Date() },
  });

  // Notify both parties (awaited so the serverless function stays alive).
  const emailData = {
    clientName: booking.client.name,
    clientEmail: booking.client.email,
    clientPhone: booking.client.phone ?? undefined,
    serviceName: booking.service.name,
    servicePrice: money(booking.service.priceCents),
    staffName: booking.staff?.name ?? undefined,
    startAt: booking.startAt,
    endAt: booking.endAt,
    adelaideDate: formatAdelaideDate(booking.startAt),
    adelaideTime: formatAdelaideTime(booking.startAt),
  };
  await sendOwnerCancellation(emailData);
  await sendClientCancellation(emailData);

  return NextResponse.json({
    ok: true,
    booking: {
      serviceName: booking.service.name,
      adelaideDate: emailData.adelaideDate,
      adelaideTime: emailData.adelaideTime,
      cancelledAt: updated.cancelledAt?.toISOString() ?? new Date().toISOString(),
    },
  });
}
