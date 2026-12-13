import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { BookingsTable, type BookingRow } from "@/components/admin/bookings-table";

export const dynamic = "force-dynamic";

export default async function AdminBookingsPage() {
  const session = await getServerSession(authOptions);
  if (!session) {
    redirect("/admin/login");
  }

  const bookings = await db.booking.findMany({
    orderBy: { startAt: "asc" },
    take: 100,
    include: { service: true, client: true },
  });

  const rows: BookingRow[] = bookings.map((b) => ({
    id: b.id,
    status: b.status,
    clientName: b.client.name,
    clientEmail: b.client.email,
    clientPhone: b.client.phone,
    serviceName: b.service.name,
    startAt: b.startAt.toISOString(),
    endAt: b.endAt.toISOString(),
    message: b.clientMessage,
  }));

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <header className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[0.65rem] font-semibold uppercase tracking-[0.28em] text-leaf">
            Bookings
          </p>
          <h1 className="mt-1 font-serif text-3xl font-medium text-leather sm:text-4xl">
            All bookings
          </h1>
          <p className="mt-1 text-sm text-leather-soft">
            The next 100 appointments, oldest first. Use the actions menu to
            confirm, cancel or update each one.
          </p>
        </div>
      </header>

      <div className="mt-8">
        <BookingsTable rows={rows} />
      </div>
    </div>
  );
}
