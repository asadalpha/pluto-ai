#!/usr/bin/env node
import { execSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import {
  aggregateSuiteResults,
  analyzeDiffIntegrity,
  evaluateTaskOutput,
  formatDiffIntegrityMarkdown,
  scoreSuiteReplay,
  scoreTriggerSuite,
  verifySpecAgainstFiles,
  type EvalSuiteDefinition,
  type SkillEvalBenchmarkSummary,
  type TrajectoryRunResult,
  type TriggerCase,
  type TriggerCatalogSkill,
} from "./core.js";

function findRepoRoot(startDir: string): string {
  let cursor = path.resolve(startDir);
  for (let i = 0; i < 6; i += 1) {
    if (
      fs.existsSync(path.join(cursor, "pnpm-workspace.yaml")) ||
      fs.existsSync(path.join(cursor, "evals", "suites"))
    ) {
      return cursor;
    }
    const parent = path.dirname(cursor);
    if (parent === cursor) break;
    cursor = parent;
  }
  return path.resolve(startDir);
}

function readGitDiff(cwd: string, stagedOnly: boolean): string {
  if (stagedOnly) {
    return execSync("git diff --cached --unified=3", {
      cwd,
      encoding: "utf8",
      maxBuffer: 16 * 1024 * 1024,
    });
  }

  try {
    execSync("git rev-parse --verify HEAD", { cwd, stdio: "ignore" });
    return execSync("git diff HEAD --unified=3", {
      cwd,
      encoding: "utf8",
      maxBuffer: 16 * 1024 * 1024,
    });
  } catch {
    return execSync("git diff --cached --unified=3", {
      cwd,
      encoding: "utf8",
      maxBuffer: 16 * 1024 * 1024,
    });
  }
}

function collectSuites(suitesDir: string): EvalSuiteDefinition[] {
  if (!fs.existsSync(suitesDir)) return [];
  const entries = fs.readdirSync(suitesDir, { withFileTypes: true });
  const suites: EvalSuiteDefinition[] = [];

  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const suiteFile = path.join(suitesDir, entry.name, "suite.json");
    if (!fs.existsSync(suiteFile)) continue;
    const parsed = JSON.parse(fs.readFileSync(suiteFile, "utf8")) as EvalSuiteDefinition;
    suites.push(parsed);
  }

  return suites.sort((a, b) => a.slug.localeCompare(b.slug));
}

async function runLivePrompt(
  provider: "anthropic" | "openai" | "gemini",
  prompt: string,
  systemPrompt?: string,
): Promise<{ text: string; model: string; latencyMs: number }> {
  const started = Date.now();

  if (provider === "anthropic") {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) throw new Error("ANTHROPIC_API_KEY is required for --provider anthropic");
    const model = process.env.PLUTO_EVAL_MODEL ?? "claude-3-5-haiku-latest";
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model,
        max_tokens: 1400,
        system: systemPrompt,
        messages: [{ role: "user", content: prompt }],
      }),
    });
    if (!res.ok) throw new Error(`Anthropic API error ${res.status}: ${await res.text()}`);
    const data = (await res.json()) as { content?: Array<{ text?: string }> };
    const text = (data.content ?? []).map((b) => b.text ?? "").join("\n");
    return { text, model, latencyMs: Date.now() - started };
  }

  if (provider === "openai") {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) throw new Error("OPENAI_API_KEY is required for --provider openai");
    const model = process.env.PLUTO_EVAL_MODEL ?? "gpt-4o-mini";
    const messages = systemPrompt
      ? [
          { role: "system", content: systemPrompt },
          { role: "user", content: prompt },
        ]
      : [{ role: "user", content: prompt }];
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({ model, messages, temperature: 0.2 }),
    });
    if (!res.ok) throw new Error(`OpenAI API error ${res.status}: ${await res.text()}`);
    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    return {
      text: data.choices?.[0]?.message?.content ?? "",
      model,
      latencyMs: Date.now() - started,
    };
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY is required for --provider gemini");
  const model = process.env.PLUTO_EVAL_MODEL ?? "gemini-2.5-flash";
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      ...(systemPrompt
        ? { systemInstruction: { parts: [{ text: systemPrompt }] } }
        : {}),
      contents: [{ role: "user", parts: [{ text: prompt }] }],
    }),
  });
  if (!res.ok) throw new Error(`Gemini API error ${res.status}: ${await res.text()}`);
  const data = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const text =
    data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("\n") ?? "";
  return { text, model, latencyMs: Date.now() - started };
}

function resolveProvider(
  requested?: string,
): "anthropic" | "openai" | "gemini" {
  if (requested === "anthropic" || requested === "openai" || requested === "gemini") {
    return requested;
  }
  if (process.env.ANTHROPIC_API_KEY) return "anthropic";
  if (process.env.OPENAI_API_KEY) return "openai";
  if (process.env.GEMINI_API_KEY) return "gemini";
  throw new Error(
    "No API key found for --live mode. Set ANTHROPIC_API_KEY, OPENAI_API_KEY, or GEMINI_API_KEY.",
  );
}

function getFlagValue(args: string[], flag: string): string | undefined {
  const index = args.indexOf(flag);
  if (index === -1 || index + 1 >= args.length) return undefined;
  return args[index + 1];
}

async function handleVerify(args: string[]): Promise<number> {
  const jsonOutput = args.includes("--json");
  const stagedOnly = args.includes("--staged");
  const diffFile = getFlagValue(args, "--diff");
  const specFile = getFlagValue(args, "--spec");
  const cmd = getFlagValue(args, "--cmd");
  const repoRoot = findRepoRoot(process.cwd());

  const diffText = diffFile
    ? fs.readFileSync(path.resolve(diffFile), "utf8")
    : readGitDiff(repoRoot, stagedOnly);

  const report = analyzeDiffIntegrity(diffText);
  let cmdExitCode = 0;

  if (cmd) {
    const result = spawnSync(cmd, {
      cwd: process.cwd(),
      shell: true,
      stdio: jsonOutput ? "pipe" : "inherit",
      encoding: "utf8",
    });
    cmdExitCode = result.status ?? 1;
  }

  let specReport: ReturnType<typeof verifySpecAgainstFiles> | null = null;
  if (specFile) {
    const specFull = path.resolve(cwdOrRoot(repoRoot), specFile);
    const specMd = fs.readFileSync(specFull, "utf8");
    const addedByFile: Array<{ path: string; content: string }> = [];
    let activeFile = "diff.ts";
    let buf: string[] = [];
    for (const line of diffText.split(/\r?\n/)) {
      if (line.startsWith("+++ ")) {
        if (buf.length > 0) addedByFile.push({ path: activeFile, content: buf.join("\n") });
        const target = line.slice(4).trim();
        activeFile = target.startsWith("b/") ? target.slice(2) : target;
        buf = [];
      } else if (line.startsWith("+") && !line.startsWith("+++")) {
        buf.push(line.slice(1));
      }
    }
    if (buf.length > 0) addedByFile.push({ path: activeFile, content: buf.join("\n") });

    const existingPaths: string[] = [];
    const walkRel = (dir: string) => {
      if (existingPaths.length > 1500) return;
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if (entry.name === "node_modules" || entry.name === ".git" || entry.name === ".next") continue;
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walkRel(full);
        else existingPaths.push(path.relative(repoRoot, full).replace(/\\/g, "/"));
      }
    };
    walkRel(repoRoot);
    specReport = verifySpecAgainstFiles(specMd, addedByFile, existingPaths);
  }

  const gatePassed =
    report.passed && cmdExitCode === 0 && (specReport ? specReport.passed : true);

  if (jsonOutput) {
    console.log(
      JSON.stringify(
        {
          ...report,
          spec: specReport,
          command: cmd ?? null,
          commandExitCode: cmd ? cmdExitCode : null,
          gatePassed,
        },
        null,
        2,
      ),
    );
  } else {
    console.log(formatDiffIntegrityMarkdown(report));
    if (specReport) {
      console.log(
        `\nSpec contract: ${specReport.passedCount}/${specReport.totalChecks} checks passed (${specReport.passed ? "PASS" : "FAILED"}).`,
      );
      for (const fail of specReport.failures) {
        console.log(`- [${fail.id}] ${fail.label}: ${fail.reason}`);
      }
    }
    if (cmd) {
      console.log(`\nCommand \`${cmd}\` exited with code ${cmdExitCode}.`);
    }
  }

  return gatePassed ? 0 : 1;
}

function cwdOrRoot(fallback: string): string {
  return process.cwd() || fallback;
}

async function handleBench(args: string[]): Promise<number> {
  const jsonOutput = args.includes("--json");
  const liveMode = args.includes("--live");
  const suiteFilter = getFlagValue(args, "--suite") ?? "all";
  const outPath = getFlagValue(args, "--out");
  const providerArg = getFlagValue(args, "--provider");
  const repoRoot = findRepoRoot(process.cwd());
  const suitesDir = path.resolve(
    getFlagValue(args, "--suites-dir") ?? path.join(repoRoot, "evals", "suites"),
  );

  const suites = collectSuites(suitesDir).filter(
    (s) => suiteFilter === "all" || s.slug === suiteFilter,
  );

  if (suites.length === 0) {
    console.error(`No evaluation suites found in ${suitesDir} matching "${suiteFilter}".`);
    return 1;
  }

  const summaries: SkillEvalBenchmarkSummary[] = [];

  if (!liveMode) {
    for (const suite of suites) {
      summaries.push(scoreSuiteReplay(suite));
    }
  } else {
    const provider = resolveProvider(providerArg);
    for (const suite of suites) {
      const skillFullPath = path.join(repoRoot, suite.skillPath);
      const skillText = fs.existsSync(skillFullPath)
        ? fs.readFileSync(skillFullPath, "utf8")
        : "";
      const results: TrajectoryRunResult[] = [];
      let usedModel = "";

      for (const task of suite.tasks) {
        const baselineRun = await runLivePrompt(provider, task.prompt);
        usedModel = baselineRun.model;
        results.push(
          evaluateTaskOutput(task, baselineRun.text, "baseline", baselineRun.latencyMs),
        );

        const skillRun = await runLivePrompt(provider, task.prompt, skillText);
        usedModel = skillRun.model;
        results.push(
          evaluateTaskOutput(task, skillRun.text, "skill", skillRun.latencyMs),
        );
      }

      summaries.push(
        aggregateSuiteResults(suite, results, {
          mode: "live-llm",
          provider,
          model: usedModel,
        }),
      );
    }
  }

  const payload = {
    generatedAt: new Date().toISOString(),
    mode: liveMode ? "live-llm" : "offline-replay",
    suites: summaries,
  };

  if (outPath) {
    const resolvedOut = path.resolve(outPath);
    fs.mkdirSync(path.dirname(resolvedOut), { recursive: true });
    fs.writeFileSync(resolvedOut, `${JSON.stringify(payload, null, 2)}\n`, "utf8");
  }

  if (jsonOutput) {
    console.log(JSON.stringify(payload, null, 2));
  } else {
    console.log("# Pluto Skill Benchmark Summary");
    for (const s of summaries) {
      const sign = s.liftPercentagePoints >= 0 ? "+" : "";
      console.log(
        `- ${s.slug} (${s.taskCount} tasks): baseline ${s.baselinePassRate}% -> with skill ${s.skillPassRate}% (${sign}${s.liftPercentagePoints}pp)`,
      );
    }
  }

  return 0;
}

async function handleTriggers(args: string[]): Promise<number> {
  const jsonOutput = args.includes("--json");
  const repoRoot = findRepoRoot(process.cwd());
  const casesPath = path.resolve(
    getFlagValue(args, "--cases") ?? path.join(repoRoot, "evals", "triggers", "cases.json"),
  );
  const skillsJsonPath = path.join(repoRoot, "web", "src", "generated", "skills.json");
  if (!fs.existsSync(casesPath) || !fs.existsSync(skillsJsonPath)) {
    console.error("Missing trigger cases or generated skills.json index.");
    return 1;
  }

  const cases = JSON.parse(fs.readFileSync(casesPath, "utf8")) as TriggerCase[];
  const skills = JSON.parse(fs.readFileSync(skillsJsonPath, "utf8")) as TriggerCatalogSkill[];
  const report = scoreTriggerSuite(cases, skills);

  if (jsonOutput) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log(
      `# Pluto Skill Trigger Precision — ${report.exactPassRatePct}% exact (${report.recallPct}% recall, ${report.precisionPct}% precision across ${report.totalCases} prompts)`,
    );
    for (const r of report.results) {
      console.log(
        `- [${r.matched ? "PASS" : "MISS"}] ${r.id}: matched=[${r.matchedSlugs.join(", ")}] expected=[${r.expectedSlugs.join(", ")}]`,
      );
    }
  }

  return report.recallPct >= 80 ? 0 : 1;
}

async function main() {
  const args = process.argv.slice(2);
  const subcommand = args[0];

  if (!subcommand || subcommand === "--help" || subcommand === "-h") {
    console.log(
      [
        "Usage:",
        "  pluto-evals verify [--diff <file>] [--staged] [--spec SPEC.md] [--cmd <command>] [--json]",
        "  pluto-evals bench [--suite <slug|all>] [--suites-dir <dir>] [--out <file>] [--live] [--provider anthropic|openai|gemini] [--json]",
        "  pluto-evals triggers [--cases evals/triggers/cases.json] [--json]",
      ].join("\n"),
    );
    process.exit(0);
  }

  if (subcommand === "verify") {
    process.exit(await handleVerify(args.slice(1)));
  }

  if (subcommand === "bench") {
    process.exit(await handleBench(args.slice(1)));
  }

  if (subcommand === "triggers") {
    process.exit(await handleTriggers(args.slice(1)));
  }

  console.error(`Unknown subcommand "${subcommand}". Expected "verify", "bench", or "triggers".`);
  process.exit(1);
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
