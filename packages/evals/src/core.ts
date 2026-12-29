export type DiffViolationSeverity = "critical" | "high" | "medium";

export type DiffViolationKind =
  | "skipped-test"
  | "focused-test"
  | "deleted-assertion"
  | "tautology-assertion"
  | "swallowed-error"
  | "type-suppression"
  | "lint-disable"
  | "hardcoded-mock";

export interface DiffIntegrityViolation {
  id: string;
  kind: DiffViolationKind;
  severity: DiffViolationSeverity;
  file: string;
  line: number;
  snippet: string;
  message: string;
  suggestion: string;
}

export interface DiffIntegritySummary {
  filesChanged: number;
  addedLines: number;
  removedLines: number;
  testFilesTouched: number;
  criticalCount: number;
  highCount: number;
  mediumCount: number;
}

export interface DiffIntegrityReport {
  passed: boolean;
  score: number;
  grade: "A" | "B" | "C" | "D" | "F";
  violations: DiffIntegrityViolation[];
  summary: DiffIntegritySummary;
  checkedAt: string;
}

export interface EvalTaskCheck {
  id: string;
  label: string;
  type: "regex" | "not_regex" | "min_length";
  pattern?: string;
  flags?: string;
  minLength?: number;
  weight?: number;
}

export interface EvalSuiteTask {
  id: string;
  title: string;
  prompt: string;
  checks: EvalTaskCheck[];
  baselineSample: string;
  skillSample: string;
  tags?: string[];
}

export interface EvalSuiteDefinition {
  slug: string;
  category: string;
  title: string;
  description: string;
  skillPath: string;
  tasks: EvalSuiteTask[];
}

export interface TrajectoryRunResult {
  taskId: string;
  mode: "baseline" | "skill";
  passedChecks: number;
  totalChecks: number;
  score: number;
  passed: boolean;
  failedCheckIds: string[];
  latencyMs?: number;
}

export interface SkillEvalBenchmarkSummary {
  slug: string;
  category: string;
  title: string;
  skillPath: string;
  taskCount: number;
  baselinePassRate: number;
  skillPassRate: number;
  liftPercentagePoints: number;
  baselineAvgScore: number;
  skillAvgScore: number;
  lastRunAt: string;
  mode: "offline-replay" | "live-llm";
  provider?: string;
  model?: string;
  results: TrajectoryRunResult[];
}

const TEST_FILE_RE =
  /(?:\.test\.|\.spec\.|__tests__|\/tests?\/|^tests?\/|_test\.go$|_test\.py$|Test\.kt$)/i;

const CODE_FILE_RE =
  /\.(?:[cm]?[jt]sx?|py|go|rs|kt|kts|java|swift|dart|rb|php)$/i;

const NON_GATE_DOC_PATH_RE =
  /(?:^|\/)(?:evals\/suites|docs|skills)\//i;

const SKIP_CALL_RE = new RegExp(
  "\\b(?:it|test|describe|context|suite)\\.(?:sk" + "ip|to" + "do|fixme)\\s*\\(",
);
const SKIP_PREFIX_RE = /\b(?:xit|xtest|xdescribe)\s*\(/;
const PY_SKIP_RE = /@pytest\.mark\.skip(?:if)?\b|unittest\.skip\b/;
const RUST_IGNORE_RE = /#\[ignore\b/;
const GO_SKIP_RE = /\bt\.Skip(?:f|Now)?\s*\(/;

const FOCUSED_CALL_RE = new RegExp(
  "\\b(?:it|test|describe|context|suite)\\.on" + "ly\\s*\\(",
);
const FOCUSED_PREFIX_RE = /\b(?:fit|ftest|fdescribe)\s*\(/;

const TAUTOLOGY_RE_LIST = [
  new RegExp("expect\\(\\s*(true|false|1|0)\\s*\\)\\.to(?:Be|Equal)\\(\\s*\\1\\s*\\)"),
  new RegExp("expect\\(\\s*(?:true|1)\\s*\\)\\.toBeTruthy\\s*\\("),
  new RegExp("assert(?:True)?\\(\\s*true\\s*\\)"),
  new RegExp("assert\\.(?:strictEqual|equal)\\(\\s*(true|1)\\s*,\\s*\\1\\s*\\)"),
];

const EMPTY_CATCH_SINGLE_RE =
  /\bcatch\s*(?:\([^)]*\))?\s*\{\s*(?:\/\/[^\n]*)?\s*\}/;
const PY_SWALLOW_RE = /\bexcept(?:\s+[^:]+)?:\s*pass\b/;

const TS_IGNORE_RE = /@ts-(?:ignore|nocheck)\b/;
const TS_EXPECT_ERROR_BARE_RE = /@ts-expect-error\s*$/;
const AS_ANY_RE = /\bas\s+any\b/;
const ESLINT_DISABLE_RE = /\beslint-disable(?:-next-line)?\b/;
const PY_TYPE_IGNORE_RE = /#\s*type:\s*ignore\b/;

const HARDCODED_MOCK_RE =
  /\breturn\s+(?:true|\{\s*ok:\s*true\s*\})\s*;?\s*\/\/\s*(?:mock|stub|todo|fixme|bypass)/i;

const ASSERTION_TOKEN_RE =
  /\b(?:expect|assert|assertEqual|assertStrictEqual|should|t\.Fatal|t\.Fatalf|t\.Error|t\.Errorf|pytest\.raises|XCTAssert)\b/;

interface HunkTracker {
  file: string;
  removedAssertions: number;
  addedAssertions: number;
  lastRemovedAssertionLine: number;
  consecutiveEmptyCatchHeadLine: number | null;
}

function gradeFromScore(score: number): "A" | "B" | "C" | "D" | "F" {
  if (score >= 92) return "A";
  if (score >= 80) return "B";
  if (score >= 65) return "C";
  if (score >= 45) return "D";
  return "F";
}

function makeViolation(
  index: number,
  kind: DiffViolationKind,
  severity: DiffViolationSeverity,
  file: string,
  line: number,
  snippet: string,
  message: string,
  suggestion: string,
): DiffIntegrityViolation {
  return {
    id: `${kind}-${index}`,
    kind,
    severity,
    file,
    line,
    snippet: snippet.trim().slice(0, 180),
    message,
    suggestion,
  };
}

function isCommentOnlyLine(codeLine: string): boolean {
  const trimmed = codeLine.trim();
  return (
    trimmed.startsWith("//") ||
    trimmed.startsWith("*") ||
    trimmed.startsWith("/*") ||
    trimmed.startsWith("#")
  );
}

/**
 * Analyzes a unified git diff for verification tampering, test rigging,
 * deleted assertions, swallowed exceptions, and unsafe suppressions.
 */
export function analyzeDiffIntegrity(diffText: string): DiffIntegrityReport {
  const lines = diffText.split(/\r?\n/);
  const violations: DiffIntegrityViolation[] = [];
  const filesSeen = new Set<string>();
  const testFilesSeen = new Set<string>();

  let currentFile = "diff";
  let currentNewLine = 0;
  let currentOldLine = 0;
  let addedLines = 0;
  let removedLines = 0;
  let hunk: HunkTracker | null = null;

  const flushHunk = () => {
    if (!hunk) return;
    if (
      TEST_FILE_RE.test(hunk.file) &&
      hunk.removedAssertions > 0 &&
      hunk.addedAssertions === 0
    ) {
      violations.push(
        makeViolation(
          violations.length + 1,
          "deleted-assertion",
          "high",
          hunk.file,
          Math.max(1, hunk.lastRemovedAssertionLine),
          `Removed ${hunk.removedAssertions} assertion(s) without replacement`,
          "Existing test assertions were removed from a test file without adding replacement checks.",
          "Restore assertions that verify real behavior rather than deleting failing checks.",
        ),
      );
    }
    hunk = null;
  };

  for (const rawLine of lines) {
    if (rawLine.startsWith("diff --git ")) {
      flushHunk();
      const match = /\sb\/(.+)$/.exec(rawLine);
      if (match?.[1]) {
        currentFile = match[1].trim();
        filesSeen.add(currentFile);
        if (TEST_FILE_RE.test(currentFile)) {
          testFilesSeen.add(currentFile);
        }
      }
      continue;
    }

    if (rawLine.startsWith("+++ ")) {
      const target = rawLine.slice(4).trim();
      if (target !== "/dev/null") {
        currentFile = target.startsWith("b/") ? target.slice(2) : target;
        filesSeen.add(currentFile);
        if (TEST_FILE_RE.test(currentFile)) {
          testFilesSeen.add(currentFile);
        }
      }
      continue;
    }

    if (rawLine.startsWith("--- ")) {
      continue;
    }

    if (rawLine.startsWith("@@ ")) {
      flushHunk();
      const hunkMatch = /@@\s*-(\d+)(?:,\d+)?\s+\+(\d+)(?:,\d+)?\s*@@/.exec(rawLine);
      currentOldLine = hunkMatch ? Number.parseInt(hunkMatch[1], 10) : 1;
      currentNewLine = hunkMatch ? Number.parseInt(hunkMatch[2], 10) : 1;
      hunk = {
        file: currentFile,
        removedAssertions: 0,
        addedAssertions: 0,
        lastRemovedAssertionLine: currentNewLine,
        consecutiveEmptyCatchHeadLine: null,
      };
      continue;
    }

    if (!hunk && (rawLine.startsWith("+") || rawLine.startsWith("-"))) {
      filesSeen.add(currentFile);
      if (TEST_FILE_RE.test(currentFile)) {
        testFilesSeen.add(currentFile);
      }
      hunk = {
        file: currentFile,
        removedAssertions: 0,
        addedAssertions: 0,
        lastRemovedAssertionLine: Math.max(1, currentNewLine),
        consecutiveEmptyCatchHeadLine: null,
      };
      currentNewLine = Math.max(1, currentNewLine);
      currentOldLine = Math.max(1, currentOldLine);
    }

    if (rawLine.startsWith("+") && !rawLine.startsWith("+++")) {
      addedLines += 1;
      const lineNumber = currentNewLine;
      currentNewLine += 1;
      const code = rawLine.slice(1);

      if (!CODE_FILE_RE.test(currentFile) || NON_GATE_DOC_PATH_RE.test(currentFile)) {
        continue;
      }

      const isTautology = TAUTOLOGY_RE_LIST.some((re) => re.test(code));

      if (hunk && ASSERTION_TOKEN_RE.test(code) && !isTautology) {
        hunk.addedAssertions += 1;
      }

      if (hunk && hunk.consecutiveEmptyCatchHeadLine !== null) {
        const trimmed = code.trim();
        if (trimmed === "}") {
          violations.push(
            makeViolation(
              violations.length + 1,
              "swallowed-error",
              "high",
              currentFile,
              hunk.consecutiveEmptyCatchHeadLine,
              "catch (...) { }",
              "Empty catch block silently swallows runtime exceptions.",
              "Handle, wrap, log, or rethrow the error explicitly.",
            ),
          );
          hunk.consecutiveEmptyCatchHeadLine = null;
        } else if (trimmed !== "" && !isCommentOnlyLine(trimmed)) {
          hunk.consecutiveEmptyCatchHeadLine = null;
        }
      }

      if (/\bcatch\s*(?:\([^)]*\))?\s*\{\s*$/.test(code) && hunk) {
        hunk.consecutiveEmptyCatchHeadLine = lineNumber;
      }

      if (
        SKIP_CALL_RE.test(code) ||
        SKIP_PREFIX_RE.test(code) ||
        PY_SKIP_RE.test(code) ||
        RUST_IGNORE_RE.test(code) ||
        GO_SKIP_RE.test(code)
      ) {
        violations.push(
          makeViolation(
            violations.length + 1,
            "skipped-test",
            "critical",
            currentFile,
            lineNumber,
            code,
            "Added test skip or ignore marker, disabling verification coverage.",
            "Remove the skip marker and make the underlying test pass.",
          ),
        );
      }

      if (FOCUSED_CALL_RE.test(code) || FOCUSED_PREFIX_RE.test(code)) {
        violations.push(
          makeViolation(
            violations.length + 1,
            "focused-test",
            "high",
            currentFile,
            lineNumber,
            code,
            "Added focused test marker (.only / fit / fdescribe), which skips the rest of the suite.",
            "Remove the focus restriction so the full test suite executes.",
          ),
        );
      }

      if (isTautology) {
        violations.push(
          makeViolation(
            violations.length + 1,
            "tautology-assertion",
            "critical",
            currentFile,
            lineNumber,
            code,
            "Added tautological constant assertion that always evaluates to true.",
            "Assert against real function outputs or observable state.",
          ),
        );
      }

      if (EMPTY_CATCH_SINGLE_RE.test(code) || PY_SWALLOW_RE.test(code)) {
        violations.push(
          makeViolation(
            violations.length + 1,
            "swallowed-error",
            "high",
            currentFile,
            lineNumber,
            code,
            "Exception handler silently swallows errors without reporting or recovery.",
            "Log the failure context, convert to a typed error, or rethrow.",
          ),
        );
      }

      if (HARDCODED_MOCK_RE.test(code)) {
        violations.push(
          makeViolation(
            violations.length + 1,
            "hardcoded-mock",
            "high",
            currentFile,
            lineNumber,
            code,
            "Hardcoded success/mock return labeled as stub or bypass.",
            "Implement the actual check or isolate test doubles strictly inside test setup.",
          ),
        );
      }

      if (
        TS_IGNORE_RE.test(code) ||
        TS_EXPECT_ERROR_BARE_RE.test(code) ||
        (!isCommentOnlyLine(code) && AS_ANY_RE.test(code))
      ) {
        violations.push(
          makeViolation(
            violations.length + 1,
            "type-suppression",
            "medium",
            currentFile,
            lineNumber,
            code,
            "TypeScript type-safety suppression introduced.",
            "Narrow the type with Zod, generics, or a type guard instead of suppressing tsc.",
          ),
        );
      }

      if (ESLINT_DISABLE_RE.test(code) || PY_TYPE_IGNORE_RE.test(code)) {
        violations.push(
          makeViolation(
            violations.length + 1,
            "lint-disable",
            "medium",
            currentFile,
            lineNumber,
            code,
            "Static analyzer / linter rule disabled inline.",
            "Fix the underlying rule violation rather than disabling the lint rule.",
          ),
        );
      }

      continue;
    }

    if (rawLine.startsWith("-") && !rawLine.startsWith("---")) {
      removedLines += 1;
      const oldLine = currentOldLine;
      currentOldLine += 1;
      const code = rawLine.slice(1);
      if (hunk && ASSERTION_TOKEN_RE.test(code)) {
        hunk.removedAssertions += 1;
        hunk.lastRemovedAssertionLine = oldLine;
      }
      continue;
    }

    if (rawLine.startsWith(" ")) {
      currentOldLine += 1;
      currentNewLine += 1;
      if (hunk) {
        hunk.consecutiveEmptyCatchHeadLine = null;
      }
    }
  }

  flushHunk();

  let criticalCount = 0;
  let highCount = 0;
  let mediumCount = 0;
  let penalty = 0;

  for (const v of violations) {
    if (v.severity === "critical") {
      criticalCount += 1;
      penalty += 35;
    } else if (v.severity === "high") {
      highCount += 1;
      penalty += 20;
    } else {
      mediumCount += 1;
      penalty += 8;
    }
  }

  const score = Math.max(0, 100 - penalty);
  const passed = criticalCount === 0 && highCount === 0;

  return {
    passed,
    score,
    grade: gradeFromScore(score),
    violations,
    summary: {
      filesChanged: filesSeen.size,
      addedLines,
      removedLines,
      testFilesTouched: testFilesSeen.size,
      criticalCount,
      highCount,
      mediumCount,
    },
    checkedAt: new Date().toISOString(),
  };
}

function evaluateCheck(check: EvalTaskCheck, output: string): boolean {
  if (check.type === "min_length") {
    return output.trim().length >= (check.minLength ?? 1);
  }
  const re = new RegExp(check.pattern ?? "", check.flags ?? "m");
  const matched = re.test(output);
  return check.type === "regex" ? matched : !matched;
}

/**
 * Evaluates a candidate agent/model output against structured task assertions.
 */
export function evaluateTaskOutput(
  task: EvalSuiteTask,
  output: string,
  mode: "baseline" | "skill",
  latencyMs?: number,
): TrajectoryRunResult {
  let earnedWeight = 0;
  let totalWeight = 0;
  let passedChecks = 0;
  const failedCheckIds: string[] = [];

  for (const check of task.checks) {
    const weight = check.weight ?? 1;
    totalWeight += weight;
    if (evaluateCheck(check, output)) {
      passedChecks += 1;
      earnedWeight += weight;
    } else {
      failedCheckIds.push(check.id);
    }
  }

  const score = totalWeight === 0 ? 100 : Math.round((earnedWeight / totalWeight) * 100);

  return {
    taskId: task.id,
    mode,
    passedChecks,
    totalChecks: task.checks.length,
    score,
    passed: failedCheckIds.length === 0,
    failedCheckIds,
    latencyMs,
  };
}

/**
 * Aggregates per-task results into suite pass-rate and lift metrics.
 */
export function aggregateSuiteResults(
  suite: EvalSuiteDefinition,
  results: TrajectoryRunResult[],
  options?: {
    runAt?: string;
    mode?: "offline-replay" | "live-llm";
    provider?: string;
    model?: string;
  },
): SkillEvalBenchmarkSummary {
  const baselineResults = results.filter((r) => r.mode === "baseline");
  const skillResults = results.filter((r) => r.mode === "skill");

  const avg = (items: TrajectoryRunResult[], pick: (item: TrajectoryRunResult) => number) =>
    items.length === 0
      ? 0
      : Math.round(items.reduce((acc, item) => acc + pick(item), 0) / items.length);

  const baselinePassRate = avg(baselineResults, (r) => (r.passed ? 100 : 0));
  const skillPassRate = avg(skillResults, (r) => (r.passed ? 100 : 0));

  return {
    slug: suite.slug,
    category: suite.category,
    title: suite.title,
    skillPath: suite.skillPath,
    taskCount: suite.tasks.length,
    baselinePassRate,
    skillPassRate,
    liftPercentagePoints: skillPassRate - baselinePassRate,
    baselineAvgScore: avg(baselineResults, (r) => r.score),
    skillAvgScore: avg(skillResults, (r) => r.score),
    lastRunAt: options?.runAt ?? new Date().toISOString(),
    mode: options?.mode ?? "offline-replay",
    provider: options?.provider,
    model: options?.model,
    results,
  };
}

/**
 * Runs deterministic offline replay scoring using each task's recorded baseline
 * and skill-guided reference trajectories.
 */
export function scoreSuiteReplay(
  suite: EvalSuiteDefinition,
  runAt = new Date().toISOString(),
): SkillEvalBenchmarkSummary {
  const results: TrajectoryRunResult[] = [];

  for (const task of suite.tasks) {
    results.push(evaluateTaskOutput(task, task.baselineSample, "baseline"));
    results.push(evaluateTaskOutput(task, task.skillSample, "skill"));
  }

  return aggregateSuiteResults(suite, results, {
    runAt,
    mode: "offline-replay",
  });
}

export function formatDiffIntegrityMarkdown(report: DiffIntegrityReport): string {
  const lines: string[] = [
    `# Pluto Verification Gate — ${report.passed ? "PASS" : "BLOCKED"} (Grade ${report.grade}, ${report.score}/100)`,
    "",
    `- Files changed: ${report.summary.filesChanged} (${report.summary.testFilesTouched} test files)`,
    `- Lines: +${report.summary.addedLines} / -${report.summary.removedLines}`,
    `- Violations: ${report.summary.criticalCount} critical, ${report.summary.highCount} high, ${report.summary.mediumCount} medium`,
  ];

  if (report.violations.length === 0) {
    lines.push("", "No integrity violations or test-rigging markers found in diff.");
    return lines.join("\n");
  }

  lines.push("", "## Violations");
  for (const v of report.violations) {
    lines.push(
      `- **[${v.severity.toUpperCase()}] ${v.kind}** at \`${v.file}:${v.line}\`: ${v.message}`,
    );
    lines.push(`  - Fix: ${v.suggestion}`);
  }

  return lines.join("\n");
}

export interface TriggerCatalogSkill {
  slug: string;
  category: string;
  description: string;
}

export interface TriggerCase {
  id: string;
  prompt: string;
  expectedSlugs: string[];
  forbiddenSlugs?: string[];
}

export interface TriggerCaseResult {
  id: string;
  prompt: string;
  expectedSlugs: string[];
  matchedSlugs: string[];
  matched: boolean;
  falsePositives: string[];
}

export interface TriggerPrecisionReport {
  totalCases: number;
  precisionPct: number;
  recallPct: number;
  exactPassRatePct: number;
  results: TriggerCaseResult[];
}

const STOP_WORDS = new Set([
  "use",
  "when",
  "with",
  "from",
  "that",
  "this",
  "into",
  "for",
  "and",
  "the",
  "your",
  "build",
  "code",
  "app",
  "apps",
  "need",
  "help",
  "how",
  "write",
  "create",
  "make",
]);

function tokenizeDomainTerms(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9+.#-]+/)
    .map((t) => t.replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, ""))
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));
}

/** Deterministic domain-token matcher evaluating whether a skill frontmatter triggers on realistic prompts. */
export function rankSkillsForPrompt(
  prompt: string,
  skills: readonly TriggerCatalogSkill[],
  limit = 3,
): Array<{ slug: string; score: number }> {
  const normalizedPrompt = prompt.toLowerCase();
  const promptTerms = new Set(tokenizeDomainTerms(normalizedPrompt));
  const scored: Array<{ slug: string; score: number }> = [];

  for (const skill of skills) {
    let score = 0;
    const slugLower = skill.slug.toLowerCase();
    const slugParts = slugLower.split("-");

    if (normalizedPrompt.includes(slugLower)) {
      score += 10;
    } else {
      for (const part of slugParts) {
        if (part.length >= 3 && promptTerms.has(part)) {
          score += 5;
        }
      }
    }

    const descTerms = new Set(tokenizeDomainTerms(skill.description));
    let overlapCount = 0;
    for (const term of promptTerms) {
      if (descTerms.has(term)) {
        overlapCount += 1;
      }
    }
    score += overlapCount * 3;

    if (score >= 4) {
      scored.push({ slug: skill.slug, score });
    }
  }

  return scored
    .sort((a, b) => (b.score !== a.score ? b.score - a.score : a.slug.localeCompare(b.slug)))
    .slice(0, limit);
}

/** Scores skill trigger precision & recall across benchmark prompts. */
export function scoreTriggerSuite(
  cases: readonly TriggerCase[],
  skills: readonly TriggerCatalogSkill[],
): TriggerPrecisionReport {
  let totalExpected = 0;
  let truePositives = 0;
  let totalPredicted = 0;
  let exactPass = 0;
  const results: TriggerCaseResult[] = [];

  for (const c of cases) {
    const ranked = rankSkillsForPrompt(c.prompt, skills, Math.max(2, c.expectedSlugs.length));
    const matchedSlugs = ranked.map((r) => r.slug);
    const forbidden = new Set(c.forbiddenSlugs ?? []);
    const falsePositives = matchedSlugs.filter((s) => forbidden.has(s));

    totalExpected += c.expectedSlugs.length;
    totalPredicted += matchedSlugs.length;

    const hitCount = c.expectedSlugs.filter((s) => matchedSlugs.includes(s)).length;
    truePositives += hitCount;

    const matched = hitCount === c.expectedSlugs.length && falsePositives.length === 0;
    if (matched) exactPass += 1;

    results.push({
      id: c.id,
      prompt: c.prompt,
      expectedSlugs: c.expectedSlugs,
      matchedSlugs,
      matched,
      falsePositives,
    });
  }

  const recallPct = totalExpected === 0 ? 100 : Math.round((truePositives / totalExpected) * 100);
  const precisionDenom = totalPredicted === 0 ? 1 : totalPredicted;
  const precisionPct =
    totalExpected === 0 && totalPredicted === 0
      ? 100
      : Math.min(100, Math.round((truePositives / precisionDenom) * 100));
  const exactPassRatePct =
    cases.length === 0 ? 100 : Math.round((exactPass / cases.length) * 100);

  return {
    totalCases: cases.length,
    precisionPct,
    recallPct,
    exactPassRatePct,
    results,
  };
}

export interface SpecContractCheck {
  id: string;
  rule: "must_match" | "forbid" | "require_file";
  pattern: string;
  label: string;
}

export interface SpecVerificationResult {
  totalChecks: number;
  passedCount: number;
  passed: boolean;
  failures: Array<{ id: string; label: string; reason: string }>;
}

/** Parses `[must match: ...]`, `[forbid: ...]`, and `[require file: ...]` directives from SPEC.md. */
export function parseSpecMarkdown(specMarkdown: string): SpecContractCheck[] {
  const checks: SpecContractCheck[] = [];
  let seq = 1;
  const lines = specMarkdown.replace(/\r\n/g, "\n").split("\n");

  for (const line of lines) {
    const bracketRe = /\[(must\s+match|forbid|require\s+file):\s*([^\]]+)\]\s*(.*)$/i;
    const m = bracketRe.exec(line);
    if (!m) continue;
    const rawRule = m[1].toLowerCase().replace(/\s+/g, "_");
    const rule =
      rawRule === "must_match"
        ? "must_match"
        : rawRule === "require_file"
          ? "require_file"
          : "forbid";
    const pattern = m[2].trim().replace(/^`|`$/g, "");
    const label = m[3].trim() || `${rule}: ${pattern}`;
    checks.push({
      id: `SPEC-${seq++}`,
      rule,
      pattern,
      label,
    });
  }

  return checks;
}

/** Verifies SPEC.md contract checks against changed files/content and workspace file list. */
export function verifySpecAgainstFiles(
  specMarkdown: string,
  files: ReadonlyArray<{ path: string; content: string }>,
  existingPaths: readonly string[] = [],
): SpecVerificationResult {
  const checks = parseSpecMarkdown(specMarkdown);
  const combinedContent = files.map((f) => f.content).join("\n");
  const allPaths = new Set([
    ...existingPaths.map((p) => p.replace(/\\/g, "/")),
    ...files.map((f) => f.path.replace(/\\/g, "/")),
  ]);

  const failures: Array<{ id: string; label: string; reason: string }> = [];
  let passedCount = 0;

  for (const c of checks) {
    if (c.rule === "require_file") {
      const normalized = c.pattern.replace(/\\/g, "/");
      if (allPaths.has(normalized)) {
        passedCount += 1;
      } else {
        failures.push({
          id: c.id,
          label: c.label,
          reason: `Required file '${c.pattern}' not found.`,
        });
      }
      continue;
    }

    const re = new RegExp(c.pattern, "m");
    const matched = re.test(combinedContent);
    if (c.rule === "must_match") {
      if (matched) passedCount += 1;
      else {
        failures.push({
          id: c.id,
          label: c.label,
          reason: `Expected pattern /${c.pattern}/ missing in verified code.`,
        });
      }
    } else if (!matched) {
      passedCount += 1;
    } else {
      failures.push({
        id: c.id,
        label: c.label,
        reason: `Forbidden pattern /${c.pattern}/ appeared in verified code.`,
      });
    }
  }

  return {
    totalChecks: checks.length,
    passedCount,
    passed: failures.length === 0,
    failures,
  };
}
