"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import type { BookingStatus } from "@prisma/client";
import { cn } from "@/lib/utils";
import { BookingActions } from "@/components/admin/booking-actions";
import { StatusBadge } from "@/components/admin/status-badge";

export type BookingRow = {
  id: string;
  status: BookingStatus;
  clientName: string;
  clientEmail: string;
  clientPhone: string | null;
  serviceName: string;
  startAt: string;
  endAt: string;
  message: string | null;
};

type FilterKey = "ALL" | BookingStatus;

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: "ALL", label: "All" },
  { key: "PENDING", label: "Pending" },
  { key: "CONFIRMED", label: "Confirmed" },
  { key: "COMPLETED", label: "Completed" },
  { key: "CANCELLED", label: "Cancelled" },
  { key: "NO_SHOW", label: "No show" },
];

const ADELAIDE_TZ = "Australia/Adelaide";

export function BookingsTable({ rows }: { rows: BookingRow[] }) {
  const [filter, setFilter] = useState<FilterKey>("ALL");
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((r) => {
      if (filter !== "ALL" && r.status !== filter) return false;
      if (q) {
        const hay =
          `${r.clientName} ${r.clientEmail} ${r.clientPhone ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [rows, filter, query]);

  return (
    <div className="space-y-4">
      {/* Filter bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          {FILTERS.map((f) => {
            const isActive = filter === f.key;
            const count =
              f.key === "ALL"
                ? rows.length
                : rows.filter((r) => r.status === f.key).length;
            return (
              <button
                key={f.key}
                type="button"
                onClick={() => setFilter(f.key)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                  isActive
                    ? "border-leaf bg-leaf text-base"
                    : "border-nude-dark/40 bg-base text-leather-soft hover:border-leaf/40 hover:text-leather"
                )}
                aria-pressed={isActive}
              >
                {f.label}
                <span
                  className={cn(
                    "rounded-full px-1.5 py-px text-[0.6rem]",
                    isActive
                      ? "bg-base/20 text-base"
                      : "bg-nude/50 text-leather-soft"
                  )}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-72">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-leather-soft">
            <Search className="h-4 w-4" />
          </span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name or email…"
            className="w-full rounded-full border border-nude-dark/40 bg-base py-2 pl-9 pr-4 text-sm text-leather placeholder:text-leather-soft/60 transition-colors focus:border-leaf focus:outline-none focus:ring-2 focus:ring-leaf/25"
          />
        </div>
      </div>

      {/* Table */}
      <div className="rounded-2xl border border-nude-dark/50 bg-base shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full caption-bottom text-sm">
            <thead className="border-b border-nude-dark/40 bg-nude/20">
              <tr className="[&_th]:px-4 [&_th]:py-3 [&_th]:text-left [&_th]:text-[0.65rem] [&_th]:font-semibold [&_th]:uppercase [&_th]:tracking-[0.18em] [&_th]:text-leather-soft">
                <th>Date</th>
                <th>Time</th>
                <th>Client</th>
                <th>Service</th>
                <th>Status</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-nude-dark/25">
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-12 text-center text-sm text-leather-soft"
                  >
                    No bookings match your filters.
                  </td>
                </tr>
              ) : (
                filtered.map((b) => (
                  <TableRow key={b.id} booking={b} />
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
      <p className="text-xs text-leather-soft/80">
        Showing {filtered.length} of {rows.length} bookings. Times are shown in
        Adelaide local time.
      </p>
    </div>
  );
}

function TableRow({ booking }: { booking: BookingRow }) {
  const start = new Date(booking.startAt);
  const dateStr = new Intl.DateTimeFormat("en-AU", {
    timeZone: ADELAIDE_TZ,
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(start);
  const timeStr = new Intl.DateTimeFormat("en-AU", {
    timeZone: ADELAIDE_TZ,
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(start);

  return (
    <tr className="transition-colors hover:bg-nude/15 [&_td]:px-4 [&_td]:py-3 [&_td]:align-middle">
      <td className="whitespace-nowrap text-leather">{dateStr}</td>
      <td className="whitespace-nowrap font-medium text-leather">{timeStr}</td>
      <td className="whitespace-nowrap">
        <div className="flex flex-col">
          <span className="font-medium text-leather">{booking.clientName}</span>
          <span className="text-xs text-leather-soft">
            {booking.clientEmail}
          </span>
        </div>
      </td>
      <td className="whitespace-nowrap text-leather">{booking.serviceName}</td>
      <td>
        <StatusBadge status={booking.status} />
      </td>
      <td className="text-right">
        <BookingActions
          bookingId={booking.id}
          currentStatus={booking.status}
        />
      </td>
    </tr>
  );
}

export default BookingsTable;
