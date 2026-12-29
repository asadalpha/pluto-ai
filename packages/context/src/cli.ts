#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import {
  compileContextBundle,
  computeSyncDigest,
  lintContextInstructions,
  type ContextSkillSpec,
  type ContextTargetId,
} from "./core.js";

const SKIP_DIRS = new Set([
  "node_modules",
  ".git",
  ".next",
  ".cloudflare",
  ".vinext",
  "dist",
]);

function walkKnownPaths(rootDir: string): string[] {
  const out: string[] = [];
  function walk(dir: string) {
    if (out.length > 1500) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (SKIP_DIRS.has(entry.name)) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else {
        out.push(path.relative(rootDir, full).replace(/\\/g, "/"));
      }
    }
  }
  walk(rootDir);
  return out;
}

function discoverSkills(rootDir: string): ContextSkillSpec[] {
  const genFile = path.join(rootDir, "web", "src", "generated", "skills.json");
  if (!fs.existsSync(genFile)) return [];
  const parsed = JSON.parse(fs.readFileSync(genFile, "utf8")) as Array<{
    slug: string;
    category: string;
    title: string;
    description: string;
    rawContent?: string;
  }>;
  return parsed.map((s) => ({
    slug: s.slug,
    category: s.category,
    title: s.title,
    description: s.description,
    digest: computeSyncDigest(s.rawContent ?? `${s.slug}:${s.description}`),
  }));
}

function getFlag(args: string[], name: string): string | undefined {
  const idx = args.indexOf(name);
  if (idx === -1 || idx + 1 >= args.length) return undefined;
  return args[idx + 1];
}

function main() {
  const args = process.argv.slice(2);
  const sub = args[0] ?? "lint";
  const cwd = process.cwd();
  const jsonOutput = args.includes("--json");

  if (sub === "lint") {
    const fileArg = getFlag(args, "--file") ?? "AGENTS.md";
    const full = path.resolve(cwd, fileArg);
    if (!fs.existsSync(full)) {
      console.error(`File not found: ${full}`);
      process.exit(1);
    }
    const content = fs.readFileSync(full, "utf8");
    const known = walkKnownPaths(cwd);
    const issues = lintContextInstructions(content, known);
    if (jsonOutput) {
      console.log(JSON.stringify({ file: fileArg, issues }, null, 2));
    } else if (issues.length === 0) {
      console.log(`Context lint PASS: ${fileArg} has zero conflicts or bloat warnings.`);
    } else {
      console.log(`Context lint (${fileArg}): ${issues.length} issue(s)`);
      for (const issue of issues) {
        console.log(
          `- [${issue.severity.toUpperCase()}] ${issue.ruleId}${issue.line ? ` (line ${issue.line})` : ""}: ${issue.message}`,
        );
      }
    }
    process.exit(issues.some((i) => i.severity === "error") ? 1 : 0);
  }

  if (sub === "compile") {
    const targetsRaw = getFlag(args, "--targets");
    const targets = targetsRaw
      ? (targetsRaw.split(",").map((s) => s.trim()) as ContextTargetId[])
      : undefined;
    const skillsArg = getFlag(args, "--skills");
    const allSkills = discoverSkills(cwd);
    const selected = skillsArg
      ? allSkills.filter((s) => skillsArg.split(",").includes(s.slug))
      : allSkills.slice(0, 5);
    const instructionsFile = getFlag(args, "--file") ?? "AGENTS.md";
    const instructionsMarkdown = fs.existsSync(path.resolve(cwd, instructionsFile))
      ? fs.readFileSync(path.resolve(cwd, instructionsFile), "utf8")
      : "";

    const report = compileContextBundle({
      projectName: path.basename(cwd),
      instructionsMarkdown,
      selectedSkills: selected,
      knownPaths: walkKnownPaths(cwd),
      targets,
    });

    if (args.includes("--write")) {
      const outDir = path.resolve(cwd, getFlag(args, "--out") ?? ".");
      for (const f of report.compiledFiles) {
        const dest = path.join(outDir, f.path);
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.writeFileSync(dest, f.content, "utf8");
      }
      fs.writeFileSync(path.join(outDir, "pluto.lock.json"), report.lockfileJson, "utf8");
    }

    if (jsonOutput) {
      console.log(JSON.stringify(report, null, 2));
    } else {
      console.log(
        `Compiled ${report.compiledFiles.length} config target(s) · Grade ${report.grade} (${report.score}/100) · ~${report.estimatedTokens} tokens`,
      );
      for (const f of report.compiledFiles) {
        console.log(`- ${f.path} (~${f.tokens} tokens)`);
      }
    }
    process.exit(0);
  }

  console.log(
    "Usage:\n  pluto-context lint [--file AGENTS.md] [--json]\n  pluto-context compile [--targets agents,claude,cursor,copilot,gemini] [--skills nextjs,typescript] [--write] [--out .] [--json]",
  );
}

main();
