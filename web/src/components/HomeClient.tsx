"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AiArchitectureAnim } from "@/components/AiArchitectureAnim";
import {
  DitherRuleReveal,
  DualSkillMarquee,
  KineticCounter,
  Reveal,
  usePrefersReducedMotion,
} from "@/components/LandingMotion";
import { ParticleHero } from "@/components/ParticleHero";
import { usePluto } from "@/components/PlutoContext";
import { DEFAULT_MCP_URL, type SkillSummary } from "@/lib/types";

const WHY_PILLARS = [
  {
    title: "Zero Context Bloat",
    body: "Dumping 10,000 lines of rules into a single prompt wastes context and confuses attention. Agents read ~50-token YAML frontmatter upfront and load the full SKILL.md only when a matching task triggers.",
  },
  {
    title: "One File, Every Agent",
    body: "Written once in open agentskills.io + AGENTS.md format, every skill works identically across Claude Code, Codex, Cursor, Gemini CLI, Copilot, and Antigravity via npx skills add or MCP.",
  },
  {
    title: "Stop Outdated Hallucinations",
    body: "Pin exact modern boundaries—Next.js 16 proxy.ts, Tailwind v4 @theme, Go %w error wrapping, or Windows PowerShell chaining—directly inside git alongside your codebase.",
  },
] as const;

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

export function HomeClient({ skills }: { skills: SkillSummary[] }) {
  const { ecosystem, selectedSlugs, repoSlug, setSearchOpen, openConnect } =
    usePluto();
  const reducedMotion = usePrefersReducedMotion();

  const heroTrackRef = useRef<HTMLElement | null>(null);
  const pipelineTrackRef = useRef<HTMLElement | null>(null);
  const heroProgressRef = useRef<number>(0);

  const [heroProgress, setHeroProgress] = useState(0);
  const [pipelineStage, setPipelineStage] = useState(0);
  const [pageProgress, setPageProgress] = useState(0);

  useEffect(() => {
    if (reducedMotion) return;

    let rafId = 0;
    const measure = () => {
      rafId = 0;
      const vh = window.innerHeight || 900;
      const docHeight =
        document.documentElement.scrollHeight - window.innerHeight;
      setPageProgress(docHeight > 0 ? clamp01(window.scrollY / docHeight) : 0);

      if (heroTrackRef.current) {
        const rect = heroTrackRef.current.getBoundingClientRect();
        const span = Math.max(1, rect.height - vh);
        const p = clamp01(-rect.top / span);
        heroProgressRef.current = p;
        setHeroProgress((prev) => (Math.abs(prev - p) > 0.008 ? p : prev));
      }

      if (pipelineTrackRef.current) {
        const rect = pipelineTrackRef.current.getBoundingClientRect();
        const span = Math.max(1, rect.height - vh);
        const p = clamp01(-rect.top / span);
        const stage = Math.min(4, Math.floor(p * 4.999));
        setPipelineStage((prev) => (prev !== stage ? stage : prev));
      }
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(measure);
      }
    };

    rafId = window.requestAnimationFrame(measure);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [reducedMotion]);

  const scrollToPipelineStage = (stageIdx: number) => {
    const el = pipelineTrackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const topAbs = rect.top + window.scrollY;
    const span = Math.max(1, el.offsetHeight - window.innerHeight);
    const targetProgress = (stageIdx + 0.5) / 5;
    window.scrollTo({
      top: topAbs + span * targetProgress,
      behavior: "smooth",
    });
  };

  // Crossfade thresholds inside Chapter 1 sticky hero
  const introOpacity = reducedMotion ? 1 : clamp01(1 - heroProgress * 2.4);
  const introLift = reducedMotion ? 0 : heroProgress * -36;
  const chapterTwoOpacity = reducedMotion
    ? 1
    : clamp01((heroProgress - 0.36) * 3.2);
  const chapterTwoLift = reducedMotion
    ? 0
    : Math.max(0, (1 - clamp01((heroProgress - 0.36) * 3.2)) * 28);

  const cleanRepo = repoSlug.trim() || "asadalpha/pluto-ai";

  return (
    <div className="flex flex-1 flex-col bg-[#080808]">
      {/* Fixed quiet editorial header + 1px scroll-progress rule */}
      <header className="fixed inset-x-0 top-0 z-30 border-b border-white/[0.06] bg-[#080808]/75 backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-[1100px] items-center justify-between px-6 py-4 sm:px-10">
          <Link
            href="/"
            className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#A3A3A3] transition-colors hover:text-[#F5F5F5]"
          >
            Pluto
          </Link>

          <nav
            aria-label="Global actions"
            className="flex items-center gap-5 font-mono text-[11px] uppercase tracking-[0.08em]"
          >
            <Link
              href="/skills"
              className="text-[#8E8E8E] transition-colors hover:text-[#F5F5F5] focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#F5F5F5]"
            >
              All Skills
            </Link>
            <Link
              href="/ecosystem"
              className="hidden text-[#8E8E8E] transition-colors hover:text-[#F5F5F5] focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#F5F5F5] sm:inline"
            >
              Ecosystem
            </Link>
            <Link
              href="/compile"
              className="hidden text-[#8E8E8E] transition-colors hover:text-[#F5F5F5] focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#F5F5F5] sm:inline"
            >
              Compile
            </Link>
            <Link
              href="/audit"
              className="hidden text-[#8E8E8E] transition-colors hover:text-[#F5F5F5] focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#F5F5F5] sm:inline"
            >
              Audit
            </Link>
            <Link
              href="/evals"
              className="hidden text-[#8E8E8E] transition-colors hover:text-[#F5F5F5] focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#F5F5F5] sm:inline"
            >
              Evals
            </Link>
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="cursor-pointer text-[#8E8E8E] transition-colors hover:text-[#F5F5F5] focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#F5F5F5]"
            >
              Search ⌘K
            </button>
            <button
              type="button"
              onClick={() => openConnect("agents")}
              className="cursor-pointer text-[#8E8E8E] transition-colors hover:text-[#F5F5F5] focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#F5F5F5]"
            >
              AGENTS.md ({selectedSlugs.length})
            </button>
          </nav>
        </div>

        {/* Continuous horizontal scroll progress hairline */}
        <div
          aria-hidden="true"
          style={{
            transform: `scaleX(${reducedMotion ? 1 : pageProgress})`,
          }}
          className="h-px w-full origin-left bg-[#F5F5F5]/65 transition-transform duration-75"
        />
      </header>

      <main className="flex-1">
        {/* CHAPTER 1: Sticky Scroll-Scrubbed 3D Point-Cloud Story */}
        <section
          ref={heroTrackRef}
          aria-label="Pluto Hero"
          className={
            reducedMotion
              ? "relative pb-16 pt-20"
              : "relative h-[205vh]"
          }
        >
          <div
            className={
              reducedMotion
                ? "relative mx-auto max-w-[1400px]"
                : "sticky top-0 flex h-[100dvh] w-full flex-col justify-end overflow-hidden"
            }
          >
            {/* Full-viewport 3D point-cloud terrain + reaching hands */}
            <div className="absolute inset-0">
              <ParticleHero
                scrollProgressRef={heroProgressRef}
                className="h-full"
              />
            </div>

            {/* Scene 1A: Opening headline + CTA */}
            <div
              style={
                reducedMotion
                  ? undefined
                  : {
                      opacity: introOpacity,
                      transform: `translate3d(0, ${introLift}px, 0)`,
                      pointerEvents: introOpacity < 0.15 ? "none" : "auto",
                    }
              }
              className="relative z-20 mx-auto w-full max-w-[1100px] px-6 pb-16 sm:px-10 sm:pb-20"
            >
              <div className="flex flex-col gap-7 sm:flex-row sm:items-end sm:justify-between">
                <h1 className="text-[38px] font-normal leading-[1.05] tracking-[-0.03em] sm:text-[52px]">
                  <span className="text-[#6E6E6E]">Give your </span>
                  <span className="text-[#F5F5F5]">agents</span>
                  <br />
                  <span className="text-[#6E6E6E]">the skills</span>
                  <br />
                  <span className="text-[#6E6E6E]">they need</span>
                </h1>

                <div className="flex flex-wrap items-center gap-3 pb-1">
                  <button
                    type="button"
                    onClick={() => openConnect("cli")}
                    className="cursor-pointer rounded-[2px] bg-[#FFFFFF] px-5 py-2.5 text-[13px] font-medium tracking-[-0.01em] text-[#080808] transition-all duration-150 hover:bg-[#E4E4E4] active:translate-y-px focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFFFFF]"
                  >
                    Connect Agent
                  </button>
                  <Link
                    href="/skills"
                    className="rounded-[2px] border border-white/20 bg-[#080808]/60 px-4 py-2.5 text-[13px] text-[#D4D4D4] backdrop-blur-xs transition-colors hover:border-white/45 hover:text-[#FFFFFF]"
                  >
                    Browse Catalog →
                  </Link>
                </div>
              </div>
            </div>

            {/* Scene 1B: Cross-faded narrative overlay when zooming toward hand bridge */}
            {!reducedMotion && (
              <div
                style={{
                  opacity: chapterTwoOpacity,
                  transform: `translate3d(0, ${chapterTwoLift}px, 0)`,
                  pointerEvents: chapterTwoOpacity < 0.2 ? "none" : "auto",
                }}
                className="absolute inset-x-0 bottom-16 z-20 mx-auto w-full max-w-[1100px] px-6 sm:bottom-24 sm:px-10"
              >
                <h2 className="max-w-2xl text-[28px] font-normal leading-[1.15] tracking-[-0.025em] text-[#F5F5F5] sm:text-[38px]">
                  <span className="text-[#6E6E6E]">
                    System prompts decay as codebases scale.{" "}
                  </span>
                  <span>Modular SKILL.md files transfer mastery cleanly.</span>
                </h2>
              </div>
            )}
          </div>
        </section>

        {/* CHAPTER 2: Scroll-Scrubbed 5-Stage AI Vector Pipeline */}
        <section
          ref={pipelineTrackRef}
          aria-labelledby="pipeline-story-heading"
          className={
            reducedMotion
              ? "mx-auto max-w-[1100px] px-6 py-20 sm:px-10"
              : "relative lg:h-[245vh]"
          }
        >
          <div
            className={
              reducedMotion
                ? ""
                : "lg:sticky lg:top-0 lg:flex lg:min-h-[100dvh] lg:items-center lg:py-20"
            }
          >
            <div className="mx-auto w-full max-w-[1100px] px-6 py-16 sm:px-10 lg:py-0">
              <div className="mb-8 max-w-2xl">
                <h2
                  id="pipeline-story-heading"
                  className="text-[26px] font-normal leading-[1.18] tracking-[-0.025em] text-[#F5F5F5] sm:text-[34px]"
                >
                  <span className="text-[#6E6E6E]">How </span>
                  <span>progressive disclosure</span>
                  <span className="text-[#6E6E6E]"> keeps attention sharp.</span>
                </h2>
              </div>

              <AiArchitectureAnim
                controlledStage={reducedMotion ? null : pipelineStage}
                onSelectStage={
                  reducedMotion ? undefined : scrollToPipelineStage
                }
              />
            </div>
          </div>
        </section>

        {/* CHAPTER 3: Monochrome Editorial Pillars & Kinetic Numbers */}
        <section
          aria-labelledby="why-skills-heading"
          className="mx-auto w-full max-w-[1100px] px-6 py-20 sm:px-10 sm:py-24"
        >
          <DitherRuleReveal className="mb-12" />

          <Reveal className="mb-12 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
            <h2
              id="why-skills-heading"
              className="max-w-2xl text-[26px] font-normal leading-[1.18] tracking-[-0.025em] text-[#F5F5F5] sm:text-[34px]"
            >
              <span className="text-[#6E6E6E]">Prompts forget. </span>
              <span>Versioned invariants</span>
              <span className="text-[#6E6E6E]">
                {" "}
                keep every coding agent aligned.
              </span>
            </h2>

            <button
              type="button"
              onClick={() => openConnect("agents")}
              className="w-fit cursor-pointer rounded-[2px] border border-white/15 px-3.5 py-2 font-mono text-[11px] uppercase tracking-[0.07em] text-[#D4D4D4] transition-colors hover:border-white/40 hover:text-[#FFFFFF]"
            >
              Assemble AGENTS.md →
            </button>
          </Reveal>

          <div className="grid grid-cols-1 gap-px border border-white/[0.09] bg-white/[0.09] md:grid-cols-3">
            {WHY_PILLARS.map((pillar, idx) => (
              <Reveal
                key={pillar.title}
                delayMs={idx * 70}
                className="flex flex-col justify-between bg-[#080808] p-7 transition-colors hover:bg-[#0D0D0D]"
              >
                <div>
                  <h3 className="text-[18px] font-medium tracking-[-0.015em] text-[#F5F5F5]">
                    {pillar.title}
                  </h3>
                  <p className="mt-2.5 text-[13.5px] leading-[1.68] text-[#8E8E8E]">
                    {pillar.body}
                  </p>
                </div>
              </Reveal>
            ))}
          </div>

          {/* Clean editorial numeric rhythm */}
          <Reveal delayMs={90}>
            <div className="mt-10 grid grid-cols-1 gap-8 border-t border-white/[0.08] pt-8 sm:grid-cols-3">
              <div>
                <div className="text-[30px] font-normal tracking-[-0.03em] text-[#F5F5F5]">
                  <KineticCounter value={50} prefix="~" />
                </div>
                <p className="mt-1 text-[13px] text-[#737373]">
                  Tokens loaded upfront per skill summary
                </p>
              </div>
              <div>
                <div className="text-[30px] font-normal tracking-[-0.03em] text-[#F5F5F5]">
                  <KineticCounter value={skills.length} />
                </div>
                <p className="mt-1 text-[13px] text-[#737373]">
                  MIT-licensed core skills across six categories
                </p>
              </div>
              <div>
                <div className="text-[30px] font-normal tracking-[-0.03em] text-[#F5F5F5]">
                  <KineticCounter value={ecosystem.length} />
                </div>
                <p className="mt-1 text-[13px] text-[#737373]">
                  Curated upstream &amp; creative agent packs
                </p>
              </div>
            </div>
          </Reveal>
        </section>

        {/* CHAPTER 4: Dual Animated Horizontal Scroll Streams */}
        <DualSkillMarquee skills={skills} ecosystem={ecosystem} />

        {/* CHAPTER 5: Closing Monochrome Action Strip */}
        <section
          aria-label="Get Started"
          className="mx-auto w-full max-w-[1100px] px-6 py-20 sm:px-10 sm:py-24"
        >
          <Reveal className="flex flex-col gap-8 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-[28px] font-normal leading-[1.15] tracking-[-0.025em] text-[#F5F5F5] sm:text-[38px]">
                <span className="text-[#6E6E6E]">Ready in </span>
                <span>one command.</span>
              </h2>
              <p className="mt-3 font-mono text-[12.5px] text-[#8E8E8E]">
                npx skills add {cleanRepo}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/skills"
                className="rounded-[2px] bg-[#FFFFFF] px-5 py-2.5 text-[13px] font-medium tracking-[-0.01em] text-[#080808] transition-colors hover:bg-[#E4E4E4]"
              >
                Explore All Skills →
              </Link>
              <button
                type="button"
                onClick={() => openConnect("mcp")}
                className="cursor-pointer rounded-[2px] border border-white/15 px-4 py-2.5 text-[13px] text-[#D4D4D4] transition-colors hover:border-white/40 hover:text-[#FFFFFF]"
              >
                Connect MCP
              </button>
              <a
                href="/llms.txt"
                className="rounded-[2px] border border-white/10 px-3.5 py-2.5 font-mono text-[11px] uppercase tracking-[0.07em] text-[#737373] transition-colors hover:border-white/30 hover:text-[#F5F5F5]"
              >
                llms.txt
              </a>
              <a
                href={DEFAULT_MCP_URL}
                target="_blank"
                rel="noreferrer"
                className="hidden rounded-[2px] border border-white/10 px-3.5 py-2.5 font-mono text-[11px] uppercase tracking-[0.07em] text-[#737373] transition-colors hover:border-white/30 hover:text-[#F5F5F5] sm:inline-block"
              >
                mcp.plutoapp ↗
              </a>
            </div>
          </Reveal>
        </section>
      </main>

      {/* Ultra-quiet footer */}
      <footer className="mx-auto flex w-full max-w-[1100px] items-center justify-between border-t border-white/[0.06] px-6 py-6 font-mono text-[11px] text-[#666666] sm:px-10">
        <span>Pluto · MIT</span>
        <span>agentskills.io</span>
      </footer>
    </div>
  );
}
