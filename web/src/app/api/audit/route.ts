import { NextResponse } from "next/server";
import {
  auditFiles,
  auditGitHubRepo,
  auditLiveUrl,
  extractFilesFromUnifiedDiff,
  parseGitHubRepoSlug,
  validatePublicHttpUrl,
  type VirtualFile,
} from "@pluto/audit/core";

const MAX_TARGET_LEN = 500;
const MAX_TOTAL_BYTES = 250_000;
const MAX_FILES = 25;

interface AuditRequestBody {
  mode?: "url" | "repo" | "code";
  target?: string;
  filename?: string;
  content?: string;
  files?: Array<{ path?: string; content?: string }>;
}

export async function GET() {
  return NextResponse.json(
    {
      name: "pluto-security-audit",
      version: "2.0.0",
      modes: ["url", "repo", "code"],
      limits: {
        maxTargetLength: MAX_TARGET_LEN,
        maxCodeBytes: MAX_TOTAL_BYTES,
        maxFiles: MAX_FILES,
      },
    },
    { status: 200 }
  );
}

export async function POST(request: Request) {
  let body: AuditRequestBody;
  try {
    body = (await request.json()) as AuditRequestBody;
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON payload." },
      { status: 400 }
    );
  }

  const rawTarget = typeof body.target === "string" ? body.target.trim() : "";
  if (rawTarget.length > MAX_TARGET_LEN) {
    return NextResponse.json(
      { error: `Target exceeds ${MAX_TARGET_LEN} characters.` },
      { status: 400 }
    );
  }

  let mode = body.mode;
  if (!mode) {
    if (rawTarget && /^https?:\/\//i.test(rawTarget)) {
      mode = "url";
    } else if (rawTarget && parseGitHubRepoSlug(rawTarget)) {
      mode = "repo";
    } else if (
      typeof body.content === "string" ||
      Array.isArray(body.files)
    ) {
      mode = "code";
    }
  }

  if (!mode) {
    return NextResponse.json(
      { error: "Provide a live https:// URL, owner/repo slug, or code snippet." },
      { status: 400 }
    );
  }

  try {
    if (mode === "url") {
      if (!rawTarget) {
        return NextResponse.json(
          { error: "URL target is required for url mode." },
          { status: 400 }
        );
      }
      const urlCheck = validatePublicHttpUrl(rawTarget);
      if (!urlCheck.ok) {
        return NextResponse.json(
          { error: urlCheck.reason },
          { status: 400 }
        );
      }
      const report = await auditLiveUrl(rawTarget, { timeoutMs: 8000 });
      return NextResponse.json(report, { status: 200 });
    }

    if (mode === "repo") {
      if (!rawTarget) {
        return NextResponse.json(
          { error: "GitHub owner/repo or URL is required for repo mode." },
          { status: 400 }
        );
      }
      const report = await auditGitHubRepo(rawTarget);
      return NextResponse.json(report, { status: 200 });
    }

    const virtualFiles: VirtualFile[] = [];
    if (Array.isArray(body.files)) {
      for (const entry of body.files.slice(0, MAX_FILES)) {
        if (
          typeof entry?.path === "string" &&
          typeof entry?.content === "string" &&
          entry.content.trim().length > 0
        ) {
          virtualFiles.push({
            path: entry.path.trim() || "snippet.ts",
            content: entry.content,
          });
        }
      }
    } else if (typeof body.content === "string" && body.content.trim().length > 0) {
      const trimmed = body.content.trimStart();
      if (trimmed.startsWith("diff --git ") || trimmed.startsWith("--- ")) {
        virtualFiles.push(...extractFilesFromUnifiedDiff(body.content).slice(0, MAX_FILES));
      } else {
        virtualFiles.push({
          path:
            typeof body.filename === "string" && body.filename.trim()
              ? body.filename.trim()
              : "snippet.ts",
          content: body.content,
        });
      }
    }

    if (virtualFiles.length === 0) {
      return NextResponse.json(
        { error: "Provide non-empty source code or migration SQL to audit." },
        { status: 400 }
      );
    }

    const totalBytes = virtualFiles.reduce((acc, f) => acc + f.content.length, 0);
    if (totalBytes > MAX_TOTAL_BYTES) {
      return NextResponse.json(
        { error: `Code payload exceeds ${MAX_TOTAL_BYTES} characters.` },
        { status: 400 }
      );
    }

    const report = auditFiles(virtualFiles, "pasted-code");
    return NextResponse.json(report, { status: 200 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (/Blocked|Unsupported|Invalid URL|Embedded credentials|Exceeded maximum/i.test(msg)) {
      return NextResponse.json({ error: msg }, { status: 400 });
    }
    return NextResponse.json(
      { error: "Audit execution failed." },
      { status: 500 }
    );
  }
}
