import assert from "node:assert/strict";
import test from "node:test";
import {
  compileContextBundle,
  computeSyncDigest,
  estimateTokens,
  lintContextInstructions,
} from "./core.js";

test("lintContextInstructions detects package manager & router conflicts and dead file refs", () => {
  const md = [
    "# AGENTS.md",
    "Always use pnpm workspaces.",
    "Always use npm install for dependencies.",
    "Build routes with App Router and migrate new pages to Pages Router.",
    "Read `missing/file.ts` before editing.",
  ].join("\n");

  const issues = lintContextInstructions(md, ["web/src/app/page.tsx"]);
  const ruleIds = new Set(issues.map((i) => i.ruleId));
  assert.ok(ruleIds.has("CTX-003"), "Should catch pnpm vs npm contradiction");
  assert.ok(ruleIds.has("CTX-004"), "Should catch App Router vs Pages Router conflict");
  assert.ok(ruleIds.has("CTX-005"), "Should flag missing referenced file path");
});

test("lintContextInstructions flags instruction bloat and large fenced blocks", () => {
  const bigCode = Array.from({ length: 16 }, (_, i) => `const line${i} = ${i};`).join("\n");
  const bloat = [
    "# Rules",
    "```ts",
    bigCode,
    "```",
    "```ts",
    bigCode,
    "```",
    ...Array.from({ length: 300 }, (_, i) => `- Rule ${i}: follow standard conventions across services.`),
  ].join("\n");

  const issues = lintContextInstructions(bloat);
  const ruleIds = new Set(issues.map((i) => i.ruleId));
  assert.ok(ruleIds.has("CTX-001"), "Should catch oversized root instruction token budget");
  assert.ok(ruleIds.has("CTX-002"), "Should catch large inline code blocks");
});

test("compileContextBundle emits all 5 IDE targets and deterministic pluto.lock.json", () => {
  const report = compileContextBundle({
    projectName: "Pluto App",
    instructionsMarkdown: "Use `pnpm` for packages.\nRun tests before commit.",
    selectedSkills: [
      {
        slug: "nextjs",
        category: "frontend",
        title: "Next.js App Router",
        description: "Server Components & Route Handlers",
      },
    ],
    generatedAt: "2026-12-30T00:00:00.000Z",
  });

  assert.equal(report.compiledFiles.length, 5);
  assert.deepEqual(
    report.compiledFiles.map((f) => f.path),
    [
      "AGENTS.md",
      "CLAUDE.md",
      ".cursor/rules/pluto.mdc",
      ".github/copilot-instructions.md",
      ".gemini/GEMINI.md",
    ],
  );
  assert.ok(estimateTokens(report.compiledFiles[0].content) > 10);
  assert.equal(report.lockfile.skills[0].digest.length, 32);
  assert.equal(
    computeSyncDigest("abc"),
    computeSyncDigest("abc"),
  );
});
