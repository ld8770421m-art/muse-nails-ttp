"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { LogOut, ExternalLink, KeyRound } from "lucide-react";
import { LeafSeal } from "@/components/site/leaf-motif";
import { cn } from "@/lib/utils";

const NAV_LINKS = [
  { label: "Dashboard", href: "/admin" },
  { label: "Bookings", href: "/admin/bookings" },
  { label: "Calendar", href: "/admin/calendar" },
  { label: "Services", href: "/admin/services" },
  { label: "Hours", href: "/admin/hours" },
  { label: "Staff", href: "/admin/staff" },
  { label: "Roster", href: "/admin/roster" },
] as const;

export function AdminTopBar({ authenticated }: { authenticated: boolean }) {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-40 border-b border-nude/15 bg-leather text-nude shadow-[0_2px_24px_-12px_rgba(0,0,0,0.4)]">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        {/* Brand */}
        <Link
          href={authenticated ? "/admin" : "/admin/login"}
          className="flex items-center gap-2.5"
        >
          <span className="text-leaf-light">
            <LeafSeal className="h-7 w-7" />
          </span>
          <span className="flex flex-col leading-none">
            <span className="font-serif text-base font-semibold text-nude">
              Muse Nails TTP
            </span>
            <span className="mt-0.5 text-[0.6rem] font-medium uppercase tracking-[0.3em] text-leaf-light">
              Admin
            </span>
          </span>
        </Link>

        {/* Nav links (only when authenticated) */}
        {authenticated && (
          <nav
            className="hidden items-center gap-1 md:flex"
            aria-label="Admin"
          >
            {NAV_LINKS.map((link) => {
              const isActive =
                link.href === "/admin"
                  ? pathname === "/admin"
                  : pathname.startsWith(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={cn(
                    "rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors",
                    isActive
                      ? "bg-nude/15 text-nude"
                      : "text-nude/70 hover:bg-nude/10 hover:text-nude"
                  )}
                  aria-current={isActive ? "page" : undefined}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>
        )}

        {/* Right side */}
        <div className="flex items-center gap-2">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-full border border-nude/20 px-3 py-1.5 text-xs font-medium text-nude/80 transition-colors hover:border-nude/40 hover:text-nude"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">View site</span>
          </Link>
          {authenticated && (
            <Link
              href="/admin/password"
              title="Change password"
              aria-label="Change password"
              className="inline-flex items-center gap-1.5 rounded-full border border-nude/20 px-3 py-1.5 text-xs font-medium text-nude/80 transition-colors hover:border-nude/40 hover:text-nude"
            >
              <KeyRound className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">Password</span>
            </Link>
          )}
          {authenticated && (
            <button
              type="button"
              onClick={() => signOut({ callbackUrl: "/admin/login" })}
              className="inline-flex items-center gap-1.5 rounded-full bg-leaf px-3 py-1.5 text-xs font-medium text-base transition-colors hover:bg-leaf-dark"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign out</span>
            </button>
          )}
        </div>
      </div>

      {/* Mobile nav (when authenticated) */}
      {authenticated && (
        <nav
          className="flex items-center gap-1 overflow-x-auto px-4 pb-2 md:hidden"
          aria-label="Admin mobile"
        >
          {NAV_LINKS.map((link) => {
            const isActive =
              link.href === "/admin"
                ? pathname === "/admin"
                : pathname.startsWith(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  "whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium transition-colors",
                  isActive
                    ? "bg-nude/15 text-nude"
                    : "text-nude/70 hover:bg-nude/10 hover:text-nude"
                )}
                aria-current={isActive ? "page" : undefined}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>
      )}
    </header>
  );
}

export default AdminTopBar;
