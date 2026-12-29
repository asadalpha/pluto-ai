#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import {
  auditFiles,
  auditGitHubRepo,
  auditLiveUrl,
  formatAuditMarkdown,
  parseGitHubRepoSlug,
  type AuditReport,
  type VirtualFile,
} from "./core.js";

const SKIP_DIRS = new Set([
  "node_modules",
  ".git",
  ".next",
  ".cloudflare",
  ".vinext",
  "dist",
  "build",
  "out",
  ".venv",
  "target",
]);

const SCAN_EXTENSIONS = new Set([
  ".ts",
  ".tsx",
  ".js",
  ".jsx",
  ".mjs",
  ".cjs",
  ".sql",
  ".py",
  ".json",
  ".md",
  ".mdc",
]);

const SPECIAL_FILENAMES = new Set([
  "_headers",
  ".cursorrules",
  ".mcp.json",
  "mcp.json",
]);

function walkWorkspace(rootDir: string, maxFiles = 300): VirtualFile[] {
  const files: VirtualFile[] = [];

  function walk(dir: string) {
    if (files.length >= maxFiles) return;
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      if (files.length >= maxFiles) return;
      if (SKIP_DIRS.has(entry.name)) continue;

      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
        continue;
      }

      const ext = path.extname(entry.name).toLowerCase();
      const isInteresting =
        SCAN_EXTENSIONS.has(ext) ||
        entry.name.startsWith(".env") ||
        SPECIAL_FILENAMES.has(entry.name);
      if (!isInteresting) continue;

      const stat = fs.statSync(full);
      if (stat.size > 200_000) continue;

      const rel = path.relative(rootDir, full).replace(/\\/g, "/");
      files.push({
        path: rel,
        content: fs.readFileSync(full, "utf8"),
      });
    }
  }

  walk(rootDir);
  return files;
}

function parseArgs(argv: string[]) {
  let target = ".";
  let url = "";
  let json = false;
  let strict = false;
  let probePaths = false;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--url" && argv[i + 1]) {
      url = argv[++i];
    } else if (arg === "--json") {
      json = true;
    } else if (arg === "--strict") {
      strict = true;
    } else if (arg === "--probe-paths") {
      probePaths = true;
    } else if (!arg.startsWith("--")) {
      target = arg;
    }
  }

  return { target, url, json, strict, probePaths };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  let report: AuditReport;

  if (args.url) {
    report = await auditLiveUrl(args.url, { checkExposedPaths: args.probePaths });
  } else if (/^https?:\/\//i.test(args.target) && !parseGitHubRepoSlug(args.target)) {
    report = await auditLiveUrl(args.target, { checkExposedPaths: args.probePaths });
  } else if (parseGitHubRepoSlug(args.target) && !fs.existsSync(path.resolve(args.target))) {
    report = await auditGitHubRepo(args.target);
  } else {
    const root = path.resolve(process.cwd(), args.target);
    if (!fs.existsSync(root)) {
      console.error(`Target not found: ${root}`);
      process.exit(1);
    }
    const files = walkWorkspace(root);
    report = auditFiles(files, args.target);
  }

  if (args.json) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log(formatAuditMarkdown(report));
  }

  if (args.strict && (report.counts.critical > 0 || report.counts.high > 0)) {
    process.exit(1);
  }
}

main().catch((err: unknown) => {
  console.error("pluto-audit failed:", err instanceof Error ? err.message : String(err));
  process.exit(1);
});
