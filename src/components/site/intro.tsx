import { Reveal } from "@/components/site/reveal";
import { LeafBranch } from "@/components/site/leaf-motif";
import {
  PremiumIcon,
  HygieneIcon,
  ArtisanIcon,
  MiniLeaf,
} from "@/components/site/icons";

const FEATURES = [
  {
    title: "Premium products",
    body:
      "Skin-friendly, low-odour gels and carefully sourced polishes — chosen for wear, colour and a gentler finish on the natural nail.",
    Icon: PremiumIcon,
  },
  {
    title: "Hygiene-first",
    body:
      "Single-use files and sanitised metal tools for every guest, with hospital-grade cleaning between appointments.",
    Icon: HygieneIcon,
  },
  {
    title: "Artisan detail",
    body:
      "Each set is hand-finished — cuticle work, shaping and colour built deliberately, so the result reads as you, only elevated.",
    Icon: ArtisanIcon,
  },
] as const;

export function Intro() {
  return (
    <section
      id="about-muse"
      className="relative bg-base py-24 sm:py-32"
      aria-labelledby="intro-heading"
    >
      <div className="mx-auto max-w-3xl px-5 text-center sm:px-8">
        <Reveal>
          <span className="inline-flex items-center gap-2 text-[0.7rem] font-semibold uppercase tracking-[0.32em] text-leaf">
            <MiniLeaf className="h-3 w-3" />
            The muse
          </span>
        </Reveal>

        <Reveal delay={0.05}>
          <h2
            id="intro-heading"
            className="mt-6 font-serif text-3xl font-medium leading-tight text-leather sm:text-4xl md:text-[2.75rem]"
          >
            Every set of nails is a canvas.
          </h2>
        </Reveal>

        <Reveal delay={0.12}>
          <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-leather-soft sm:text-lg">
            At Muse Nails TTP, we pair artisan technique with natural,
            skin-friendly products to create nails that feel like you — only
            elevated. No rushed appointments, no harsh chemical smell; just a
            quiet studio where the detail is the point.
          </p>
        </Reveal>

        <Reveal delay={0.18}>
          <div className="mx-auto mt-10 w-40 text-leaf/60">
            <LeafBranch className="h-auto w-full" />
          </div>
        </Reveal>
      </div>

      <div className="mx-auto mt-16 max-w-6xl px-5 sm:px-8">
        <ul className="grid gap-6 sm:grid-cols-3">
          {FEATURES.map((f, i) => (
            <Reveal as="li" key={f.title} delay={0.1 + i * 0.1}>
              <article className="group h-full rounded-2xl border border-nude-dark/40 bg-nude/30 p-7 text-left transition-all duration-300 hover:-translate-y-1 hover:bg-nude/50 hover:shadow-[0_18px_40px_-24px_rgba(74,42,24,0.45)]">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-leaf/12 text-leaf transition-colors duration-300 group-hover:bg-leaf group-hover:text-base">
                  <f.Icon className="h-6 w-6" />
                </div>
                <h3 className="mt-5 font-serif text-xl font-semibold text-leather">
                  {f.title}
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-leather-soft">
                  {f.body}
                </p>
              </article>
            </Reveal>
          ))}
        </ul>
      </div>
    </section>
  );
}

export default Intro;
