"use client";

/**
 * Admin calendar — Muse Nails TTP.
 *
 * Month and week views over the salon's bookings, all rendered in Adelaide
 * local time (bookings are stored in UTC).
 *
 * - Month view: 7-column Mon–Sun grid; up to 3 event chips per day with a
 *   "+N more" overflow; clicking a day (or chip) opens that week.
 * - Week view: time grid with 30-minute rows (SLOT_H px per row), a left
 *   time gutter, a "now" line on today's column, and event blocks laid out
 *   from the booking's start time and the service duration.
 * - Rescheduling: native HTML5 drag-and-drop on the week grid. The drop
 *   target's bounding rect is turned back into a day + 30-minute slot, the
 *   Adelaide wall-clock time is converted to UTC with adelaideDateToUtc,
 *   and PATCH /api/booking/[id] re-validates the slot server-side.
 * - Touch/keyboard fallback: clicking an event opens a details dialog with
 *   quick status actions (Confirm / Cancel).
 *
 * All calendar-date math works on "date keys" (yyyy-MM-dd) backed by
 * UTC-noon Dates so no local-browser timezone can shift a day.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { DragEvent } from "react";
import { Check, ChevronLeft, ChevronRight, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import type { BookingStatus } from "@prisma/client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { StatusBadge } from "@/components/admin/status-badge";
import { cn } from "@/lib/utils";
import {
  ADELAIDE_TZ,
  adelaideDateToUtc,
  formatAdelaideDate,
  formatAdelaideTime,
  parseTimeToMinutes,
} from "@/lib/adelaide";

/* ----------------------------------------------------------------
   Types & constants
----------------------------------------------------------------- */

export type CalendarBooking = {
  id: string;
  /** ISO UTC */
  startAt: string;
  /** ISO UTC */
  endAt: string;
  status: BookingStatus;
  clientName: string;
  clientEmail: string;
  serviceName: string;
  serviceDurationMin: number;
  staffId: string | null;
  staffName: string | null;
  staffColor: string | null;
  clientMessage: string | null;
};

export type CalendarHours = {
  dayOfWeek: number;
  openTime: string;
  closeTime: string;
  isActive: boolean;
};

/** An active technician rostered on a given day (from the roster APIs). */
export type RosteredStaff = {
  staffId: string;
  staffName: string;
  color: string;
};

type CalendarResponse =
  | {
      ok: true;
      bookings: CalendarBooking[];
      hours: CalendarHours[];
      rosteredByDay?: Record<string, RosteredStaff[]>;
    }
  | { ok: false; error?: string };

type PatchResponse =
  | { ok: true; booking: { id: string; startAt: string } }
  | { ok: false; error?: string };

/** Pixel height of one 30-minute row. */
const SLOT_H = 36;
/** Width of the left time-gutter column. */
const GUTTER_W = 56;
/** Minimum width of one day column (week view scrolls horizontally). */
const MIN_COL_W = 120;
/** Minimum rendered height of an event block. */
const MIN_EVENT_H = 26;
/** Percentage width of one day column inside the slots area. */
const COL_PCT = 100 / 7;

const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

/* ----------------------------------------------------------------
   Formatters (Adelaide for booking instants, UTC for date keys)
----------------------------------------------------------------- */

const time12Fmt = new Intl.DateTimeFormat("en-AU", {
  timeZone: ADELAIDE_TZ,
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});
const dayShortFmt = new Intl.DateTimeFormat("en-AU", {
  timeZone: ADELAIDE_TZ,
  weekday: "short",
  day: "numeric",
  month: "short",
});
const movedFmt = new Intl.DateTimeFormat("en-AU", {
  timeZone: ADELAIDE_TZ,
  weekday: "short",
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

// UTC-zone formatters: date keys are rendered from UTC-noon Dates so the
// browser's local timezone can never shift the label.
const monthYearFmt = new Intl.DateTimeFormat("en-AU", {
  timeZone: "UTC",
  month: "long",
  year: "numeric",
});
const dayNumFmt = new Intl.DateTimeFormat("en-AU", {
  timeZone: "UTC",
  day: "numeric",
});
const shortDMFmt = new Intl.DateTimeFormat("en-AU", {
  timeZone: "UTC",
  day: "numeric",
  month: "short",
});
const shortDMYFmt = new Intl.DateTimeFormat("en-AU", {
  timeZone: "UTC",
  day: "numeric",
  month: "short",
  year: "numeric",
});
const weekdayFmt = new Intl.DateTimeFormat("en-AU", {
  timeZone: "UTC",
  weekday: "short",
});
const keyLabelFmt = new Intl.DateTimeFormat("en-AU", {
  timeZone: "UTC",
  weekday: "long",
  day: "numeric",
  month: "long",
});

/* ----------------------------------------------------------------
   Date-key helpers (yyyy-MM-dd strings, UTC-noon arithmetic)
----------------------------------------------------------------- */

function pad2(n: number): string {
  return n.toString().padStart(2, "0");
}

/** Parse a yyyy-MM-dd key into a UTC-noon Date (tz-shift-proof). */
function keyToDate(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
}

/** Format a UTC-noon Date back to its yyyy-MM-dd key. */
function dateToKey(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function addDaysKey(key: string, n: number): string {
  return dateToKey(new Date(keyToDate(key).getTime() + n * 86_400_000));
}

/** Monday-start week helpers (Australian week start). */
function startOfWeekKey(key: string): string {
  const dow = keyToDate(key).getUTCDay(); // 0=Sun
  const shift = (dow + 6) % 7; // days since Monday
  return addDaysKey(key, -shift);
}

function endOfWeekKey(key: string): string {
  return addDaysKey(startOfWeekKey(key), 6);
}

function startOfMonthKey(key: string): string {
  const [y, m] = key.split("-").map(Number);
  return `${y}-${pad2(m)}-01`;
}

function endOfMonthKey(key: string): string {
  const [y, m] = key.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return `${y}-${pad2(m)}-${pad2(last)}`;
}

function addMonthsKey(key: string, n: number): string {
  const [y, m, d] = key.split("-").map(Number);
  const total = y * 12 + (m - 1) + n;
  const ny = Math.floor(total / 12);
  const nm = (total % 12) + 1;
  const last = new Date(Date.UTC(ny, nm, 0)).getUTCDate();
  return `${ny}-${pad2(nm)}-${pad2(Math.min(d, last))}`;
}

/** "9:30 am" style label for minutes since midnight. */
function minuteLabel(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  const suffix = h < 12 ? "am" : "pm";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return m === 0
    ? `${h12} ${suffix}`
    : `${h12}:${pad2(m)} ${suffix}`;
}

/** Adelaide wall-clock minutes since midnight for a Date. */
function adelaideMinutes(date: Date): number {
  return parseTimeToMinutes(formatAdelaideTime(date));
}

/* ----------------------------------------------------------------
   Small presentation helpers
----------------------------------------------------------------- */

/** Only pending and confirmed bookings can be rescheduled. */
function isDraggable(status: BookingStatus): boolean {
  return status === "PENDING" || status === "CONFIRMED";
}

/** #RRGGBB + alpha → rgba() string (falls back to leaf on bad input). */
function hexAlpha(hex: string, alpha: number): string {
  const h = hex.replace("#", "").trim();
  const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) {
    return `rgba(74, 124, 89, ${alpha})`;
  }
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

type Accent = { bg: string; border: string; dot: string };

/**
 * Event colours: staff colour takes precedence, otherwise status colours —
 * leaf for confirmed, warm #C98A5E for pending, grey otherwise.
 */
function eventAccent(b: CalendarBooking): Accent {
  if (b.staffColor) {
    return {
      bg: hexAlpha(b.staffColor, 0.15),
      border: b.staffColor,
      dot: b.staffColor,
    };
  }
  switch (b.status) {
    case "CONFIRMED":
      return { bg: "rgba(74, 124, 89, 0.15)", border: "#4A7C59", dot: "#4A7C59" };
    case "PENDING":
      return { bg: "rgba(201, 138, 94, 0.18)", border: "#C98A5E", dot: "#C98A5E" };
    default:
      return { bg: "rgba(138, 129, 120, 0.15)", border: "#8A8178", dot: "#8A8178" };
  }
}

/* ----------------------------------------------------------------
   Week-view event layout (greedy lane packing per day)
----------------------------------------------------------------- */

type LaidEvent = {
  booking: CalendarBooking;
  dayIndex: number;
  startMin: number;
  endMin: number;
  lane: number;
  lanes: number;
};

function packLanes(
  events: Omit<LaidEvent, "lane" | "lanes">[]
): LaidEvent[] {
  const sorted = [...events].sort(
    (a, b) => a.startMin - b.startMin || a.endMin - b.endMin
  );
  const out: LaidEvent[] = [];
  let cluster: Omit<LaidEvent, "lane" | "lanes">[] = [];
  let clusterEnd = -Infinity;

  const flush = () => {
    if (cluster.length === 0) return;
    const laneEnds: number[] = [];
    const assigned = cluster.map((e) => {
      let lane = laneEnds.findIndex((end) => end <= e.startMin);
      if (lane === -1) {
        lane = laneEnds.length;
        laneEnds.push(e.endMin);
      } else {
        laneEnds[lane] = e.endMin;
      }
      return { ...e, lane, lanes: 0 };
    });
    for (const a of assigned) a.lanes = laneEnds.length;
    out.push(...assigned);
    cluster = [];
    clusterEnd = -Infinity;
  };

  for (const e of sorted) {
    if (cluster.length > 0 && e.startMin >= clusterEnd) flush();
    cluster.push(e);
    clusterEnd = Math.max(clusterEnd, e.endMin);
  }
  flush();
  return out;
}

/* ----------------------------------------------------------------
   Main component
----------------------------------------------------------------- */

export function CalendarView() {
  const [view, setView] = useState<"month" | "week">("week");
  /** The date the view is centred on (UTC-noon; see keyToDate). */
  const [anchorDate, setAnchorDate] = useState<Date>(() =>
    keyToDate(formatAdelaideDate(new Date()))
  );
  const [bookings, setBookings] = useState<CalendarBooking[]>([]);
  const [hours, setHours] = useState<CalendarHours[]>([]);
  const [rostered, setRostered] = useState<Record<string, RosteredStaff[]>>(
    {}
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dragBookingId, setDragBookingId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [busyStatus, setBusyStatus] = useState<"CONFIRMED" | "CANCELLED" | null>(
    null
  );
  /** Ticked client-side only (after mount) to avoid hydration drift. */
  const [now, setNow] = useState<Date | null>(null);

  const gridRef = useRef<HTMLDivElement>(null);
  const slotsRef = useRef<HTMLDivElement>(null);
  const fetchSeq = useRef(0);

  useEffect(() => {
    setNow(new Date());
    const timer = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(timer);
  }, []);

  /* ---- Derived dates ---- */

  const anchorKey = useMemo(() => dateToKey(anchorDate), [anchorDate]);
  const todayKey = now ? formatAdelaideDate(now) : null;

  const weekDays = useMemo(() => {
    const monday = startOfWeekKey(anchorKey);
    return Array.from({ length: 7 }, (_, i) => addDaysKey(monday, i));
  }, [anchorKey]);

  const monthCells = useMemo(() => {
    const gridStart = startOfWeekKey(startOfMonthKey(anchorKey));
    const gridEnd = endOfWeekKey(endOfMonthKey(anchorKey));
    const cells: string[] = [];
    let cursor = gridStart;
    let guard = 0;
    while (cursor <= gridEnd && guard < 60) {
      cells.push(cursor);
      cursor = addDaysKey(cursor, 1);
      guard++;
    }
    return cells;
  }, [anchorKey]);

  /** Visible fetch range. Month view fetches the whole 5–6 week grid so
   *  leading/trailing adjacent-month days show their real bookings. */
  const rangeKeys = useMemo(() => {
    if (view === "month") {
      return {
        start: monthCells[0],
        end: monthCells[monthCells.length - 1],
      };
    }
    return { start: weekDays[0], end: weekDays[6] };
  }, [view, monthCells, weekDays]);

  /* ---- Data fetching ---- */

  const loadRange = useCallback(
    async (startKey: string, endKey: string) => {
      const seq = ++fetchSeq.current;
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(
          `/api/bookings/calendar?start=${startKey}&end=${endKey}`
        );
        const data = (await res.json().catch(() => null)) as CalendarResponse | null;
        if (seq !== fetchSeq.current) return;
        if (!res.ok || !data || !data.ok) {
          throw new Error(
            data && !data.ok && data.error
              ? data.error
              : `Request failed (${res.status}).`
          );
        }
        setBookings(data.bookings);
        setHours(data.hours);
        setRostered(data.rosteredByDay ?? {});
      } catch (err) {
        if (seq !== fetchSeq.current) return;
        setError(
          err instanceof Error
            ? err.message
            : "Couldn’t load the calendar. Please try again."
        );
      } finally {
        if (seq === fetchSeq.current) setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    void loadRange(rangeKeys.start, rangeKeys.end);
  }, [rangeKeys, loadRange]);

  /* ---- Week grid geometry ---- */

  const hoursByDow = useMemo(() => {
    const map = new Map<number, CalendarHours>();
    for (const h of hours) map.set(h.dayOfWeek, h);
    return map;
  }, [hours]);

  /** Widest open/close across the 7 days + which days are closed. */
  const weekGrid = useMemo(() => {
    let open = Infinity;
    let close = -Infinity;
    let anyOpen = false;
    const closed = new Map<string, boolean>();
    for (const key of weekDays) {
      const dow = keyToDate(key).getUTCDay();
      const h = hoursByDow.get(dow);
      const dayClosed = !h || !h.isActive;
      closed.set(key, dayClosed);
      if (!dayClosed) {
        anyOpen = true;
        open = Math.min(open, parseTimeToMinutes(h.openTime));
        close = Math.max(close, parseTimeToMinutes(h.closeTime));
      }
    }
    if (!anyOpen) {
      open = 9 * 60;
      close = 18 * 60;
      if (hours.length === 0) {
        // No operating hours configured at all — don't claim closed days.
        for (const key of weekDays) closed.set(key, false);
      }
    }
    // One hour of visual buffer before opening so the first business hour
    // label/booking isn't flush against the grid top. Bookings can't be
    // placed in the buffer — the slot engine still enforces business hours.
    const displayOpen = Math.max(0, open - 60);
    return {
      openMin: open,
      closeMin: close,
      displayOpenMin: displayOpen,
      closedDays: closed,
      totalSlots: Math.max(1, Math.round((close - displayOpen) / 30)),
    };
  }, [weekDays, hoursByDow, hours]);

  const gridHeight = weekGrid.totalSlots * SLOT_H;

  const gutterLabels = useMemo(() => {
    const labels: { index: number; text: string; inHours: boolean }[] = [];
    for (let i = 0; i < weekGrid.totalSlots; i++) {
      const t = weekGrid.displayOpenMin + i * 30;
      if (i === 0 || t % 60 === 0) {
        labels.push({
          index: i,
          text: minuteLabel(t),
          inHours: t >= weekGrid.openMin,
        });
      }
    }
    return labels;
  }, [weekGrid]);

  /* ---- Week events ---- */

  const weekEvents = useMemo(() => {
    const perDay = new Map<number, Omit<LaidEvent, "lane" | "lanes">[]>();
    for (const b of bookings) {
      const start = new Date(b.startAt);
      const key = formatAdelaideDate(start);
      const dayIndex = weekDays.indexOf(key);
      if (dayIndex === -1) continue;
      const startMin = adelaideMinutes(start);
      let endMin = adelaideMinutes(new Date(b.endAt));
      if (endMin <= startMin) endMin += 24 * 60; // wrapped past midnight
      const list = perDay.get(dayIndex) ?? [];
      list.push({ booking: b, dayIndex, startMin, endMin });
      perDay.set(dayIndex, list);
    }
    const laid: LaidEvent[] = [];
    for (const list of perDay.values()) laid.push(...packLanes(list));
    return laid;
  }, [bookings, weekDays]);

  const weekCount = useMemo(
    () => weekEvents.filter((e) => e.booking.status !== "CANCELLED").length,
    [weekEvents]
  );

  /* ---- Month events ---- */

  const monthByDay = useMemo(() => {
    const map = new Map<string, CalendarBooking[]>();
    for (const b of bookings) {
      const key = formatAdelaideDate(new Date(b.startAt));
      const list = map.get(key) ?? [];
      list.push(b);
      map.set(key, list);
    }
    for (const list of map.values()) {
      list.sort((a, z) => a.startAt.localeCompare(z.startAt));
    }
    return map;
  }, [bookings]);

  const monthPrefix = anchorKey.slice(0, 7);
  const monthCount = useMemo(
    () =>
      bookings.filter(
        (b) =>
          formatAdelaideDate(new Date(b.startAt)).startsWith(monthPrefix) &&
          b.status !== "CANCELLED"
      ).length,
    [bookings, monthPrefix]
  );

  /* ---- Now line ---- */

  const nowLine = useMemo(() => {
    if (!now || !todayKey) return null;
    const dayIndex = weekDays.indexOf(todayKey);
    if (dayIndex === -1) return null;
    const minutes = adelaideMinutes(now);
    const top = ((minutes - weekGrid.displayOpenMin) / 30) * SLOT_H;
    if (top < 0 || top > gridHeight - 2) return null;
    return { dayIndex, top };
  }, [now, todayKey, weekDays, weekGrid.displayOpenMin, gridHeight]);

  /* ---- Navigation ---- */

  const goToWeek = useCallback((key: string) => {
    setView("week");
    setAnchorDate(keyToDate(key));
  }, []);

  const goToday = useCallback(() => {
    setAnchorDate(keyToDate(formatAdelaideDate(new Date())));
  }, []);

  const shift = useCallback(
    (direction: 1 | -1) => {
      setAnchorDate((prev) => {
        const prevKey = dateToKey(prev);
        return keyToDate(
          view === "month"
            ? addMonthsKey(prevKey, direction)
            : addDaysKey(prevKey, direction * 7)
        );
      });
    },
    [view]
  );

  /* ---- Drag and drop ---- */

  const handleDragStart = useCallback(
    (e: DragEvent<HTMLButtonElement>, b: CalendarBooking) => {
      if (!isDraggable(b.status)) {
        e.preventDefault();
        return;
      }
      setDragBookingId(b.id);
      e.dataTransfer.setData("text/plain", b.id);
      e.dataTransfer.effectAllowed = "move";
    },
    []
  );

  const handleDragEnd = useCallback(() => {
    setDragBookingId(null);
  }, []);

  const handleDragOver = useCallback((e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  }, []);

  const handleDrop = useCallback(
    async (e: DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      const id =
        dragBookingId ?? e.dataTransfer.getData("text/plain") ?? null;
      setDragBookingId(null);
      if (!id || !gridRef.current || !slotsRef.current) return;

      const gridRect = gridRef.current.getBoundingClientRect();
      const slotsRect = slotsRef.current.getBoundingClientRect();
      const slotsWidth = gridRect.width - GUTTER_W;
      if (slotsWidth <= 0 || weekGrid.totalSlots <= 0) return;

      // Column (day) from the x offset past the gutter.
      const dayIndex = Math.min(
        6,
        Math.max(
          0,
          Math.floor((e.clientX - gridRect.left - GUTTER_W) / (slotsWidth / 7))
        )
      );
      // Row (30-min slot) measured against the inner time grid.
      const slotIndex = Math.min(
        weekGrid.totalSlots - 1,
        Math.max(0, Math.floor((e.clientY - slotsRect.top) / SLOT_H))
      );

      const targetMinutes = weekGrid.displayOpenMin + slotIndex * 30;
      const targetKey = weekDays[dayIndex];
      const hh = pad2(Math.floor(targetMinutes / 60));
      const mm = pad2(targetMinutes % 60);
      const newStart = adelaideDateToUtc(targetKey, `${hh}:${mm}`);

      const toastId = toast.loading("Moving booking…");
      try {
        const res = await fetch(`/api/booking/${id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ startAt: newStart.toISOString() }),
        });
        const data = (await res
          .json()
          .catch(() => null)) as PatchResponse | null;
        if (!res.ok || !data || !data.ok) {
          throw new Error(
            data && !data.ok && data.error
              ? data.error
              : `Request failed (${res.status}).`
          );
        }
        toast.success(
          `Booking moved to ${movedFmt.format(new Date(data.booking.startAt))}`,
          { id: toastId }
        );
        await loadRange(rangeKeys.start, rangeKeys.end);
      } catch (err) {
        toast.error("Couldn’t move that booking.", {
          description:
            err instanceof Error ? err.message : "Please try again in a moment.",
          id: toastId,
        });
      }
    },
    [
      dragBookingId,
      weekDays,
      weekGrid.displayOpenMin,
      weekGrid.totalSlots,
      rangeKeys,
      loadRange,
    ]
  );

  /* ---- Dialog actions (status fallback for touch/keyboard) ---- */

  const selected = useMemo(
    () => bookings.find((b) => b.id === selectedId) ?? null,
    [bookings, selectedId]
  );

  const runStatusAction = useCallback(
    async (action: "CONFIRMED" | "CANCELLED") => {
      if (!selected) return;
      setBusyStatus(action);
      try {
        const res = await fetch(`/api/booking/${selected.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: action }),
        });
        const data = (await res
          .json()
          .catch(() => null)) as PatchResponse | null;
        if (!res.ok || !data || !data.ok) {
          throw new Error(
            data && !data.ok && data.error
              ? data.error
              : `Request failed (${res.status}).`
          );
        }
        toast.success(
          action === "CONFIRMED" ? "Booking confirmed." : "Booking cancelled."
        );
        setSelectedId(null);
        await loadRange(rangeKeys.start, rangeKeys.end);
      } catch (err) {
        toast.error("Couldn’t update the booking.", {
          description:
            err instanceof Error ? err.message : "Please try again in a moment.",
        });
      } finally {
        setBusyStatus(null);
      }
    },
    [selected, rangeKeys, loadRange]
  );

  /* ---- Labels ---- */

  const monthLabel = monthYearFmt.format(keyToDate(anchorKey));

  const weekLabel = useMemo(() => {
    const monday = keyToDate(weekDays[0]);
    const sunday = keyToDate(weekDays[6]);
    if (weekDays[0].slice(0, 7) === weekDays[6].slice(0, 7)) {
      return `${dayNumFmt.format(monday)} – ${dayNumFmt.format(sunday)} ${monthYearFmt.format(monday)}`;
    }
    if (weekDays[0].slice(0, 4) === weekDays[6].slice(0, 4)) {
      return `${shortDMFmt.format(monday)} – ${shortDMFmt.format(sunday)}`;
    }
    return `${shortDMYFmt.format(monday)} – ${shortDMYFmt.format(sunday)}`;
  }, [weekDays]);

  /* ----------------------------------------------------------------
     Render
  ----------------------------------------------------------------- */

  const countText = loading
    ? "Loading bookings…"
    : view === "month"
      ? `${monthCount} ${monthCount === 1 ? "booking" : "bookings"} this month`
      : `${weekCount} ${weekCount === 1 ? "booking" : "bookings"} this week`;

  return (
    <div className="space-y-4">
      {/* Navigation header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            className="h-9 rounded-full border-leaf/50 px-4 text-leaf-dark hover:bg-leaf/10 hover:text-leaf-dark"
            onClick={goToday}
          >
            Today
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="h-9 w-9 rounded-full"
            onClick={() => shift(-1)}
            aria-label={
              view === "month" ? "Previous month" : "Previous week"
            }
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="h-9 w-9 rounded-full"
            onClick={() => shift(1)}
            aria-label={view === "month" ? "Next month" : "Next week"}
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>

        <h2
          className="order-first w-full text-center font-serif text-2xl font-medium text-leather sm:order-none sm:w-auto"
          aria-live="polite"
        >
          {view === "month" ? monthLabel : weekLabel}
        </h2>

        <div
          className="flex rounded-full border border-nude-dark/50 bg-base p-0.5"
          role="group"
          aria-label="Calendar view"
        >
          <button
            type="button"
            onClick={() => setView("month")}
            aria-pressed={view === "month"}
            className={cn(
              "rounded-full px-4 py-1.5 text-sm font-medium transition-colors",
              view === "month"
                ? "bg-leaf text-base"
                : "text-leather-soft hover:text-leather"
            )}
          >
            Month
          </button>
          <button
            type="button"
            onClick={() => setView("week")}
            aria-pressed={view === "week"}
            className={cn(
              "rounded-full px-4 py-1.5 text-sm font-medium transition-colors",
              view === "week"
                ? "bg-leaf text-base"
                : "text-leather-soft hover:text-leather"
            )}
          >
            Week
          </button>
        </div>
      </div>

      {/* Counts + hint */}
      <div
        className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5"
        aria-live="polite"
      >
        <p className="flex items-center gap-1.5 text-xs text-leather-soft">
          {loading && (
            <Loader2
              className="h-3.5 w-3.5 animate-spin text-leaf"
              aria-hidden="true"
            />
          )}
          {countText}
        </p>
        <p className="text-xs text-leather-soft/80">
          Times shown in Adelaide local time. Coloured dots above each day mark
          rostered technicians. Click a booking for details.
        </p>
      </div>

      {/* Error banner */}
      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-300/60 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          <span>{error}</span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="border-red-300/60 text-red-800 hover:bg-red-100"
            onClick={() => void loadRange(rangeKeys.start, rangeKeys.end)}
          >
            Retry
          </Button>
        </div>
      )}

      {view === "month" ? (
        <MonthGrid
          cells={monthCells}
          monthPrefix={monthPrefix}
          todayKey={todayKey}
          byDay={monthByDay}
          loading={loading && bookings.length === 0 && !error}
          onGoToWeek={goToWeek}
        />
      ) : (
        <div
          className="scroll-elegant max-h-[68vh] overflow-auto rounded-2xl border border-nude-dark/50 bg-card shadow-sm"
        >
          <div style={{ minWidth: GUTTER_W + 7 * MIN_COL_W }}>
            {/* Sticky day headers */}
            <div className="sticky top-0 z-20 flex border-b border-nude-dark/40 bg-base/95 backdrop-blur-sm">
              <div
                className="shrink-0 border-r border-nude-dark/25"
                style={{ width: GUTTER_W }}
                aria-hidden="true"
              />
              {weekDays.map((key) => {
                const isToday = key === todayKey;
                const rosteredToday = rostered[key] ?? [];
                const shownDots = rosteredToday.slice(0, 5);
                const extraDots = rosteredToday.length - shownDots.length;
                return (
                  <div
                    key={key}
                    className="flex-1 border-l border-nude-dark/25 py-2 text-center"
                    style={{ minWidth: MIN_COL_W }}
                  >
                    <span className="block text-[0.62rem] font-semibold uppercase tracking-[0.18em] text-leather-soft">
                      {weekdayFmt.format(keyToDate(key))}
                    </span>
                    <span
                      className={cn(
                        "mx-auto mt-0.5 flex h-7 w-7 items-center justify-center rounded-full text-sm font-semibold",
                        isToday ? "bg-leaf text-base" : "text-leather"
                      )}
                      aria-current={isToday ? "date" : undefined}
                    >
                      {Number(key.slice(8, 10))}
                    </span>
                    {rosteredToday.length > 0 && (
                      <span
                        className="mt-1 flex items-center justify-center gap-1"
                        role="img"
                        aria-label={`Rostered: ${rosteredToday
                          .map((r) => r.staffName)
                          .join(", ")}`}
                      >
                        {shownDots.map((r) => (
                          <span
                            key={r.staffId}
                            title={r.staffName}
                            className="h-1.5 w-1.5 rounded-full"
                            style={{ backgroundColor: r.color }}
                          />
                        ))}
                        {extraDots > 0 && (
                          <span className="text-[9px] font-medium leading-none text-leather-soft">
                            +{extraDots}
                          </span>
                        )}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Time grid — the drag-and-drop target */}
            <div
              ref={gridRef}
              className="flex"
              aria-label={`Week schedule, ${weekLabel}`}
              onDragOver={handleDragOver}
              onDrop={(e) => void handleDrop(e)}
            >
              {/* Time gutter */}
              <div
                className="relative shrink-0 border-r border-nude-dark/25"
                style={{ width: GUTTER_W, height: gridHeight }}
              >
                {gutterLabels.map(({ index, text, inHours }) => (
                  <span
                    key={index}
                    className={cn(
                      "absolute right-1.5 text-[10px] font-medium tabular-nums",
                      inHours
                        ? "-translate-y-1/2 text-leather-soft/80"
                        : "top-1 text-leather-soft/40"
                    )}
                    style={inHours ? { top: index * SLOT_H } : undefined}
                  >
                    {text}
                  </span>
                ))}
              </div>

              {/* Slots area */}
              <div
                ref={slotsRef}
                className="relative flex-1"
                style={{ height: gridHeight }}
              >
                {/* Day column backgrounds */}
                <div className="absolute inset-0 flex">
                  {weekDays.map((key, i) => {
                    const closed = weekGrid.closedDays.get(key) === true;
                    return (
                      <div
                        key={key}
                        className={cn(
                          "relative border-l border-nude-dark/15",
                          closed
                            ? "bg-cream/70"
                            : todayKey === key
                              ? "bg-leaf-light/10"
                              : undefined
                        )}
                        style={{ flex: "1 1 0", minWidth: MIN_COL_W }}
                      >
                        {closed && (
                          <span className="absolute left-1 top-1 rounded-full bg-nude/70 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.14em] text-leather-soft/80">
                            Closed
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Horizontal slot lines */}
                <div className="pointer-events-none absolute inset-0">
                  {Array.from({ length: weekGrid.totalSlots }, (_, i) => (
                    <div
                      key={i}
                      className={cn(
                        "border-t",
                        (weekGrid.displayOpenMin + i * 30) % 60 === 0
                          ? "border-nude-dark/30"
                          : "border-nude-dark/12"
                      )}
                      style={{ height: SLOT_H }}
                    />
                  ))}
                </div>

                {/* Pre-hours buffer — dimmed strip above opening time */}
                {weekGrid.displayOpenMin < weekGrid.openMin && (
                  <div
                    className="pointer-events-none absolute left-0 right-0 top-0 bg-cream/70"
                    style={{
                      height:
                        ((weekGrid.openMin - weekGrid.displayOpenMin) / 30) *
                        SLOT_H,
                    }}
                  />
                )}

                {/* Loading skeleton */}
                {loading && weekEvents.length === 0 && !error && (
                  <div className="pointer-events-none absolute inset-0">
                    {[
                      { left: 2, row: 4, span: 2 },
                      { left: 17, row: 7, span: 3 },
                      { left: 46, row: 3, span: 2 },
                      { left: 60, row: 9, span: 2 },
                      { left: 85, row: 5, span: 3 },
                    ].map((s, i) => (
                      <div
                        key={i}
                        className="animate-pulse rounded-md bg-nude/70"
                        style={{
                          left: `${s.left}%`,
                          width: "11%",
                          top: s.row * SLOT_H,
                          height: s.span * SLOT_H,
                        }}
                      />
                    ))}
                  </div>
                )}

                {/* Empty state */}
                {!loading && !error && weekEvents.length === 0 && (
                  <p className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-leather-soft/60">
                    No bookings this week.
                  </p>
                )}

                {/* Event blocks */}
                {weekEvents.map((e) => {
                  const b = e.booking;
                  const accent = eventAccent(b);
                  const canDrag = isDraggable(b.status);
                  const top = Math.max(
                    0,
                    ((e.startMin - weekGrid.displayOpenMin) / 30) * SLOT_H
                  );
                  const rawHeight = ((e.endMin - e.startMin) / 30) * SLOT_H;
                  const height = Math.max(
                    MIN_EVENT_H,
                    Math.min(rawHeight, gridHeight - top - 1)
                  );
                  const lanePct = COL_PCT / e.lanes;
                  const leftPct = e.dayIndex * COL_PCT + e.lane * lanePct;
                  const start = new Date(b.startAt);
                  const end = new Date(b.endAt);
                  const timeRange = `${time12Fmt.format(start)} – ${time12Fmt.format(end)}`;
                  const showService = height >= 48;
                  const showTime = height >= 64;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      draggable={canDrag}
                      onDragStart={(ev) => handleDragStart(ev, b)}
                      onDragEnd={handleDragEnd}
                      onClick={() => setSelectedId(b.id)}
                      className={cn(
                        "absolute overflow-hidden rounded-md px-1.5 py-1 text-left shadow-sm transition-opacity focus:outline-none focus-visible:ring-2 focus-visible:ring-leaf",
                        canDrag
                          ? "cursor-grab active:cursor-grabbing"
                          : "cursor-pointer",
                        dragBookingId === b.id && "opacity-50",
                        b.status === "CANCELLED" && "opacity-80"
                      )}
                      style={{
                        left: `calc(${leftPct}% + 2px)`,
                        width: `calc(${lanePct}% - 4px)`,
                        top: `${top}px`,
                        height: `${height}px`,
                        backgroundColor: accent.bg,
                        borderLeft: `3px solid ${accent.border}`,
                      }}
                      title={`${b.clientName} — ${b.serviceName}, ${timeRange}${
                        b.staffName ? ` · ${b.staffName}` : ""
                      }`}
                      aria-label={`Booking: ${b.clientName}, ${b.serviceName}, ${dayShortFmt.format(start)} ${timeRange}.${
                        canDrag ? " Drag to reschedule." : ""
                      } Click for details.`}
                    >
                      <span
                        className={cn(
                          "block truncate text-[11px] font-semibold leading-tight text-leather",
                          b.status === "CANCELLED" && "line-through"
                        )}
                      >
                        {height < 48 ? `${time12Fmt.format(start)} · ` : ""}
                        {b.clientName}
                      </span>
                      {showService && (
                        <span className="block truncate text-[10px] leading-tight text-leather-soft">
                          {b.serviceName}
                        </span>
                      )}
                      {showTime && (
                        <span className="block truncate text-[10px] leading-tight text-leather-soft/80">
                          {timeRange}
                        </span>
                      )}
                    </button>
                  );
                })}

                {/* Now line */}
                {nowLine && (
                  <div
                    className="pointer-events-none absolute z-10 rounded-full bg-leaf-dark"
                    style={{
                      left: `calc(${nowLine.dayIndex * COL_PCT}% + 2px)`,
                      width: `calc(${COL_PCT}% - 4px)`,
                      top: `${nowLine.top}px`,
                      height: "2px",
                    }}
                    aria-hidden="true"
                  />
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Booking details dialog */}
      <BookingDialog
        booking={selected}
        busyStatus={busyStatus}
        onAction={runStatusAction}
        onClose={() => setSelectedId(null)}
      />
    </div>
  );
}

/* ----------------------------------------------------------------
   Month grid
----------------------------------------------------------------- */

function MonthGrid({
  cells,
  monthPrefix,
  todayKey,
  byDay,
  loading,
  onGoToWeek,
}: {
  cells: string[];
  monthPrefix: string;
  todayKey: string | null;
  byDay: Map<string, CalendarBooking[]>;
  loading: boolean;
  onGoToWeek: (key: string) => void;
}) {
  return (
    <div className="overflow-hidden rounded-2xl border border-nude-dark/50 bg-card shadow-sm">
      <div className="grid grid-cols-7 gap-px border-b border-nude-dark/40 bg-nude/25">
        {DAY_NAMES.map((d) => (
          <div
            key={d}
            className="px-2 py-2 text-center text-[0.65rem] font-semibold uppercase tracking-[0.18em] text-leather-soft"
          >
            <span className="hidden sm:inline">{d}</span>
            <span className="sm:hidden">{d.slice(0, 1)}</span>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-px bg-nude-dark/25">
        {cells.map((key, i) => {
          const inMonth = key.startsWith(monthPrefix);
          const isToday = key === todayKey;
          const dayEvents = byDay.get(key) ?? [];
          const shown = dayEvents.slice(0, 3);
          const overflow = dayEvents.length - shown.length;
          return (
            <div
              key={key}
              className={cn(
                "min-h-[92px] cursor-pointer p-1.5 transition-colors sm:min-h-[116px] sm:p-2",
                inMonth
                  ? "bg-base hover:bg-leaf-light/10"
                  : "bg-cream/60 hover:bg-leaf-light/10"
              )}
              onClick={() => onGoToWeek(key)}
            >
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onGoToWeek(key);
                }}
                className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-leaf"
                aria-label={`Open week view for ${keyLabelFmt.format(keyToDate(key))}`}
              >
                <span
                  className={cn(
                    "flex h-7 w-7 items-center justify-center rounded-full text-xs font-medium sm:text-sm",
                    isToday
                      ? "font-bold text-leaf-dark ring-2 ring-leaf"
                      : inMonth
                        ? "text-leather"
                        : "text-leather-soft/50"
                  )}
                  aria-current={isToday ? "date" : undefined}
                >
                  {Number(key.slice(8, 10))}
                </span>
              </button>

              <div className="mt-1 flex flex-col gap-1">
                {loading && i < 9 && (
                  <div className="h-4 animate-pulse rounded-full bg-nude/60" />
                )}
                {shown.map((b) => {
                  const accent = eventAccent(b);
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onGoToWeek(key);
                      }}
                      className="flex w-full items-center gap-1 overflow-hidden rounded-full px-1.5 py-[3px] text-left text-[10px] leading-tight text-leather transition-opacity hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-leaf sm:text-[11px]"
                      style={{ backgroundColor: accent.bg }}
                      title={`${time12Fmt.format(new Date(b.startAt))} · ${b.clientName} · ${b.serviceName}${
                        b.staffName ? ` · ${b.staffName}` : ""
                      }`}
                      aria-label={`${time12Fmt.format(new Date(b.startAt))} — ${b.clientName}, ${b.serviceName}. Open week view.`}
                    >
                      <span
                        className="h-1.5 w-1.5 shrink-0 rounded-full"
                        style={{ backgroundColor: accent.dot }}
                        aria-hidden="true"
                      />
                      <span
                        className={cn(
                          "truncate",
                          b.status === "CANCELLED" && "line-through opacity-70"
                        )}
                      >
                        <span className="font-semibold">
                          {time12Fmt.format(new Date(b.startAt))}
                        </span>{" "}
                        {b.clientName}
                      </span>
                    </button>
                  );
                })}
                {overflow > 0 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onGoToWeek(key);
                    }}
                    className="px-1 text-left text-[10px] font-medium text-leather-soft hover:text-leather focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-leaf sm:text-[11px]"
                  >
                    +{overflow} more
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------
   Booking details dialog (click / touch fallback)
----------------------------------------------------------------- */

function BookingDialog({
  booking,
  busyStatus,
  onAction,
  onClose,
}: {
  booking: CalendarBooking | null;
  busyStatus: "CONFIRMED" | "CANCELLED" | null;
  onAction: (action: "CONFIRMED" | "CANCELLED") => void;
  onClose: () => void;
}) {
  const start = booking ? new Date(booking.startAt) : null;
  const end = booking ? new Date(booking.endAt) : null;

  return (
    <Dialog
      open={booking !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="max-w-[calc(100%-2rem)] gap-0 overflow-hidden rounded-2xl border-nude-dark/50 bg-base p-0 sm:max-w-md">
        {booking && start && end && (
          <>
            <DialogHeader className="border-b border-nude-dark/25 bg-nude/25 px-5 py-4 sm:px-6">
              <DialogTitle className="font-serif text-2xl font-medium leading-tight text-leather">
                {booking.clientName}
              </DialogTitle>
              <DialogDescription className="text-sm text-leather-soft">
                {booking.serviceName}
                {booking.staffName ? ` · with ${booking.staffName}` : ""}
              </DialogDescription>
              <div className="mt-2">
                <StatusBadge status={booking.status} />
              </div>
            </DialogHeader>

            <div className="space-y-3 px-5 py-4 sm:px-6">
              <div className="flex items-baseline justify-between gap-4">
                <p className="text-sm font-medium text-leather">
                  {dayShortFmt.format(start)}
                </p>
                <p className="text-sm text-leather-soft">
                  {time12Fmt.format(start)} – {time12Fmt.format(end)}
                  <span className="block text-xs text-leather-soft/80">
                    {booking.serviceDurationMin} min · Adelaide time
                  </span>
                </p>
              </div>

              <p className="break-all text-sm text-leather-soft">
                <a
                  href={`mailto:${booking.clientEmail}`}
                  className="font-medium text-leaf underline-offset-2 hover:underline"
                >
                  {booking.clientEmail}
                </a>
              </p>

              {booking.clientMessage && (
                <p className="rounded-lg bg-nude/30 px-3 py-2 text-sm italic text-leather-soft">
                  &ldquo;{booking.clientMessage}&rdquo;
                </p>
              )}

              <div className="rounded-lg bg-cream/70 px-3 py-2.5">
                <p className="text-[0.6rem] font-semibold uppercase tracking-[0.16em] text-leaf">
                  Reschedule
                </p>
                <p className="mt-1 text-xs text-leather-soft">
                  On a desktop, drag the booking on the calendar to reschedule.
                </p>
              </div>
            </div>

            <DialogFooter className="flex-col gap-2 border-t border-nude-dark/25 bg-nude/15 px-5 py-4 sm:flex-row sm:justify-end sm:px-6">
              {booking.status === "PENDING" && (
                <Button
                  type="button"
                  className="h-11 flex-1 bg-leaf hover:bg-leaf-dark sm:flex-none"
                  onClick={() => onAction("CONFIRMED")}
                  disabled={busyStatus !== null}
                >
                  {busyStatus === "CONFIRMED" ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Check className="h-4 w-4" aria-hidden="true" />
                  )}
                  Confirm
                </Button>
              )}
              {booking.status !== "CANCELLED" && (
                <Button
                  type="button"
                  variant="outline"
                  className="h-11 flex-1 border-red-300/60 text-red-700 hover:bg-red-50 hover:text-red-800 sm:flex-none"
                  onClick={() => onAction("CANCELLED")}
                  disabled={busyStatus !== null}
                >
                  {busyStatus === "CANCELLED" ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <X className="h-4 w-4" aria-hidden="true" />
                  )}
                  Cancel
                </Button>
              )}
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

export default CalendarView;
