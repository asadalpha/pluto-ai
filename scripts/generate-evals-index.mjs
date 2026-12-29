import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

function evaluateCheck(check, output) {
  if (check.type === "min_length") {
    return output.trim().length >= (check.minLength ?? 1);
  }
  const re = new RegExp(check.pattern ?? "", check.flags ?? "m");
  const matched = re.test(output);
  return check.type === "regex" ? matched : !matched;
}

function evaluateTaskOutput(task, output, mode) {
  let earnedWeight = 0;
  let totalWeight = 0;
  let passedChecks = 0;
  const failedCheckIds = [];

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
  };
}

function scoreSuite(suite, savedSummary, timestamp) {
  if (
    savedSummary &&
    savedSummary.slug === suite.slug &&
    savedSummary.taskCount === suite.tasks.length &&
    Array.isArray(savedSummary.results) &&
    savedSummary.results.length === suite.tasks.length * 2
  ) {
    return {
      ...savedSummary,
      description: suite.description,
      tasks: suite.tasks.map((t) => ({
        id: t.id,
        title: t.title,
        prompt: t.prompt,
        checksCount: t.checks.length,
      })),
    };
  }

  const results = [];
  for (const task of suite.tasks) {
    results.push(evaluateTaskOutput(task, task.baselineSample, "baseline"));
    results.push(evaluateTaskOutput(task, task.skillSample, "skill"));
  }

  const baselineResults = results.filter((r) => r.mode === "baseline");
  const skillResults = results.filter((r) => r.mode === "skill");
  const avg = (items, pick) =>
    items.length === 0
      ? 0
      : Math.round(items.reduce((acc, item) => acc + pick(item), 0) / items.length);

  const baselinePassRate = avg(baselineResults, (r) => (r.passed ? 100 : 0));
  const skillPassRate = avg(skillResults, (r) => (r.passed ? 100 : 0));

  return {
    slug: suite.slug,
    category: suite.category,
    title: suite.title,
    description: suite.description,
    skillPath: suite.skillPath,
    taskCount: suite.tasks.length,
    baselinePassRate,
    skillPassRate,
    liftPercentagePoints: skillPassRate - baselinePassRate,
    baselineAvgScore: avg(baselineResults, (r) => r.score),
    skillAvgScore: avg(skillResults, (r) => r.score),
    lastRunAt: timestamp,
    mode: "offline-replay",
    tasks: suite.tasks.map((t) => ({
      id: t.id,
      title: t.title,
      prompt: t.prompt,
      checksCount: t.checks.length,
    })),
    results,
  };
}

export function generateEvalsIndex() {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const rootDir = path.resolve(here, "..");
  const suitesDir = path.join(rootDir, "evals", "suites");
  const savedFile = path.join(rootDir, "evals", "results", "summary.json");
  const outFile = path.join(rootDir, "web", "src", "generated", "evals.json");

  if (!fs.existsSync(suitesDir)) {
    throw new Error(`evals/suites directory not found at ${suitesDir}`);
  }

  let savedBySlug = new Map();
  let savedTimestamp = "2026-12-28T00:00:00.000Z";
  if (fs.existsSync(savedFile)) {
    const saved = JSON.parse(fs.readFileSync(savedFile, "utf8"));
    if (saved.generatedAt) savedTimestamp = saved.generatedAt;
    if (Array.isArray(saved.suites)) {
      savedBySlug = new Map(saved.suites.map((s) => [s.slug, s]));
    }
  }

  const dirs = fs
    .readdirSync(suitesDir, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();

  const suites = [];
  for (const dir of dirs) {
    const suitePath = path.join(suitesDir, dir, "suite.json");
    if (!fs.existsSync(suitePath)) continue;
    const suite = JSON.parse(fs.readFileSync(suitePath, "utf8"));
    suites.push(scoreSuite(suite, savedBySlug.get(suite.slug), savedTimestamp));
  }

  const totalTasks = suites.reduce((sum, s) => sum + s.taskCount, 0);
  const avgBaselinePassRate =
    suites.length === 0
      ? 0
      : Math.round(suites.reduce((sum, s) => sum + s.baselinePassRate, 0) / suites.length);
  const avgSkillPassRate =
    suites.length === 0
      ? 0
      : Math.round(suites.reduce((sum, s) => sum + s.skillPassRate, 0) / suites.length);

  const triggersFile = path.join(rootDir, "evals", "triggers", "cases.json");
  const skillsFile = path.join(rootDir, "web", "src", "generated", "skills.json");
  let triggerEval;
  if (fs.existsSync(triggersFile) && fs.existsSync(skillsFile)) {
    const cases = JSON.parse(fs.readFileSync(triggersFile, "utf8"));
    const catalog = JSON.parse(fs.readFileSync(skillsFile, "utf8"));
    const stopWords = new Set([
      "use", "when", "with", "from", "that", "this", "into", "for", "and",
      "the", "your", "build", "code", "app", "apps", "need", "help", "how",
      "write", "create", "make",
    ]);
    const tok = (txt) =>
      txt
        .toLowerCase()
        .split(/[^a-z0-9+.#-]+/)
        .map((t) => t.replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, ""))
        .filter((t) => t.length >= 2 && !stopWords.has(t));

    let totalExpected = 0;
    let truePositives = 0;
    let totalPredicted = 0;
    let exactPass = 0;
    const results = [];

    for (const c of cases) {
      const normalizedPrompt = c.prompt.toLowerCase();
      const promptTerms = new Set(tok(normalizedPrompt));
      const scored = [];
      for (const s of catalog) {
        let score = 0;
        const slugLower = s.slug.toLowerCase();
        if (normalizedPrompt.includes(slugLower)) {
          score += 10;
        } else {
          for (const part of slugLower.split("-")) {
            if (part.length >= 3 && promptTerms.has(part)) score += 5;
          }
        }
        const descTerms = new Set(tok(s.description));
        for (const t of promptTerms) {
          if (descTerms.has(t)) score += 3;
        }
        if (score >= 4) scored.push({ slug: s.slug, score });
      }
      const matchedSlugs = scored
        .sort((a, b) => (b.score !== a.score ? b.score - a.score : a.slug.localeCompare(b.slug)))
        .slice(0, Math.max(2, c.expectedSlugs.length))
        .map((r) => r.slug);
      const forbidden = new Set(c.forbiddenSlugs ?? []);
      const falsePositives = matchedSlugs.filter((s) => forbidden.has(s));
      const hits = c.expectedSlugs.filter((s) => matchedSlugs.includes(s)).length;

      totalExpected += c.expectedSlugs.length;
      totalPredicted += matchedSlugs.length;
      truePositives += hits;
      const matched = hits === c.expectedSlugs.length && falsePositives.length === 0;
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

    const recallPct =
      totalExpected === 0 ? 100 : Math.round((truePositives / totalExpected) * 100);
    const precisionDenom = totalPredicted === 0 ? 1 : totalPredicted;
    const precisionPct =
      totalExpected === 0 && totalPredicted === 0
        ? 100
        : Math.min(100, Math.round((truePositives / precisionDenom) * 100));
    const exactPassRatePct =
      cases.length === 0 ? 100 : Math.round((exactPass / cases.length) * 100);

    triggerEval = {
      totalCases: cases.length,
      precisionPct,
      recallPct,
      exactPassRatePct,
      results,
    };
  }

  const output = {
    generatedAt: savedTimestamp,
    suiteCount: suites.length,
    totalTasks,
    avgBaselinePassRate,
    avgSkillPassRate,
    avgLiftPercentagePoints: avgSkillPassRate - avgBaselinePassRate,
    triggerEval,
    suites,
  };

  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, `${JSON.stringify(output, null, 2)}\n`, "utf8");
  return { count: suites.length, totalTasks, outFile };
}

const isDirectRun =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  const res = generateEvalsIndex();
  console.log(
    `Generated ${res.count} eval suites (${res.totalTasks} tasks) -> ${res.outFile}`,
  );
}
