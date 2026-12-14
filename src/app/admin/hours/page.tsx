import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  HoursManager,
  type HoursRow,
  type ClosureRow,
} from "@/components/admin/hours-manager";

export const dynamic = "force-dynamic";

const DAY_MS = 24 * 60 * 60 * 1000;

export default async function AdminHoursPage() {
  const session = await getServerSession(authOptions);
  if (!session) {
    redirect("/admin/login");
  }

  const hours = await db.operatingHours.findMany({
    orderBy: { dayOfWeek: "asc" },
  });

  // Always render all 7 rows — the seed should create them, but the salon
  // owner could delete a row via the database. Fall back to sensible defaults.
  const hoursByDay = new Map(hours.map((h) => [h.dayOfWeek, h]));
  const rows: HoursRow[] = Array.from({ length: 7 }, (_, dayOfWeek) => {
    const h = hoursByDay.get(dayOfWeek);
    return {
      id: h?.id ?? null,
      dayOfWeek,
      openTime: h?.openTime ?? "09:00",
      closeTime: h?.closeTime ?? "17:00",
      isActive: h?.isActive ?? false,
    };
  });

  // Closures within the next 30 days (plus a small look-back so a closure
  // added for "today" still appears in the list).
  const now = new Date();
  const start = new Date(now.getTime() - DAY_MS);
  const cutoff = new Date(now.getTime() + 30 * DAY_MS);
  const closures = await db.closure.findMany({
    where: { date: { gte: start, lte: cutoff } },
    orderBy: { date: "asc" },
  });

  const closureRows: ClosureRow[] = closures.map((c) => ({
    id: c.id,
    date: c.date.toISOString(),
    reason: c.reason,
  }));

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <header className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[0.65rem] font-semibold uppercase tracking-[0.28em] text-leaf">
            Opening hours
          </p>
          <h1 className="mt-1 font-serif text-3xl font-medium text-leather sm:text-4xl">
            Weekly hours
          </h1>
          <p className="mt-1 text-sm text-leather-soft">
            The hours the salon is open, used by the booking system to compute
            available times.
          </p>
        </div>
      </header>

      <div className="mt-8">
        <HoursManager hours={rows} closures={closureRows} />
      </div>
    </div>
  );
}
