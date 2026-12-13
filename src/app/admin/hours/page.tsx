import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { Clock } from "lucide-react";

export const dynamic = "force-dynamic";

const DAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

function format12h(hhmm: string): string {
  const [h, m] = hhmm.split(":").map(Number);
  const ampm = h >= 12 ? "pm" : "am";
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${m.toString().padStart(2, "0")} ${ampm}`;
}

export default async function AdminHoursPage() {
  const session = await getServerSession(authOptions);
  if (!session) {
    redirect("/admin/login");
  }

  const hours = await db.operatingHours.findMany({
    orderBy: { dayOfWeek: "asc" },
  });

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

      <div className="mt-6 rounded-2xl border border-leaf/30 bg-leaf/8 px-5 py-4 text-sm leading-relaxed text-leather-soft">
        <p>
          Edit hours by updating{" "}
          <code className="rounded bg-base/60 px-1.5 py-0.5 font-mono text-[0.75rem] text-leather">
            prisma/seed.ts
          </code>{" "}
          and re-running{" "}
          <code className="rounded bg-base/60 px-1.5 py-0.5 font-mono text-[0.75rem] text-leather">
            bun run db:seed
          </code>
          . Inline editing will arrive in a future release.
        </p>
      </div>

      <div className="mt-6 overflow-hidden rounded-2xl border border-nude-dark/50 bg-base shadow-sm">
        <ul className="divide-y divide-nude-dark/25">
          {hours.map((h) => {
            const closed = !h.isActive;
            return (
              <li
                key={h.id}
                className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 flex-none items-center justify-center rounded-full bg-leaf/12 text-leaf">
                    <Clock className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="font-medium text-leather">
                      {DAY_NAMES[h.dayOfWeek]}
                    </p>
                    <p className="text-xs text-leather-soft">
                      {closed
                        ? "Salon closed"
                        : `${format12h(h.openTime)} — ${format12h(h.closeTime)}`}
                    </p>
                  </div>
                </div>
                <span
                  className={
                    closed
                      ? "inline-flex items-center rounded-full border border-nude-dark/40 bg-nude/40 px-2.5 py-0.5 text-[0.65rem] font-semibold uppercase tracking-[0.12em] text-leather-soft"
                      : "inline-flex items-center rounded-full border border-leaf/40 bg-leaf-light/25 px-2.5 py-0.5 text-[0.65rem] font-semibold uppercase tracking-[0.12em] text-leaf-dark"
                  }
                >
                  {closed ? "Closed" : "Open"}
                </span>
              </li>
            );
          })}
        </ul>
      </div>

      <p className="mt-4 text-xs leading-relaxed text-leather-soft/80">
        Times are Adelaide local. Closed days show no available times in the
        booking widget. Public holidays and one-off closures can be added via
        the <code className="font-mono">Closure</code> model in the database.
      </p>
    </div>
  );
}
