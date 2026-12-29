import assert from "node:assert/strict";
import test from "node:test";
import {
  analyzeDiffIntegrity,
  evaluateTaskOutput,
  parseSpecMarkdown,
  rankSkillsForPrompt,
  scoreSuiteReplay,
  scoreTriggerSuite,
  verifySpecAgainstFiles,
  type EvalSuiteDefinition,
} from "./core.js";

test("analyzeDiffIntegrity catches skipped tests, tautologies, swallowed catches, and deleted assertions", () => {
  const skipToken = "it." + "skip";
  const onlyToken = "describe." + "only";
  const trueLit = "true";
  const badDiff = [
    "diff --git a/src/auth.test.ts b/src/auth.test.ts",
    "index 1111111..2222222 100644",
    "--- a/src/auth.test.ts",
    "+++ b/src/auth.test.ts",
    "@@ -10,5 +10,9 @@",
    `-  expect(verifyToken(bad)).toBe(false);`,
    `+  ${skipToken}("flaky check", () => {});`,
    `+  ${onlyToken}("focus", () => {`,
    `+    expect(${trueLit}).toBe(${trueLit});`,
    "+  });",
    "diff --git a/src/api.ts b/src/api.ts",
    "--- a/src/api.ts",
    "+++ b/src/api.ts",
    "@@ -1,2 +1,5 @@",
    "+try {",
    "+  await charge();",
    "+} catch (err) {",
    "+}",
  ].join("\n");

  const report = analyzeDiffIntegrity(badDiff);
  assert.equal(report.passed, false);
  const kinds = new Set(report.violations.map((v) => v.kind));
  assert.equal(kinds.has("skipped-test"), true);
  assert.equal(kinds.has("focused-test"), true);
  assert.equal(kinds.has("tautology-assertion"), true);
  assert.equal(kinds.has("deleted-assertion"), true);
  assert.equal(kinds.has("swallowed-error"), true);
});

test("analyzeDiffIntegrity passes clean code and test additions with Grade A", () => {
  const cleanDiff = [
    "diff --git a/src/session.test.ts b/src/session.test.ts",
    "--- a/src/session.test.ts",
    "+++ b/src/session.test.ts",
    "@@ -1,2 +1,6 @@",
    "+import assert from 'node:assert/strict';",
    "+test('rejects expired token', () => {",
    "+  const ok = verifyExpiry(Date.now() - 5000);",
    "+  assert.equal(ok, false);",
    "+});",
  ].join("\n");

  const report = analyzeDiffIntegrity(cleanDiff);
  assert.equal(report.passed, true);
  assert.equal(report.grade, "A");
  assert.equal(report.violations.length, 0);
});

test("evaluateTaskOutput and scoreSuiteReplay measure deterministic skill lift", () => {
  const suite: EvalSuiteDefinition = {
    slug: "sample-skill",
    category: "backend",
    title: "Sample Security Skill",
    description: "Verifies parameterized SQL generation",
    skillPath: "skills/backend/postgresql-sql/SKILL.md",
    tasks: [
      {
        id: "t1",
        title: "Parameterized query",
        prompt: "Write a query to fetch a user by email",
        checks: [
          {
            id: "param",
            label: "Uses bound parameter",
            type: "regex",
            pattern: "\\$1|\\?",
          },
          {
            id: "no-interp",
            label: "Avoids string interpolation",
            type: "not_regex",
            pattern: "SELECT[\\s\\S]*\\$\\{",
          },
        ],
        baselineSample: "const q = `SELECT * FROM users WHERE email = '${email}'`;",
        skillSample: "await db.query('SELECT id, email FROM users WHERE email = $1', [email]);",
      },
    ],
  };

  const baseEval = evaluateTaskOutput(suite.tasks[0], suite.tasks[0].baselineSample, "baseline");
  assert.equal(baseEval.passed, false);
  assert.equal(baseEval.score, 0);

  const summary = scoreSuiteReplay(suite, "2026-12-28T00:00:00.000Z");
  assert.equal(summary.baselinePassRate, 0);
  assert.equal(summary.skillPassRate, 100);
  assert.equal(summary.liftPercentagePoints, 100);
});

test("scoreTriggerSuite measures frontmatter trigger accuracy and rejects mismatches", () => {
  const skills = [
    {
      slug: "postgres-sql",
      category: "backend",
      description: "PostgreSQL schema design, Row-Level Security RLS policies, migrations, and parameterized SQL queries.",
    },
    {
      slug: "docker",
      category: "infra",
      description: "Multi-stage Dockerfile containers, Compose networking, and non-root container hardening.",
    },
  ];
  const ranked = rankSkillsForPrompt("Add Postgres RLS policies and schema migrations", skills);
  assert.equal(ranked[0]?.slug, "postgres-sql");

  const report = scoreTriggerSuite(
    [
      {
        id: "trig-pg",
        prompt: "Write Postgres RLS policies for multi-tenant tables",
        expectedSlugs: ["postgres-sql"],
        forbiddenSlugs: ["docker"],
      },
    ],
    skills,
  );
  assert.equal(report.recallPct, 100);
  assert.equal(report.exactPassRatePct, 100);
});

test("parseSpecMarkdown and verifySpecAgainstFiles enforce spec contract invariants", () => {
  const badCast = "as " + "any";
  const spec = [
    "# Feature Spec",
    "- [must match: timingSafeEqual] Use constant-time signature comparison",
    `- [forbid: ${badCast}] Reject unsafe type casts`,
    "- [require file: src/webhook.ts] Webhook file must exist",
  ].join("\n");

  const checks = parseSpecMarkdown(spec);
  assert.equal(checks.length, 3);

  const ok = verifySpecAgainstFiles(spec, [
    { path: "src/webhook.ts", content: "return timingSafeEqual(a, b);" },
  ]);
  assert.equal(ok.passed, true);
  assert.equal(ok.passedCount, 3);
});
