"use client";

import { useState } from "react";
import { toast } from "sonner";
import { KeyRound, Loader2, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Field = "currentPassword" | "newPassword" | "confirmPassword";

const inputClass =
  "text-foreground border-nude-dark/40 bg-nude/30 [color-scheme:light] focus-visible:ring-leaf/40 focus-visible:border-leaf";

export function PasswordForm({ email }: { email: string }) {
  const [values, setValues] = useState<Record<Field, string>>({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [submitting, setSubmitting] = useState(false);
  const [changed, setChanged] = useState(false);

  function update(field: Field, value: string) {
    setValues((v) => ({ ...v, [field]: value }));
    if (errors[field]) {
      setErrors((e) => ({ ...e, [field]: undefined }));
    }
    if (changed) setChanged(false);
  }

  function validate(): boolean {
    const next: Partial<Record<Field, string>> = {};
    if (!values.currentPassword) {
      next.currentPassword = "Enter your current password.";
    }
    if (values.newPassword.length < 8) {
      next.newPassword = "New password must be at least 8 characters.";
    }
    if (values.newPassword !== values.confirmPassword) {
      next.confirmPassword = "The two new passwords don't match.";
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!validate()) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword: values.currentPassword,
          newPassword: values.newPassword,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok: boolean;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        throw new Error(
          data.error ?? `Request failed (${res.status}). Please try again.`
        );
      }
      setChanged(true);
      setValues({
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      });
      toast.success("Password updated.", {
        description:
          "Use your new password next time you sign in to the admin area.",
      });
    } catch (err) {
      toast.error("Couldn't change the password.", {
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="rounded-2xl border border-nude-dark/50 bg-base shadow-sm">
      <header className="flex items-center gap-3 border-b border-nude-dark/30 px-5 py-4">
        <span className="flex h-9 w-9 flex-none items-center justify-center rounded-full bg-leaf/12 text-leaf">
          <KeyRound className="h-4 w-4" />
        </span>
        <div>
          <h1 className="font-serif text-lg font-semibold text-leather">
            Change password
          </h1>
          <p className="text-xs text-leather-soft">
            {email ? `Signed in as ${email}` : "Update your admin sign-in."}
          </p>
        </div>
      </header>

      <form onSubmit={onSubmit} noValidate className="space-y-5 px-5 py-5">
        <div className="space-y-1.5">
          <Label htmlFor="current-password" className="text-leather">
            Current password <span className="text-leaf">*</span>
          </Label>
          <Input
            id="current-password"
            type="password"
            autoComplete="current-password"
            value={values.currentPassword}
            onChange={(e) => update("currentPassword", e.target.value)}
            className={inputClass}
          />
          {errors.currentPassword && (
            <p className="text-xs text-destructive">{errors.currentPassword}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="new-password" className="text-leather">
            New password <span className="text-leaf">*</span>
          </Label>
          <Input
            id="new-password"
            type="password"
            autoComplete="new-password"
            value={values.newPassword}
            onChange={(e) => update("newPassword", e.target.value)}
            className={inputClass}
          />
          {errors.newPassword && (
            <p className="text-xs text-destructive">{errors.newPassword}</p>
          )}
          <p className="text-xs text-leather-soft/80">
            At least 8 characters. Mix letters, numbers and symbols for a
            stronger password.
          </p>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="confirm-password" className="text-leather">
            Confirm new password <span className="text-leaf">*</span>
          </Label>
          <Input
            id="confirm-password"
            type="password"
            autoComplete="new-password"
            value={values.confirmPassword}
            onChange={(e) => update("confirmPassword", e.target.value)}
            className={inputClass}
          />
          {errors.confirmPassword && (
            <p className="text-xs text-destructive">
              {errors.confirmPassword}
            </p>
          )}
        </div>

        {changed && (
          <div className="flex items-center gap-2 rounded-xl border border-leaf/40 bg-leaf/8 px-4 py-3 text-sm text-leather">
            <CheckCircle2 className="h-4 w-4 flex-none text-leaf" />
            <p>
              Password updated. Your current session stays signed in — use the
              new password next time you log in.
            </p>
          </div>
        )}

        <div className="flex justify-end">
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
            ) : (
              "Update password"
            )}
          </Button>
        </div>
      </form>
    </section>
  );
}

export default PasswordForm;
