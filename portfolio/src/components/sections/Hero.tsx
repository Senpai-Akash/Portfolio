"use client";

import { motion, useReducedMotion } from "framer-motion";
import { Variants } from "framer-motion";
import { ArrowDown } from "lucide-react";
import { Github } from "lucide-brands";
import { siteConfig } from "@/lib/data";
import { useLoading } from "@/components/LoadingProvider";
import { useTheme } from "@/components/ThemeProvider";
import { AsciiPortrait } from "@/components/ui/AsciiPortrait";
import { HalftonePortrait } from "@/components/ui/HalftonePortrait";

export function Hero() {
  const prefersReducedMotion = useReducedMotion();
  const { isLoading } = useLoading();
  const { theme } = useTheme();
  const isLight = theme === "light";

  const containerVariants = {
    hidden: {},
    visible: {
      transition: { staggerChildren: prefersReducedMotion ? 0 : 0.12 },
    },
  };

  const itemVariants: Variants = prefersReducedMotion
    ? { hidden: { opacity: 1 }, visible: { opacity: 1 } }
    : {
        hidden: { opacity: 0, y: 25 },
        visible: {
          opacity: 1,
          y: 0,
          transition: { duration: 0.6, ease: [0.16, 1, 0.3, 1] },
        },
      };

  return (
    <section className="relative min-h-screen min-h-[100dvh] flex items-center justify-center pt-24 pb-16 sm:pt-28 sm:pb-20 lg:py-0 overflow-hidden">
      {/* Background ambient glow */}
      <div className="absolute top-1/2 left-1/4 -translate-x-1/2 -translate-y-1/2 w-[350px] sm:w-[500px] lg:w-[600px] h-[350px] sm:h-[500px] lg:h-[600px] rounded-full bg-accent/5 blur-[100px] sm:blur-[140px] pointer-events-none" />

      <div className="section-container relative z-10 w-full">
        <div className="relative grid lg:grid-cols-12 gap-10 lg:gap-0 items-center min-h-[calc(100vh-6rem)] lg:min-h-screen">
          {/* Left Column: Headline, Bio & Action Buttons (Layered on top of overlapping ASCII portrait) */}
          <motion.div
            variants={containerVariants}
            initial="hidden"
            animate={isLoading ? "hidden" : "visible"}
            className="relative z-20 lg:col-span-6 xl:col-span-5 max-w-xl mx-auto lg:mx-0 w-full flex flex-col justify-center text-center lg:text-left items-center lg:items-start pointer-events-none select-none py-10 lg:py-0"
          >
            <motion.h1
              variants={itemVariants}
              className={`name-display text-highlight mb-4 sm:mb-6 tracking-tight break-words pointer-events-none select-none ${
                isLight
                  ? "text-[clamp(2.9rem,7.2vw,8.25rem)] leading-[0.96] drop-shadow-[0_2px_12px_rgba(244,245,239,0.92)]"
                  : "text-[clamp(2.75rem,8vw,9.5rem)] drop-shadow-[0_4px_16px_rgba(27,38,44,0.95)]"
              }`}
            >
              Akash Anderson
            </motion.h1>

            <motion.p
              variants={itemVariants}
              className={`body-lg max-w-md mb-8 sm:mb-10 text-text-secondary text-sm sm:text-base md:text-lg leading-relaxed pointer-events-none select-none ${
                isLight
                  ? "drop-shadow-[0_1px_6px_rgba(244,245,239,0.9)]"
                  : "drop-shadow-[0_2px_8px_rgba(27,38,44,0.9)]"
              }`}
            >
              Building thoughtful software and exploring the boundaries of what
              technology can do. Focused on creating tools and experiences that
              are genuinely useful.
            </motion.p>

            <motion.div
              variants={itemVariants}
              className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 sm:gap-4 w-full sm:w-auto pointer-events-auto select-auto"
            >
              <button
                onClick={() => {
                  document
                    .querySelector("#work")
                    ?.scrollIntoView({ behavior: "smooth" });
                }}
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 sm:py-3 bg-accent hover:bg-accent-hover text-white text-sm font-medium rounded-lg transition-all duration-200 hover:shadow-lg hover:shadow-accent/20 cursor-pointer w-full sm:w-auto active:scale-[0.98]"
              >
                Explore My Work
                <ArrowDown size={16} />
              </button>

              <a
                href={siteConfig.githubUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 sm:py-3 border border-border-strong text-text-secondary hover:text-text-primary hover:border-accent text-sm font-medium rounded-lg transition-all duration-200 w-full sm:w-auto active:scale-[0.98] bg-bg/40 backdrop-blur-xs"
              >
                <Github size={16} />
                GitHub
              </a>
            </motion.div>
          </motion.div>

          {/* Right Column: Both portraits stay mounted & pre-rendered to eliminate theme-switch flicker */}
          <motion.div
            initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 35, scale: 0.98 }}
            animate={isLoading ? { opacity: 0 } : { opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.9, delay: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className={`${
              isLight
                ? "relative lg:col-span-6 xl:col-span-7 flex items-end justify-center lg:justify-end w-full z-10 pointer-events-none"
                : "absolute inset-0 lg:relative lg:inset-auto lg:col-span-6 xl:col-span-7 flex items-center justify-center lg:justify-end w-full z-0 lg:z-10 pointer-events-auto overflow-hidden lg:overflow-visible"
            }`}
          >
            {/* Bright Mode Halftone Portrait (kept mounted so switching is instant with 0ms redraw) */}
            <div
              aria-hidden={!isLight}
              className={`-mt-3 sm:-mt-4 lg:mt-0 lg:absolute lg:right-[-23%] xl:right-[-19%] 2xl:right-[-13%] lg:top-[calc(50%-48px)] lg:-translate-y-1/2 w-full max-w-[380px] sm:max-w-[460px] md:max-w-[520px] lg:max-w-none lg:w-[660px] xl:w-[760px] 2xl:w-[820px] h-[380px] sm:h-[460px] md:h-[520px] lg:h-[760px] xl:h-[840px] 2xl:h-[900px] flex-col items-center lg:items-end pointer-events-none ${
                isLight ? "flex visible" : "hidden lg:flex lg:invisible"
              }`}
            >
              <HalftonePortrait
                imageSrc="/images/akash-portrait.png"
                className="w-full h-full"
              />
            </div>

            {/* Dark Mode Interactive ASCII Portrait (kept mounted; pauses RAF loop when hidden) */}
            <div
              aria-hidden={isLight}
              className={`lg:absolute lg:right-[-14%] xl:right-[-10%] 2xl:right-[-6%] lg:top-1/2 lg:-translate-y-1/2 w-full max-w-[420px] sm:max-w-[500px] md:max-w-[580px] lg:max-w-none lg:w-[680px] xl:w-[780px] 2xl:w-[840px] h-[520px] sm:h-[620px] md:h-[700px] lg:h-[780px] xl:h-[860px] 2xl:h-[920px] flex-col items-center lg:items-end opacity-70 sm:opacity-80 lg:opacity-100 ${
                !isLight ? "flex visible pointer-events-auto" : "hidden lg:flex lg:invisible lg:pointer-events-none"
              }`}
            >
              {/* Backlight Ambient Glow for Silhouette Depth */}
              <div
                aria-hidden="true"
                className="absolute top-1/4 left-1/2 -translate-x-1/2 lg:left-auto lg:translate-x-0 lg:right-16 w-[360px] sm:w-[480px] lg:w-[620px] xl:w-[720px] h-[400px] sm:h-[540px] lg:h-[700px] xl:h-[800px] rounded-full bg-accent/20 blur-[100px] sm:blur-[140px] pointer-events-none -z-10"
              />

              <div
                aria-hidden="true"
                className="absolute top-12 left-1/2 -translate-x-1/2 lg:left-auto lg:translate-x-0 lg:right-28 w-[260px] sm:w-[360px] lg:w-[480px] h-[260px] sm:h-[360px] lg:h-[480px] rounded-full bg-surface/35 blur-[80px] sm:blur-[110px] pointer-events-none -z-10"
              />

              <div className="relative w-full h-full drop-shadow-[0_20px_45px_rgba(15,76,117,0.4)]">
                <AsciiPortrait
                  imageSrc="/images/akash-portrait.png"
                  className="w-full h-full"
                  active={!isLight}
                />
              </div>
            </div>
          </motion.div>
        </div>
      </div>

      
    </section>
  );
  }