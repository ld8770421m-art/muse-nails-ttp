/**
 * Email service for Muse Nails TTP.
 *
 * Uses Nodemailer with Gmail SMTP (App Password).
 * Two emails fire on a new booking:
 *  1. Salon owner alert → musenailsttp@gmail.com
 *  2. Client confirmation → the email they entered
 *
 * On cancellation:
 *  1. Owner alert → musenailsttp@gmail.com
 *  2. Client confirmation of cancellation
 *
 * If email credentials aren't configured (e.g. during local dev or preview),
 * the functions silently no-op and log the would-be content. This keeps the
 * booking flow working even when SMTP isn't set up — important for the
 * soft-launch phase.
 */

import nodemailer from "nodemailer";

const SALON_EMAIL = "musenailsttp@gmail.com";
const SALON_NAME = "Muse Nails TTP";
const SALON_PHONE = ""; // intentionally blank — phone not published
const SALON_ADDRESS = "Shop 22, Tea Tree Plus (TTP), Modbury SA 5092";

function getTransport() {
  const user = process.env.GMAIL_USER;
  const pass = process.env.GMAIL_APP_PASSWORD;
  if (!user || !pass) return null;

  // Use explicit host/port/security instead of `service: "gmail"`.
  // Vercel serverless functions can't reliably connect to Gmail's SMTP
  // on port 465 (implicit SSL) — the TLS handshake times out.
  // Port 587 with STARTTLS works reliably on Vercel.
  return nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 587,
    secure: false, // true for port 465 (SSL), false for port 587 (STARTTLS)
    requireTLS: true,
    auth: { user, pass },
    connectionTimeout: 10000, // 10s — fail fast on Vercel
    greetingTimeout: 10000,
    socketTimeout: 10000,
  });
}

type BookingEmailData = {
  clientName: string;
  clientEmail: string;
  clientPhone?: string;
  serviceName: string;
  servicePrice: string;
  staffName?: string;
  startAt: Date;
  endAt: Date;
  adelaideDate: string;
  adelaideTime: string;
  clientMessage?: string;
  confirmUrl?: string;
  cancelUrl?: string;
};

function formatAdelaide(date: Date): { date: string; time: string } {
  const dateStr = new Intl.DateTimeFormat("en-AU", {
    timeZone: "Australia/Adelaide",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
  const timeStr = new Intl.DateTimeFormat("en-AU", {
    timeZone: "Australia/Adelaide",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(date);
  return { date: dateStr, time: timeStr };
}

/**
 * Send the salon owner an alert that a new booking came in.
 */
export async function sendOwnerAlert(d: BookingEmailData): Promise<void> {
  const transport = getTransport();
  if (!transport) {
    console.log(
      "[email] GMAIL_USER/GMAIL_APP_PASSWORD not set — skipping owner alert.",
      { to: SALON_EMAIL, subject: `New booking — ${d.clientName}` }
    );
    return;
  }

  const body = [
    `New booking received at ${new Date().toISOString()}`,
    ``,
    `Client: ${d.clientName}`,
    `Email: ${d.clientEmail}`,
    d.clientPhone ? `Phone: ${d.clientPhone}` : `Phone: (not provided)`,
    ``,
    `Service: ${d.serviceName} (${d.servicePrice})`,
    `With: ${d.staffName ?? "Any available technician"}`,
    `When: ${d.adelaideDate} at ${d.adelaideTime} (Adelaide)`,
    d.clientMessage ? `Message: ${d.clientMessage}` : `Message: (none)`,
    ``,
    d.confirmUrl ? `Confirm: ${d.confirmUrl}` : ``,
    d.cancelUrl ? `Cancel:  ${d.cancelUrl}` : ``,
    ``,
    `— Muse Nails TTP website`,
  ].join("\n");

  try {
    await transport.sendMail({
      from: `"${SALON_NAME}" <${SALON_EMAIL}>`,
      to: SALON_EMAIL,
      subject: `New booking — ${d.clientName} · ${d.adelaideDate} ${d.adelaideTime}`,
      text: body,
    });
    console.log("[email] Owner alert sent.");
  } catch (err) {
    console.error("[email] Owner alert failed:", err);
  }
}

/**
 * Send the client a friendly confirmation email.
 * Bookings start as PENDING — the email makes that clear.
 */
export async function sendClientConfirmation(d: BookingEmailData): Promise<void> {
  const transport = getTransport();
  if (!transport) {
    console.log(
      "[email] GMAIL_USER/GMAIL_APP_PASSWORD not set — skipping client confirmation.",
      { to: d.clientEmail }
    );
    return;
  }

  const body = [
    `Hi ${d.clientName},`,
    ``,
    `Thanks for booking with Muse Nails TTP — we've received your request.`,
    ``,
    `Service: ${d.serviceName} (${d.servicePrice})`,
    `When:    ${d.adelaideDate} at ${d.adelaideTime} (Adelaide)`,
    `Where:   ${SALON_ADDRESS}`,
    ``,
    `Your booking is currently pending confirmation. We'll reply within 24 hours to confirm your appointment.`,
    ``,
    d.cancelUrl
      ? `Need to cancel? Use this private link: ${d.cancelUrl}`
      : `Need to change or cancel? Just reply to this email or write to ${SALON_EMAIL}.`,
    d.cancelUrl
      ? `(Want a different time instead? Reply to this email and we'll find one that suits.)`
      : ``,
    ``,
    `See you soon,`,
    `The Muse Nails TTP team`,
  ].join("\n");

  try {
    await transport.sendMail({
      from: `"${SALON_NAME}" <${SALON_EMAIL}>`,
      to: d.clientEmail,
      subject: `Your booking request — ${d.adelaideDate} at ${d.adelaideTime}`,
      text: body,
      replyTo: SALON_EMAIL,
    });
    console.log("[email] Client confirmation sent.");
  } catch (err) {
    console.error("[email] Client confirmation failed:", err);
  }
}

/**
 * Notify the owner that a client cancelled their own booking.
 */
export async function sendOwnerCancellation(d: BookingEmailData): Promise<void> {
  const transport = getTransport();
  if (!transport) {
    console.log(
      "[email] GMAIL_USER/GMAIL_APP_PASSWORD not set — skipping owner cancellation alert.",
      { to: SALON_EMAIL, subject: `Booking cancelled — ${d.clientName}` }
    );
    return;
  }

  const body = [
    `A booking was cancelled by the client at ${new Date().toISOString()}`,
    ``,
    `Client: ${d.clientName}`,
    `Email: ${d.clientEmail}`,
    ``,
    `Service: ${d.serviceName}`,
    `With: ${d.staffName ?? "Any available technician"}`,
    `When: ${d.adelaideDate} at ${d.adelaideTime} (Adelaide)`,
    ``,
    `The slot is now free for rebooking.`,
    ``,
    `— Muse Nails TTP website`,
  ].join("\n");

  try {
    await transport.sendMail({
      from: `"${SALON_NAME}" <${SALON_EMAIL}>`,
      to: SALON_EMAIL,
      subject: `Booking cancelled — ${d.clientName} · ${d.adelaideDate} ${d.adelaideTime}`,
      text: body,
    });
    console.log("[email] Owner cancellation alert sent.");
  } catch (err) {
    console.error("[email] Owner cancellation alert failed:", err);
  }
}

/**
 * Confirm to the client that their booking has been cancelled.
 */
export async function sendClientCancellation(d: BookingEmailData): Promise<void> {
  const transport = getTransport();
  if (!transport) {
    console.log(
      "[email] GMAIL_USER/GMAIL_APP_PASSWORD not set — skipping client cancellation confirmation.",
      { to: d.clientEmail }
    );
    return;
  }

  const body = [
    `Hi ${d.clientName},`,
    ``,
    `This confirms your booking has been cancelled:`,
    ``,
    `Service: ${d.serviceName}`,
    `When:    ${d.adelaideDate} at ${d.adelaideTime} (Adelaide)`,
    ``,
    `If you'd like to book another time, visit musenailsttp.com or reply to this email — we'd love to see you again.`,
    ``,
    `Warm regards,`,
    `The Muse Nails TTP team`,
  ].join("\n");

  try {
    await transport.sendMail({
      from: `"${SALON_NAME}" <${SALON_EMAIL}>`,
      to: d.clientEmail,
      subject: `Booking cancelled — ${d.adelaideDate} at ${d.adelaideTime}`,
      text: body,
      replyTo: SALON_EMAIL,
    });
    console.log("[email] Client cancellation confirmation sent.");
  } catch (err) {
    console.error("[email] Client cancellation confirmation failed:", err);
  }
}
