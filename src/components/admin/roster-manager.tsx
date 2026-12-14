"use client";

/**
 * Admin roster manager — Muse Nails TTP.
 *
 * Three sections:
 *  A. Weekly roster — the StaffPattern matrix (rows = staff, columns =
 *     Mon–Sun). Click a cell to edit that day's pattern in a popover
 *     (Save / Remove).
 *  B. Upcoming shifts — date-specific StaffShift rows for the next 60
 *     days, with an inline add form (casuals / one-off changes).
 *  C. Days off — StaffTimeOff rows for the next 60 days, with an inline
 *     add form (sick leave, annual leave).
 *
 * All mutations hit the /api/roster/* routes, surface sonner toasts, and
 * finish with router.refresh() so the server component re-fetches.
 */

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  CalendarDays,
  CalendarOff,
  CalendarPlus,
  Loader2,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

export type RosterStaffRow = {
  id: string;
  name: string;
  slug: string;
  color: string | null;
  active: boolean;
  displayOrder: number;
  patterns: {
    dayOfWeek: number; // 0=Sun..6=Sat
    startTime: string; // "09:00"
    endTime: string; // "17:30"
  }[];
};

export type ShiftRow = {
  id: string;
  staffId: string;
  staffName: string;
  /** ISO UTC — Adelaide midnight of the shift date */
  date: string;
  startTime: string;
  endTime: string;
  note: string | null;
};

export type TimeOffRow = {
  id: string;
  staffId: string;
  staffName: string;
  /** ISO UTC — Adelaide midnight of the day off */
  date: string;
  reason: string | null;
};

/** Matrix columns Monday-first (Australian week start). */
const DAY_COLS = [
  { dow: 1, label: "Mon", name: "Monday" },
  { dow: 2, label: "Tue", name: "Tuesday" },
  { dow: 3, label: "Wed", name: "Wednesday" },
  { dow: 4, label: "Thu", name: "Thursday" },
  { dow: 5, label: "Fri", name: "Friday" },
  { dow: 6, label: "Sat", name: "Saturday" },
  { dow: 0, label: "Sun", name: "Sunday" },
] as const;

const ADELAIDE_TZ = "Australia/Adelaide";

function formatEntryDate(iso: string): string {
  return new Intl.DateTimeFormat("en-AU", {
    timeZone: ADELAIDE_TZ,
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(iso));
}

/** "09:00" → "9:00" (compact 24h, no padding). */
function compactTime(hhmm: string): string {
  const [h, m] = hhmm.split(":").map(Number);
  return `${h}:${m.toString().padStart(2, "0")}`;
}

/** "17:30" → "5:30 pm". */
function timeLabel12(hhmm: string): string {
  const [h, m] = hhmm.split(":").map(Number);
  const ampm = h >= 12 ? "pm" : "am";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${m.toString().padStart(2, "0")} ${ampm}`;
}

/** Today's date in Adelaide as yyyy-MM-dd (the value <input type="date"> uses). */
function todayDateStr(): string {
  const fmt = new Intl.DateTimeFormat("en-AU", {
    timeZone: ADELAIDE_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const parts = fmt.formatToParts(new Date());
  const map: Record<string, string> = {};
  for (const p of parts) {
    if (p.type !== "literal") map[p.type] = p.value;
  }
  return `${map.year}-${map.month}-${map.day}`;
}

function pickError(data: unknown, fallback: string): string {
  if (data && typeof data === "object" && "error" in data) {
    const v = (data as { error?: unknown }).error;
    if (typeof v === "string" && v.length > 0) return v;
  }
  return fallback;
}

const selectClass =
  "h-9 w-full rounded-md border border-nude-dark/40 bg-base px-3 text-sm text-leather shadow-xs outline-none transition-[color,box-shadow] focus-visible:border-leaf focus-visible:ring-[3px] focus-visible:ring-leaf/30 [color-scheme:light]";

export function RosterManager({
  staff,
  shifts,
  timeOff,
}: {
  staff: RosterStaffRow[];
  shifts: ShiftRow[];
  timeOff: TimeOffRow[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const activeStaff = useMemo(
    () => staff.filter((s) => s.active),
    [staff]
  );

  /* ---- Section A: pattern matrix editing ---- */

  const [editingCell, setEditingCell] = useState<{
    staffId: string;
    dayOfWeek: number;
  } | null>(null);
  const [cellForm, setCellForm] = useState({
    startTime: "09:00",
    endTime: "17:30",
  });
  const [savingCell, setSavingCell] = useState(false);

  function openCell(s: RosterStaffRow, dayOfWeek: number, dayName: string) {
    const pattern = s.patterns.find((p) => p.dayOfWeek === dayOfWeek);
    setCellForm({
      startTime: pattern?.startTime ?? "09:00",
      endTime: pattern?.endTime ?? "17:30",
    });
    setEditingCell({ staffId: s.id, dayOfWeek });
    void dayName; // kept for clarity in the caller
  }

  async function savePattern(e: React.FormEvent) {
    e.preventDefault();
    if (!editingCell) return;
    if (cellForm.endTime <= cellForm.startTime) {
      toast.error("The shift must finish after it starts.");
      return;
    }
    setSavingCell(true);
    try {
      const res = await fetch("/api/roster/pattern", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          staffId: editingCell.staffId,
          dayOfWeek: editingCell.dayOfWeek,
          startTime: cellForm.startTime,
          endTime: cellForm.endTime,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        throw new Error(pickError(data, `Request failed (${res.status}).`));
      }
      toast.success("Weekly roster updated.");
      setEditingCell(null);
      router.refresh();
    } catch (err) {
      toast.error("Couldn’t save that roster day.", {
        description:
          err instanceof Error ? err.message : "Please try again in a moment.",
      });
    } finally {
      setSavingCell(false);
    }
  }

  function removePattern() {
    if (!editingCell) return;
    const target = editingCell;
    startTransition(async () => {
      try {
        const res = await fetch("/api/roster/pattern", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            staffId: target.staffId,
            dayOfWeek: target.dayOfWeek,
            remove: true,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.ok) {
          throw new Error(pickError(data, `Request failed (${res.status}).`));
        }
        toast.success("Roster day removed.");
        setEditingCell(null);
        router.refresh();
      } catch (err) {
        toast.error("Couldn’t remove that roster day.", {
          description:
            err instanceof Error ? err.message : "Please try again in a moment.",
        });
      }
    });
  }

  /* ---- Section B: date-specific shifts ---- */

  const [shiftForm, setShiftForm] = useState({
    staffId: activeStaff[0]?.id ?? "",
    date: todayDateStr(),
    startTime: "09:00",
    endTime: "17:30",
    note: "",
  });
  const [addingShift, setAddingShift] = useState(false);

  async function addShift(e: React.FormEvent) {
    e.preventDefault();
    if (!shiftForm.staffId) {
      toast.error("Pick a technician for the shift.");
      return;
    }
    if (!shiftForm.date) {
      toast.error("Pick a date for the shift.");
      return;
    }
    if (shiftForm.endTime <= shiftForm.startTime) {
      toast.error("The shift must finish after it starts.");
      return;
    }
    setAddingShift(true);
    try {
      const res = await fetch("/api/roster/shift", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          staffId: shiftForm.staffId,
          date: shiftForm.date,
          startTime: shiftForm.startTime,
          endTime: shiftForm.endTime,
          note: shiftForm.note.trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        throw new Error(pickError(data, `Request failed (${res.status}).`));
      }
      toast.success("Shift added.");
      setShiftForm((f) => ({ ...f, note: "" }));
      router.refresh();
    } catch (err) {
      toast.error("Couldn’t add that shift.", {
        description:
          err instanceof Error ? err.message : "Please try again in a moment.",
      });
    } finally {
      setAddingShift(false);
    }
  }

  function removeShift(id: string) {
    if (!window.confirm("Remove this shift?")) return;
    startTransition(async () => {
      try {
        const res = await fetch(`/api/roster/shift/${id}`, {
          method: "DELETE",
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.ok) {
          throw new Error(pickError(data, `Request failed (${res.status}).`));
        }
        toast.success("Shift removed.");
        router.refresh();
      } catch (err) {
        toast.error("Couldn’t remove that shift.", {
          description:
            err instanceof Error ? err.message : "Please try again in a moment.",
        });
      }
    });
  }

  /* ---- Section C: days off ---- */

  const [offForm, setOffForm] = useState({
    staffId: activeStaff[0]?.id ?? "",
    date: todayDateStr(),
    reason: "",
  });
  const [addingOff, setAddingOff] = useState(false);

  async function addTimeOff(e: React.FormEvent) {
    e.preventDefault();
    if (!offForm.staffId) {
      toast.error("Pick a technician for the day off.");
      return;
    }
    if (!offForm.date) {
      toast.error("Pick a date for the day off.");
      return;
    }
    setAddingOff(true);
    try {
      const res = await fetch("/api/roster/timeoff", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          staffId: offForm.staffId,
          date: offForm.date,
          reason: offForm.reason.trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        throw new Error(pickError(data, `Request failed (${res.status}).`));
      }
      toast.success("Day off added.");
      setOffForm((f) => ({ ...f, reason: "" }));
      router.refresh();
    } catch (err) {
      toast.error("Couldn’t add that day off.", {
        description:
          err instanceof Error ? err.message : "Please try again in a moment.",
      });
    } finally {
      setAddingOff(false);
    }
  }

  function removeTimeOff(id: string) {
    if (!window.confirm("Remove this day off?")) return;
    startTransition(async () => {
      try {
        const res = await fetch(`/api/roster/timeoff/${id}`, {
          method: "DELETE",
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.ok) {
          throw new Error(pickError(data, `Request failed (${res.status}).`));
        }
        toast.success("Day off removed.");
        router.refresh();
      } catch (err) {
        toast.error("Couldn’t remove that day off.", {
          description:
            err instanceof Error ? err.message : "Please try again in a moment.",
        });
      }
    });
  }

  /* ----------------------------------------------------------------
     Render
  ----------------------------------------------------------------- */

  return (
    <div className="space-y-8">
      {/* Section A — weekly roster matrix */}
      <section className="rounded-2xl border border-nude-dark/50 bg-base shadow-sm">
        <header className="flex items-center gap-3 border-b border-nude-dark/30 px-5 py-4">
          <span className="flex h-9 w-9 flex-none items-center justify-center rounded-full bg-leaf/12 text-leaf">
            <CalendarDays className="h-4 w-4" />
          </span>
          <div>
            <h2 className="font-serif text-lg font-semibold text-leather">
              Weekly roster
            </h2>
            <p className="text-xs leading-relaxed text-leather-soft">
              Set the weekly roster once for permanent staff. For casuals, add
              date-specific shifts below. A day with no roster shows no booking
              slots for that technician.
            </p>
          </div>
        </header>

        <div className="px-5 py-4">
          {staff.length === 0 ? (
            <p className="rounded-xl border border-dashed border-nude-dark/40 bg-nude/10 px-4 py-6 text-center text-sm text-leather-soft">
              No technicians yet — add staff on the Staff page to set a roster.
            </p>
          ) : (
            <div className="scroll-elegant overflow-x-auto rounded-xl border border-nude-dark/30">
              <table className="w-full min-w-[920px] border-separate border-spacing-0">
                <caption className="sr-only">
                  Weekly roster — one row per technician, one column per day of
                  week. Select a cell to edit that day.
                </caption>
                <thead>
                  <tr>
                    <th
                      scope="col"
                      className="sticky left-0 z-10 border-b border-nude-dark/30 bg-cream/60 px-4 py-2.5 text-left text-[0.65rem] font-semibold uppercase tracking-[0.18em] text-leather-soft"
                    >
                      Technician
                    </th>
                    {DAY_COLS.map((c) => (
                      <th
                        key={c.dow}
                        scope="col"
                        className="border-b border-l border-nude-dark/25 bg-cream/40 px-2 py-2.5 text-center text-[0.65rem] font-semibold uppercase tracking-[0.18em] text-leather-soft"
                      >
                        {c.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {staff.map((s) => (
                    <tr
                      key={s.id}
                      className={cn(!s.active && "opacity-55")}
                    >
                      <th
                        scope="row"
                        className={cn(
                          "sticky left-0 z-10 border-b border-nude-dark/15 bg-base px-4 py-2.5 text-left align-middle"
                        )}
                      >
                        <span className="flex items-center gap-2">
                          <span
                            aria-hidden
                            className="h-2.5 w-2.5 flex-none rounded-full border border-nude-dark/30"
                            style={{ backgroundColor: s.color ?? "#D9C0A8" }}
                          />
                          <span className="text-sm font-medium text-leather">
                            {s.name}
                          </span>
                          {!s.active && (
                            <span className="rounded-full bg-nude/70 px-2 py-0.5 text-[0.6rem] font-semibold uppercase tracking-[0.14em] text-leather-soft/80">
                              Inactive
                            </span>
                          )}
                        </span>
                      </th>
                      {DAY_COLS.map((c) => {
                        const pattern = s.patterns.find(
                          (p) => p.dayOfWeek === c.dow
                        );
                        const isEditing =
                          editingCell?.staffId === s.id &&
                          editingCell?.dayOfWeek === c.dow;
                        const inputId = `${s.id}-${c.dow}`;
                        return (
                          <td
                            key={c.dow}
                            className="border-b border-l border-nude-dark/15 p-1.5 align-middle"
                          >
                            <Popover
                              open={isEditing}
                              onOpenChange={(open) => {
                                if (open) openCell(s, c.dow, c.name);
                                else setEditingCell(null);
                              }}
                            >
                              <PopoverTrigger asChild>
                                <button
                                  type="button"
                                  aria-label={`Roster for ${s.name} on ${c.name}: ${
                                    pattern
                                      ? `${compactTime(pattern.startTime)} to ${compactTime(pattern.endTime)}`
                                      : "off"
                                  }. Select to edit.`}
                                  className={cn(
                                    "w-full rounded-lg px-2 py-1.5 text-center text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-leaf",
                                    pattern
                                      ? "bg-leaf/10 text-leaf-dark hover:bg-leaf/20"
                                      : "text-leather-soft/50 hover:bg-nude/30 hover:text-leather-soft"
                                  )}
                                >
                                  {pattern ? (
                                    <>
                                      {compactTime(pattern.startTime)}–
                                      {compactTime(pattern.endTime)}
                                    </>
                                  ) : (
                                    <span aria-hidden>—</span>
                                  )}
                                </button>
                              </PopoverTrigger>
                              <PopoverContent
                                align="start"
                                className="w-64 rounded-xl border-nude-dark/50 bg-base p-4"
                              >
                                <p className="text-sm font-medium text-leather">
                                  {s.name}
                                </p>
                                <p className="mt-0.5 text-xs text-leather-soft">
                                  Every {c.name}
                                </p>
                                <form
                                  onSubmit={savePattern}
                                  className="mt-3 space-y-3"
                                >
                                  <div className="flex items-center gap-2">
                                    <Label
                                      htmlFor={`pattern-start-${inputId}`}
                                      className="text-xs text-leather-soft"
                                    >
                                      From
                                    </Label>
                                    <Input
                                      id={`pattern-start-${inputId}`}
                                      type="time"
                                      value={cellForm.startTime}
                                      onChange={(e) =>
                                        setCellForm((f) => ({
                                          ...f,
                                          startTime: e.target.value,
                                        }))
                                      }
                                      className="w-24 border-nude-dark/40 bg-base text-leather [color-scheme:light]"
                                    />
                                    <Label
                                      htmlFor={`pattern-end-${inputId}`}
                                      className="text-xs text-leather-soft"
                                    >
                                      to
                                    </Label>
                                    <Input
                                      id={`pattern-end-${inputId}`}
                                      type="time"
                                      value={cellForm.endTime}
                                      onChange={(e) =>
                                        setCellForm((f) => ({
                                          ...f,
                                          endTime: e.target.value,
                                        }))
                                      }
                                      className="w-24 border-nude-dark/40 bg-base text-leather [color-scheme:light]"
                                    />
                                  </div>
                                  <div className="flex items-center justify-between gap-2">
                                    {pattern ? (
                                      <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={removePattern}
                                        disabled={savingCell || pending}
                                        className="border-nude-dark/40 text-leather-soft hover:border-destructive/40 hover:text-destructive"
                                      >
                                        Remove
                                      </Button>
                                    ) : (
                                      <span
                                        className="text-[0.65rem] text-leather-soft/70"
                                        aria-hidden
                                      >
                                        Not rostered
                                      </span>
                                    )}
                                    <Button
                                      type="submit"
                                      size="sm"
                                      disabled={savingCell || pending}
                                      className="bg-leaf text-base hover:bg-leaf-dark"
                                    >
                                      {savingCell ? (
                                        <>
                                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                          Saving
                                        </>
                                      ) : (
                                        "Save"
                                      )}
                                    </Button>
                                  </div>
                                </form>
                              </PopoverContent>
                            </Popover>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="mt-3 text-xs text-leather-soft/80">
            Times are Adelaide local and repeat every week. Click any cell to
            change it.
          </p>
        </div>
      </section>

      {/* Section B — upcoming shifts */}
      <section className="rounded-2xl border border-nude-dark/50 bg-base shadow-sm">
        <header className="flex items-center gap-3 border-b border-nude-dark/30 px-5 py-4">
          <span className="flex h-9 w-9 flex-none items-center justify-center rounded-full bg-leaf/12 text-leaf">
            <CalendarPlus className="h-4 w-4" />
          </span>
          <div>
            <h2 className="font-serif text-lg font-semibold text-leather">
              Upcoming shifts (specific dates)
            </h2>
            <p className="text-xs text-leather-soft">
              One-off shifts for casuals or single-week changes. A shift
              overrides the weekly pattern for that date. Shows the next 60
              days.
            </p>
          </div>
        </header>

        <div className="px-5 py-4">
          {activeStaff.length === 0 ? (
            <p className="rounded-xl border border-dashed border-nude-dark/40 bg-nude/10 px-4 py-6 text-center text-sm text-leather-soft">
              Add an active technician on the Staff page to schedule shifts.
            </p>
          ) : (
            <>
              <form
                onSubmit={addShift}
                className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6"
              >
                <div className="space-y-1.5">
                  <Label htmlFor="shift-staff" className="text-leather">
                    Technician
                  </Label>
                  <select
                    id="shift-staff"
                    value={shiftForm.staffId}
                    onChange={(e) =>
                      setShiftForm((f) => ({
                        ...f,
                        staffId: e.target.value,
                      }))
                    }
                    className={selectClass}
                  >
                    {activeStaff.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="shift-date" className="text-leather">
                    Date
                  </Label>
                  <Input
                    id="shift-date"
                    type="date"
                    value={shiftForm.date}
                    onChange={(e) =>
                      setShiftForm((f) => ({ ...f, date: e.target.value }))
                    }
                    className="border-nude-dark/40 bg-base text-leather [color-scheme:light]"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="shift-start" className="text-leather">
                    Start
                  </Label>
                  <Input
                    id="shift-start"
                    type="time"
                    value={shiftForm.startTime}
                    onChange={(e) =>
                      setShiftForm((f) => ({
                        ...f,
                        startTime: e.target.value,
                      }))
                    }
                    className="border-nude-dark/40 bg-base text-leather [color-scheme:light]"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="shift-end" className="text-leather">
                    End
                  </Label>
                  <Input
                    id="shift-end"
                    type="time"
                    value={shiftForm.endTime}
                    onChange={(e) =>
                      setShiftForm((f) => ({ ...f, endTime: e.target.value }))
                    }
                    className="border-nude-dark/40 bg-base text-leather [color-scheme:light]"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="shift-note" className="text-leather">
                    Note{" "}
                    <span className="text-leather-soft/70">(optional)</span>
                  </Label>
                  <Input
                    id="shift-note"
                    type="text"
                    value={shiftForm.note}
                    onChange={(e) =>
                      setShiftForm((f) => ({ ...f, note: e.target.value }))
                    }
                    placeholder="Covering for Mira"
                  />
                </div>
                <div className="flex items-end">
                  <Button
                    type="submit"
                    disabled={addingShift}
                    className="w-full bg-leaf text-base hover:bg-leaf-dark"
                  >
                    {addingShift ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Adding
                      </>
                    ) : (
                      "Add shift"
                    )}
                  </Button>
                </div>
              </form>

              {shifts.length === 0 ? (
                <p className="mt-5 rounded-xl border border-dashed border-nude-dark/40 bg-nude/10 px-4 py-6 text-center text-sm text-leather-soft">
                  No upcoming shifts. Add shifts for casuals or one-off
                  changes.
                </p>
              ) : (
                <ul className="mt-5 divide-y divide-nude-dark/25 overflow-hidden rounded-xl border border-nude-dark/30">
                  {shifts.map((sh) => (
                    <li
                      key={sh.id}
                      className="flex items-center justify-between gap-3 px-4 py-3"
                    >
                      <div>
                        <p className="font-medium text-leather">
                          {formatEntryDate(sh.date)} · {sh.staffName}
                        </p>
                        <p className="text-xs text-leather-soft">
                          {timeLabel12(sh.startTime)} – {timeLabel12(sh.endTime)}
                          {sh.note ? ` — ${sh.note}` : ""}
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => removeShift(sh.id)}
                        disabled={pending}
                        className="border-nude-dark/40 text-leather-soft hover:border-destructive/40 hover:text-destructive"
                      >
                        {pending ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="h-3.5 w-3.5" />
                        )}
                        <span className="hidden sm:inline">Remove</span>
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </div>
      </section>

      {/* Section C — days off */}
      <section className="rounded-2xl border border-nude-dark/50 bg-base shadow-sm">
        <header className="flex items-center gap-3 border-b border-nude-dark/30 px-5 py-4">
          <span className="flex h-9 w-9 flex-none items-center justify-center rounded-full bg-leaf/12 text-leaf">
            <CalendarOff className="h-4 w-4" />
          </span>
          <div>
            <h2 className="font-serif text-lg font-semibold text-leather">
              Days off
            </h2>
            <p className="text-xs text-leather-soft">
              Sick leave and annual leave — a day off cancels the weekly
              pattern and any shift for that date. Shows the next 60 days.
            </p>
          </div>
        </header>

        <div className="px-5 py-4">
          {activeStaff.length === 0 ? (
            <p className="rounded-xl border border-dashed border-nude-dark/40 bg-nude/10 px-4 py-6 text-center text-sm text-leather-soft">
              Add an active technician on the Staff page to mark days off.
            </p>
          ) : (
            <>
              <form
                onSubmit={addTimeOff}
                className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
              >
                <div className="space-y-1.5">
                  <Label htmlFor="off-staff" className="text-leather">
                    Technician
                  </Label>
                  <select
                    id="off-staff"
                    value={offForm.staffId}
                    onChange={(e) =>
                      setOffForm((f) => ({ ...f, staffId: e.target.value }))
                    }
                    className={selectClass}
                  >
                    {activeStaff.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="off-date" className="text-leather">
                    Date
                  </Label>
                  <Input
                    id="off-date"
                    type="date"
                    value={offForm.date}
                    onChange={(e) =>
                      setOffForm((f) => ({ ...f, date: e.target.value }))
                    }
                    className="border-nude-dark/40 bg-base text-leather [color-scheme:light]"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="off-reason" className="text-leather">
                    Reason{" "}
                    <span className="text-leather-soft/70">(optional)</span>
                  </Label>
                  <Input
                    id="off-reason"
                    type="text"
                    value={offForm.reason}
                    onChange={(e) =>
                      setOffForm((f) => ({ ...f, reason: e.target.value }))
                    }
                    placeholder="Sick leave, annual leave…"
                  />
                </div>
                <div className="flex items-end">
                  <Button
                    type="submit"
                    disabled={addingOff}
                    className="w-full bg-leaf text-base hover:bg-leaf-dark"
                  >
                    {addingOff ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Adding
                      </>
                    ) : (
                      "Add day off"
                    )}
                  </Button>
                </div>
              </form>

              {timeOff.length === 0 ? (
                <p className="mt-5 rounded-xl border border-dashed border-nude-dark/40 bg-nude/10 px-4 py-6 text-center text-sm text-leather-soft">
                  No upcoming days off.
                </p>
              ) : (
                <ul className="mt-5 divide-y divide-nude-dark/25 overflow-hidden rounded-xl border border-nude-dark/30">
                  {timeOff.map((off) => (
                    <li
                      key={off.id}
                      className="flex items-center justify-between gap-3 px-4 py-3"
                    >
                      <div>
                        <p className="font-medium text-leather">
                          {formatEntryDate(off.date)} · {off.staffName}
                        </p>
                        {off.reason && (
                          <p className="text-xs text-leather-soft">
                            {off.reason}
                          </p>
                        )}
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => removeTimeOff(off.id)}
                        disabled={pending}
                        className="border-nude-dark/40 text-leather-soft hover:border-destructive/40 hover:text-destructive"
                      >
                        {pending ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="h-3.5 w-3.5" />
                        )}
                        <span className="hidden sm:inline">Remove</span>
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </div>
      </section>
    </div>
  );
}

export default RosterManager;
