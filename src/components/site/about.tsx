import { Reveal } from "@/components/site/reveal";
import { LeafSprig, SlenderLeaf } from "@/components/site/leaf-motif";
import {
  PinIcon,
  ClockIcon,
  MiniLeaf,
} from "@/components/site/icons";

type HourEntry = { day: string; time: string; note?: string };
const HOURS: HourEntry[] = [
  { day: "Monday – Wednesday", time: "9:00 am – 5:30 pm" },
  { day: "Thursday", time: "9:00 am – 9:00 pm", note: "Late night" },
  { day: "Friday", time: "9:00 am – 5:30 pm" },
  { day: "Saturday", time: "9:00 am – 5:00 pm" },
  { day: "Sunday", time: "11:00 am – 5:00 pm" },
];

export function About() {
  return (
    <section
      id="about"
      className="relative overflow-hidden bg-nude/40 py-24 sm:py-32"
      aria-labelledby="about-heading"
    >
      <SlenderLeaf
        aria-hidden
        className="pointer-events-none absolute -right-6 top-10 hidden h-72 w-auto rotate-12 text-leaf/12 lg:block"
      />
      <SlenderLeaf
        aria-hidden
        className="pointer-events-none absolute -left-6 bottom-10 hidden h-56 w-auto -rotate-12 text-leaf/12 lg:block"
      />

      <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 sm:px-8 lg:grid-cols-2 lg:gap-16">
        {/* Left — story */}
        <div>
          <Reveal>
            <span className="inline-flex items-center gap-2 text-[0.7rem] font-semibold uppercase tracking-[0.32em] text-leaf">
              <MiniLeaf className="h-3 w-3" />
              The studio
            </span>
          </Reveal>
          <Reveal delay={0.05}>
            <h2
              id="about-heading"
              className="mt-6 font-serif text-4xl font-medium leading-tight text-leather sm:text-5xl"
            >
              Crafted in Tea Tree Plus
            </h2>
          </Reveal>

          <Reveal delay={0.1}>
            <p className="mt-6 text-base leading-relaxed text-leather-soft">
              Muse Nails TTP is a freshly opened studio at Shop 22 inside Tea
              Tree Plus, Modbury. We have just signed a five-year lease — a
              deliberate commitment to the TTP community and to building
              relationships with the people who visit us, season after season.
            </p>
          </Reveal>
          <Reveal delay={0.16}>
            <p className="mt-5 text-base leading-relaxed text-leather-soft">
              The studio is small by design. Fewer chairs, longer appointments,
              and a calm pace mean each set is finished with the attention it
              deserves. We work with low-odour, skin-friendly products and
              sanitised tools, and we keep the space quiet — no televisions, no
              rush.
            </p>
          </Reveal>
          <Reveal delay={0.22}>
            <p className="mt-5 text-base leading-relaxed text-leather-soft">
              Think of it as a natural nail studio first, a salon second: the
              kind of place where the colour story, the cuticle work and the
              calm all matter equally.
            </p>
          </Reveal>

          <Reveal delay={0.28}>
            <div className="mt-8 flex items-center gap-3 text-leaf">
              <LeafSprig className="h-10 w-auto" />
              <span className="font-serif text-lg italic text-leather-soft">
                A five-year promise to Tea Tree Plus.
              </span>
            </div>
          </Reveal>
        </div>

        {/* Right — details card */}
        <Reveal delay={0.15}>
          <aside className="relative rounded-3xl border border-nude-dark/50 bg-base p-8 shadow-[0_24px_60px_-30px_rgba(74,42,24,0.45)] sm:p-10">
            <span
              aria-hidden
              className="absolute inset-x-0 top-0 h-1.5 rounded-t-3xl bg-leaf"
            />

            <div className="flex items-start gap-4">
              <span className="flex h-11 w-11 flex-none items-center justify-center rounded-full bg-leaf/12 text-leaf">
                <PinIcon className="h-5 w-5" />
              </span>
              <div>
                <h3 className="font-serif text-xl font-semibold text-leather">
                  Visit the studio
                </h3>
                <address className="mt-2 not-italic text-sm leading-relaxed text-leather-soft">
                  Shop 22, Tea Tree Plus (TTP)
                  <br />
                  Modbury, South Australia 5092
                </address>
              </div>
            </div>

            <div className="my-7 h-px w-full bg-nude-dark/40" />

            <div className="flex items-start gap-4">
              <span className="flex h-11 w-11 flex-none items-center justify-center rounded-full bg-leaf/12 text-leaf">
                <ClockIcon className="h-5 w-5" />
              </span>
              <div className="w-full">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="font-serif text-xl font-semibold text-leather">
                    Opening hours
                  </h3>
                  <span className="rounded-full border border-leaf/40 px-3 py-0.5 text-[0.62rem] font-medium uppercase tracking-[0.18em] text-leaf-dark">
                    From launch
                  </span>
                </div>

                <dl className="mt-4 space-y-2.5">
                  {HOURS.map((h) => (
                    <div
                      key={h.day}
                      className="flex items-baseline justify-between gap-4 text-sm"
                    >
                      <dt className="text-leather-soft">{h.day}</dt>
                      <dd className="flex items-baseline gap-2 font-medium text-leather">
                        {h.time}
                        {h.note && (
                          <span className="rounded-full border border-leaf/40 bg-leaf/8 px-2 py-0.5 text-[0.6rem] font-medium uppercase tracking-[0.12em] text-leaf-dark">
                            {h.note}
                          </span>
                        )}
                      </dd>
                    </div>
                  ))}
                </dl>

                <p className="mt-5 text-xs leading-relaxed text-leather-soft/70">
                  Walk-ins welcome when tables are free; bookings always take
                  priority. Closed public holidays.
                </p>
              </div>
            </div>
          </aside>
        </Reveal>
      </div>
    </section>
  );
}

export default About;
