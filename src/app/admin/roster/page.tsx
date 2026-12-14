import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { adelaideDateToUtc, formatAdelaideDate } from "@/lib/adelaide";
import {
  RosterManager,
  type RosterStaffRow,
  type ShiftRow,
  type TimeOffRow,
} from "@/components/admin/roster-manager";

export const dynamic = "force-dynamic";

function addDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + days);
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
}

export default async function AdminRosterPage() {
  const session = await getServerSession(authOptions);
  if (!session) {
    redirect("/admin/login");
  }

  // Upcoming window: next 60 days, plus a one-day look-back so entries
  // added for "today" still appear in the lists.
  const todayKey = formatAdelaideDate(new Date());
  const startUtc = adelaideDateToUtc(addDays(todayKey, -1), "00:00");
  const endUtc = adelaideDateToUtc(addDays(todayKey, 60), "00:00");

  const [staff, shifts, timeOff] = await Promise.all([
    db.staff.findMany({
      orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
      include: { patterns: true },
    }),
    db.staffShift.findMany({
      where: { date: { gte: startUtc, lte: endUtc } },
      include: { staff: true },
      orderBy: [{ date: "asc" }, { startTime: "asc" }],
    }),
    db.staffTimeOff.findMany({
      where: { date: { gte: startUtc, lte: endUtc } },
      include: { staff: true },
      orderBy: { date: "asc" },
    }),
  ]);

  const staffRows: RosterStaffRow[] = staff.map((s) => ({
    id: s.id,
    name: s.name,
    slug: s.slug,
    color: s.color,
    active: s.active,
    displayOrder: s.displayOrder,
    patterns: s.patterns
      .map((p) => ({
        dayOfWeek: p.dayOfWeek,
        startTime: p.startTime,
        endTime: p.endTime,
      }))
      .sort((a, b) => a.dayOfWeek - b.dayOfWeek),
  }));

  const shiftRows: ShiftRow[] = shifts.map((sh) => ({
    id: sh.id,
    staffId: sh.staffId,
    staffName: sh.staff.name,
    date: sh.date.toISOString(),
    startTime: sh.startTime,
    endTime: sh.endTime,
    note: sh.note,
  }));

  const timeOffRows: TimeOffRow[] = timeOff.map((off) => ({
    id: off.id,
    staffId: off.staffId,
    staffName: off.staff.name,
    date: off.date.toISOString(),
    reason: off.reason,
  }));

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <header className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[0.65rem] font-semibold uppercase tracking-[0.28em] text-leaf">
            Roster
          </p>
          <h1 className="mt-1 font-serif text-3xl font-medium text-leather sm:text-4xl">
            Staff roster
          </h1>
          <p className="mt-1 text-sm text-leather-soft">
            When each technician actually works. Bookings only show times the
            salon has someone rostered — set the weekly pattern once, then
            adjust with one-off shifts and days off.
          </p>
        </div>
      </header>

      <div className="mt-8">
        <RosterManager staff={staffRows} shifts={shiftRows} timeOff={timeOffRows} />
      </div>
    </div>
  );
}
