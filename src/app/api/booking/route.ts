/**
 * Booking API
 *  POST   /api/booking          — create a new booking (public)
 *  GET    /api/booking          — list bookings (admin only)
 *  PATCH  /api/booking/[id]     — update status (admin only)
 */

import { NextResponse } from "next/server";
import { z } from "zod";
import { randomBytes } from "node:crypto";
import { db } from "@/lib/db";
import { assertSlotBookable, formatAdelaideDate, formatAdelaideTime } from "@/lib/availability";
import { sendOwnerAlert, sendClientConfirmation } from "@/lib/email";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

const bookingSchema = z.object({
  serviceSlug: z.string().min(1),
  startAt: z.string().datetime(),
  name: z.string().trim().min(1, "Name is required."),
  email: z.string().trim().email("A valid email is required."),
  phone: z.string().trim().optional(),
  message: z.string().trim().optional(),
  staffSlug: z.string().nullable().optional(),
  marketingConsent: z.boolean().optional().default(false),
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

  const parsed = bookingSchema.safeParse(body);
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
  const data = parsed.data;

  // Resolve the service.
  const service = await db.service.findUnique({
    where: { slug: data.serviceSlug },
  });
  if (!service || !service.active) {
    return NextResponse.json(
      { ok: false, error: "That service is no longer available." },
      { status: 404 }
    );
  }

  const startAt = new Date(data.startAt);
  const endAt = new Date(startAt.getTime() + service.durationMin * 60 * 1000);

  // Resolve the optional staff member. If a slug is supplied, the staff
  // member must exist and be active; otherwise the booking is "Any available".
  let staffId: string | null = null;
  let staffName: string | null = null;
  if (data.staffSlug) {
    const staff = await db.staff.findUnique({
      where: { slug: data.staffSlug },
    });
    if (!staff || !staff.active) {
      return NextResponse.json(
        { ok: false, error: "That staff member is no longer available." },
        { status: 422 }
      );
    }
    staffId = staff.id;
    staffName = staff.name;
  }

  // Re-validate the slot against the live availability engine, taking the
  // chosen staff member into account.
  try {
    await assertSlotBookable(startAt, endAt, service, staffId);
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : "That time is no longer available.",
      },
      { status: 409 }
    );
  }

  // Upsert client (match by email — same person returning gets the same row).
  const client = await db.client.upsert({
    where: { email: data.email.toLowerCase() },
    update: {
      name: data.name,
      phone: data.phone || null,
      marketingConsent: data.marketingConsent,
      marketingConsentAt: data.marketingConsent ? new Date() : null,
      marketingConsentIp:
        data.marketingConsent
          ? (request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null)
          : null,
    },
    create: {
      email: data.email.toLowerCase(),
      name: data.name,
      phone: data.phone || null,
      marketingConsent: data.marketingConsent,
      marketingConsentAt: data.marketingConsent ? new Date() : null,
      marketingConsentIp:
        data.marketingConsent
          ? (request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null)
          : null,
    },
  });

  // Generate confirmation & cancellation tokens for email links.
  const confirmToken = randomBytes(24).toString("hex");
  const cancelToken = randomBytes(24).toString("hex");

  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://musenailsttp.com";

  const booking = await db.booking.create({
    data: {
      clientId: client.id,
      serviceId: service.id,
      staffId,
      startAt,
      endAt,
      status: "PENDING",
      clientMessage: data.message || null,
      source: "website",
      confirmToken,
      cancelToken,
    },
    include: { service: true, client: true, staff: true },
  });

  // Fire emails — MUST be awaited so the serverless function stays alive
  // until the SMTP sends complete. Using `void` (fire-and-forget) causes
  // Vercel to kill the process before the emails are sent.
  const adelaideDate = formatAdelaideDate(startAt);
  const adelaideTime = formatAdelaideTime(startAt);
  const emailData = {
    clientName: client.name,
    clientEmail: client.email,
    clientPhone: client.phone ?? undefined,
    serviceName: service.name,
    servicePrice: money(service.priceCents),
    staffName: staffName ?? undefined,
    startAt,
    endAt,
    adelaideDate,
    adelaideTime,
    clientMessage: data.message,
    confirmUrl: `${baseUrl}/admin/bookings/${booking.id}?confirm=${confirmToken}`,
    // Public self-cancellation link — the token itself authorises the
    // cancellation, so no login is required.
    cancelUrl: `${baseUrl}/cancel/${cancelToken}`,
  };
  await sendOwnerAlert(emailData);
  await sendClientConfirmation(emailData);

  return NextResponse.json({
    ok: true,
    id: booking.id,
    status: booking.status,
    startAt: booking.startAt.toISOString(),
    serviceName: service.name,
    staffName: staffName ?? null,
  });
}

export async function GET() {
  // Admin-only — list recent bookings.
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ ok: false, error: "Unauthorized." }, { status: 401 });
  }

  const bookings = await db.booking.findMany({
    orderBy: { startAt: "desc" },
    take: 100,
    include: { service: true, client: true, staff: true },
  });

  return NextResponse.json({
    ok: true,
    bookings: bookings.map((b) => ({
      id: b.id,
      status: b.status,
      clientName: b.client.name,
      clientEmail: b.client.email,
      clientPhone: b.client.phone,
      serviceName: b.service.name,
      staffName: b.staff?.name ?? null,
      startAt: b.startAt.toISOString(),
      endAt: b.endAt.toISOString(),
      message: b.clientMessage,
      createdAt: b.createdAt.toISOString(),
    })),
  });
}
