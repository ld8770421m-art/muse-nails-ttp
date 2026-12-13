import { LeafSeal, LeafBranch } from "@/components/site/leaf-motif";
import { MailIcon, PinIcon } from "@/components/site/icons";

const NAV_LINKS = [
  { label: "Home", href: "#home" },
  { label: "Services", href: "#services" },
  { label: "Gallery", href: "#gallery" },
  { label: "About", href: "#about" },
  { label: "Contact", href: "#contact" },
] as const;

export function SiteFooter() {
  const year = 2025;
  return (
    <footer className="relative overflow-hidden bg-leather text-nude">
      {/* subtle top botanical divider */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 mx-auto flex h-px w-full max-w-6xl justify-center"
        style={{
          background:
            "linear-gradient(to right, transparent, rgba(232,213,196,0.35), transparent)",
        }}
      />

      <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8 sm:py-20">
        <div className="grid gap-12 lg:grid-cols-[1.4fr_1fr_1fr]">
          {/* Brand */}
          <div>
            <div className="flex items-center gap-3">
              <span className="text-nude/80">
                <LeafSeal className="h-10 w-10" />
              </span>
              <div className="leading-none">
                <p className="font-serif text-2xl font-semibold text-nude">
                  Muse Nails
                </p>
                <p className="mt-1 text-[0.62rem] font-medium uppercase tracking-[0.35em] text-leaf-light">
                  TTP &middot; Tea Tree Plus
                </p>
              </div>
            </div>
            <p className="mt-5 max-w-sm font-serif text-lg italic leading-relaxed text-nude/80">
              Where nails become art — natural, hand-crafted nail care in the
              calm of a Tea Tree Plus studio.
            </p>
            <p className="mt-5 text-sm text-nude/60">Instagram coming soon</p>
          </div>

          {/* Quick links */}
          <nav aria-label="Footer">
            <h2 className="text-[0.65rem] font-semibold uppercase tracking-[0.28em] text-leaf-light">
              Explore
            </h2>
            <ul className="mt-5 space-y-3">
              {NAV_LINKS.map((link) => (
                <li key={link.href}>
                  <a
                    href={link.href}
                    className="group inline-flex items-center gap-2 text-sm text-nude/80 transition-colors hover:text-nude"
                  >
                    <span className="h-px w-3 bg-leaf-light/60 transition-all duration-300 group-hover:w-6" />
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          {/* Contact */}
          <div>
            <h2 className="text-[0.65rem] font-semibold uppercase tracking-[0.28em] text-leaf-light">
              Studio
            </h2>
            <ul className="mt-5 space-y-4 text-sm">
              <li>
                <a
                  href="mailto:musenailsttp@gmail.com"
                  className="group flex items-start gap-3 text-nude/80 transition-colors hover:text-nude"
                >
                  <MailIcon className="mt-0.5 h-4 w-4 flex-none text-leaf-light" />
                  <span>musenailsttp@gmail.com</span>
                </a>
              </li>
              <li className="flex items-start gap-3 text-nude/80">
                <PinIcon className="mt-0.5 h-4 w-4 flex-none text-leaf-light" />
                <address className="not-italic leading-relaxed">
                  Shop 22, Tea Tree Plus (TTP)
                  <br />
                  Modbury, South Australia 5092
                </address>
              </li>
            </ul>
          </div>
        </div>

        {/* botanical flourish */}
        <div className="mt-12 mb-8 flex justify-center text-leaf-light/40">
          <LeafBranch className="h-auto w-48" />
        </div>

        <div className="flex flex-col items-center justify-between gap-3 border-t border-nude/15 pt-8 text-xs text-nude/55 sm:flex-row">
          <p>&copy; {year} Muse Nails TTP. All rights reserved.</p>
          <p className="font-serif italic">Website by Muse Nails TTP</p>
        </div>
      </div>
    </footer>
  );
}

export default SiteFooter;
