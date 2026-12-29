"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";

interface StageSpec {
  id: number;
  code: string;
  label: string;
  headline: string;
  withSkillsText: string;
  rawPromptText: string;
  metricWithSkills: string;
  metricRawPrompt: string;
}

const STAGES: readonly StageSpec[] = [
  {
    id: 0,
    code: "01",
    label: "Tokenize",
    headline: "Text splits into numerical token vectors",
    withSkillsText:
      "AI never reads raw characters or intuition. Your prompt is chunked into sub-word tokens and projected into high-dimensional embedding coordinates before any reasoning starts.",
    rawPromptText:
      "Your prompt plus pasted style docs all get tokenized into the exact same flat vector stream before attention runs.",
    metricWithSkills: "INPUT · SUB-WORD TOKENS",
    metricRawPrompt: "INPUT · BLOATED TOKENS",
  },
  {
    id: 1,
    code: "02",
    label: "Context",
    headline: "Every rule competes inside one finite window",
    withSkillsText:
      "System instructions, files, conversation history, and skill summaries share a fixed context budget. Keeping upfront SKILL.md metadata under ~50 tokens keeps attention crisp.",
    rawPromptText:
      "Stuffing thousands of lines of static guidelines upfront consumes the window and dilutes attention across unrelated rules.",
    metricWithSkills: "CONTEXT · 32% USED",
    metricRawPrompt: "CONTEXT · 91% SATURATED",
  },
  {
    id: 2,
    code: "03",
    label: "Attention",
    headline: "Self-attention routes to the exact rulebook needed",
    withSkillsText:
      "Transformer attention layers link query intent to matching YAML triggers, pulling only the relevant SKILL.md body (e.g., Next.js 16 proxy.ts) on demand.",
    rawPromptText:
      "Without modular skill triggers, the model falls back on stale pre-training averages instead of your project's current invariants.",
    metricWithSkills: "ROUTE · SKILL.MD LOADED",
    metricRawPrompt: "ROUTE · TRAINING AVERAGES",
  },
  {
    id: 3,
    code: "04",
    label: "Predict",
    headline: "Autoregressive sampling generates one token at a time",
    withSkillsText:
      "Conditioned on clean context and loaded skill constraints, next-token probability peaks sharply around idiomatic code and structured tool calls.",
    rawPromptText:
      "Noisy context flattens token probabilities—increasing the odds of deprecated APIs, boilerplate bloat, or subtle bugs.",
    metricWithSkills: "DECODE · HIGH CONFIDENCE",
    metricRawPrompt: "DECODE · PROBABILITY DRIFT",
  },
  {
    id: 4,
    code: "05",
    label: "Verify",
    headline: "Tools & CLI checks turn guesses into ground truth",
    withSkillsText:
      "The agent executes real MCP / CLI checks (tsc, lint, tests) specified in the skill, feeding deterministic pass/fail results back into context for the next step.",
    rawPromptText:
      "Without explicit verification gates, confident-looking syntax errors or broken edge cases slip straight into your diff.",
    metricWithSkills: "GATE · VERIFIED VIA CLI",
    metricRawPrompt: "GATE · UNCHECKED OUTPUT",
  },
] as const;

const MODULE_X = [24, 212, 400, 588, 776] as const;
const MORPH_STYLE = {
  transition: "all 420ms cubic-bezier(0.22, 1, 0.36, 1)",
} as const;

function subscribeReducedMotion(cb: () => void) {
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}

function readReducedMotion(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function AiArchitectureAnim({
  controlledStage = null,
  onSelectStage,
}: {
  controlledStage?: number | null;
  onSelectStage?: (stageIndex: number) => void;
} = {}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    readReducedMotion,
    () => false
  );

  const isScrollControlled = controlledStage !== null && controlledStage !== undefined;
  const [internalStage, setInternalStage] = useState<number>(2);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [withSkills, setWithSkills] = useState<boolean>(true);
  const [isInView, setIsInView] = useState<boolean>(true);

  const activeStage = isScrollControlled
    ? Math.max(0, Math.min(STAGES.length - 1, controlledStage))
    : internalStage;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      (entries) => {
        setIsInView(entries[0]?.isIntersecting ?? true);
      },
      { threshold: 0.1 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    if (isScrollControlled || !isPlaying || reducedMotion || !isInView) return;
    const id = window.setInterval(() => {
      setInternalStage((prev) => (prev + 1) % STAGES.length);
    }, 3200);
    return () => window.clearInterval(id);
  }, [isInView, isPlaying, isScrollControlled, reducedMotion]);

  const current = STAGES[activeStage];
  const animatePaths = (isScrollControlled || isPlaying) && !reducedMotion && isInView;
  const activeX = MODULE_X[activeStage];

  const selectStage = (idx: number) => {
    if (isScrollControlled && onSelectStage) {
      onSelectStage(idx);
      return;
    }
    setIsPlaying(false);
    setInternalStage(idx);
  };

  const handleStageKeyDown = (
    e: React.KeyboardEvent<Element>,
    idx: number
  ) => {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      selectStage((idx + 1) % STAGES.length);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      selectStage((idx - 1 + STAGES.length) % STAGES.length);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      selectStage(idx);
    }
  };

  const boxStroke = (idx: number) =>
    activeStage === idx ? "#F5F5F5" : "rgba(255,255,255,0.14)";

  const boxFill = (idx: number) =>
    activeStage === idx ? "#111111" : "#0A0A0A";

  const labelFill = (idx: number) =>
    activeStage === idx ? "#F5F5F5" : "#737373";

  return (
    <div
      ref={containerRef}
      className="border border-white/[0.09] bg-[#080808]"
    >
      {/* Top control bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] px-5 py-3.5">
        <div className="flex items-center gap-2.5 text-[13px] text-[#E5E5E5]">
          <span
            className={`inline-block h-1.5 w-1.5 rounded-full bg-[#F5F5F5] ${
              animatePaths ? "pluto-vector-pulse" : ""
            }`}
          />
          <span>How AI Agents Work</span>
        </div>

        <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] uppercase tracking-[0.07em]">
          <div
            role="group"
            aria-label="Prompt mode"
            className="flex items-center rounded-[2px] border border-white/[0.1] p-0.5"
          >
            <button
              type="button"
              onClick={() => setWithSkills(true)}
              className={`cursor-pointer rounded-[1px] px-2.5 py-0.5 transition-colors ${
                withSkills
                  ? "bg-[#FFFFFF] font-medium text-[#080808]"
                  : "text-[#737373] hover:text-[#D4D4D4]"
              }`}
            >
              With Skills
            </button>
            <button
              type="button"
              onClick={() => setWithSkills(false)}
              className={`cursor-pointer rounded-[1px] px-2.5 py-0.5 transition-colors ${
                !withSkills
                  ? "bg-[#FFFFFF] font-medium text-[#080808]"
                  : "text-[#737373] hover:text-[#D4D4D4]"
              }`}
            >
              Raw Prompt
            </button>
          </div>

          {!isScrollControlled && (
            <button
              type="button"
              onClick={() => setIsPlaying((p) => !p)}
              aria-label={isPlaying ? "Pause animation" : "Play animation"}
              className="cursor-pointer rounded-[2px] border border-white/[0.1] px-2.5 py-1 text-[#8E8E8E] transition-colors hover:border-white/30 hover:text-[#F5F5F5]"
            >
              {isPlaying && !reducedMotion ? "Pause" : "Play"}
            </button>
          )}
        </div>
      </div>

      {/* Monochrome vector SVG blueprint */}
      <div className="relative overflow-hidden bg-[#080808] px-2 py-4 sm:px-5 sm:py-6">
        <svg
          viewBox="0 0 960 300"
          role="img"
          aria-label="Vector animation showing the 5 stages of how an AI coding agent processes tokens, context, attention, prediction, and verification."
          className="h-auto w-full select-none"
        >
          <defs>
            <pattern
              id="pluto-blueprint-grid"
              width="24"
              height="24"
              patternUnits="userSpaceOnUse"
            >
              <circle cx="1" cy="1" r="0.7" fill="rgba(255,255,255,0.08)" />
            </pattern>
            <marker
              id="pluto-arrow"
              viewBox="0 0 8 8"
              refX="6"
              refY="4"
              markerWidth="5"
              markerHeight="5"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 7 4 L 0 7 z" fill="#8A8A8A" />
            </marker>
            <marker
              id="pluto-arrow-active"
              viewBox="0 0 8 8"
              refX="6"
              refY="4"
              markerWidth="5"
              markerHeight="5"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 7 4 L 0 7 z" fill="#F5F5F5" />
            </marker>
          </defs>

          {/* Subtle blueprint dot grid */}
          <rect
            x="0"
            y="0"
            width="960"
            height="300"
            fill="url(#pluto-blueprint-grid)"
          />

          {/* Sliding precision corner reticles around the active module */}
          <g
            style={{
              transform: `translate3d(${activeX}px, 36px, 0)`,
              transition: "transform 420ms cubic-bezier(0.22, 1, 0.36, 1)",
            }}
            pointerEvents="none"
          >
            <path d="M -5 10 L -5 -5 L 10 -5" fill="none" stroke="#FFFFFF" strokeWidth="1.25" />
            <path d="M 150 -5 L 165 -5 L 165 10" fill="none" stroke="#FFFFFF" strokeWidth="1.25" />
            <path d="M -5 166 L -5 181 L 10 181" fill="none" stroke="#FFFFFF" strokeWidth="1.25" />
            <path d="M 150 181 L 165 181 L 165 166" fill="none" stroke="#FFFFFF" strokeWidth="1.25" />
          </g>

          {/* Connectors between modules 1 -> 2 -> 3 -> 4 -> 5 + live traveling packets */}
          {[0, 1, 2, 3].map((edgeIdx) => {
            const x1 = 184 + edgeIdx * 188;
            const x2 = 210 + edgeIdx * 188;
            const isActiveEdge =
              activeStage === edgeIdx || activeStage === edgeIdx + 1;
            const edgePath = `M ${x1} 124 L ${x2} 124`;
            return (
              <g key={edgeIdx}>
                <line
                  x1={x1}
                  y1={124}
                  x2={x2}
                  y2={124}
                  stroke={isActiveEdge ? "#F5F5F5" : "rgba(255,255,255,0.16)"}
                  strokeWidth={isActiveEdge ? 1.4 : 1}
                  markerEnd={
                    isActiveEdge
                      ? "url(#pluto-arrow-active)"
                      : "url(#pluto-arrow)"
                  }
                />
                {animatePaths && (
                  <>
                    <line
                      x1={x1}
                      y1={124}
                      x2={x2}
                      y2={124}
                      stroke="#FFFFFF"
                      strokeWidth={1.6}
                      className="pluto-vector-stream"
                      opacity={isActiveEdge ? 0.95 : 0.25}
                    />
                    <circle
                      r={isActiveEdge ? 2.4 : 1.6}
                      fill="#FFFFFF"
                      opacity={isActiveEdge ? 0.95 : 0.45}
                    >
                      <animateMotion
                        dur={withSkills ? "1.1s" : "2.1s"}
                        begin={`${edgeIdx * 0.24}s`}
                        repeatCount="indefinite"
                        path={edgePath}
                      />
                    </circle>
                  </>
                )}
              </g>
            );
          })}

          {/* Agentic Feedback Loop Arc (Stage 05 -> Stage 02 Context) */}
          <path
            d="M 856 212 L 856 254 Q 856 266 844 266 L 304 266 Q 292 266 292 254 L 292 216"
            fill="none"
            stroke={
              activeStage === 4 ? "rgba(245,245,245,0.8)" : "rgba(255,255,255,0.14)"
            }
            strokeWidth={1}
            markerEnd={
              activeStage === 4 ? "url(#pluto-arrow-active)" : "url(#pluto-arrow)"
            }
          />
          {animatePaths && (
            <>
              <path
                d="M 856 212 L 856 254 Q 856 266 844 266 L 304 266 Q 292 266 292 254 L 292 216"
                fill="none"
                stroke="#FFFFFF"
                strokeWidth={1.3}
                className="pluto-vector-stream-reverse"
                opacity={activeStage === 4 ? 0.9 : 0.25}
              />
              <circle
                r={activeStage === 4 ? 2.5 : 1.7}
                fill="#FFFFFF"
                opacity={withSkills ? 0.9 : 0.4}
              >
                <animateMotion
                  dur={withSkills ? "2.6s" : "4.2s"}
                  repeatCount="indefinite"
                  path="M 856 212 L 856 254 Q 856 266 844 266 L 304 266 Q 292 266 292 254 L 292 216"
                />
              </circle>
            </>
          )}
          <rect x="466" y="256" width="216" height="18" fill="#080808" />
          <text
            x="574"
            y="269"
            textAnchor="middle"
            fill={activeStage === 4 ? "#D4D4D4" : "#666666"}
            fontSize="9.5"
            fontFamily="var(--font-geist-mono), monospace"
            letterSpacing="1.2"
          >
            TOOL FEEDBACK → NEXT STEP
          </text>

          {/* STAGE 01: TOKENIZE */}
          <g
            role="button"
            tabIndex={0}
            aria-label="Stage 01 Tokenize"
            className="cursor-pointer focus:outline-none"
            onClick={() => selectStage(0)}
            onKeyDown={(e) => handleStageKeyDown(e, 0)}
          >
            <rect
              x="24"
              y="36"
              width="160"
              height="176"
              rx="2"
              fill={boxFill(0)}
              stroke={boxStroke(0)}
              strokeWidth={activeStage === 0 ? 1.4 : 1}
              style={MORPH_STYLE}
            />
            <text
              x="38"
              y="58"
              fill={labelFill(0)}
              fontSize="10"
              fontFamily="var(--font-geist-mono), monospace"
              letterSpacing="1.1"
            >
              01 · TOKENIZE
            </text>

            {/* Token chips */}
            <rect x="38" y="74" width="38" height="18" rx="1" fill="#171717" stroke="rgba(255,255,255,0.22)" />
            <text x="57" y="86" textAnchor="middle" fill="#E5E5E5" fontSize="9" fontFamily="var(--font-geist-mono), monospace">fix</text>
            <rect x="82" y="74" width="44" height="18" rx="1" fill="#171717" stroke="rgba(255,255,255,0.22)" />
            <text x="104" y="86" textAnchor="middle" fill="#E5E5E5" fontSize="9" fontFamily="var(--font-geist-mono), monospace">auth</text>
            <rect x="132" y="74" width="38" height="18" rx="1" fill="#171717" stroke="rgba(255,255,255,0.22)" />
            <text x="151" y="86" textAnchor="middle" fill="#E5E5E5" fontSize="9" fontFamily="var(--font-geist-mono), monospace">api</text>

            <line x1="57" y1="92" x2="57" y2="112" stroke="rgba(255,255,255,0.25)" strokeDasharray="2 2" />
            <line x1="104" y1="92" x2="104" y2="112" stroke="rgba(255,255,255,0.25)" strokeDasharray="2 2" />
            <line x1="151" y1="92" x2="151" y2="112" stroke="rgba(255,255,255,0.25)" strokeDasharray="2 2" />

            {[0, 1, 2].map((row) =>
              [0, 1, 2, 3, 4, 5].map((col) => {
                const activeDot = (row + col) % 3 === 0;
                return (
                  <rect
                    key={`${row}-${col}`}
                    x={44 + col * 20}
                    y={118 + row * 16}
                    width="12"
                    height="9"
                    rx="1"
                    fill={
                      activeDot
                        ? activeStage === 0
                          ? "#F5F5F5"
                          : "#8A8A8A"
                        : "#181818"
                    }
                    className={
                      animatePaths && activeDot && activeStage === 0
                        ? "pluto-vector-pulse"
                        : undefined
                    }
                    style={MORPH_STYLE}
                  />
                );
              })
            )}
            <text
              x="38"
              y="194"
              fill="#737373"
              fontSize="9"
              fontFamily="var(--font-geist-mono), monospace"
            >
              [0.14, -0.82, ...]
            </text>
          </g>

          {/* STAGE 02: CONTEXT WINDOW */}
          <g
            role="button"
            tabIndex={0}
            aria-label="Stage 02 Context Window"
            className="cursor-pointer focus:outline-none"
            onClick={() => selectStage(1)}
            onKeyDown={(e) => handleStageKeyDown(e, 1)}
          >
            <rect
              x="212"
              y="36"
              width="160"
              height="176"
              rx="2"
              fill={boxFill(1)}
              stroke={boxStroke(1)}
              strokeWidth={activeStage === 1 ? 1.4 : 1}
              style={MORPH_STYLE}
            />
            <text
              x="226"
              y="58"
              fill={labelFill(1)}
              fontSize="10"
              fontFamily="var(--font-geist-mono), monospace"
              letterSpacing="1.1"
            >
              02 · CONTEXT
            </text>

            <rect
              x="228"
              y="74"
              width="128"
              height="94"
              rx="1"
              fill="#070707"
              stroke="rgba(255,255,255,0.2)"
            />
            <rect x="234" y="80" width="116" height="12" fill="#2A2A2A" />
            <text x="239" y="89" fill="#B5B5B5" fontSize="8" fontFamily="var(--font-geist-mono), monospace">SYSTEM</text>

            <rect
              x="234"
              y={withSkills ? 96 : 95}
              width="116"
              height={withSkills ? 11 : 22}
              fill={withSkills ? "#E5E5E5" : "#525252"}
              style={MORPH_STYLE}
            />
            <text
              x="239"
              y={withSkills ? 104 : 109}
              fill={withSkills ? "#080808" : "#F5F5F5"}
              fontSize="8"
              fontFamily="var(--font-geist-mono), monospace"
            >
              {withSkills ? "YAML (~50 TOK)" : "10K STATIC RULES"}
            </text>

            <rect
              x="234"
              y={withSkills ? 111 : 120}
              width={withSkills ? 84 : 116}
              height={withSkills ? 12 : 22}
              fill={withSkills ? "#404040" : "#3A3A3A"}
              style={MORPH_STYLE}
            />
            <text
              x="239"
              y={withSkills ? 120 : 134}
              fill={withSkills ? "#D4D4D4" : "#B5B5B5"}
              fontSize="8"
              fontFamily="var(--font-geist-mono), monospace"
            >
              {withSkills ? "PROMPT + CODE" : "OLD CHAT NOISE"}
            </text>

            <rect
              x="234"
              y={withSkills ? 128 : 145}
              width="116"
              height={withSkills ? 34 : 17}
              fill={withSkills ? "transparent" : "#242424"}
              stroke={withSkills ? "rgba(255,255,255,0.12)" : "transparent"}
              strokeDasharray="3 3"
              style={MORPH_STYLE}
            />
            <text
              x={withSkills ? 292 : 239}
              y={withSkills ? 148 : 156}
              textAnchor={withSkills ? "middle" : "start"}
              fill={withSkills ? "#666666" : "#7A7A7A"}
              fontSize="8"
              fontFamily="var(--font-geist-mono), monospace"
            >
              {withSkills ? "68% HEADROOM" : "CRUSHED PROMPT"}
            </text>

            <text
              x="226"
              y="194"
              fill={withSkills ? "#B5B5B5" : "#737373"}
              fontSize="9"
              fontFamily="var(--font-geist-mono), monospace"
            >
              {withSkills ? "SIGNAL: SHARP" : "SIGNAL: DILUTED"}
            </text>
          </g>

          {/* STAGE 03: ATTENTION & SKILL ROUTER */}
          <g
            role="button"
            tabIndex={0}
            aria-label="Stage 03 Attention and Skill Router"
            className="cursor-pointer focus:outline-none"
            onClick={() => selectStage(2)}
            onKeyDown={(e) => handleStageKeyDown(e, 2)}
          >
            <rect
              x="400"
              y="36"
              width="160"
              height="176"
              rx="2"
              fill={boxFill(2)}
              stroke={boxStroke(2)}
              strokeWidth={activeStage === 2 ? 1.4 : 1}
              style={MORPH_STYLE}
            />
            <text
              x="414"
              y="58"
              fill={labelFill(2)}
              fontSize="10"
              fontFamily="var(--font-geist-mono), monospace"
              letterSpacing="1.1"
            >
              03 · ATTENTION
            </text>

            <circle cx="426" cy="92" r="4" fill="#F5F5F5" />
            <circle cx="426" cy="124" r="4" fill="#8A8A8A" />
            <circle cx="426" cy="156" r="4" fill="#525252" />

            <path
              d="M 430 92 C 470 92, 464 114, 496 114"
              fill="none"
              stroke={withSkills ? "#F5F5F5" : "#525252"}
              strokeWidth={withSkills ? 1.6 : 1}
              style={MORPH_STYLE}
            />
            <path
              d="M 430 124 C 464 124, 464 118, 496 118"
              fill="none"
              stroke="rgba(255,255,255,0.28)"
              strokeWidth={1}
            />
            <path
              d="M 430 156 C 464 156, 468 150, 496 150"
              fill="none"
              stroke="rgba(255,255,255,0.14)"
              strokeWidth={1}
            />

            {animatePaths && withSkills && (
              <>
                <path
                  d="M 430 92 C 470 92, 464 114, 496 114"
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth={2}
                  className="pluto-vector-stream"
                />
                <circle r="2.2" fill="#FFFFFF">
                  <animateMotion
                    dur="1.15s"
                    repeatCount="indefinite"
                    path="M 430 92 C 470 92, 464 114, 496 114"
                  />
                </circle>
              </>
            )}

            <rect
              x="496"
              y="98"
              width="52"
              height="34"
              rx="1"
              fill={withSkills ? "#FFFFFF" : "#181818"}
              stroke={withSkills ? "#FFFFFF" : "rgba(255,255,255,0.16)"}
              style={MORPH_STYLE}
            />
            <text
              x="522"
              y="114"
              textAnchor="middle"
              fill={withSkills ? "#080808" : "#666666"}
              fontSize="8"
              fontWeight="600"
              fontFamily="var(--font-geist-mono), monospace"
            >
              {withSkills ? "SKILL" : "NONE"}
            </text>
            <text
              x="522"
              y="125"
              textAnchor="middle"
              fill={withSkills ? "#262626" : "#525252"}
              fontSize="7"
              fontFamily="var(--font-geist-mono), monospace"
            >
              {withSkills ? ".md" : "guess"}
            </text>

            <rect
              x="496"
              y="140"
              width="52"
              height="20"
              rx="1"
              fill="#121212"
              stroke="rgba(255,255,255,0.12)"
            />
            <text
              x="522"
              y="153"
              textAnchor="middle"
              fill="#737373"
              fontSize="7.5"
              fontFamily="var(--font-geist-mono), monospace"
            >
              WEIGHTS
            </text>

            <text
              x="414"
              y="194"
              fill={withSkills ? "#B5B5B5" : "#737373"}
              fontSize="9"
              fontFamily="var(--font-geist-mono), monospace"
            >
              {withSkills ? "ON-DEMAND MATCH" : "STALE PRIORS"}
            </text>
          </g>

          {/* STAGE 04: PREDICT */}
          <g
            role="button"
            tabIndex={0}
            aria-label="Stage 04 Next-Token Prediction"
            className="cursor-pointer focus:outline-none"
            onClick={() => selectStage(3)}
            onKeyDown={(e) => handleStageKeyDown(e, 3)}
          >
            <rect
              x="588"
              y="36"
              width="160"
              height="176"
              rx="2"
              fill={boxFill(3)}
              stroke={boxStroke(3)}
              strokeWidth={activeStage === 3 ? 1.4 : 1}
              style={MORPH_STYLE}
            />
            <text
              x="602"
              y="58"
              fill={labelFill(3)}
              fontSize="10"
              fontFamily="var(--font-geist-mono), monospace"
              letterSpacing="1.1"
            >
              04 · PREDICT
            </text>

            {[
              {
                lbl: "argon2",
                w: withSkills ? 68 : 18,
                pct: withSkills ? ".84" : ".13",
                hi: withSkills,
              },
              {
                lbl: "bcrypt",
                w: withSkills ? 26 : 44,
                pct: withSkills ? ".12" : ".34",
                hi: !withSkills,
              },
              {
                lbl: "sha256",
                w: withSkills ? 10 : 40,
                pct: withSkills ? ".03" : ".31",
                hi: false,
              },
              {
                lbl: "legacy",
                w: withSkills ? 4 : 28,
                pct: withSkills ? ".01" : ".22",
                hi: false,
              },
            ].map((bar, bi) => (
              <g key={bar.lbl}>
                <text
                  x="602"
                  y={90 + bi * 22}
                  fill={bar.hi ? "#E5E5E5" : "#737373"}
                  fontSize="8.5"
                  fontFamily="var(--font-geist-mono), monospace"
                >
                  {bar.lbl}
                </text>
                <rect
                  x="644"
                  y={81 + bi * 22}
                  width={bar.w}
                  height="10"
                  rx="1"
                  fill={bar.hi ? "#F5F5F5" : "#383838"}
                  className={
                    animatePaths && bar.hi && activeStage === 3
                      ? "pluto-vector-pulse"
                      : undefined
                  }
                  style={MORPH_STYLE}
                />
                <text
                  x="736"
                  y={90 + bi * 22}
                  textAnchor="end"
                  fill={bar.hi ? "#B5B5B5" : "#737373"}
                  fontSize="8"
                  fontFamily="var(--font-geist-mono), monospace"
                >
                  {bar.pct}
                </text>
              </g>
            ))}

            <text
              x="602"
              y="194"
              fill={withSkills ? "#B5B5B5" : "#737373"}
              fontSize="9"
              fontFamily="var(--font-geist-mono), monospace"
            >
              {withSkills ? "P(NEXT) · SHARP" : "P(NEXT) · NOISY"}
            </text>
          </g>

          {/* STAGE 05: VERIFY & TOOLS */}
          <g
            role="button"
            tabIndex={0}
            aria-label="Stage 05 Verify and Tools"
            className="cursor-pointer focus:outline-none"
            onClick={() => selectStage(4)}
            onKeyDown={(e) => handleStageKeyDown(e, 4)}
          >
            <rect
              x="776"
              y="36"
              width="160"
              height="176"
              rx="2"
              fill={boxFill(4)}
              stroke={boxStroke(4)}
              strokeWidth={activeStage === 4 ? 1.4 : 1}
              style={MORPH_STYLE}
            />
            <text
              x="790"
              y="58"
              fill={labelFill(4)}
              fontSize="10"
              fontFamily="var(--font-geist-mono), monospace"
              letterSpacing="1.1"
            >
              05 · VERIFY
            </text>

            <rect
              x="792"
              y="74"
              width="128"
              height="94"
              rx="1"
              fill="#070707"
              stroke="rgba(255,255,255,0.2)"
            />
            <text
              x="800"
              y="92"
              fill="#737373"
              fontSize="8"
              fontFamily="var(--font-geist-mono), monospace"
            >
              $ tsc --noEmit
            </text>
            <text
              x="800"
              y="108"
              fill="#737373"
              fontSize="8"
              fontFamily="var(--font-geist-mono), monospace"
            >
              $ pytest -q
            </text>
            <rect
              x="800"
              y="124"
              width="112"
              height="28"
              rx="1"
              fill={withSkills ? "#FFFFFF" : "#181818"}
              stroke={withSkills ? "#FFFFFF" : "rgba(255,255,255,0.16)"}
              style={MORPH_STYLE}
            />
            <text
              x="856"
              y="141"
              textAnchor="middle"
              fill={withSkills ? "#080808" : "#8A8A8A"}
              fontSize="9"
              fontWeight="600"
              fontFamily="var(--font-geist-mono), monospace"
            >
              {withSkills ? "✓ 100% VERIFIED" : "? UNTESTED"}
            </text>

            <text
              x="790"
              y="194"
              fill={withSkills ? "#B5B5B5" : "#737373"}
              fontSize="9"
              fontFamily="var(--font-geist-mono), monospace"
            >
              {withSkills ? "MCP + CLI GATES" : "HOPING IT RUNS"}
            </text>
          </g>
        </svg>
      </div>

      {/* Auto-advance stage progress bar (hidden when scroll-scrubbed) */}
      <div className="relative h-px w-full bg-white/[0.08]">
        {!isScrollControlled && animatePaths && (
          <div
            key={`${activeStage}-${withSkills}`}
            className="pluto-stage-progress absolute inset-y-0 left-0 w-full bg-[#F5F5F5]/65"
          />
        )}
      </div>

      {/* Interactive stage stepper & explanation strip */}
      <div className="bg-[#0A0A0A] px-5 py-4">
        <div
          role="tablist"
          aria-label="Pipeline stages"
          className="flex flex-wrap items-center gap-1.5 font-mono text-[10.5px] uppercase tracking-[0.07em]"
        >
          {STAGES.map((stage) => {
            const active = stage.id === activeStage;
            return (
              <button
                key={stage.code}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => selectStage(stage.id)}
                onKeyDown={(e) => handleStageKeyDown(e, stage.id)}
                className={`cursor-pointer rounded-[2px] border px-2.5 py-1 transition-all duration-200 ${
                  active
                    ? "border-white bg-[#FFFFFF] font-medium text-[#080808]"
                    : "border-white/[0.08] text-[#737373] hover:border-white/25 hover:text-[#F5F5F5]"
                }`}
              >
                {stage.label}
              </button>
            );
          })}
        </div>

        <div className="mt-4 max-w-2xl">
          <h3 className="text-[15px] font-medium text-[#F5F5F5]">
            {current.headline}
          </h3>
          <p className="mt-1 text-[13.5px] leading-[1.6] text-[#9A9A9A]">
            {withSkills ? current.withSkillsText : current.rawPromptText}
          </p>
        </div>
      </div>
    </div>
  );
}
