import { Reveal } from "@/components/site/reveal";
import { MiniLeaf } from "@/components/site/icons";

type Swatch = {
  name: string;
  index: string;
  gradient: string;
  sheen: string;
  textOn: "light" | "dark";
  note: string;
};

const SWATCHES: Swatch[] = [
  {
    name: "Leather",
    index: "01",
    gradient: "linear-gradient(150deg, #4a2a18 0%, #6b4332 55%, #8a5a40 100%)",
    sheen: "rgba(255,240,220,0.18)",
    textOn: "light",
    note: "Deep warm brown",
  },
  {
    name: "Sage",
    index: "02",
    gradient: "linear-gradient(150deg, #b7c9b0 0%, #8aa78e 60%, #6f8f74 100%)",
    sheen: "rgba(255,255,255,0.35)",
    textOn: "dark",
    note: "Soft leafy green",
  },
  {
    name: "Nude",
    index: "03",
    gradient: "linear-gradient(150deg, #efdcc9 0%, #e0c9b3 55%, #d1ad90 100%)",
    sheen: "rgba(255,255,255,0.4)",
    textOn: "dark",
    note: "Warm beige",
  },
  {
    name: "Terracotta",
    index: "04",
    gradient: "linear-gradient(150deg, #c66b3d 0%, #a6542e 55%, #833f22 100%)",
    sheen: "rgba(255,220,190,0.25)",
    textOn: "light",
    note: "Sun-warmed clay",
  },
  {
    name: "Olive",
    index: "05",
    gradient: "linear-gradient(150deg, #6b7a3a 0%, #556b2f 55%, #3f4f24 100%)",
    sheen: "rgba(230,235,200,0.2)",
    textOn: "light",
    note: "Earthy green-gold",
  },
  {
    name: "Sand",
    index: "06",
    gradient: "linear-gradient(150deg, #ddccaa 0%, #c7b187 55%, #ad946a 100%)",
    sheen: "rgba(255,255,255,0.35)",
    textOn: "dark",
    note: "Pale desert tone",
  },
  {
    name: "Moss",
    index: "07",
    gradient: "linear-gradient(150deg, #4a5d3a 0%, #3a4d2a 55%, #2a3a1d 100%)",
    sheen: "rgba(220,235,200,0.18)",
    textOn: "light",
    note: "Deep forest green",
  },
  {
    name: "Caramel",
    index: "08",
    gradient: "linear-gradient(150deg, #d99a6a 0%, #c07f4d 55%, #9a6238 100%)",
    sheen: "rgba(255,235,210,0.28)",
    textOn: "light",
    note: "Toffee highlight",
  },
];

function PolishBottle({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 80" className={className} aria-hidden fill="currentColor">
      <rect x="15" y="2" width="10" height="8" rx="1.5" opacity="0.85" />
      <rect x="13" y="9" width="14" height="6" rx="2" opacity="0.7" />
      <path d="M10 16h20l-1.5 6a10 10 0 0 1-17 0Z" opacity="0.55" />
      <path d="M11 22h18l-1 8a12 12 0 0 1-16 0Z" opacity="0.45" />
      <rect x="12" y="30" width="16" height="44" rx="6" opacity="0.85" />
      <rect x="14" y="34" width="2.5" height="36" rx="1.25" fill="rgba(255,255,255,0.35)" />
    </svg>
  );
}

export function Gallery() {
  return (
    <section
      id="gallery"
      className="relative bg-base py-24 sm:py-32"
      aria-labelledby="gallery-heading"
    >
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <header className="mx-auto max-w-2xl text-center">
          <Reveal>
            <span className="inline-flex items-center gap-2 text-[0.7rem] font-semibold uppercase tracking-[0.32em] text-leaf">
              <MiniLeaf className="h-3 w-3" />
              The palette
            </span>
          </Reveal>
          <Reveal delay={0.05}>
            <h2
              id="gallery-heading"
              className="mt-6 font-serif text-4xl font-medium leading-tight text-leather sm:text-5xl"
            >
              Colour stories
            </h2>
          </Reveal>
          <Reveal delay={0.1}>
            <p className="mt-5 text-base leading-relaxed text-leather-soft">
              A preview of the tones we reach for most — drawn from the
              studio&rsquo;s earthy palette. Real nail photography lands here as
              the salon fills with work.
            </p>
          </Reveal>
        </header>

        <ul className="mt-14 grid grid-cols-2 gap-4 sm:gap-5 lg:grid-cols-4">
          {SWATCHES.map((sw, i) => {
            const textClass = sw.textOn === "light" ? "text-base" : "text-leather";
            const subClass = sw.textOn === "light" ? "text-base/70" : "text-leather/65";
            return (
              <Reveal as="li" key={sw.name} delay={(i % 4) * 0.07}>
                <figure
                  className="group relative aspect-[3/4] overflow-hidden rounded-2xl border border-nude-dark/40 shadow-sm transition-all duration-500 hover:-translate-y-1.5 hover:shadow-[0_26px_50px_-28px_rgba(74,42,24,0.55)]"
                  style={{ background: sw.gradient }}
                >
                  {/* glossy sheen */}
                  <span
                    aria-hidden
                    className="pointer-events-none absolute inset-0 opacity-90 transition-opacity duration-500 group-hover:opacity-100"
                    style={{
                      background: `linear-gradient(135deg, ${sw.sheen} 0%, transparent 38%, transparent 62%, rgba(0,0,0,0.12) 100%)`,
                    }}
                  />
                  {/* faint polish bottle silhouette */}
                  <PolishBottle
                    className={`pointer-events-none absolute right-3 top-3 h-16 w-8 transition-transform duration-500 group-hover:translate-y-1 ${subClass}`}
                  />

                  {/* index chip */}
                  <span
                    aria-hidden
                    className={`absolute left-4 top-4 font-serif text-xs tracking-[0.25em] ${subClass}`}
                  >
                    N&deg; {sw.index}
                  </span>

                  {/* caption plate */}
                  <figcaption
                    className={`absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/35 via-black/10 to-transparent px-5 pb-5 pt-12 ${textClass}`}
                  >
                    <div className="flex items-end justify-between gap-2">
                      <div>
                        <h3 className="font-serif text-xl font-semibold leading-none">
                          {sw.name}
                        </h3>
                        <p className="mt-1.5 text-[0.7rem] uppercase tracking-[0.18em] opacity-80">
                          {sw.note}
                        </p>
                      </div>
                      <span
                        aria-hidden
                        className="h-px w-8 bg-current opacity-50 transition-all duration-500 group-hover:w-14"
                      />
                    </div>
                  </figcaption>
                </figure>
              </Reveal>
            );
          })}
        </ul>

        <Reveal delay={0.1}>
          <div className="mx-auto mt-12 flex max-w-xl items-center justify-center gap-3 rounded-full border border-nude-dark/50 bg-nude/30 px-5 py-3 text-center">
            <span className="text-leaf">
              <MiniLeaf className="h-3.5 w-3.5" />
            </span>
            <p className="text-sm text-leather-soft">
              Follow our work on Instagram &mdash; coming soon
            </p>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

export default Gallery;
