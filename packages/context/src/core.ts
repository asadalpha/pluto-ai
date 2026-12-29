export type ContextTargetId =
  | "agents"
  | "claude"
  | "cursor"
  | "copilot"
  | "gemini";

export type ContextIssueSeverity = "error" | "warning" | "info";

export interface ContextLintIssue {
  id: string;
  ruleId: string;
  severity: ContextIssueSeverity;
  line?: number;
  message: string;
  suggestion: string;
}

export interface ContextSkillSpec {
  slug: string;
  category: string;
  title: string;
  description: string;
  digest?: string;
}

export interface CompiledTargetFile {
  target: ContextTargetId;
  path: string;
  content: string;
  tokens: number;
}

export interface PlutoLockSkillEntry {
  slug: string;
  category: string;
  source: string;
  digest: string;
}

export interface PlutoLockfile {
  lockfileVersion: 1;
  repo: string;
  generatedAt: string;
  skills: PlutoLockSkillEntry[];
}

export interface ContextCompileInput {
  projectName?: string;
  instructionsMarkdown?: string;
  selectedSkills: readonly ContextSkillSpec[];
  repoSlug?: string;
  knownPaths?: readonly string[];
  targets?: readonly ContextTargetId[];
  generatedAt?: string;
}

export interface ContextAnalysisReport {
  estimatedTokens: number;
  contextWindowPct128k: number;
  lineCount: number;
  grade: "A" | "B" | "C" | "D";
  score: number;
  issues: ContextLintIssue[];
  compiledFiles: CompiledTargetFile[];
  lockfile: PlutoLockfile;
  lockfileJson: string;
}

const DEFAULT_TARGETS: readonly ContextTargetId[] = [
  "agents",
  "claude",
  "cursor",
  "copilot",
  "gemini",
];

/** Fast deterministic BPE-approximating token count safe in Edge and Node runtimes. */
export function estimateTokens(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  const words = trimmed.split(/\s+/).length;
  const symbols = (trimmed.match(/[{}\[\]();:=<>`'"/\\|+-]/g) ?? []).length;
  return Math.max(1, Math.round(words * 1.28 + symbols * 0.45));
}

/** Deterministic 64-bit hex content fingerprint (FNV-1a double-round) usable sync in Edge/UI. */
export function computeSyncDigest(input: string): string {
  let h1 = 0xcbf29ce484222325n;
  let h2 = 0x9e3779b97f4a7c15n;
  const mask = 0xffffffffffffffffn;
  const prime = 0x100000001b3n;

  for (let i = 0; i < input.length; i++) {
    const code = BigInt(input.charCodeAt(i));
    h1 = ((h1 ^ code) * prime) & mask;
    h2 = ((h2 ^ (code + BigInt(i))) * prime) & mask;
  }

  return `${h1.toString(16).padStart(16, "0")}${h2.toString(16).padStart(16, "0")}`;
}

function lineOfPattern(content: string, re: RegExp): number | undefined {
  const m = re.exec(content);
  if (!m) return undefined;
  let line = 1;
  for (let i = 0; i < m.index; i++) {
    if (content.charCodeAt(i) === 10) line++;
  }
  return line;
}

function stripBlobsForCompactContext(markdown: string): string {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const out: string[] = [];
  let inLargeBlock = false;
  let codeLines: string[] = [];
  let fenceLine = "```";

  for (const line of lines) {
    if (line.trim().startsWith("```")) {
      if (!inLargeBlock) {
        inLargeBlock = true;
        fenceLine = line;
        codeLines = [];
      } else {
        inLargeBlock = false;
        if (codeLines.length <= 10) {
          out.push(fenceLine, ...codeLines, "```");
        } else {
          out.push(
            fenceLine,
            codeLines[0] ?? "",
            `# ... (${codeLines.length - 1} lines trimmed for progressive disclosure; move details into .agents/skills/)`,
            "```",
          );
        }
      }
      continue;
    }

    if (inLargeBlock) {
      codeLines.push(line);
      continue;
    }

    const trimmed = line.trim();
    if (trimmed === "" && out[out.length - 1] === "") continue;
    out.push(line.trimEnd());
  }

  return out.join("\n").trim();
}

/**
 * Lints AGENTS.md / CLAUDE.md root instructions for context bloat,
 * contradictory tooling directives, duplicate headers, and broken file pointers.
 */
export function lintContextInstructions(
  markdown: string,
  knownPaths?: readonly string[],
): ContextLintIssue[] {
  const normalized = markdown.replace(/\r\n/g, "\n");
  const lines = normalized.split("\n");
  const tokens = estimateTokens(normalized);
  const issues: ContextLintIssue[] = [];
  let seq = 1;
  const nextId = () => `CTX-${String(seq++).padStart(3, "0")}`;

  if (tokens > 2500 || lines.length > 300) {
    issues.push({
      id: nextId(),
      ruleId: "CTX-001",
      severity: "warning",
      line: 1,
      message: `Root instructions consume ~${tokens} tokens across ${lines.length} lines (>2,500 token budget).`,
      suggestion:
        "Keep root AGENTS.md under ~120 lines and move framework recipes into lazy-loaded SKILL.md modules.",
    });
  }

  // Count oversized code blocks inside root context
  let largeCodeBlocks = 0;
  let currentFenceStart = -1;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].trim().startsWith("```")) {
      if (currentFenceStart === -1) {
        currentFenceStart = i + 1;
      } else {
        if (i - currentFenceStart > 12) {
          largeCodeBlocks++;
        }
        currentFenceStart = -1;
      }
    }
  }
  if (largeCodeBlocks >= 2) {
    issues.push({
      id: nextId(),
      ruleId: "CTX-002",
      severity: "warning",
      message: `Contains ${largeCodeBlocks} large multi-line code blocks (>12 lines each) loaded on every turn.`,
      suggestion:
        "Replace long inline snippets with concise file path pointers or .agents/skills references.",
    });
  }

  // Package manager contradictions
  const pmRules: Array<{ name: string; re: RegExp }> = [
    { name: "pnpm", re: /\b(?:use|with|package manager:?|prefer)\s+`?pnpm\b/i },
    { name: "npm", re: /\b(?:use|with|package manager:?|prefer)\s+`?npm\b/i },
    { name: "yarn", re: /\b(?:use|with|package manager:?|prefer)\s+`?yarn\b/i },
    { name: "bun", re: /\b(?:use|with|package manager:?|prefer)\s+`?bun\b/i },
  ];
  const matchedPms = pmRules.filter((p) => p.re.test(normalized));
  if (matchedPms.length >= 2) {
    issues.push({
      id: nextId(),
      ruleId: "CTX-003",
      severity: "error",
      line: lineOfPattern(normalized, matchedPms[1].re),
      message: `Conflicting package manager directives (${matchedPms.map((m) => m.name).join(" vs ")}).`,
      suggestion: "Standardize on one explicit package manager invariant across all rule files.",
    });
  }

  // Framework / tooling contradictions
  const usesAppRouter = /\bApp Router\b/i.test(normalized);
  const usesPagesRouter = /\bPages Router\b/i.test(normalized);
  if (usesAppRouter && usesPagesRouter) {
    issues.push({
      id: nextId(),
      ruleId: "CTX-004",
      severity: "error",
      line: lineOfPattern(normalized, /\bPages Router\b/i),
      message: "Contradictory Next.js routing guidance mentions both App Router and Pages Router.",
      suggestion: "Remove legacy router instructions unless explicitly scoped to a specific subdirectory.",
    });
  }

  const usesJest = /\b(?:use|prefer|run)\s+`?jest\b/i.test(normalized);
  const usesVitest = /\b(?:use|prefer|run)\s+`?vitest\b/i.test(normalized);
  if (usesJest && usesVitest) {
    issues.push({
      id: nextId(),
      ruleId: "CTX-004",
      severity: "error",
      line: lineOfPattern(normalized, /\bvitest\b/i),
      message: "Conflicting test runner directives (Jest vs Vitest).",
      suggestion: "Keep one canonical test runner directive so agents run the right suite.",
    });
  }

  // Duplicate H2/H3 headers
  const headingSeen = new Map<string, number>();
  for (let i = 0; i < lines.length; i++) {
    const m = /^(#{1,3})\s+(.+)$/.exec(lines[i].trim());
    if (!m) continue;
    const key = m[2].trim().toLowerCase();
    const prev = headingSeen.get(key);
    if (prev !== undefined) {
      issues.push({
        id: nextId(),
        ruleId: "CTX-006",
        severity: "info",
        line: i + 1,
        message: `Duplicate section heading '${m[2].trim()}' (already defined on line ${prev}).`,
        suggestion: "Merge repeated headings into one concise section to avoid split authority.",
      });
    } else {
      headingSeen.set(key, i + 1);
    }
  }

  // Stale repo file path references (when knownPaths is supplied)
  if (knownPaths && knownPaths.length > 0) {
    const pathSet = new Set(knownPaths.map((p) => p.replace(/\\/g, "/")));
    const dirPrefixes = Array.from(pathSet).map((p) =>
      p.includes("/") ? p.slice(0, p.lastIndexOf("/") + 1) : "",
    );
    const dirSet = new Set(dirPrefixes.filter(Boolean));
    const backtickPathRe = /`([a-zA-Z0-9_.-]+(?:\/[a-zA-Z0-9_.*-]+)+)`/g;
    const checked = new Set<string>();

    for (let i = 0; i < lines.length; i++) {
      for (const m of lines[i].matchAll(backtickPathRe)) {
        const ref = m[1].replace(/\/$/, "");
        if (
          checked.has(ref) ||
          ref.includes("*") ||
          ref.includes("<") ||
          ref.startsWith("http") ||
          ref.startsWith(".agents/") ||
          ref.startsWith("asadalpha/")
        ) {
          continue;
        }
        checked.add(ref);
        const exists =
          pathSet.has(ref) ||
          dirSet.has(`${ref}/`) ||
          Array.from(pathSet).some((p) => p.startsWith(`${ref}/`));
        if (!exists && ref.includes(".")) {
          issues.push({
            id: nextId(),
            ruleId: "CTX-005",
            severity: "warning",
            line: i + 1,
            message: `Referenced path \`${ref}\` was not found in repository tree.`,
            suggestion: "Update or prune stale path pointers so agents do not hunt missing files.",
          });
        }
      }
    }
  }

  return issues;
}

function buildTargetContent(
  target: ContextTargetId,
  projectName: string,
  compactDirectives: string,
  skills: readonly ContextSkillSpec[],
  repoSlug: string,
): string {
  const skillBullets =
    skills.length > 0
      ? skills
          .map(
            (s) =>
              `- **${s.slug}** (\`.agents/skills/${s.slug}/SKILL.md\`): ${s.description}`,
          )
          .join("\n")
      : "- Install modular skills cleanly with `npx skills add " + repoSlug + "`.";

  const installCmd =
    skills.length > 0
      ? `npx skills add ${repoSlug} --skill ${skills.map((s) => s.slug).join(" ")}`
      : `npx skills add ${repoSlug}`;

  const directivesBlock = compactDirectives
    ? `\n## Project Rules\n\n${compactDirectives}\n`
    : "";

  switch (target) {
    case "agents":
      return [
        `# ${projectName} — AGENTS.md`,
        "",
        "Universal instructions compiled for minimal idle context cost and progressive skill loading.",
        directivesBlock.trimEnd(),
        "",
        "## Progressive-Disclosure Skills",
        "",
        "Read the matching `SKILL.md` only when working in its domain:",
        skillBullets,
        "",
        "## Sync & Verification",
        "",
        "```bash",
        installCmd,
        "```",
        "",
      ]
        .filter((line, i, arr) => !(line === "" && arr[i - 1] === ""))
        .join("\n");

    case "claude":
      return [
        "@AGENTS.md",
        "",
        "<!-- Compiled by Pluto Context Compiler -->",
        "<!-- Keep project invariants in AGENTS.md so Claude Code, Codex, and Cursor stay synchronized. -->",
        "",
      ].join("\n");

    case "cursor":
      return [
        "---",
        `description: ${projectName} engineering rules and active Pluto skills`,
        'globs: "**/*"',
        "alwaysApply: true",
        "---",
        "",
        directivesBlock ? compactDirectives : "Follow project conventions in `AGENTS.md`.",
        "",
        "## Active Skills",
        "",
        skillBullets,
        "",
      ].join("\n");

    case "copilot":
      return [
        `# ${projectName} — GitHub Copilot Instructions`,
        "",
        "Follow universal constraints from `AGENTS.md` cleanly.",
        directivesBlock.trimEnd(),
        "",
        "## Skill Modules",
        "",
        skillBullets,
        "",
      ]
        .filter((line, i, arr) => !(line === "" && arr[i - 1] === ""))
        .join("\n");

    case "gemini":
      return [
        `# ${projectName} — GEMINI.md`,
        "",
        "Follow universal repository rules and progressive skill loading.",
        directivesBlock.trimEnd(),
        "",
        "## Skills Catalog",
        "",
        skillBullets,
        "",
      ]
        .filter((line, i, arr) => !(line === "" && arr[i - 1] === ""))
        .join("\n");
  }
}

function targetFilePath(target: ContextTargetId): string {
  switch (target) {
    case "agents":
      return "AGENTS.md";
    case "claude":
      return "CLAUDE.md";
    case "cursor":
      return ".cursor/rules/pluto.mdc";
    case "copilot":
      return ".github/copilot-instructions.md";
    case "gemini":
      return ".gemini/GEMINI.md";
  }
}

/** Compiles instructions + selected skills into lean multi-IDE configs and pluto.lock.json. */
export function compileContextBundle(
  input: ContextCompileInput,
): ContextAnalysisReport {
  const projectName = input.projectName?.trim() || "Project";
  const repoSlug = input.repoSlug?.trim() || "asadalpha/pluto-ai";
  const rawMarkdown = input.instructionsMarkdown ?? "";
  const compactDirectives = stripBlobsForCompactContext(rawMarkdown);
  const targets =
    input.targets && input.targets.length > 0 ? input.targets : DEFAULT_TARGETS;
  const generatedAt = input.generatedAt ?? new Date().toISOString();

  const compiledFiles: CompiledTargetFile[] = targets.map((target) => {
    const content = buildTargetContent(
      target,
      projectName,
      compactDirectives,
      input.selectedSkills,
      repoSlug,
    );
    return {
      target,
      path: targetFilePath(target),
      content,
      tokens: estimateTokens(content),
    };
  });

  const primaryAgents =
    compiledFiles.find((f) => f.target === "agents")?.content ??
    compiledFiles[0]?.content ??
    "";
  const auditSource = rawMarkdown.trim() ? rawMarkdown : primaryAgents;
  const estimatedTokens = estimateTokens(auditSource);
  const lineCount = auditSource ? auditSource.split(/\r?\n/).length : 0;
  const issues = lintContextInstructions(auditSource, input.knownPaths);

  let penalty = 0;
  for (const issue of issues) {
    if (issue.severity === "error") penalty += 25;
    else if (issue.severity === "warning") penalty += 12;
    else penalty += 4;
  }
  const score = Math.max(0, 100 - penalty);
  const grade: ContextAnalysisReport["grade"] =
    score >= 90 ? "A" : score >= 75 ? "B" : score >= 55 ? "C" : "D";

  const lockfile: PlutoLockfile = {
    lockfileVersion: 1,
    repo: repoSlug,
    generatedAt,
    skills: input.selectedSkills.map((s) => ({
      slug: s.slug,
      category: s.category,
      source: `skills/${s.category}/${s.slug}/SKILL.md`,
      digest:
        s.digest ??
        computeSyncDigest(`${s.slug}:${s.category}:${s.description}`),
    })),
  };

  return {
    estimatedTokens,
    contextWindowPct128k: Number(((estimatedTokens / 128000) * 100).toFixed(2)),
    lineCount,
    grade,
    score,
    issues,
    compiledFiles,
    lockfile,
    lockfileJson: `${JSON.stringify(lockfile, null, 2)}\n`,
  };
}
