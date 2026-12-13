"use client";

import { motion } from "framer-motion";
import { Leaf, LeafSprig, SlenderLeaf, LeafSeal } from "@/components/site/leaf-motif";
import { SparkleIcon } from "@/components/site/icons";

const scrollTo = (href: string) => {
  const el = document.querySelector(href);
  if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
};

export function Hero() {
  return (
    <section
      id="home"
      className="relative flex min-h-screen items-center overflow-hidden bg-gradient-to-b from-cream via-base to-nude/40 pt-24"
      aria-label="Welcome to Muse Nails TTP"
    >
      {/* Soft radial washes for depth */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(60% 50% at 18% 18%, rgba(232,213,196,0.55) 0%, transparent 60%), radial-gradient(45% 40% at 88% 22%, rgba(123,167,137,0.18) 0%, transparent 65%)",
        }}
      />

      {/* Floating botanical motifs */}
      <Leaf
        aria-hidden
        className="animate-float-slow pointer-events-none absolute -left-10 top-28 h-72 w-auto text-leaf/25 sm:left-6 lg:left-16"
      />
      <SlenderLeaf
        aria-hidden
        className="animate-float pointer-events-none absolute right-6 top-40 h-80 w-auto rotate-12 text-leaf/20 lg:right-24"
      />
      <LeafSprig
        aria-hidden
        className="animate-sway pointer-events-none absolute bottom-16 left-1/2 hidden h-56 -translate-x-1/2 text-leaf/20 md:block"
      />
      <SlenderLeaf
        aria-hidden
        className="animate-float-slow pointer-events-none absolute bottom-24 right-1/4 h-48 w-auto -rotate-12 text-leaf/15"
      />
      <LeafSeal
        aria-hidden
        className="animate-float pointer-events-none absolute right-[12%] bottom-[14%] hidden h-24 w-24 text-leaf/25 lg:block"
      />

      <div className="relative mx-auto w-full max-w-5xl px-5 text-center sm:px-8">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
          className="mx-auto mb-7 inline-flex items-center gap-2 rounded-full border border-leaf/30 bg-base/70 px-4 py-1.5 backdrop-blur-sm"
        >
          <SparkleIcon className="h-3.5 w-3.5 text-leaf" />
          <span className="text-[0.7rem] font-medium uppercase tracking-[0.32em] text-leaf-dark">
            Now open at Tea Tree Plus, Modbury
          </span>
        </motion.div>

        <motion.h1
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1, ease: [0.22, 1, 0.36, 1], delay: 0.08 }}
          className="font-serif text-5xl font-medium leading-[1.05] tracking-tight text-leather sm:text-6xl md:text-7xl lg:text-[5.4rem]"
        >
          Where nails
          <br className="hidden sm:block" /> become art.
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1, ease: [0.22, 1, 0.36, 1], delay: 0.22 }}
          className="mx-auto mt-7 max-w-xl text-base leading-relaxed text-leather-soft sm:text-lg"
        >
          Natural, hand-crafted nail care in the calm of a dedicated studio at
          Tea Tree Plus. Considered technique, skin-friendly products, and a
          quiet space to be still.
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1, ease: [0.22, 1, 0.36, 1], delay: 0.34 }}
          className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row"
        >
          <button
            type="button"
            onClick={() => scrollTo("#contact")}
            className="inline-flex w-full items-center justify-center rounded-full bg-leaf px-8 py-3.5 text-sm font-medium tracking-wide text-base shadow-sm transition-all duration-300 hover:bg-leaf-dark hover:shadow-lg sm:w-auto"
          >
            Book an appointment
          </button>
          <button
            type="button"
            onClick={() => scrollTo("#services")}
            className="inline-flex w-full items-center justify-center rounded-full border border-leather/25 bg-base/60 px-8 py-3.5 text-sm font-medium tracking-wide text-leather backdrop-blur-sm transition-all duration-300 hover:border-leather/50 hover:bg-base sm:w-auto"
          >
            View services
          </button>
        </motion.div>

        {/* Quiet detail strip */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 1, delay: 0.6 }}
          className="mt-16 flex flex-wrap items-center justify-center gap-x-8 gap-y-2 text-[0.7rem] uppercase tracking-[0.25em] text-leather-soft/70"
        >
          <span>Artisan technique</span>
          <span className="hidden h-1 w-1 rounded-full bg-leaf/50 sm:inline-block" />
          <span>Natural products</span>
          <span className="hidden h-1 w-1 rounded-full bg-leaf/50 sm:inline-block" />
          <span>Hygiene-first studio</span>
        </motion.div>
      </div>

      {/* Bottom fade into the next section */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-b from-transparent to-base"
      />
    </section>
  );
}

export default Hero;
