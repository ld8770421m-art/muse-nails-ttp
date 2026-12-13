import { redirect } from "next/navigation";
import Link from "next/link";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  formatAdelaideDate,
  formatAdelaideTime,
} from "@/lib/availability";
import {
  CalendarDays,
  Clock,
  Users,
  CheckCircle2,
  Hourglass,
  ArrowRight,
} from "lucide-react";
import { StatusBadge } from "@/components/admin/status-badge";

export const dynamic = "force-dynamic";

const DAY_MS = 24 * 60 * 60 * 1000;

export default async function AdminDashboardPage() {
  const session = await getServerSession(authOptions);
  if (!session) {
    redirect("/admin/login");
  }

  const now = new Date();
  const todayKey = formatAdelaideDate(now);

  // Look back 1 day and ahead 8 days so we capture all of today and the week.
  const lookback = new Date(now.getTime() - DAY_MS);
  const lookAhead = new Date(now.getTime() + 8 * DAY_MS);

  const recent = await db.booking.findMany({
    where: { startAt: { gte: lookback, lte: lookAhead } },
    include: { service: true, client: true },
    orderBy: { startAt: "asc" },
  });

  const todayBookings = recent.filter(
    (b) => formatAdelaideDate(b.startAt) === todayKey
  );

  // Build the set of Adelaide date keys for the next 7 days (including today).
  const weekDateKeys = new Set<string>();
  for (let i = 0; i < 7; i++) {
    weekDateKeys.add(formatAdelaideDate(new Date(now.getTime() + i * DAY_MS)));
  }
  const weekBookings = recent.filter((b) =>
    weekDateKeys.has(formatAdelaideDate(b.startAt))
  );

  // Pending & confirmed counts — only upcoming.
  const upcoming = recent.filter((b) => b.startAt.getTime() >= now.getTime());
  const pendingCount = upcoming.filter(
    (b) => b.status === "PENDING"
  ).length;
  const confirmedCount = upcoming.filter(
    (b) => b.status === "CONFIRMED"
  ).length;

  const stats = [
    {
      label: "Today",
      value: todayBookings.length,
      icon: CalendarDays,
      hint: "Bookings scheduled today",
    },
    {
      label: "This week",
      value: weekBookings.length,
      icon: Users,
      hint: "Next 7 days, including today",
    },
    {
      label: "Pending",
      value: pendingCount,
      icon: Hourglass,
      hint: "Awaiting your confirmation",
    },
    {
      label: "Confirmed",
      value: confirmedCount,
      icon: CheckCircle2,
      hint: "Upcoming, confirmed",
    },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <header className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[0.65rem] font-semibold uppercase tracking-[0.28em] text-leaf">
            Dashboard
          </p>
          <h1 className="mt-1 font-serif text-3xl font-medium text-leather sm:text-4xl">
            Welcome back
          </h1>
          <p className="mt-1 text-sm text-leather-soft">
            A calm view of today and the week ahead.
          </p>
        </div>
        <p className="text-sm text-leather-soft">
          {new Intl.DateTimeFormat("en-AU", {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric",
          }).format(now)}
        </p>
      </header>

      {/* Stats */}
      <section className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((s) => (
          <div
            key={s.label}
            className="rounded-2xl border border-nude-dark/50 bg-base p-5 shadow-sm"
          >
            <div className="flex items-center justify-between">
              <span className="text-[0.65rem] font-semibold uppercase tracking-[0.2em] text-leather-soft">
                {s.label}
              </span>
              <s.icon className="h-4 w-4 text-leaf" />
            </div>
            <p className="mt-3 font-serif text-4xl font-semibold text-leather">
              {s.value}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-leather-soft/80">
              {s.hint}
            </p>
          </div>
        ))}
      </section>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        {/* Today's schedule */}
        <section className="rounded-2xl border border-nude-dark/50 bg-base p-6 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-serif text-xl font-semibold text-leather">
                Today’s schedule
              </h2>
              <p className="mt-1 text-xs text-leather-soft">
                Appointments for today, Adelaide time.
              </p>
            </div>
            <Link
              href="/admin/bookings"
              className="inline-flex items-center gap-1 text-xs font-medium text-leaf-dark transition-colors hover:text-leaf"
            >
              All bookings
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>

          {todayBookings.length === 0 ? (
            <div className="mt-5 rounded-xl border border-dashed border-nude-dark/40 bg-nude/10 px-5 py-10 text-center">
              <p className="text-sm text-leather-soft">
                No bookings scheduled for today. A quiet moment to catch up.
              </p>
            </div>
          ) : (
            <ul className="mt-5 divide-y divide-nude-dark/30">
              {todayBookings.map((b) => (
                <li
                  key={b.id}
                  className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-start gap-3">
                    <span className="mt-0.5 flex h-10 w-12 flex-none flex-col items-center justify-center rounded-lg border border-leaf/30 bg-leaf/8 text-leaf-dark">
                      <span className="font-mono text-sm font-semibold leading-none">
                        {formatAdelaideTime(b.startAt)}
                      </span>
                      <span className="mt-0.5 text-[0.55rem] uppercase tracking-[0.18em] text-leaf/80">
                        Adelaide
                      </span>
                    </span>
                    <div>
                      <p className="font-medium text-leather">
                        {b.client.name}
                      </p>
                      <p className="text-xs text-leather-soft">
                        {b.service.name}
                        {b.client.phone
                          ? ` · ${b.client.phone}`
                          : ""}
                      </p>
                      {b.clientMessage && (
                        <p className="mt-1 line-clamp-2 text-xs italic text-leather-soft/80">
                          “{b.clientMessage}”
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="hidden items-center gap-1 text-xs text-leather-soft sm:flex">
                      <Clock className="h-3 w-3" />
                      {b.service.durationMin} min
                    </span>
                    <StatusBadge status={b.status} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Quick links */}
        <aside className="space-y-4">
          <section className="rounded-2xl border border-nude-dark/50 bg-nude/30 p-6 shadow-sm">
            <h2 className="font-serif text-xl font-semibold text-leather">
              Quick links
            </h2>
            <ul className="mt-4 space-y-2">
              {[
                {
                  href: "/admin/bookings",
                  label: "All bookings",
                  hint: "Review and update every appointment",
                },
                {
                  href: "/admin/services",
                  label: "Services",
                  hint: "The menu of treatments and pricing",
                },
                {
                  href: "/admin/hours",
                  label: "Opening hours",
                  hint: "Weekly hours the salon is open",
                },
              ].map((l) => (
                <li key={l.href}>
                  <Link
                    href={l.href}
                    className="group flex items-center justify-between gap-3 rounded-xl border border-nude-dark/40 bg-base/70 px-4 py-3 transition-colors hover:border-leaf/40 hover:bg-base"
                  >
                    <span>
                      <span className="block text-sm font-medium text-leather group-hover:text-leaf-dark">
                        {l.label}
                      </span>
                      <span className="block text-xs text-leather-soft">
                        {l.hint}
                      </span>
                    </span>
                    <ArrowRight className="h-4 w-4 text-leather-soft transition-colors group-hover:text-leaf" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-2xl border border-leaf/30 bg-leaf/8 p-6">
            <h2 className="font-serif text-base font-semibold text-leather">
              Heads up
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-leather-soft">
              New bookings arrive as <strong>Pending</strong>. Confirm them from
              the All bookings page so the time is held for the client.
            </p>
          </section>
        </aside>
      </div>
    </div>
  );
}
