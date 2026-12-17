import Link from "next/link";
import { db } from "@/lib/db";
import { formatAdelaideDate, formatAdelaideTime } from "@/lib/availability";
import { CancelBooking } from "@/components/cancel/cancel-booking";
import { LeafSeal } from "@/components/site/leaf-motif";
import { getBookingState } from "@/lib/cancel-helpers";

export const metadata = {
  title: "Cancel your booking",
  robots: { index: false, follow: false },
};

export default async function CancelPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  const booking = await db.booking.findUnique({
    where: { cancelToken: token },
    include: { service: true, client: true, staff: true },
  });

  const state = getBookingState(booking);
  const clientFirstName = booking?.client.name.split(" ")[0] ?? "";

  return (
    <div className="min-h-screen bg-base">
      <div className="mx-auto flex max-w-xl flex-col items-center px-5 py-16 sm:py-24">
        {/* Brand mark */}
        <Link href="/" className="mb-10 flex items-center gap-3">
          <span className="text-leaf">
            <LeafSeal className="h-10 w-10" />
          </span>
          <span className="flex flex-col leading-none">
            <span className="font-serif text-xl font-semibold text-leather">
              Muse Nails TTP
            </span>
            <span className="mt-1 text-[0.6rem] font-medium uppercase tracking-[0.3em] text-leaf">
              Tea Tree Plus
            </span>
          </span>
        </Link>

        {state === "not-found" && (
          <div className="w-full rounded-2xl border border-nude-dark/50 bg-base p-8 text-center shadow-sm">
            <h1 className="font-serif text-2xl font-semibold text-leather">
              This link isn&apos;t valid
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-leather-soft">
              The cancellation link may have been mistyped or expired. Check
              your booking confirmation email for the correct link, or contact
              us at musenailsttp@gmail.com and we&apos;ll help.
            </p>
            <Link
              href="/"
              className="mt-6 inline-flex items-center rounded-full bg-leaf px-6 py-2.5 text-sm font-medium text-base transition-colors hover:bg-leaf-dark"
            >
              Back to the studio
            </Link>
          </div>
        )}

        {state === "already-cancelled" && (
          <div className="w-full rounded-2xl border border-nude-dark/50 bg-base p-8 text-center shadow-sm">
            <h1 className="font-serif text-2xl font-semibold text-leather">
              Already cancelled
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-leather-soft">
              This booking was cancelled earlier — there&apos;s nothing more to
              do. If you&apos;d like to rebook, we&apos;d love to see you
              again.
            </p>
            <Link
              href="/#contact"
              className="mt-6 inline-flex items-center rounded-full bg-leaf px-6 py-2.5 text-sm font-medium text-base transition-colors hover:bg-leaf-dark"
            >
              Book another time
            </Link>
          </div>
        )}

        {state === "past" && (
          <div className="w-full rounded-2xl border border-nude-dark/50 bg-base p-8 text-center shadow-sm">
            <h1 className="font-serif text-2xl font-semibold text-leather">
              This appointment has already been
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-leather-soft">
              Cancellation links only work for future appointments. If you
              need anything else, contact us at musenailsttp@gmail.com.
            </p>
            <Link
              href="/"
              className="mt-6 inline-flex items-center rounded-full bg-leaf px-6 py-2.5 text-sm font-medium text-base transition-colors hover:bg-leaf-dark"
            >
              Back to the studio
            </Link>
          </div>
        )}

        {state === "completed" && (
          <div className="w-full rounded-2xl border border-nude-dark/50 bg-base p-8 text-center shadow-sm">
            <h1 className="font-serif text-2xl font-semibold text-leather">
              Nothing to cancel
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-leather-soft">
              This appointment has been completed or marked as a no-show, so
              it can&apos;t be cancelled.
            </p>
            <Link
              href="/"
              className="mt-6 inline-flex items-center rounded-full bg-leaf px-6 py-2.5 text-sm font-medium text-base transition-colors hover:bg-leaf-dark"
            >
              Back to the studio
            </Link>
          </div>
        )}

        {state === "cancellable" && booking && (
          <CancelBooking
            token={token}
            clientName={booking.client.name}
            clientFirstName={clientFirstName}
            serviceName={booking.service.name}
            servicePrice={money(booking.service.priceCents)}
            adelaideDate={formatAdelaideDate(booking.startAt)}
            adelaideTime={formatAdelaideTime(booking.startAt)}
            staffName={booking.staff?.name ?? null}
            status={booking.status}
          />
        )}
      </div>
    </div>
  );
}

function money(cents: number): string {
  return new Intl.NumberFormat("en-AU", {
    style: "currency",
    currency: "AUD",
  }).format(cents / 100);
}
