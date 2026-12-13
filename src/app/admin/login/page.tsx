"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { Loader2, Mail, Lock, ArrowRight } from "lucide-react";
import { toast } from "sonner";
import { LeafSprig, LeafSeal } from "@/components/site/leaf-motif";
import { MiniLeaf } from "@/components/site/icons";

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError("Email and password are both required.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await signIn("credentials", {
        redirect: false,
        email: email.trim().toLowerCase(),
        password,
      });
      if (!res || res.error) {
        setError("Those details didn’t match. Please try again.");
        setSubmitting(false);
        return;
      }
      toast.success("Signed in.");
      router.push("/admin");
      router.refresh();
    } catch {
      setError("Something went wrong signing in. Please try again.");
      setSubmitting(false);
    }
  }

  return (
    <div className="relative flex min-h-[calc(100vh-4rem)] items-center justify-center overflow-hidden bg-cream px-5 py-12">
      <LeafSprig
        aria-hidden
        className="animate-float-slow pointer-events-none absolute -left-10 top-12 hidden h-72 w-auto text-leaf/12 lg:block"
      />
      <LeafSprig
        aria-hidden
        className="animate-float pointer-events-none absolute -right-10 bottom-12 hidden h-72 w-auto -scale-x-100 text-leaf/12 lg:block"
      />

      <div className="relative w-full max-w-md">
        <div className="rounded-3xl border border-nude-dark/50 bg-base p-8 shadow-[0_24px_60px_-30px_rgba(74,42,24,0.45)] sm:p-10">
          <div className="flex flex-col items-center text-center">
            <span className="text-leaf">
              <LeafSeal className="h-12 w-12" />
            </span>
            <span className="mt-4 inline-flex items-center gap-2 text-[0.65rem] font-semibold uppercase tracking-[0.3em] text-leaf">
              <MiniLeaf className="h-3 w-3" />
              Admin sign in
            </span>
            <h1 className="mt-3 font-serif text-3xl font-medium text-leather">
              Muse Nails TTP
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-leather-soft">
              Sign in to manage bookings, services and opening hours.
            </p>
          </div>

          <form onSubmit={onSubmit} noValidate className="mt-8 space-y-4">
            <div>
              <label
                htmlFor="admin-email"
                className="mb-1.5 block text-sm font-medium text-leather"
              >
                Email
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-leaf">
                  <Mail className="h-4 w-4" />
                </span>
                <input
                  id="admin-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-leather/25 bg-nude/30 px-4 py-3 pl-11 text-sm text-leather placeholder:text-leather-soft/50 transition-colors focus:border-leaf focus:outline-none focus:ring-2 focus:ring-leaf/25"
                  placeholder="owner@musenailsttp.com"
                  disabled={submitting}
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="admin-password"
                className="mb-1.5 block text-sm font-medium text-leather"
              >
                Password
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-leaf">
                  <Lock className="h-4 w-4" />
                </span>
                <input
                  id="admin-password"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-leather/25 bg-nude/30 px-4 py-3 pl-11 text-sm text-leather placeholder:text-leather-soft/50 transition-colors focus:border-leaf focus:outline-none focus:ring-2 focus:ring-leaf/25"
                  placeholder="••••••••"
                  disabled={submitting}
                />
              </div>
            </div>

            {error && (
              <div className="rounded-lg border border-destructive/30 bg-destructive/8 px-4 py-3 text-sm text-destructive">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-leaf px-6 py-3 text-sm font-medium text-base shadow-sm transition-all duration-300 hover:bg-leaf-dark hover:shadow-md disabled:cursor-not-allowed disabled:opacity-70"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Signing in
                </>
              ) : (
                <>
                  Sign in
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          <p className="mt-6 text-center text-xs leading-relaxed text-leather-soft/70">
            First time? Run{" "}
            <code className="rounded bg-nude/60 px-1.5 py-0.5 font-mono text-[0.7rem] text-leather">
              bun run db:seed
            </code>{" "}
            to create the default admin account.
          </p>
        </div>
      </div>
    </div>
  );
}
