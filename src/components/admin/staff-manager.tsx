"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, Pencil, Trash2, Loader2, User } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

export type StaffRow = {
  id: string;
  slug: string;
  name: string;
  bio: string | null;
  color: string | null;
  displayOrder: number;
  active: boolean;
};

// A small curated palette drawn from the brand colours plus a few accent
// hues suitable for calendar dots. All hex codes match the format the API
// validates (#rrggbb).
const PRESET_COLORS = [
  "#4A7C59", // leaf
  "#4A2A18", // leather
  "#6B4332", // leather-soft
  "#C98A5E", // terracotta
  "#7BA789", // leaf-light
  "#B23A2E", // red
  "#8B5A9F", // plum
  "#2D6A8B", // teal
];

function truncate(text: string, max = 80): string {
  return text.length > max ? text.slice(0, max - 1) + "\u2026" : text;
}

function pickError(data: unknown, fallback: string): string {
  if (data && typeof data === "object" && "error" in data) {
    const v = (data as { error?: unknown }).error;
    if (typeof v === "string" && v.length > 0) return v;
  }
  return fallback;
}

type FormState = {
  name: string;
  bio: string;
  color: string | null;
  displayOrder: string;
};

const EMPTY_FORM: FormState = {
  name: "",
  bio: "",
  color: null,
  displayOrder: "0",
};

export function StaffManager({ staff }: { staff: StaffRow[] }) {
  const router = useRouter();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingSlug, setEditingSlug] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [pending, startTransition] = useTransition();

  function openAdd() {
    setForm(EMPTY_FORM);
    setEditingSlug(null);
    setErrors({});
    setDialogOpen(true);
  }

  function openEdit(s: StaffRow) {
    setForm({
      name: s.name,
      bio: s.bio ?? "",
      color: s.color,
      displayOrder: String(s.displayOrder),
    });
    setEditingSlug(s.slug);
    setErrors({});
    setDialogOpen(true);
  }

  function validate(): boolean {
    const next: Record<string, string> = {};
    if (!form.name.trim()) next.name = "Name is required.";
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!validate()) return;
    setSubmitting(true);
    try {
      const payload = {
        name: form.name.trim(),
        bio: form.bio.trim() || undefined,
        color: form.color ?? undefined,
        displayOrder: Number(form.displayOrder) || 0,
      };

      const res = editingSlug
        ? await fetch(`/api/staff/${editingSlug}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          })
        : await fetch("/api/staff", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ...payload, active: true }),
          });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        throw new Error(pickError(data, `Request failed (${res.status}).`));
      }

      toast.success(
        editingSlug ? "Staff member updated." : "Staff member added."
      );
      setDialogOpen(false);
      router.refresh();
    } catch (err) {
      toast.error("Couldn’t save the staff member.", {
        description:
          err instanceof Error ? err.message : "Please try again in a moment.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function toggleActive(s: StaffRow, next: boolean) {
    startTransition(async () => {
      try {
        const res = await fetch(`/api/staff/${s.slug}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ active: next }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.ok) {
          throw new Error(pickError(data, `Request failed (${res.status}).`));
        }
        toast.success(
          next
            ? `${s.name} is now visible.`
            : `${s.name} hidden from the booking widget.`
        );
        router.refresh();
      } catch (err) {
        toast.error("Couldn’t change visibility.", {
          description:
            err instanceof Error
              ? err.message
              : "Please try again in a moment.",
        });
      }
    });
  }

  async function remove(s: StaffRow) {
    if (!window.confirm(`Delete “${s.name}”? This can’t be undone.`)) return;
    startTransition(async () => {
      try {
        const res = await fetch(`/api/staff/${s.slug}`, { method: "DELETE" });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.ok) {
          throw new Error(pickError(data, `Request failed (${res.status}).`));
        }
        toast.success("Staff member deleted.");
        router.refresh();
      } catch (err) {
        toast.error("Couldn’t delete the staff member.", {
          description:
            err instanceof Error
              ? err.message
              : "Please try again in a moment.",
        });
      }
    });
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-leather-soft">
          {staff.length} staff member{staff.length === 1 ? "" : "s"} on the
          team. Toggle “Active” to hide a technician from the booking widget.
        </p>
        <Button
          type="button"
          onClick={openAdd}
          className="bg-leaf text-base hover:bg-leaf-dark"
        >
          <Plus className="h-4 w-4" />
          Add staff member
        </Button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-nude-dark/50 bg-base shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-nude-dark/40 bg-nude/20">
              <tr className="[&_th]:px-4 [&_th]:py-3 [&_th]:text-left [&_th]:text-[0.65rem] [&_th]:font-semibold [&_th]:uppercase [&_th]:tracking-[0.18em] [&_th]:text-leather-soft">
                <th>Name</th>
                <th>Bio</th>
                <th>Colour</th>
                <th className="text-center">Active</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-nude-dark/25">
              {staff.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-4 py-12 text-center text-sm text-leather-soft"
                  >
                    No staff members yet. Click “Add staff member” to create
                    your first one.
                  </td>
                </tr>
              ) : (
                staff.map((s) => (
                  <tr
                    key={s.id}
                    className="transition-colors hover:bg-nude/15 [&_td]:px-4 [&_td]:py-3 [&_td]:align-middle"
                  >
                    <td className="min-w-[12rem]">
                      <div className="flex items-center gap-3">
                        <span
                          className="flex h-9 w-9 flex-none items-center justify-center rounded-full border border-nude-dark/40"
                          style={{ backgroundColor: s.color ?? "transparent" }}
                        >
                          {!s.color && (
                            <User className="h-4 w-4 text-leather-soft" />
                          )}
                        </span>
                        <div>
                          <p className="font-medium text-leather">{s.name}</p>
                          <p className="font-mono text-[0.65rem] uppercase tracking-[0.12em] text-leather-soft/60">
                            slug · {s.slug}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="max-w-sm text-leather-soft">
                      {s.bio ? (
                        truncate(s.bio)
                      ) : (
                        <span className="text-leather-soft/50">No bio</span>
                      )}
                    </td>
                    <td>
                      {s.color ? (
                        <span className="inline-flex items-center gap-2">
                          <span
                            className="h-4 w-4 rounded-full border border-nude-dark/50"
                            style={{ backgroundColor: s.color }}
                          />
                          <span className="font-mono text-[0.65rem] uppercase text-leather-soft">
                            {s.color}
                          </span>
                        </span>
                      ) : (
                        <span className="text-leather-soft/50">—</span>
                      )}
                    </td>
                    <td className="text-center">
                      <Switch
                        checked={s.active}
                        onCheckedChange={(v) => toggleActive(s, v)}
                        disabled={pending}
                        aria-label={`Toggle ${s.name} visibility`}
                      />
                    </td>
                    <td className="text-right">
                      <div className="inline-flex items-center gap-1">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => openEdit(s)}
                          className="border-nude-dark/40 text-leather-soft hover:border-leaf/40 hover:text-leather"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          <span className="hidden sm:inline">Edit</span>
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => remove(s)}
                          disabled={pending}
                          className="border-nude-dark/40 text-leather-soft hover:border-destructive/40 hover:text-destructive"
                        >
                          {pending ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="h-3.5 w-3.5" />
                          )}
                          <span className="hidden sm:inline">Delete</span>
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-serif text-xl text-leather">
              {editingSlug ? "Edit staff member" : "Add a staff member"}
            </DialogTitle>
            <DialogDescription>
              {editingSlug
                ? "Update the details below. Changes go live immediately."
                : "Add a nail technician to the team. Clients can pick them when booking."}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={submit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="staff-name" className="text-leather">
                Name <span className="text-leaf">*</span>
              </Label>
              <Input
                id="staff-name"
                value={form.name}
                onChange={(e) =>
                  setForm((f) => ({ ...f, name: e.target.value }))
                }
                placeholder="Sarah Nguyen"
                className={errors.name ? "border-destructive" : ""}
              />
              {errors.name && (
                <p className="text-xs text-destructive">{errors.name}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="staff-bio" className="text-leather">
                Bio{" "}
                <span className="text-leather-soft/70">(optional)</span>
              </Label>
              <Textarea
                id="staff-bio"
                rows={3}
                value={form.bio}
                onChange={(e) =>
                  setForm((f) => ({ ...f, bio: e.target.value }))
                }
                placeholder="A short bio shown to clients on the booking page."
              />
              <p className="text-xs text-leather-soft/80">
                Shown as helper text under the name in the staff picker.
              </p>
            </div>
            <div className="space-y-1.5">
              <Label className="text-leather">Calendar colour</Label>
              <div className="flex flex-wrap items-center gap-2">
                {PRESET_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setForm((f) => ({ ...f, color: c }))}
                    aria-label={`Pick colour ${c}`}
                    aria-pressed={form.color === c}
                    className={cn(
                      "h-7 w-7 rounded-full border-2 transition-all",
                      form.color === c
                        ? "border-leather ring-2 ring-leaf/40"
                        : "border-nude-dark/40 hover:scale-110"
                    )}
                    style={{ backgroundColor: c }}
                  />
                ))}
                {form.color && (
                  <button
                    type="button"
                    onClick={() => setForm((f) => ({ ...f, color: null }))}
                    className="text-xs text-leather-soft underline-offset-2 hover:underline"
                  >
                    Clear
                  </button>
                )}
              </div>
              <p className="text-xs text-leather-soft/80">
                Used for the avatar swatch on the admin table. Optional.
              </p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="staff-order" className="text-leather">
                Display order
              </Label>
              <Input
                id="staff-order"
                type="number"
                step="1"
                value={form.displayOrder}
                onChange={(e) =>
                  setForm((f) => ({ ...f, displayOrder: e.target.value }))
                }
                placeholder="0"
              />
              <p className="text-xs text-leather-soft/80">
                Lower numbers appear first in the staff picker.
              </p>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
                disabled={submitting}
                className="border-nude-dark/40 text-leather-soft hover:text-leather"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={submitting}
                className="bg-leaf text-base hover:bg-leaf-dark"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Saving
                  </>
                ) : editingSlug ? (
                  "Save changes"
                ) : (
                  "Add staff member"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default StaffManager;
