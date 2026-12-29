"use client";

import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import Link from "next/link";
import type { EcosystemSkill, SkillSummary } from "@/lib/types";

function subscribeReducedMotion(cb: () => void) {
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}

function readReducedMotion(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribeReducedMotion,
    readReducedMotion,
    () => false
  );
}

/** Smooth single-shot IntersectionObserver entrance (GPU opacity + translate3d). */
export function Reveal({
  children,
  className = "",
  delayMs = 0,
}: {
  children: ReactNode;
  className?: string;
  delayMs?: number;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const reducedMotion = usePrefersReducedMotion();
  const [shown, setShown] = useState(false);

  useEffect(() => {
    if (reducedMotion) return;
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;

    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setShown(true);
          obs.disconnect();
        }
      },
      { threshold: 0.04, rootMargin: "0px 0px 80px 0px" }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [reducedMotion]);

  const visible = reducedMotion || shown;

  return (
    <div
      ref={ref}
      style={
        reducedMotion
          ? undefined
          : {
              transitionDelay: `${delayMs}ms`,
            }
      }
      className={`transition-[opacity,transform] duration-400 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        visible ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0"
      } ${className}`}
    >
      {children}
    </div>
  );
}

/** Dithered hairline separator that sweeps across from left when scrolled into view. */
export function DitherRuleReveal({ className = "" }: { className?: string }) {
  const ref = useRef<HTMLDivElement | null>(null);
  const reducedMotion = usePrefersReducedMotion();
  const [drawn, setDrawn] = useState(false);

  useEffect(() => {
    if (reducedMotion) return;
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;

    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setDrawn(true);
          obs.disconnect();
        }
      },
      { threshold: 0.05, rootMargin: "0px 0px 80px 0px" }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [reducedMotion]);

  return (
    <div
      ref={ref}
      className={`pluto-dither-rule origin-left transition-[opacity,transform] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        reducedMotion || drawn
          ? "scale-x-100 opacity-100"
          : "scale-x-0 opacity-0"
      } ${className}`}
    />
  );
}

/** Tabular-num counter animating once cleanly via requestAnimationFrame when visible. */
export function KineticCounter({
  value,
  prefix = "",
  suffix = "",
}: {
  value: number;
  prefix?: string;
  suffix?: string;
}) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const reducedMotion = usePrefersReducedMotion();
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (reducedMotion) return;
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;

    let rafId = 0;
    const obs = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        obs.disconnect();

        const start = performance.now();
        const duration = 560;
        const step = (now: number) => {
          const p = Math.min(1, (now - start) / duration);
          const eased = 1 - Math.pow(1 - p, 3);
          setCount(Math.round(value * eased));
          if (p < 1) {
            rafId = window.requestAnimationFrame(step);
          }
        };
        rafId = window.requestAnimationFrame(step);
      },
      { threshold: 0.1, rootMargin: "0px 0px 40px 0px" }
    );
    obs.observe(el);

    return () => {
      obs.disconnect();
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [reducedMotion, value]);

  const shown = reducedMotion ? value : count;

  return (
    <span
      ref={ref}
      aria-label={`${prefix}${value}${suffix}`}
      className="tabular-nums"
    >
      {prefix}
      {shown}
      {suffix}
    </span>
  );
}

/** Dual opposite-direction monochrome scroll streams for Core Skills & Ecosystem Packs. */
export function DualSkillMarquee({
  skills,
  ecosystem,
}: {
  skills: readonly SkillSummary[];
  ecosystem: readonly EcosystemSkill[];
}) {
  const ecoSlice = ecosystem.slice(0, 14);

  return (
    <section
      aria-label="Capabilities"
      className="border-y border-white/[0.08] bg-[#090909]"
    >
      <div className="mx-auto flex max-w-[1100px] items-center justify-between px-6 py-3 text-[12px] text-[#737373] sm:px-10">
        <span>Explore capabilities</span>
        <div className="flex items-center gap-5 font-mono text-[11px] uppercase tracking-[0.08em]">
          <Link
            href="/skills"
            className="text-[#D4D4D4] transition-colors hover:text-[#FFFFFF]"
          >
            All Skills →
          </Link>
          <Link
            href="/ecosystem"
            className="text-[#737373] transition-colors hover:text-[#FFFFFF]"
          >
            Ecosystem →
          </Link>
        </div>
      </div>

      {/* Lane 1: Core Skills drifting left */}
      <div className="pluto-marquee-container relative overflow-hidden border-t border-white/[0.06] py-3.5">
        <div className="pluto-marquee-track">
          {[0, 1].map((dup) => (
            <div
              key={dup}
              aria-hidden={dup === 1 || undefined}
              className="flex shrink-0 items-center"
            >
              {skills.map((skill) => (
                <Link
                  key={`${dup}-${skill.slug}`}
                  href={`/skills/${skill.slug}`}
                  tabIndex={dup === 1 ? -1 : undefined}
                  className="shrink-0 border-r border-white/[0.08] px-6 py-1 text-[13.5px] text-[#E5E5E5] transition-colors hover:bg-white/[0.04] hover:text-[#FFFFFF]"
                >
                  {skill.title}
                </Link>
              ))}
            </div>
          ))}
        </div>
        <div className="pointer-events-none absolute inset-y-0 left-0 w-12 bg-gradient-to-r from-[#080808] to-transparent" />
        <div className="pointer-events-none absolute inset-y-0 right-0 w-12 bg-gradient-to-l from-[#080808] to-transparent" />
      </div>

      {/* Lane 2: Ecosystem Packs drifting right */}
      <div className="pluto-marquee-container relative overflow-hidden border-t border-white/[0.06] py-3">
        <div className="pluto-marquee-track-reverse">
          {[0, 1].map((dup) => (
            <div
              key={dup}
              aria-hidden={dup === 1 || undefined}
              className="flex shrink-0 items-center"
            >
              {ecoSlice.map((pack) => (
                <Link
                  key={`${dup}-${pack.id}`}
                  href="/ecosystem"
                  tabIndex={dup === 1 ? -1 : undefined}
                  className="shrink-0 border-r border-white/[0.07] px-6 py-1 text-[13px] text-[#A3A3A3] transition-colors hover:bg-white/[0.04] hover:text-[#FFFFFF]"
                >
                  {pack.name}
                </Link>
              ))}
            </div>
          ))}
        </div>
        <div className="pointer-events-none absolute inset-y-0 left-0 w-12 bg-gradient-to-r from-[#080808] to-transparent" />
        <div className="pointer-events-none absolute inset-y-0 right-0 w-12 bg-gradient-to-l from-[#080808] to-transparent" />
      </div>
    </section>
  );
}
