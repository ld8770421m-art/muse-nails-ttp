"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, Pencil, Trash2, Loader2, Clock, DollarSign } from "lucide-react";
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

export type ServiceRow = {
  id: string;
  slug: string;
  name: string;
  description: string;
  priceCents: number;
  durationMin: number;
  displayOrder: number;
  active: boolean;
};

const audFormatter = new Intl.NumberFormat("en-AU", {
  style: "currency",
  currency: "AUD",
});

function formatAUD(cents: number): string {
  return audFormatter.format(cents / 100);
}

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
  description: string;
  price: string; // dollars as a string for the input
  durationMin: string;
  displayOrder: string;
};

const EMPTY_FORM: FormState = {
  name: "",
  description: "",
  price: "",
  durationMin: "",
  displayOrder: "0",
};

export function ServicesManager({ services }: { services: ServiceRow[] }) {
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

  function openEdit(s: ServiceRow) {
    setForm({
      name: s.name,
      description: s.description,
      price: (s.priceCents / 100).toFixed(2),
      durationMin: String(s.durationMin),
      displayOrder: String(s.displayOrder),
    });
    setEditingSlug(s.slug);
    setErrors({});
    setDialogOpen(true);
  }

  function validate(): boolean {
    const next: Record<string, string> = {};
    if (!form.name.trim()) next.name = "Name is required.";
    if (!form.description.trim())
      next.description = "Description is required.";
    const price = Number(form.price);
    if (!form.price.trim() || Number.isNaN(price) || price <= 0)
      next.price = "Price must be greater than zero.";
    const duration = Number(form.durationMin);
    if (!form.durationMin.trim() || Number.isNaN(duration) || duration <= 0)
      next.durationMin = "Duration must be greater than zero.";
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!validate()) return;
    setSubmitting(true);
    try {
      const priceCents = Math.round(Number(form.price) * 100);
      const payload = {
        name: form.name.trim(),
        description: form.description.trim(),
        priceCents,
        durationMin: Number(form.durationMin),
        displayOrder: Number(form.displayOrder) || 0,
      };

      const res = editingSlug
        ? await fetch(`/api/services/${editingSlug}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          })
        : await fetch("/api/services", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ...payload, active: true }),
          });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        throw new Error(
          pickError(data, `Request failed (${res.status}).`)
        );
      }

      toast.success(editingSlug ? "Service updated." : "Service added.");
      setDialogOpen(false);
      router.refresh();
    } catch (err) {
      toast.error("Couldn’t save the service.", {
        description:
          err instanceof Error ? err.message : "Please try again in a moment.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function toggleActive(s: ServiceRow, next: boolean) {
    startTransition(async () => {
      try {
        const res = await fetch(`/api/services/${s.slug}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ active: next }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.ok) {
          throw new Error(
            pickError(data, `Request failed (${res.status}).`)
          );
        }
        toast.success(next ? "Service is now visible." : "Service hidden.");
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

  async function remove(s: ServiceRow) {
    if (!window.confirm(`Delete “${s.name}”? This can’t be undone.`)) return;
    startTransition(async () => {
      try {
        const res = await fetch(`/api/services/${s.slug}`, {
          method: "DELETE",
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.ok) {
          throw new Error(
            pickError(data, `Request failed (${res.status}).`)
          );
        }
        toast.success("Service deleted.");
        router.refresh();
      } catch (err) {
        toast.error("Couldn’t delete the service.", {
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
          {services.length} service{services.length === 1 ? "" : "s"} on the
          menu. Toggle “Active” to hide a service from the booking widget
          without losing its history.
        </p>
        <Button
          type="button"
          onClick={openAdd}
          className="bg-leaf text-base hover:bg-leaf-dark"
        >
          <Plus className="h-4 w-4" />
          Add service
        </Button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-nude-dark/50 bg-base shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-nude-dark/40 bg-nude/20">
              <tr className="[&_th]:px-4 [&_th]:py-3 [&_th]:text-left [&_th]:text-[0.65rem] [&_th]:font-semibold [&_th]:uppercase [&_th]:tracking-[0.18em] [&_th]:text-leather-soft">
                <th className="w-16">Order</th>
                <th>Service</th>
                <th className="whitespace-nowrap">Duration</th>
                <th className="whitespace-nowrap">Price</th>
                <th className="text-center">Active</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-nude-dark/25">
              {services.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-12 text-center text-sm text-leather-soft"
                  >
                    No services yet. Click “Add service” to create your first
                    one.
                  </td>
                </tr>
              ) : (
                services.map((s) => (
                  <tr
                    key={s.id}
                    className="transition-colors hover:bg-nude/15 [&_td]:px-4 [&_td]:py-3 [&_td]:align-middle"
                  >
                    <td className="text-leather-soft">{s.displayOrder}</td>
                    <td className="min-w-[16rem]">
                      <div className="flex flex-col gap-0.5">
                        <span className="font-medium text-leather">
                          {s.name}
                        </span>
                        <span className="text-xs text-leather-soft">
                          {truncate(s.description)}
                        </span>
                        <span className="mt-0.5 font-mono text-[0.65rem] uppercase tracking-[0.12em] text-leather-soft/60">
                          slug · {s.slug}
                        </span>
                      </div>
                    </td>
                    <td className="whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5 text-leather">
                        <Clock className="h-3.5 w-3.5 text-leather-soft" />
                        {s.durationMin} min
                      </span>
                    </td>
                    <td className="whitespace-nowrap">
                      <span className="inline-flex items-center gap-1 font-serif text-lg font-semibold text-leaf-dark">
                        <DollarSign className="h-3.5 w-3.5 text-leaf" />
                        {formatAUD(s.priceCents).replace("$", "")}
                      </span>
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
              {editingSlug ? "Edit service" : "Add a service"}
            </DialogTitle>
            <DialogDescription>
              {editingSlug
                ? "Update the details below. Changes go live immediately."
                : "Fill in the details to add a new treatment to the menu."}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={submit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="service-name" className="text-leather">
                Name <span className="text-leaf">*</span>
              </Label>
              <Input
                id="service-name"
                value={form.name}
                onChange={(e) =>
                  setForm((f) => ({ ...f, name: e.target.value }))
                }
                placeholder="Gel Manicure"
                className={errors.name ? "border-destructive" : ""}
              />
              {errors.name && (
                <p className="text-xs text-destructive">{errors.name}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="service-desc" className="text-leather">
                Description <span className="text-leaf">*</span>
              </Label>
              <Textarea
                id="service-desc"
                rows={3}
                value={form.description}
                onChange={(e) =>
                  setForm((f) => ({ ...f, description: e.target.value }))
                }
                placeholder="A one-line summary shown to clients on the booking page."
                className={errors.description ? "border-destructive" : ""}
              />
              {errors.description && (
                <p className="text-xs text-destructive">
                  {errors.description}
                </p>
              )}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="service-price" className="text-leather">
                  Price (AUD) <span className="text-leaf">*</span>
                </Label>
                <Input
                  id="service-price"
                  type="number"
                  step="0.01"
                  min="0"
                  value={form.price}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, price: e.target.value }))
                  }
                  placeholder="50.00"
                  className={errors.price ? "border-destructive" : ""}
                />
                {errors.price && (
                  <p className="text-xs text-destructive">{errors.price}</p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="service-duration" className="text-leather">
                  Duration (min) <span className="text-leaf">*</span>
                </Label>
                <Input
                  id="service-duration"
                  type="number"
                  step="5"
                  min="0"
                  value={form.durationMin}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, durationMin: e.target.value }))
                  }
                  placeholder="60"
                  className={errors.durationMin ? "border-destructive" : ""}
                />
                {errors.durationMin && (
                  <p className="text-xs text-destructive">
                    {errors.durationMin}
                  </p>
                )}
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="service-order" className="text-leather">
                Display order
              </Label>
              <Input
                id="service-order"
                type="number"
                step="1"
                value={form.displayOrder}
                onChange={(e) =>
                  setForm((f) => ({ ...f, displayOrder: e.target.value }))
                }
                placeholder="0"
              />
              <p className="text-xs text-leather-soft/80">
                Lower numbers appear first. Use increments of 10 to leave room
                for reordering.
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
                  "Add service"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default ServicesManager;
