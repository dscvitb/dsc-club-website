import React, { Suspense, lazy, useRef } from "react";
import { ArrowRight, ArrowDown } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import { useIntroDone } from "@/hooks/useIntro";

const HeroNeuralBackdrop = lazy(() =>
  import("./HeroNeuralBackdrop").then((m) => ({ default: m.HeroNeuralBackdrop })),
);

const EASE_OUT = [0.22, 1, 0.36, 1] as const;

/** Headline lines rise from a clipped baseline once on load (opacity-only under reduced motion). */
function Line({ children, delay, play }: { children: React.ReactNode; delay: number; play: boolean }) {
  return (
    <span className="block overflow-hidden pb-[0.06em]">
      <motion.span
        className="block"
        initial={{ y: "105%", opacity: 0 }}
        animate={play ? { y: "0%", opacity: 1 } : { y: "105%", opacity: 0 }}
        transition={{ duration: 0.7, ease: EASE_OUT, delay }}
      >
        {children}
      </motion.span>
    </span>
  );
}

export const SiloHero: React.FC = () => {
  const play = useIntroDone(); // entrance waits for the intro curtain
  const sectionRef = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  // Scroll-away parallax: headline drifts up faster than the copy and softly fades.
  const { scrollYProgress } = useScroll({ target: sectionRef, offset: ["start start", "end start"] });
  const titleY = useTransform(scrollYProgress, [0, 1], [0, reduce ? 0 : -140]);
  const titleOpacity = useTransform(scrollYProgress, [0, 0.9], [1, reduce ? 1 : 0.15]);
  const copyY = useTransform(scrollYProgress, [0, 1], [0, reduce ? 0 : -50]);

  return (
    <section
      ref={sectionRef}
      aria-labelledby="hero-title"
      className="relative w-full pt-10 sm:pt-16 pb-12 sm:pb-16 px-4 sm:px-8 max-w-7xl mx-auto overflow-hidden"
    >
      {/* 3D Neural Network / Latent-Space Background (zero layout/click impact) */}
      {!reduce && (
        <Suspense fallback={null}>
          <HeroNeuralBackdrop />
        </Suspense>
      )}

      <div className="relative z-10">
      {/* Metadata row */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 pb-4 border-b border-slate-300 text-[10px] sm:text-[11px] font-mono uppercase tracking-[0.2em] text-slate-500">
        <span className="font-bold text-wb-blue">DATA SCIENCE CLUB // VIT BHOPAL</span>
        <span className="hidden sm:block text-center">MACHINE LEARNING // DISTRIBUTED SYSTEMS // OPEN INTELLIGENCE</span>
        <span className="text-right font-bold text-slate-900">EST. 2019</span>
      </div>

      {/* Statement headline */}
      <motion.div style={{ y: titleY, opacity: titleOpacity }}>
      <h1
        id="hero-title"
        className="mt-8 sm:mt-12 font-display uppercase tracking-[0.01em] text-slate-900 leading-[0.88] text-[19vw] sm:text-[15vw] lg:text-[12.5rem]"
      >
        <Line delay={0.05} play={play}>DSC VIT</Line>
        <Line delay={0.15} play={play}>
          <span className="text-wb-blue">BHOPAL</span>
        </Line>
      </h1>
      </motion.div>

      {/* Supporting copy + CTAs */}
      <motion.div style={{ y: copyY }}>
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={play ? { opacity: 1, y: 0 } : { opacity: 0, y: 12 }}
        transition={{ duration: 0.5, ease: EASE_OUT, delay: 0.35 }}
        className="mt-8 sm:mt-12 pt-6 border-t-2 border-slate-900 grid grid-cols-1 lg:grid-cols-12 gap-8 items-end"
      >
        <p className="lg:col-span-6 text-lg sm:text-2xl text-slate-700 leading-snug max-w-2xl">
          Turning raw computational curiosities into production neural models, distributed data
          pipelines, and open-source intelligence.
        </p>

        <div className="lg:col-span-6 flex flex-wrap items-center lg:justify-end gap-3">
          <a
            href="#events"
            className="group inline-flex items-center justify-center gap-2 min-h-12 rounded-full bg-wb-blue px-7 text-xs sm:text-sm font-mono font-bold tracking-wider text-white uppercase hover:bg-slate-900 transition-colors duration-200 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-wb-blue focus-visible:ring-offset-2"
          >
            <span>EXPLORE SPRINTS</span>
            <ArrowDown className="size-4 transition-transform duration-200 group-hover:translate-y-0.5" aria-hidden="true" />
          </a>
          <Link
            to="/join"
            className="group inline-flex items-center justify-center gap-2 min-h-12 rounded-full border-2 border-slate-900 px-7 text-xs sm:text-sm font-mono font-bold tracking-wider text-slate-900 uppercase hover:bg-slate-900 hover:text-white transition-colors duration-200 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-wb-blue focus-visible:ring-offset-2"
          >
            <span>JOIN CORE</span>
            <ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden="true" />
          </Link>
        </div>
      </motion.div>
      </motion.div>
      </div>
    </section>
  );
};
