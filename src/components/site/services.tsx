import { Reveal } from "@/components/site/reveal";
import { MiniLeaf } from "@/components/site/icons";

type Service = {
  name: string;
  description: string;
  price: string;
  note?: string;
};

const SERVICES: Service[] = [
  {
    name: "Classic Manicure",
    description:
      "Cuticle care, shaping and a buffed finish or polish. The everyday reset for clean, well-kept hands.",
    price: "$35",
  },
  {
    name: "Gel Manicure",
    description:
      "A high-shine gel that holds for up to three weeks. Thin, flexible and gentle on the natural nail.",
    price: "$50",
  },
  {
    name: "Luxury Pedicure",
    description:
      "A longer ritual for feet — soak, exfoliation, detail work and a lasting finish.",
    price: "$60",
  },
  {
    name: "Acrylic Full Set",
    description:
      "Durable, sculpted extensions built for length and structure, finished to a natural gloss.",
    price: "$70",
  },
  {
    name: "Gel Extensions",
    description:
      "Lightweight gel extensions with a softer, more natural feel — ideal for finer, flexible wear.",
    price: "$80",
  },
  {
    name: "Nail Art",
    description:
      "Hand-painted detail per nail — line work, florals, foils and negative space, designed to your brief.",
    price: "from $5",
    note: "per nail",
  },
  {
    name: "Soak Off & Tidy",
    description:
      "Careful removal of existing product, a re-shape and cuticle tidy to let the nail breathe.",
    price: "$20",
  },
  {
    name: "Muse Signature Set",
    description:
      "A bespoke full set with custom art, designed in consultation. Our most considered, finish-led service.",
    price: "$120",
  },
];

export function Services() {
  return (
    <section
      id="services"
      className="relative bg-cream py-24 sm:py-32"
      aria-labelledby="services-heading"
    >
      {/* soft top divider */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-px"
        style={{
          background:
            "linear-gradient(to right, transparent, rgba(74,124,89,0.35), transparent)",
        }}
      />

      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <header className="mx-auto max-w-2xl text-center">
          <Reveal>
            <span className="inline-flex items-center gap-2 text-[0.7rem] font-semibold uppercase tracking-[0.32em] text-leaf">
              <MiniLeaf className="h-3 w-3" />
              The services
            </span>
          </Reveal>
          <Reveal delay={0.05}>
            <h2
              id="services-heading"
              className="mt-6 font-serif text-4xl font-medium leading-tight text-leather sm:text-5xl"
            >
              A considered menu
            </h2>
          </Reveal>
          <Reveal delay={0.1}>
            <p className="mt-5 text-base leading-relaxed text-leather-soft">
              Prices are a guide for the Adelaide market and confirm at your
              appointment, depending on length and detail. Every service
              includes a consultation so the result is built around your hands.
            </p>
          </Reveal>
        </header>

        <ul className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {SERVICES.map((s, i) => (
            <Reveal as="li" key={s.name} delay={(i % 4) * 0.08}>
              <article
                className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-nude-dark/40 bg-nude/40 p-6 transition-all duration-300 hover:-translate-y-1.5 hover:shadow-[0_22px_48px_-26px_rgba(74,42,24,0.5)]"
              >
                {/* leafy top accent line */}
                <span
                  aria-hidden
                  className="absolute inset-x-0 top-0 h-1 bg-leaf transition-all duration-300 group-hover:h-1.5"
                />
                <div className="flex items-baseline justify-between gap-3">
                  <h3 className="font-serif text-xl font-semibold text-leather">
                    {s.name}
                  </h3>
                </div>
                <p className="mt-3 flex-1 text-sm leading-relaxed text-leather-soft">
                  {s.description}
                </p>
                <div className="mt-6 flex items-end justify-between border-t border-nude-dark/40 pt-4">
                  <span className="font-serif text-2xl font-semibold text-leaf-dark">
                    {s.price}
                  </span>
                  {s.note && (
                    <span className="text-[0.65rem] uppercase tracking-[0.2em] text-leather-soft/70">
                      {s.note}
                    </span>
                  )}
                </div>
              </article>
            </Reveal>
          ))}
        </ul>

        <Reveal delay={0.1}>
          <p className="mx-auto mt-12 max-w-xl text-center text-xs leading-relaxed text-leather-soft/70">
            Not sure where to start? Send a note via the contact form and we
            will suggest the right service for your hands, schedule and budget.
          </p>
        </Reveal>
      </div>
    </section>
  );
}

export default Services;
