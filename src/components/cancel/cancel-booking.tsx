"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Loader2, CheckCircle2 } from "lucide-react";

type CancelBookingProps = {
  token: string;
  clientName: string;
  clientFirstName: string;
  serviceName: string;
  servicePrice: string;
  adelaideDate: string;
  adelaideTime: string;
  staffName: string | null;
  status: string;
};

export function CancelBooking(props: CancelBookingProps) {
  const [submitting, setSubmitting] = useState(false);
  const [cancelled, setCancelled] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onCancel() {
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/booking/cancel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: props.token }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok: boolean;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        throw new Error(
          data.error ?? `Request failed (${res.status}). Please try again.`
        );
      }
      setCancelled(true);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Something went wrong. Please try again.";
      setError(message);
      toast.error("Couldn't cancel the booking.", { description: message });
    } finally {
      setSubmitting(false);
    }
  }

  // ---- Already cancelled via this page ----
  if (cancelled) {
    return (
      <div className="w-full rounded-2xl border border-leaf/40 bg-base p-8 text-center shadow-sm">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-leaf/12 text-leaf">
          <CheckCircle2 className="h-6 w-6" />
        </span>
        <h1 className="mt-5 font-serif text-2xl font-semibold text-leather">
          Your booking is cancelled
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-leather-soft">
          We&apos;ve sent a confirmation to your email. The slot is now free
          for someone else.
        </p>
        <a
          href="/#contact"
          className="mt-6 inline-flex items-center rounded-full bg-leaf px-6 py-2.5 text-sm font-medium text-base transition-colors hover:bg-leaf-dark"
        >
          Book another time
        </a>
      </div>
    );
  }

  // ---- Confirmation view ----
  return (
    <div className="w-full space-y-5">
      <div className="rounded-2xl border border-nude-dark/50 bg-base shadow-sm">
        <header className="border-b border-nude-dark/30 px-6 py-5 text-center">
          <h1 className="font-serif text-2xl font-semibold text-leather">
            Hi {props.clientFirstName}, need to cancel?
          </h1>
          <p className="mt-2 text-sm text-leather-soft">
            Your{" "}
            {props.status === "PENDING" ? "requested" : "confirmed"}{" "}
            appointment:
          </p>
        </header>

        <dl className="space-y-3 px-6 py-5">
          <div className="flex items-baseline justify-between gap-4 text-sm">
            <dt className="text-leather-soft">Service</dt>
            <dd className="text-right font-medium text-leather">
              {props.serviceName} ({props.servicePrice})
            </dd>
          </div>
          <div className="flex items-baseline justify-between gap-4 text-sm">
            <dt className="text-leather-soft">When</dt>
            <dd className="text-right font-medium text-leather">
              {props.adelaideDate} at {props.adelaideTime}
            </dd>
          </div>
          <div className="flex items-baseline justify-between gap-4 text-sm">
            <dt className="text-leather-soft">With</dt>
            <dd className="text-right font-medium text-leather">
              {props.staffName ?? "Any available technician"}
            </dd>
          </div>
        </dl>

        <div className="border-t border-nude-dark/30 bg-nude/20 px-6 py-4">
          <p className="text-xs leading-relaxed text-leather-soft">
            Cancelling frees the slot for another client — a quick heads-up is
            always appreciated. Rather change your time? Reply to your
            confirmation email and we&apos;ll find one that suits.
          </p>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-destructive/40 bg-destructive/8 px-4 py-3 text-sm text-leather">
          {error}
        </div>
      )}

      <div className="flex flex-col gap-3 sm:flex-row-reverse">
        <button
          type="button"
          onClick={onCancel}
          disabled={submitting}
          className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-destructive px-6 py-3 text-sm font-medium text-base shadow-sm transition-colors hover:bg-destructive/90 disabled:cursor-not-allowed disabled:opacity-70 sm:w-auto"
        >
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Cancelling
            </>
          ) : (
            "Yes, cancel my booking"
          )}
        </button>
        <a
          href="/"
          className="inline-flex w-full items-center justify-center rounded-full border border-nude-dark/40 bg-base px-6 py-3 text-sm font-medium text-leather transition-colors hover:border-leaf/40 hover:text-leaf-dark sm:w-auto"
        >
          No, keep my booking
        </a>
      </div>
    </div>
  );
}

export default CancelBooking;
