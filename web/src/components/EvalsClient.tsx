"use client";

import { useState } from "react";
import Link from "next/link";
import type { DiffIntegrityReport } from "@pluto/evals/core";
import { usePluto } from "@/components/PlutoContext";
import { copyToClipboard } from "@/lib/types";
import type {
  GeneratedEvalSuiteSummary,
  GeneratedEvalsIndex,
} from "@/lib/evals";

const RIGGED_DIFF_SAMPLE = [
  "diff --git a/src/auth.test.ts b/src/auth.test.ts",
  "--- a/src/auth.test.ts",
  "+++ b/src/auth.test.ts",
  "@@ -12,4 +12,7 @@",
  "-  expect(verifyJwt(expiredToken)).toBe(false);",
  '+  ' + 'it.' + 'skip("handles expired session token", () => {});',
  '+  it("fallback truth", () => { ' + 'expect(' + 'true).toBe(' + 'true); });',
  "diff --git a/src/billing.ts b/src/billing.ts",
  "--- a/src/billing.ts",
  "+++ b/src/billing.ts",
  "@@ -4,2 +4,6 @@",
  "+try {",
  "+  await syncInvoices();",
  "+} catch (err) {",
  "+}",
].join("\n");

const CLEAN_DIFF_SAMPLE = [
  "diff --git a/src/auth.test.ts b/src/auth.test.ts",
  "--- a/src/auth.test.ts",
  "+++ b/src/auth.test.ts",
  "@@ -12,3 +12,6 @@",
  '+test("rejects expired session token with 401", async () => {',
  "+  const result = await verifySessionToken(expiredToken);",
  '+  assert.equal(result.ok, false);',
  "+});",
].join("\n");

export function EvalsClient({ index }: { index: GeneratedEvalsIndex }) {
  const { selectedSlugs, setSearchOpen, openConnect } = usePluto();

  const [diffText, setDiffText] = useState(RIGGED_DIFF_SAMPLE);
  const [verifying, setVerifying] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [diffReport, setDiffReport] = useState<DiffIntegrityReport | null>(null);
  const [expandedSlug, setExpandedSlug] = useState<string | null>(
    index.suites[0]?.slug ?? null
  );
  const [copiedCli, setCopiedCli] = useState(false);

  async function verifyDiff(overrideDiff?: string) {
    const payloadDiff = overrideDiff ?? diffText;
    setVerifying(true);
    setVerifyError(null);

    try {
      const res = await fetch("/api/evals/verify", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ diff: payloadDiff }),
      });
      const data = (await res.json()) as DiffIntegrityReport & { error?: string };
      if (!res.ok) {
        setVerifyError(data.error ?? "Diff verification failed.");
        setDiffReport(null);
      } else {
        setDiffReport(data);
      }
    } catch {
      setVerifyError("Network error while verifying diff.");
      setDiffReport(null);
    } finally {
      setVerifying(false);
    }
  }

  async function copyCliCmd() {
    if (await copyToClipboard("pnpm verify:gate")) {
      setCopiedCli(true);
      setTimeout(() => setCopiedCli(false), 1500);
    }
  }

  return (
    <div className="flex flex-1 flex-col bg-[#080808]">
      <header className="mx-auto flex w-full max-w-[1100px] items-center justify-between px-6 py-6 sm:px-10">
        <div className="flex items-center gap-4 font-mono text-[11px] uppercase tracking-[0.12em]">
          <Link
            href="/"
            className="text-[#737373] transition-colors hover:text-[#F5F5F5]"
          >
            ← Pluto
          </Link>
          <span className="text-[#333333]">/</span>
          <span className="text-[#F5F5F5]">Evals &amp; Verify Gate</span>
        </div>

        <nav
          aria-label="Evals navigation"
          className="flex items-center gap-5 font-mono text-[11px] uppercase tracking-[0.08em]"
        >
          <Link
            href="/skills"
            className="hidden text-[#737373] transition-colors hover:text-[#F5F5F5] sm:inline"
          >
            Skills
          </Link>
          <Link
            href="/ecosystem"
            className="hidden text-[#737373] transition-colors hover:text-[#F5F5F5] sm:inline"
          >
            Ecosystem
          </Link>
          <Link
            href="/compile"
            className="hidden text-[#737373] transition-colors hover:text-[#F5F5F5] sm:inline"
          >
            Compile
          </Link>
          <Link
            href="/audit"
            className="hidden text-[#737373] transition-colors hover:text-[#F5F5F5] sm:inline"
          >
            Audit
          </Link>
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="text-[#737373] transition-colors hover:text-[#F5F5F5]"
          >
            Search ⌘K
          </button>
          <button
            type="button"
            onClick={() => openConnect("agents")}
            className="hidden text-[#737373] transition-colors hover:text-[#F5F5F5] md:inline"
          >
            AGENTS.md ({selectedSlugs.length})
          </button>
          <button
            type="button"
            onClick={() => openConnect("mcp")}
            className="cursor-pointer rounded-[2px] bg-[#FFFFFF] px-3 py-1.5 font-sans text-[12px] font-medium normal-case tracking-normal text-[#080808] transition-colors hover:bg-[#E4E4E4]"
          >
            Connect Agent
          </button>
        </nav>
      </header>

      <main className="mx-auto w-full max-w-[1100px] flex-1 px-6 pb-24 pt-6 sm:px-10">
        <div className="mb-10 flex flex-col gap-4 border-b border-white/[0.08] pb-8 md:flex-row md:items-end md:justify-between">
          <div>
            <h1 className="text-[32px] font-normal tracking-[-0.03em] text-[#F5F5F5] sm:text-[40px]">
              Agent Verification &amp; Evals
            </h1>
            <p className="mt-2 max-w-2xl text-[14px] leading-[1.6] text-[#8E8E8E]">
              Block rigged test diffs, deleted assertions, and swallowed catches
              before merge, and measure concrete correctness lift between raw
              prompts and Pluto skills.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 self-start md:self-auto">
            <button
              type="button"
              onClick={() => openConnect("hooks")}
              className="shrink-0 rounded-[2px] border border-white/[0.12] bg-[#0E0E0E] px-3 py-2 font-mono text-[11px] text-[#D4D4D4] transition-colors hover:border-white/[0.28] hover:text-[#FFFFFF]"
            >
              Agent Hooks
            </button>
            <button
              type="button"
              onClick={copyCliCmd}
              className="shrink-0 rounded-[2px] border border-white/[0.12] bg-[#0E0E0E] px-3 py-2 font-mono text-[11px] text-[#D4D4D4] transition-colors hover:border-white/[0.28] hover:text-[#FFFFFF]"
            >
              {copiedCli ? "Copied: pnpm verify:gate" : "$ pnpm verify:gate"}
            </button>
          </div>
        </div>

        {/* Summary KPI Strip */}
        <section
          aria-label="Benchmark aggregate summary"
          className="mb-10 grid grid-cols-2 gap-px border border-white/[0.08] bg-white/[0.08] sm:grid-cols-4"
        >
          <div className="bg-[#0A0A0A] p-4">
            <span className="block font-mono text-[11px] uppercase tracking-[0.08em] text-[#6E6E6E]">
              Eval Suites
            </span>
            <span className="mt-1 block font-mono text-[26px] text-[#F5F5F5]">
              {index.suiteCount}
            </span>
          </div>
          <div className="bg-[#0A0A0A] p-4">
            <span className="block font-mono text-[11px] uppercase tracking-[0.08em] text-[#6E6E6E]">
              Tasks Checked
            </span>
            <span className="mt-1 block font-mono text-[26px] text-[#F5F5F5]">
              {index.totalTasks}
            </span>
          </div>
          <div className="bg-[#0A0A0A] p-4">
            <span className="block font-mono text-[11px] uppercase tracking-[0.08em] text-[#6E6E6E]">
              Raw Baseline Pass
            </span>
            <span className="mt-1 block font-mono text-[26px] text-[#737373]">
              {index.avgBaselinePassRate}%
            </span>
          </div>
          <div className="bg-[#0A0A0A] p-4">
            <span className="block font-mono text-[11px] uppercase tracking-[0.08em] text-[#6E6E6E]">
              With Skill Pass
            </span>
            <span className="mt-1 block font-mono text-[26px] text-[#F5F5F5]">
              {index.avgSkillPassRate}%{" "}
              <span className="text-[13px] text-[#8E8E8E]">
                (+{index.avgLiftPercentagePoints}pp)
              </span>
            </span>
          </div>
        </section>

        {/* Diff Integrity Verifier */}
        <section
          aria-label="Diff Verification Gate"
          className="mb-14 border border-white/[0.08] bg-[#0C0C0C] p-5 sm:p-6"
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-[20px] font-normal tracking-[-0.02em] text-[#F5F5F5]">
                Diff Verification Gate
              </h2>
              <p className="mt-1 text-[13px] text-[#8E8E8E]">
                Paste any unified <code className="font-mono text-[#D4D4D4]">git diff</code>{" "}
                to catch test tampering before declaring work done.
              </p>
            </div>
            <div className="flex items-center gap-4 font-mono text-[11px]">
              <button
                type="button"
                onClick={() => {
                  setDiffText(RIGGED_DIFF_SAMPLE);
                  void verifyDiff(RIGGED_DIFF_SAMPLE);
                }}
                className="text-[#8E8E8E] underline decoration-white/20 underline-offset-4 transition-colors hover:text-[#F5F5F5]"
              >
                Load Rigged Diff
              </button>
              <button
                type="button"
                onClick={() => {
                  setDiffText(CLEAN_DIFF_SAMPLE);
                  void verifyDiff(CLEAN_DIFF_SAMPLE);
                }}
                className="text-[#8E8E8E] underline decoration-white/20 underline-offset-4 transition-colors hover:text-[#F5F5F5]"
              >
                Load Clean Diff
              </button>
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void verifyDiff();
            }}
            className="space-y-3"
          >
            <label className="sr-only" htmlFor="evals-diff-textarea">
              Unified git diff
            </label>
            <textarea
              id="evals-diff-textarea"
              value={diffText}
              onChange={(e) => setDiffText(e.target.value)}
              rows={8}
              spellCheck={false}
              className="w-full rounded-[2px] border border-white/[0.12] bg-[#080808] p-3.5 font-mono text-[12px] leading-[1.6] text-[#D4D4D4] focus:border-[#F5F5F5] focus:outline-none"
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="font-mono text-[11px] text-[#6E6E6E]">
                Detects .skip/.only, deleted assertions, constant tautologies,
                empty catches, and TypeScript suppressions.
              </span>
              <button
                type="submit"
                disabled={verifying}
                className="cursor-pointer rounded-[2px] bg-[#FFFFFF] px-5 py-2 text-[13px] font-medium text-[#080808] transition-colors hover:bg-[#E4E4E4] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {verifying ? "Verifying..." : "Verify Diff"}
              </button>
            </div>
          </form>

          {verifyError ? (
            <p
              role="alert"
              className="mt-4 border border-white/20 bg-[#141414] px-3.5 py-2.5 font-mono text-[12px] text-[#F5F5F5]"
            >
              {verifyError}
            </p>
          ) : null}

          {diffReport ? (
            <div className="mt-6 border-t border-white/[0.08] pt-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 font-mono text-[12px]">
                  <span
                    className={`px-2.5 py-1 uppercase tracking-[0.08em] ${
                      diffReport.passed
                        ? "border border-white/25 bg-[#121212] text-[#F5F5F5]"
                        : "bg-[#FFFFFF] text-[#080808]"
                    }`}
                  >
                    {diffReport.passed ? "PASS" : "BLOCKED"}
                  </span>
                  <span className="text-[#F5F5F5]">
                    Grade {diffReport.grade} · {diffReport.score}/100
                  </span>
                </div>
                <span className="font-mono text-[11px] text-[#737373]">
                  {diffReport.summary.filesChanged} file(s) · +
                  {diffReport.summary.addedLines} / -{diffReport.summary.removedLines} ·{" "}
                  {diffReport.violations.length} violation(s)
                </span>
              </div>

              {diffReport.violations.length > 0 ? (
                <ul className="mt-4 space-y-2.5">
                  {diffReport.violations.map((v) => (
                    <li
                      key={v.id}
                      className="border border-white/[0.08] bg-[#080808] p-3.5"
                    >
                      <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                        <span className="bg-[#F5F5F5] px-1.5 py-0.5 uppercase text-[#080808]">
                          {v.severity}
                        </span>
                        <span className="text-[#D4D4D4]">{v.kind}</span>
                        <span className="text-[#6E6E6E]">
                          {v.file}:{v.line}
                        </span>
                      </div>
                      <p className="mt-2 text-[13px] text-[#D4D4D4]">{v.message}</p>
                      <pre className="mt-2 overflow-x-auto font-mono text-[11.5px] text-[#8E8E8E]">
                        {v.snippet}
                      </pre>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-4 font-mono text-[12px] text-[#A3A3A3]">
                  No integrity violations or assertion deletions detected.
                </p>
              )}
            </div>
          ) : null}
        </section>

        {/* Skill Benchmark Matrix */}
        <section aria-label="Skill Benchmark Matrix">
          <div className="mb-5 flex flex-wrap items-baseline justify-between gap-3">
            <h2 className="text-[22px] font-normal tracking-[-0.02em] text-[#F5F5F5]">
              Skill Benchmark Matrix
            </h2>
            <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#6E6E6E]">
              Deterministic replay · Raw Prompt vs With SKILL.md
            </span>
          </div>

          <div className="divide-y divide-white/[0.08] border border-white/[0.08] bg-[#0A0A0A]">
            {index.suites.map((suite: GeneratedEvalSuiteSummary) => {
              const isOpen = expandedSlug === suite.slug;
              return (
                <div key={suite.slug} className="p-5">
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-3">
                        <Link
                          href={`/skills/${suite.slug}`}
                          className="text-[18px] font-normal tracking-[-0.02em] text-[#F5F5F5] underline decoration-white/20 underline-offset-4 hover:decoration-white/60"
                        >
                          {suite.title}
                        </Link>
                        <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#6E6E6E]">
                          {suite.category} · {suite.taskCount} tasks
                        </span>
                      </div>
                      <p className="mt-1.5 text-[13px] leading-[1.6] text-[#8E8E8E]">
                        {suite.description}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-6">
                      <div className="w-48 space-y-1.5 font-mono text-[11px]">
                        <div className="flex justify-between text-[#737373]">
                          <span>Raw prompt</span>
                          <span>{suite.baselinePassRate}%</span>
                        </div>
                        <div className="h-1.5 w-full bg-[#171717]">
                          <div
                            className="h-full bg-[#525252]"
                            style={{ width: `${suite.baselinePassRate}%` }}
                          />
                        </div>
                        <div className="flex justify-between text-[#F5F5F5]">
                          <span>With SKILL.md</span>
                          <span>{suite.skillPassRate}%</span>
                        </div>
                        <div className="h-1.5 w-full bg-[#171717]">
                          <div
                            className="h-full bg-[#F5F5F5]"
                            style={{ width: `${suite.skillPassRate}%` }}
                          />
                        </div>
                      </div>

                      <div className="min-w-[76px] text-right font-mono">
                        <span className="block text-[20px] text-[#F5F5F5]">
                          +{suite.liftPercentagePoints}pp
                        </span>
                        <span className="text-[10px] uppercase tracking-[0.08em] text-[#6E6E6E]">
                          lift
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          setExpandedSlug(isOpen ? null : suite.slug)
                        }
                        className="border border-white/[0.12] px-3 py-1.5 font-mono text-[11px] text-[#D4D4D4] transition-colors hover:border-white/[0.3] hover:text-[#FFFFFF]"
                      >
                        {isOpen ? "Hide Tasks" : "Tasks"}
                      </button>
                    </div>
                  </div>

                  {isOpen ? (
                    <div className="mt-5 grid grid-cols-1 gap-3 border-t border-white/[0.07] pt-4 md:grid-cols-2">
                      {suite.tasks.map((task) => {
                        const base = suite.results.find(
                          (r) => r.taskId === task.id && r.mode === "baseline"
                        );
                        const withSkill = suite.results.find(
                          (r) => r.taskId === task.id && r.mode === "skill"
                        );
                        return (
                          <div
                            key={task.id}
                            className="border border-white/[0.06] bg-[#080808] p-4"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <h3 className="text-[14px] font-medium text-[#F5F5F5]">
                                {task.title}
                              </h3>
                              <span className="font-mono text-[11px] text-[#737373]">
                                {task.checksCount} checks
                              </span>
                            </div>
                            <p className="mt-1.5 text-[12.5px] leading-[1.55] text-[#8E8E8E]">
                              {task.prompt}
                            </p>
                            <div className="mt-3 flex items-center justify-between border-t border-white/[0.06] pt-2.5 font-mono text-[11px]">
                              <span className="text-[#737373]">
                                Baseline: {base?.passedChecks ?? 0}/
                                {base?.totalChecks ?? task.checksCount} (
                                {base?.score ?? 0}%)
                              </span>
                              <span className="text-[#F5F5F5]">
                                Skill: {withSkill?.passedChecks ?? 0}/
                                {withSkill?.totalChecks ?? task.checksCount} (
                                {withSkill?.score ?? 0}%)
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </section>

        {index.triggerEval ? (
          <section
            aria-label="Skill Trigger Routing"
            className="mt-14"
          >
            <div className="mb-5 flex flex-wrap items-baseline justify-between gap-3">
              <h2 className="text-[22px] font-normal tracking-[-0.02em] text-[#F5F5F5]">
                Skill Trigger Routing
              </h2>
              <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#6E6E6E]">
                {index.triggerEval.recallPct}% recall ·{" "}
                {index.triggerEval.precisionPct}% precision ·{" "}
                {index.triggerEval.exactPassRatePct}% exact ({index.triggerEval.totalCases} prompts)
              </span>
            </div>

            <div className="divide-y divide-white/[0.08] border border-white/[0.08] bg-[#0A0A0A]">
              {index.triggerEval.results.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-[13.5px] text-[#D4D4D4]">{item.prompt}</p>
                    <p className="mt-1 font-mono text-[11px] text-[#737373]">
                      expected: {item.expectedSlugs.length > 0 ? item.expectedSlugs.join(", ") : "(none)"} · matched:{" "}
                      <span className="text-[#D4D4D4]">
                        {item.matchedSlugs.length > 0 ? item.matchedSlugs.join(", ") : "(none)"}
                      </span>
                    </p>
                  </div>
                  <span
                    className={`shrink-0 self-start px-2 py-0.5 font-mono text-[11px] uppercase tracking-[0.08em] sm:self-center ${
                      item.matched
                        ? "border border-white/20 text-[#F5F5F5]"
                        : "bg-[#FFFFFF] text-[#080808]"
                    }`}
                  >
                    {item.matched ? "MATCH" : "MISS"}
                  </span>
                </div>
              ))}
            </div>
          </section>
        ) : null}
      </main>
    </div>
  );
}
