"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Clock, Trash2, Loader2, CalendarOff } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

export type HoursRow = {
  id: string | null;
  dayOfWeek: number; // 0=Sun..6=Sat
  openTime: string;
  closeTime: string;
  isActive: boolean;
};

export type ClosureRow = {
  id: string;
  date: string; // ISO
  reason: string | null;
};

const DAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

const ADELAIDE_TZ = "Australia/Adelaide";

function formatClosureDate(iso: string): string {
  return new Intl.DateTimeFormat("en-AU", {
    timeZone: ADELAIDE_TZ,
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(iso));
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

export function HoursManager({
  hours,
  closures,
}: {
  hours: HoursRow[];
  closures: ClosureRow[];
}) {
  const router = useRouter();
  const [draft, setDraft] = useState<HoursRow[]>(hours);
  const [saving, setSaving] = useState(false);
  const [pending, startTransition] = useTransition();

  // New closure form state.
  const [newDate, setNewDate] = useState<string>(todayDateStr());
  const [newReason, setNewReason] = useState("");
  const [adding, setAdding] = useState(false);

  // The user has unsaved changes if any row differs from its original value.
  const dirty = draft.some((d, i) => {
    const orig = hours[i];
    return (
      d.openTime !== orig.openTime ||
      d.closeTime !== orig.closeTime ||
      d.isActive !== orig.isActive
    );
  });

  function updateRow(dayOfWeek: number, patch: Partial<HoursRow>) {
    setDraft((d) =>
      d.map((r) => (r.dayOfWeek === dayOfWeek ? { ...r, ...patch } : r))
    );
  }

  async function saveAll() {
    setSaving(true);
    let failed = 0;
    for (const row of draft) {
      try {
        const res = await fetch("/api/hours", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            dayOfWeek: row.dayOfWeek,
            openTime: row.openTime,
            closeTime: row.closeTime,
            isActive: row.isActive,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.ok) {
          throw new Error(
            pickError(data, `Request failed (${res.status}).`)
          );
        }
      } catch (err) {
        failed += 1;
        toast.error(`Couldn’t save ${DAY_NAMES[row.dayOfWeek]}.`, {
          description:
            err instanceof Error
              ? err.message
              : "Please try again in a moment.",
        });
      }
    }
    setSaving(false);
    if (failed === 0) {
      toast.success("Weekly hours saved.");
    } else {
      toast.error(
        `${failed} day${failed === 1 ? "" : "s"} couldn’t be saved.`
      );
    }
    // Refresh either way so any partially-applied changes are reflected.
    router.refresh();
  }

  async function addClosure(e: React.FormEvent) {
    e.preventDefault();
    if (!newDate) {
      toast.error("Please pick a date for the closure.");
      return;
    }
    setAdding(true);
    try {
      const res = await fetch("/api/closures", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date: newDate,
          reason: newReason || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        throw new Error(pickError(data, `Request failed (${res.status}).`));
      }
      toast.success("Closure added.");
      setNewReason("");
      router.refresh();
    } catch (err) {
      toast.error("Couldn’t add the closure.", {
        description:
          err instanceof Error
            ? err.message
            : "Please try again in a moment.",
      });
    } finally {
      setAdding(false);
    }
  }

  function removeClosure(id: string) {
    if (!window.confirm("Remove this closure?")) return;
    startTransition(async () => {
      try {
        const res = await fetch(`/api/closures/${id}`, {
          method: "DELETE",
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.ok) {
          throw new Error(pickError(data, `Request failed (${res.status}).`));
        }
        toast.success("Closure removed.");
        router.refresh();
      } catch (err) {
        toast.error("Couldn’t remove the closure.", {
          description:
            err instanceof Error
              ? err.message
              : "Please try again in a moment.",
        });
      }
    });
  }

  return (
    <div className="space-y-8">
      {/* Weekly hours */}
      <section className="rounded-2xl border border-nude-dark/50 bg-base shadow-sm">
        <header className="flex flex-col gap-3 border-b border-nude-dark/30 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 flex-none items-center justify-center rounded-full bg-leaf/12 text-leaf">
              <Clock className="h-4 w-4" />
            </span>
            <div>
              <h2 className="font-serif text-lg font-semibold text-leather">
                Weekly hours
              </h2>
              <p className="text-xs text-leather-soft">
                Times are Adelaide local. Toggle a day off to mark the salon
                closed.
              </p>
            </div>
          </div>
          <Button
            type="button"
            onClick={saveAll}
            disabled={!dirty || saving}
            className="bg-leaf text-base hover:bg-leaf-dark disabled:opacity-50"
          >
            {saving ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Saving
              </>
            ) : (
              "Save changes"
            )}
          </Button>
        </header>
        <ul className="divide-y divide-nude-dark/25">
          {draft.map((row) => (
            <li
              key={row.dayOfWeek}
              className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:gap-6"
            >
              <div className="w-32 flex-none">
                <p className="font-medium text-leather">
                  {DAY_NAMES[row.dayOfWeek]}
                </p>
                {!row.isActive && (
                  <p className="text-[0.65rem] font-semibold uppercase tracking-[0.18em] text-leather-soft/60">
                    Closed
                  </p>
                )}
              </div>
              <div className="flex flex-1 flex-wrap items-center gap-2">
                <Label
                  htmlFor={`open-${row.dayOfWeek}`}
                  className="sr-only text-leather-soft"
                >
                  Open time for {DAY_NAMES[row.dayOfWeek]}
                </Label>
                <Input
                  id={`open-${row.dayOfWeek}`}
                  type="time"
                  value={row.openTime}
                  onChange={(e) =>
                    updateRow(row.dayOfWeek, { openTime: e.target.value })
                  }
                  disabled={!row.isActive}
                  className="w-32 border-nude-dark/40 bg-base text-leather [color-scheme:light]"
                />
                <span className="text-leather-soft">to</span>
                <Label
                  htmlFor={`close-${row.dayOfWeek}`}
                  className="sr-only text-leather-soft"
                >
                  Close time for {DAY_NAMES[row.dayOfWeek]}
                </Label>
                <Input
                  id={`close-${row.dayOfWeek}`}
                  type="time"
                  value={row.closeTime}
                  onChange={(e) =>
                    updateRow(row.dayOfWeek, { closeTime: e.target.value })
                  }
                  disabled={!row.isActive}
                  className="w-32 border-nude-dark/40 bg-base text-leather [color-scheme:light]"
                />
              </div>
              <div className="flex items-center gap-2">
                <Switch
                  checked={row.isActive}
                  onCheckedChange={(v) =>
                    updateRow(row.dayOfWeek, { isActive: v })
                  }
                  aria-label={`Toggle ${DAY_NAMES[row.dayOfWeek]} open`}
                />
                <span className="text-xs text-leather-soft">
                  {row.isActive ? "Open" : "Closed"}
                </span>
              </div>
            </li>
          ))}
        </ul>
      </section>

      {/* Closures */}
      <section className="rounded-2xl border border-nude-dark/50 bg-base shadow-sm">
        <header className="flex items-center gap-3 border-b border-nude-dark/30 px-5 py-4">
          <span className="flex h-9 w-9 flex-none items-center justify-center rounded-full bg-leaf/12 text-leaf">
            <CalendarOff className="h-4 w-4" />
          </span>
          <div>
            <h2 className="font-serif text-lg font-semibold text-leather">
              Closures
            </h2>
            <p className="text-xs text-leather-soft">
              Public holidays and one-off days the salon is shut. Shows the
              next 30 days.
            </p>
          </div>
        </header>

        <div className="px-5 py-4">
          <form
            onSubmit={addClosure}
            className="flex flex-col gap-3 sm:flex-row sm:items-end"
          >
            <div className="space-y-1.5">
              <Label htmlFor="closure-date" className="text-leather">
                Date
              </Label>
              <Input
                id="closure-date"
                type="date"
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
                className="w-44 border-nude-dark/40 bg-base text-leather [color-scheme:light]"
              />
            </div>
            <div className="flex-1 space-y-1.5">
              <Label htmlFor="closure-reason" className="text-leather">
                Reason{" "}
                <span className="text-leather-soft/70">(optional)</span>
              </Label>
              <Input
                id="closure-reason"
                type="text"
                value={newReason}
                onChange={(e) => setNewReason(e.target.value)}
                placeholder="Public holiday, owner away, etc."
              />
            </div>
            <Button
              type="submit"
              disabled={adding}
              className="bg-leaf text-base hover:bg-leaf-dark"
            >
              {adding ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Adding
                </>
              ) : (
                "Add closure"
              )}
            </Button>
          </form>

          {closures.length === 0 ? (
            <p className="mt-5 rounded-xl border border-dashed border-nude-dark/40 bg-nude/10 px-4 py-6 text-center text-sm text-leather-soft">
              No upcoming closures. The salon is open every regular trading
              day.
            </p>
          ) : (
            <ul className="mt-5 divide-y divide-nude-dark/25 overflow-hidden rounded-xl border border-nude-dark/30">
              {closures.map((c) => (
                <li
                  key={c.id}
                  className="flex items-center justify-between gap-3 px-4 py-3"
                >
                  <div>
                    <p className="font-medium text-leather">
                      {formatClosureDate(c.date)}
                    </p>
                    {c.reason && (
                      <p className="text-xs text-leather-soft">{c.reason}</p>
                    )}
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => removeClosure(c.id)}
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
        </div>
      </section>
    </div>
  );
}

export default HoursManager;
