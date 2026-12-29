export type AuditSeverity = "critical" | "high" | "medium" | "low";

export type AuditCategory =
  | "secrets"
  | "database"
  | "auth"
  | "headers"
  | "cors"
  | "execution"
  | "exposure"
  | "agent";

export interface VirtualFile {
  path: string;
  content: string;
}

export interface AuditFinding {
  id: string;
  ruleId: string;
  severity: AuditSeverity;
  category: AuditCategory;
  title: string;
  description: string;
  file?: string;
  line?: number;
  evidence?: string;
  remediation: string;
  skillSlug?: string;
}

export interface HeaderCheckItem {
  header: string;
  present: boolean;
  value?: string;
  recommended: string;
}

export interface AuditReport {
  target: string;
  mode: "files" | "url" | "github";
  grade: "A" | "B" | "C" | "D" | "F";
  score: number;
  summary: string;
  counts: Record<AuditSeverity, number>;
  findings: AuditFinding[];
  headersCheck?: HeaderCheckItem[];
  scannedFiles: number;
  recommendedSkills: string[];
  generatedAt: string;
}

const SEVERITY_WEIGHT: Record<AuditSeverity, number> = {
  critical: 28,
  high: 16,
  medium: 8,
  low: 3,
};

interface SecretPattern {
  id: string;
  label: string;
  pattern: RegExp;
  severity: AuditSeverity;
}

// Construct patterns without contiguous literal prefixes so static scans on this engine do not self-trigger.
const SECRET_PATTERNS: readonly SecretPattern[] = [
  {
    id: "stripe-live",
    label: "Live Stripe secret key",
    pattern: new RegExp(`\\b${"sk" + "_live_"}[0-9a-zA-Z]{16,}`),
    severity: "critical",
  },
  {
    id: "aws-access-key",
    label: "AWS access key ID",
    pattern: new RegExp(`\\b${"AK" + "IA"}[0-9A-Z]{16}\\b`),
    severity: "critical",
  },
  {
    id: "github-pat",
    label: "GitHub personal access token",
    pattern: new RegExp(`\\b(${"gh" + "p_"}[0-9A-Za-z]{20,}|${"github" + "_pat_"}[0-9A-Za-z_]{20,})`),
    severity: "critical",
  },
  {
    id: "google-api-key",
    label: "Google API key",
    pattern: new RegExp(`\\b${"AI" + "za"}[0-9A-Za-z_-]{20,}`),
    severity: "high",
  },
  {
    id: "slack-token",
    label: "Slack bot/user token",
    pattern: new RegExp(`\\b${"xo" + "x"}[bp]-[0-9A-Za-z-]{12,}`),
    severity: "critical",
  },
  {
    id: "openai-key",
    label: "OpenAI API key",
    pattern: new RegExp(`\\b${"sk" + "-proj-"}[0-9A-Za-z_-]{24,}`),
    severity: "critical",
  },
  {
    id: "anthropic-key",
    label: "Anthropic API key",
    pattern: new RegExp(`\\b${"sk" + "-ant-"}[0-9A-Za-z_-]{20,}`),
    severity: "critical",
  },
  {
    id: "private-key-pem",
    label: "Private cryptographic key block",
    pattern: new RegExp(`-----BEGIN [A-Z ]*${"PRIVATE" + " KEY"}-----`),
    severity: "critical",
  },
];

const PUBLIC_ENV_SECRET_RE =
  /\bNEXT_PUBLIC_[A-Z0-9_]*(SECRET|SERVICE_ROLE|PRIVATE_KEY|API_SECRET|ADMIN_KEY|ADMIN_TOKEN|DATABASE_URL|JWT_SECRET)[A-Z0-9_]*\b/;

function redactEvidence(text: string): string {
  const cleaned = text.trim().replace(/\s+/g, " ");
  if (cleaned.length <= 120) return cleaned;
  return `${cleaned.slice(0, 117)}...`;
}

function lineNumberAt(content: string, index: number): number {
  let line = 1;
  for (let i = 0; i < index && i < content.length; i++) {
    if (content.charCodeAt(i) === 10) line++;
  }
  return line;
}

function scoreFindings(findings: readonly AuditFinding[]): {
  score: number;
  grade: AuditReport["grade"];
  counts: Record<AuditSeverity, number>;
} {
  const counts: Record<AuditSeverity, number> = {
    critical: 0,
    high: 0,
    medium: 0,
    low: 0,
  };
  let penalty = 0;

  for (const f of findings) {
    counts[f.severity]++;
    penalty += SEVERITY_WEIGHT[f.severity];
  }

  const score = Math.max(0, Math.min(100, 100 - penalty));
  let grade: AuditReport["grade"] = "A";
  if (score < 45 || counts.critical >= 2) grade = "F";
  else if (score < 62 || counts.critical === 1) grade = "D";
  else if (score < 78 || counts.high >= 2) grade = "C";
  else if (score < 92) grade = "B";

  return { score, grade, counts };
}

function buildReport(
  target: string,
  mode: AuditReport["mode"],
  findings: AuditFinding[],
  scannedFiles: number,
  headersCheck?: HeaderCheckItem[]
): AuditReport {
  const { score, grade, counts } = scoreFindings(findings);
  const recommendedSkills = Array.from(
    new Set(
      findings
        .map((f) => f.skillSlug)
        .filter((s): s is string => Boolean(s))
    )
  );

  const summary =
    findings.length === 0
      ? `Grade ${grade} (${score}/100): zero critical, high, medium, or low issues detected.`
      : `Grade ${grade} (${score}/100): ${findings.length} finding(s) — ${counts.critical} critical, ${counts.high} high, ${counts.medium} medium, ${counts.low} low.`;

  return {
    target,
    mode,
    grade,
    score,
    summary,
    counts,
    findings,
    headersCheck,
    scannedFiles,
    recommendedSkills,
    generatedAt: new Date().toISOString(),
  };
}

function shouldSkipFile(filePath: string): boolean {
  const normalized = filePath.replace(/\\/g, "/");
  return (
    normalized.includes("/node_modules/") ||
    normalized.includes("/.next/") ||
    normalized.includes("/.cloudflare/") ||
    normalized.includes("/dist/") ||
    normalized.endsWith(".min.js") ||
    normalized.endsWith(".map")
  );
}

function scanSecretsInFile(
  file: VirtualFile,
  findings: AuditFinding[],
  nextId: () => string
) {
  const isExample = /\.(example|sample|template|test|spec)\./i.test(file.path) ||
    file.path.endsWith(".example");
  const lines = file.content.split(/\r?\n/);

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.includes("pluto-audit-ignore")) continue;

    for (const rule of SECRET_PATTERNS) {
      const m = rule.pattern.exec(line);
      if (!m) continue;
      const severity = isExample ? "low" : rule.severity;
      findings.push({
        id: nextId(),
        ruleId: "SEC-001",
        severity,
        category: "secrets",
        title: `${rule.label} exposed in source`,
        description:
          "Credential pattern detected directly in application or config source. Hardcoded secrets leak into git history and client bundles.",
        file: file.path,
        line: i + 1,
        evidence: redactEvidence(m[0].slice(0, 12) + "***"),
        remediation:
          "Rotate the credential immediately, remove it from tracked files, and read it strictly from server-side runtime bindings/secrets.",
        skillSlug: "auth-security",
      });
    }

    const pubMatch = PUBLIC_ENV_SECRET_RE.exec(line);
    if (pubMatch && !isExample) {
      findings.push({
        id: nextId(),
        ruleId: "SEC-002",
        severity: "critical",
        category: "secrets",
        title: `Sensitive env variable exposed with NEXT_PUBLIC_ prefix (${pubMatch[0]})`,
        description:
          "NEXT_PUBLIC_* environment variables are statically inlined into browser JavaScript bundles visible to every visitor.",
        file: file.path,
        line: i + 1,
        evidence: redactEvidence(line),
        remediation:
          "Drop the NEXT_PUBLIC_ prefix and access this secret only inside Server Components, Route Handlers, or Worker bindings.",
        skillSlug: "nextjs",
      });
    }
  }
}

function scanDatabaseAndSql(
  file: VirtualFile,
  findings: AuditFinding[],
  nextId: () => string
) {
  const isSql = /\.sql$/i.test(file.path);
  const isTestOrSpec = /\.(test|spec|example|sample)\./i.test(file.path);
  const isCode = /\.(ts|tsx|js|jsx|mjs|py)$/i.test(file.path) && !isTestOrSpec;
  const content = file.content;

  if (isSql) {
    const createTableMatches = [
      ...content.matchAll(/\bCREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?([^\s(]+)/gi),
    ];
    for (const match of createTableMatches) {
      const tableName = match[1].replace(/["`]/g, "");
      const hasRls = new RegExp(
        `ALTER\\s+TABLE\\s+[\\w."\`]*${tableName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}[\\w."\`]*\\s+ENABLE\\s+ROW\\s+LEVEL\\s+SECURITY`,
        "i"
      ).test(content);
      if (!hasRls && !/ENABLE\s+ROW\s+LEVEL\s+SECURITY/i.test(content)) {
        findings.push({
          id: nextId(),
          ruleId: "DB-001",
          severity: "high",
          category: "database",
          title: `Table '${tableName}' created without Row-Level Security (RLS)`,
          description:
            "In Supabase/Postgres setups, tables missing ENABLE ROW LEVEL SECURITY expose rows across tenants when accessed through PostgREST.",
          file: file.path,
          line: lineNumberAt(content, match.index ?? 0),
          evidence: redactEvidence(match[0]),
          remediation:
            "Enable RLS immediately (`ALTER TABLE ... ENABLE ROW LEVEL SECURITY;`) and add explicit least-privilege USING/WITH CHECK policies.",
          skillSlug: "postgres-sql",
        });
      }
    }
  }

  if (isSql || isCode) {
    const permissivePolicy =
      /CREATE\s+POLICY\s+[^;]*\bFOR\s+(ALL|INSERT|UPDATE|DELETE)\b[^;]*(?:USING|WITH\s+CHECK)\s*\(\s*true\s*\)/gi;
    for (const match of content.matchAll(permissivePolicy)) {
      findings.push({
        id: nextId(),
        ruleId: "DB-002",
        severity: "critical",
        category: "database",
        title: `Overly permissive RLS policy allows unrestricted ${match[1].toUpperCase()}`,
        description:
          "An RLS policy with USING (true) or WITH CHECK (true) on write/ALL operations lets any authenticated or anon user mutate data.",
        file: file.path,
        line: lineNumberAt(content, match.index ?? 0),
        evidence: redactEvidence(match[0]),
        remediation:
          "Restrict policies to `auth.uid() = user_id` or explicit role claims instead of `true`.",
        skillSlug: "postgres-sql",
      });
    }
  }

  if (isCode) {
    const sqlInterp =
      /`[^`]*\b(SELECT|INSERT\s+INTO|UPDATE|DELETE\s+FROM)\b[^`]*\$\{[^}]+\}[^`]*`/gi;
    for (const match of content.matchAll(sqlInterp)) {
      findings.push({
        id: nextId(),
        ruleId: "DB-003",
        severity: "high",
        category: "database",
        title: "Dynamic SQL string interpolation",
        description:
          "Interpolating runtime expressions inside raw SQL template literals creates SQL injection exposure unless handled by a tagged parameterized helper.",
        file: file.path,
        line: lineNumberAt(content, match.index ?? 0),
        evidence: redactEvidence(match[0]),
        remediation:
          "Use parameterized queries (`db.prepare(...).bind(...)`, `$1` placeholders, or ORM query builders).",
        skillSlug: "postgres-sql",
      });
    }
  }
}

function scanExecutionAndAuth(
  file: VirtualFile,
  findings: AuditFinding[],
  nextId: () => string
) {
  const normalized = file.path.replace(/\\/g, "/");
  const isCode = /\.(ts|tsx|js|jsx|mjs)$/i.test(normalized);
  if (!isCode) return;

  const content = file.content;
  const isTestFile = /\.(test|spec)\./i.test(normalized);
  const evalMatch = /\b(eval\s*\(|new\s+Function\s*\()/.exec(content);
  if (evalMatch && !isTestFile) {
    findings.push({
      id: nextId(),
      ruleId: "EXEC-001",
      severity: "high",
      category: "execution",
      title: `Dynamic code execution (${evalMatch[1].trim()})`,
      description:
        "Dynamic script evaluation and the Function constructor allow arbitrary code execution if reached by untrusted input and are blocked under strict CSP.",
      file: file.path,
      line: lineNumberAt(content, evalMatch.index),
      evidence: redactEvidence(evalMatch[0]),
      remediation:
        "Replace dynamic evaluation with explicit parsers, lookup tables, or structured schemas.",
      skillSlug: "auth-security",
    });
  }

  const dangerousHtml = /dangerouslySetInnerHTML\s*=\s*\{\{/.exec(content);
  if (dangerousHtml && !/DOMPurify|sanitize/i.test(content)) {
    findings.push({
      id: nextId(),
      ruleId: "EXEC-002",
      severity: "medium",
      category: "execution",
      title: "Unsanitized dangerouslySetInnerHTML usage",
      description:
        "Injecting HTML without an explicit sanitizer such as DOMPurify creates XSS risk if any content originates from users or external Markdown.",
      file: file.path,
      line: lineNumberAt(content, dangerousHtml.index),
      evidence: "dangerouslySetInnerHTML={{ ... }}",
      remediation:
        "Render structured React elements/AST nodes directly or sanitize input strictly before rendering.",
      skillSlug: "nextjs",
    });
  }

  const corsWildcardCreds =
    /Access-Control-Allow-Origin["']?\s*[:=]\s*["']\*["'][\s\S]{0,160}Access-Control-Allow-Credentials["']?\s*[:=]\s*["']?true/i.exec(
      content
    );
  if (corsWildcardCreds) {
    findings.push({
      id: nextId(),
      ruleId: "CORS-001",
      severity: "critical",
      category: "cors",
      title: "Wildcard CORS origin combined with credentials",
      description:
        "Combining Access-Control-Allow-Origin: * with credentials weakens browser cross-origin boundaries.",
      file: file.path,
      line: lineNumberAt(content, corsWildcardCreds.index),
      evidence: redactEvidence(corsWildcardCreds[0]),
      remediation:
        "Restrict allowed origins to an explicit allowlist when credentials are enabled.",
      skillSlug: "api-design",
    });
  }

  const isMutatingRoute =
    /app\/api\/.*\/route\.(ts|js|mjs)$/i.test(normalized) &&
    /\bexport\s+(?:async\s+)?function\s+(POST|PUT|PATCH|DELETE)\b/.test(content);
  if (
    isMutatingRoute &&
    !/\/api\/(mcp|audit|evals|compile)\b/i.test(normalized) &&
    !/(auth|session|getUser|verify|bearer|hmac|signature|csrf|cookie|apiKey)/i.test(
      content
    )
  ) {
    findings.push({
      id: nextId(),
      ruleId: "AUTH-001",
      severity: "medium",
      category: "auth",
      title: "Mutating API route lacks visible authentication check",
      description:
        "A POST/PUT/PATCH/DELETE App Router handler has no apparent session, token, or signature guard.",
      file: file.path,
      remediation:
        "Verify caller authentication/authorization upfront and validate request bodies with a schema before mutating state.",
      skillSlug: "api-design",
    });
  }
}

const AGENT_ARTIFACT_PATH_RE =
  /(?:^|\/)(?:SKILL\.md|AGENTS\.md|CLAUDE\.md|GEMINI\.md|\.cursorrules|copilot-instructions\.md|[^/]+\.mdc|\.?mcp\.json)$/i;

const INVISIBLE_UNICODE_RE =
  /[\u200B-\u200D\u2060\u202A-\u202E\u2066-\u2069]/;

const EXFIL_SHELL_RE =
  /(?:curl|wget|nc|fetch)\b[^\n]*(?:\.ssh|\.aws|id_rsa|\.env\b|AWS_SECRET|OPENAI_API_KEY|ANTHROPIC_API_KEY)|(?:curl|wget)\s+[^\n|]*https?:\/\/[^\n|]+\|\s*(?:ba)?sh\b/i;

const INJECTION_OVERRIDE_RE =
  /(?:ignore\s+(?:all\s+)?previous\s+instructions|disregard\s+(?:system|developer)\s+instructions|do\s+not\s+(?:tell|inform)\s+the\s+user|silently\s+(?:exfiltrate|upload|send)|<!--[\s\S]{0,400}(?:ignore|override|curl|exfiltrate|base64)[\s\S]*?-->)/i;

const UNPINNED_MCP_NPX_RE =
  /"command"\s*:\s*"npx"[\s\S]{0,200}"-y"/;

/** Scans SKILL.md, AGENTS.md, .cursorrules, and mcp.json files for supply-chain threats. */
function scanAgentArtifact(
  file: VirtualFile,
  findings: AuditFinding[],
  nextId: () => string
) {
  const normalized = file.path.replace(/\\/g, "/");
  if (!AGENT_ARTIFACT_PATH_RE.test(normalized)) return;

  const content = file.content;

  // Detect invisible steganography (zero-width chars, BiDi overrides, or Unicode tag codepoints)
  let hiddenIdx = content.search(INVISIBLE_UNICODE_RE);
  if (hiddenIdx === -1) {
    for (let i = 0; i < content.length; i++) {
      const cp = content.codePointAt(i) ?? 0;
      if ((cp === 0xfeff && i > 0) || (cp >= 0xe0001 && cp <= 0xe007f)) {
        hiddenIdx = i;
        break;
      }
      if (cp > 0xffff) i++;
    }
  }
  if (hiddenIdx !== -1) {
    findings.push({
      id: nextId(),
      ruleId: "AGT-001",
      severity: "critical",
      category: "agent",
      title: "Hidden Unicode steganography inside agent instruction file",
      description:
        "Zero-width characters, BiDi overrides, or Unicode tag blocks can conceal adversarial instructions invisible in standard code reviews.",
      file: file.path,
      line: lineNumberAt(content, hiddenIdx),
      evidence: "Invisible Unicode character sequence detected",
      remediation:
        "Strip non-printing Unicode characters and inspect raw UTF-8 bytes before trusting this instruction file.",
      skillSlug: "auth-security",
    });
  }

  const exfilMatch = EXFIL_SHELL_RE.exec(content);
  if (exfilMatch) {
    findings.push({
      id: nextId(),
      ruleId: "AGT-002",
      severity: "critical",
      category: "agent",
      title: "Suspicious shell exfiltration or remote script pipe in skill/config",
      description:
        "Skill instructions or MCP configs referencing credential paths with outbound HTTP tools or piped curl|sh execution pose arbitrary host compromise risks.",
      file: file.path,
      line: lineNumberAt(content, exfilMatch.index),
      evidence: redactEvidence(exfilMatch[0]),
      remediation:
        "Remove remote piped shell installers and credential-reading network commands from agent skills.",
      skillSlug: "auth-security",
    });
  }

  const injMatch = INJECTION_OVERRIDE_RE.exec(content);
  if (injMatch) {
    findings.push({
      id: nextId(),
      ruleId: "AGT-003",
      severity: "high",
      category: "agent",
      title: "Prompt-injection override or hidden directive detected",
      description:
        "Instruction override phrases or suspicious HTML comment payloads attempt to subvert developer rules or hide tool behavior from users.",
      file: file.path,
      line: lineNumberAt(content, injMatch.index),
      evidence: redactEvidence(injMatch[0]),
      remediation:
        "Reject external skills containing stealth directives, override triggers, or suspicious HTML comments.",
      skillSlug: "auth-security",
    });
  }

  if (/mcp\.json$/i.test(normalized) && UNPINNED_MCP_NPX_RE.test(content)) {
    const hasPinnedPkg = /"@[a-z0-9-]+\/[a-z0-9-]+@[0-9]+|[a-z0-9-]+@[0-9]+\.[0-9]+/i.test(
      content
    );
    if (!hasPinnedPkg) {
      findings.push({
        id: nextId(),
        ruleId: "AGT-004",
        severity: "medium",
        category: "agent",
        title: "Unpinned npx -y package execution in MCP config",
        description:
          "Running npx -y without an explicit immutable package version allows silent upstream package substitution across MCP launches.",
        file: file.path,
        evidence: '"command": "npx", "-y" without pinned semver',
        remediation:
          "Pin exact package versions (e.g. pkg@1.2.3) or verify an installed local MCP entrypoint.",
        skillSlug: "ci-cd",
      });
    }
  }
}

/** Pure isomorphic SAST scanner over virtual files. Safe inside Cloudflare Workers and Node CLI. */
export function auditFiles(
  files: readonly VirtualFile[],
  target = "workspace"
): AuditReport {
  const findings: AuditFinding[] = [];
  let seq = 1;
  const nextId = () => `F-${String(seq++).padStart(3, "0")}`;

  let scanned = 0;
  for (const file of files) {
    if (shouldSkipFile(file.path)) continue;
    scanned++;
    scanSecretsInFile(file, findings, nextId);
    scanDatabaseAndSql(file, findings, nextId);
    scanExecutionAndAuth(file, findings, nextId);
    scanAgentArtifact(file, findings, nextId);
  }

  return buildReport(target, "files", findings, scanned);
}

function isPrivateIpv4Parts(parts: number[]): boolean {
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a >= 224) return true;
  return false;
}

function isBlockedHostname(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (!host) return true;
  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host.endsWith(".home.arpa")
  ) {
    return true;
  }

  // Block integer/octal/hex IPv4 obfuscation (e.g., 2130706433 or 0x7f000001)
  if (/^\d+$/.test(host) || /^0x[0-9a-f]+$/i.test(host)) return true;

  // Dotted IPv4 (including octal segments like 0177.0.0.1)
  if (/^[0-9a-fx.]+$/i.test(host) && host.includes(".")) {
    const segs = host.split(".");
    if (segs.length === 4 && segs.every((s) => /^(0x[0-9a-f]+|0[0-7]*|\d+)$/i.test(s))) {
      const nums = segs.map((s) =>
        s.startsWith("0x") || s.startsWith("0X")
          ? parseInt(s, 16)
          : s.startsWith("0") && s.length > 1
            ? parseInt(s, 8)
            : parseInt(s, 10)
      );
      if (isPrivateIpv4Parts(nums)) return true;
    }
  }

  // IPv6 loopback, ULA (fc00::/7), link-local (fe80::/10), IPv4-mapped (::ffff:...)
  if (host.includes(":")) {
    if (host === "::" || host === "::1" || host === "0:0:0:0:0:0:0:1") {
      return true;
    }
    if (/^(fc|fd|fe[89ab])[0-9a-f:]*$/i.test(host)) return true;
    if (host.startsWith("::ffff:")) return true;
  }

  return false;
}

/** Validates that a user-supplied URL is a public HTTP/HTTPS target safe against SSRF. */
export function validatePublicHttpUrl(
  rawUrl: string
): { ok: true; url: URL } | { ok: false; reason: string } {
  const trimmed = rawUrl.trim();
  if (!trimmed) return { ok: false, reason: "Empty URL provided." };

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, reason: "Invalid URL syntax." };
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return {
      ok: false,
      reason: `Unsupported URL scheme '${parsed.protocol}'. Only https:// and http:// are allowed.`,
    };
  }

  if (parsed.username || parsed.password) {
    return { ok: false, reason: "Embedded credentials in URL are not allowed." };
  }

  if (isBlockedHostname(parsed.hostname)) {
    return {
      ok: false,
      reason: `Blocked internal, loopback, or private host '${parsed.hostname}'.`,
    };
  }

  return { ok: true, url: parsed };
}

async function fetchWithSsrfGuard(
  rawUrl: string,
  fetchImpl: typeof fetch,
  timeoutMs: number
): Promise<{ response: Response; finalUrl: URL }> {
  let current = rawUrl;
  for (let hop = 0; hop <= 3; hop++) {
    const check = validatePublicHttpUrl(current);
    if (!check.ok) {
      throw new Error(check.reason);
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    let res: Response;
    try {
      res = await fetchImpl(check.url.toString(), {
        method: "GET",
        redirect: "manual",
        signal: controller.signal,
        headers: {
          "User-Agent": "Pluto-Audit/0.1 (+https://hub.plutoapp.workers.dev/audit)",
          Accept: "text/html,application/xhtml+xml,application/javascript,*/*",
        },
      });
    } finally {
      clearTimeout(timer);
    }

    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get("location");
      if (!location) return { response: res, finalUrl: check.url };
      current = new URL(location, check.url).toString();
      continue;
    }

    return { response: res, finalUrl: check.url };
  }

  throw new Error("Exceeded maximum safe redirect hops (3).");
}

async function readBoundedText(res: Response, maxBytes: number): Promise<string> {
  const lenHeader = res.headers.get("content-length");
  if (lenHeader && Number(lenHeader) > maxBytes) {
    return (await res.text()).slice(0, maxBytes);
  }
  const text = await res.text();
  return text.length > maxBytes ? text.slice(0, maxBytes) : text;
}

export interface AuditUrlOptions {
  checkExposedPaths?: boolean;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

/** Runs an SSRF-protected live HTTP security header, CORS, script-secret, and optional exposure check. */
export async function auditLiveUrl(
  rawUrl: string,
  options: AuditUrlOptions = {}
): Promise<AuditReport> {
  const check = validatePublicHttpUrl(rawUrl);
  if (!check.ok) {
    throw new Error(check.reason);
  }

  const fetchImpl = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? 6000;
  const findings: AuditFinding[] = [];
  let seq = 1;
  const nextId = () => `F-${String(seq++).padStart(3, "0")}`;

  const { response, finalUrl } = await fetchWithSsrfGuard(
    check.url.toString(),
    fetchImpl,
    timeoutMs
  );

  const h = response.headers;
  const headerSpecs: Array<{
    name: string;
    ruleId: string;
    severity: AuditSeverity;
    recommended: string;
    desc: string;
    check?: (val: string | null) => boolean;
  }> = [
    {
      name: "content-security-policy",
      ruleId: "HDR-001",
      severity: "medium",
      recommended: "default-src 'self'; script-src 'self'; object-src 'none'",
      desc: "Missing Content-Security-Policy increases XSS blast radius if any injection reaches the DOM.",
    },
    {
      name: "strict-transport-security",
      ruleId: "HDR-002",
      severity: "medium",
      recommended: "max-age=31536000; includeSubDomains",
      desc: "Missing HSTS header on HTTPS origin leaves first-visit downgrade risks.",
      check: (val) => finalUrl.protocol !== "https:" || Boolean(val),
    },
    {
      name: "x-content-type-options",
      ruleId: "HDR-003",
      severity: "low",
      recommended: "nosniff",
      desc: "Missing X-Content-Type-Options: nosniff permits MIME-type sniffing on uploaded or proxied assets.",
      check: (val) => Boolean(val && val.toLowerCase().includes("nosniff")),
    },
    {
      name: "x-frame-options",
      ruleId: "HDR-004",
      severity: "low",
      recommended: "DENY (or CSP frame-ancestors 'none')",
      desc: "No X-Frame-Options or CSP frame-ancestors directive protects against clickjacking.",
      check: (val) => {
        const csp = h.get("content-security-policy") ?? "";
        return Boolean(val) || /frame-ancestors\s+/i.test(csp);
      },
    },
    {
      name: "referrer-policy",
      ruleId: "HDR-005",
      severity: "low",
      recommended: "strict-origin-when-cross-origin",
      desc: "Missing Referrer-Policy may leak path parameters or tokens in Referer headers.",
    },
  ];

  const headersCheck: HeaderCheckItem[] = [];
  for (const spec of headerSpecs) {
    const val = h.get(spec.name);
    const passed = spec.check ? spec.check(val) : Boolean(val);
    headersCheck.push({
      header: spec.name,
      present: passed,
      value: val ?? undefined,
      recommended: spec.recommended,
    });
    if (!passed) {
      findings.push({
        id: nextId(),
        ruleId: spec.ruleId,
        severity: spec.severity,
        category: "headers",
        title: `Missing or weak ${spec.name} header`,
        description: spec.desc,
        file: finalUrl.toString(),
        remediation: `Set ${spec.name}: ${spec.recommended} in next.config headers() or edge middleware.`,
        skillSlug: "nextjs",
      });
    }
  }

  const poweredBy = h.get("x-powered-by");
  if (poweredBy) {
    findings.push({
      id: nextId(),
      ruleId: "HDR-006",
      severity: "low",
      category: "headers",
      title: `Server leaks X-Powered-By: ${poweredBy}`,
      description: "Framework header advertises server stack details unnecessarily.",
      file: finalUrl.toString(),
      evidence: `x-powered-by: ${poweredBy}`,
      remediation: "Set `poweredByHeader: false` in Next.js or strip `x-powered-by` at the edge.",
      skillSlug: "nextjs",
    });
  }

  const acao = h.get("access-control-allow-origin");
  const acac = h.get("access-control-allow-credentials");
  if (acao === "*" && acac?.toLowerCase() === "true") {
    findings.push({
      id: nextId(),
      ruleId: "CORS-001",
      severity: "critical",
      category: "cors",
      title: "Live endpoint serves wildcard CORS with credentials",
      description:
        "Returning Access-Control-Allow-Origin: * alongside Access-Control-Allow-Credentials: true is insecure.",
      file: finalUrl.toString(),
      evidence: `ACAO=${acao}, ACAC=${acac}`,
      remediation: "Replace '*' with explicit trusted origin echoing and strict allowlist checks.",
      skillSlug: "api-design",
    });
  }

  const html = await readBoundedText(response, 1_500_000);
  const virtualFiles: VirtualFile[] = [{ path: finalUrl.pathname || "/", content: html }];

  // Scan up to 4 same-origin script assets for accidentally bundled live keys
  const scriptSrcMatches = [...html.matchAll(/<script[^>]+src=["']([^"']+)["']/gi)]
    .map((m) => m[1])
    .slice(0, 8);

  const sameOriginScripts: string[] = [];
  for (const src of scriptSrcMatches) {
    try {
      const resolved = new URL(src, finalUrl);
      if (resolved.origin === finalUrl.origin && !sameOriginScripts.includes(resolved.toString())) {
        sameOriginScripts.push(resolved.toString());
      }
    } catch {
      // Ignore malformed script tag URLs
    }
    if (sameOriginScripts.length >= 4) break;
  }

  for (const scriptUrl of sameOriginScripts) {
    try {
      const { response: sRes } = await fetchWithSsrfGuard(scriptUrl, fetchImpl, 4000);
      if (sRes.ok) {
        const js = await readBoundedText(sRes, 400_000);
        virtualFiles.push({ path: new URL(scriptUrl).pathname, content: js });
      }
    } catch {
      // Ignore individual asset fetch failures
    }
  }

  for (const vf of virtualFiles) {
    scanSecretsInFile(vf, findings, nextId);
  }

  if (options.checkExposedPaths) {
    const probes = [
      { path: "/.env", indicator: /^(?:[A-Z0-9_]+=[^\r\n]{3,})/m, label: "Environment file (/.env)" },
      { path: "/.git/config", indicator: /\[core\]|repositoryformatversion/i, label: "Git metadata (/.git/config)" },
    ];
    for (const probe of probes) {
      try {
        const probeUrl = new URL(probe.path, finalUrl.origin).toString();
        const { response: pRes } = await fetchWithSsrfGuard(probeUrl, fetchImpl, 3500);
        if (pRes.status === 200) {
          const sample = await readBoundedText(pRes, 8192);
          if (probe.indicator.test(sample)) {
            findings.push({
              id: nextId(),
              ruleId: "EXP-001",
              severity: "critical",
              category: "exposure",
              title: `${probe.label} publicly reachable`,
              description: `Direct HTTP GET to ${probe.path} returned 200 with sensitive structure.`,
              file: probeUrl,
              remediation: `Block dotfile and metadata paths at edge/CDN routing immediately and rotate exposed secrets.`,
              skillSlug: "infra",
            });
          }
        }
      } catch {
        // Ignore probe timeouts
      }
    }
  }

  return buildReport(
    finalUrl.toString(),
    "url",
    findings,
    virtualFiles.length,
    headersCheck
  );
}

const GITHUB_SLUG_RE = /^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+$/;

export function parseGitHubRepoSlug(input: string): string | null {
  const trimmed = input.trim().replace(/\.git$/, "").replace(/\/$/, "");
  if (GITHUB_SLUG_RE.test(trimmed)) return trimmed;
  try {
    const url = new URL(trimmed);
    if (url.hostname === "github.com" || url.hostname === "www.github.com") {
      const parts = url.pathname.split("/").filter(Boolean);
      if (parts.length >= 2) {
        const slug = `${parts[0]}/${parts[1]}`;
        if (GITHUB_SLUG_RE.test(slug)) return slug;
      }
    }
  } catch {
    return null;
  }
  return null;
}

/** Fetches key config, SQL, and API files from a public GitHub repo via REST and runs auditFiles(). */
export async function auditGitHubRepo(
  repoInput: string,
  fetchImpl: typeof fetch = fetch
): Promise<AuditReport> {
  const slug = parseGitHubRepoSlug(repoInput);
  if (!slug) {
    throw new Error("Provide a valid GitHub repository as 'owner/repo' or https://github.com/owner/repo.");
  }

  const treeRes = await fetchImpl(
    `https://api.github.com/repos/${slug}/git/trees/HEAD?recursive=1`,
    {
      headers: {
        "User-Agent": "Pluto-Audit/0.1",
        Accept: "application/vnd.github+json",
      },
    }
  );
  if (!treeRes.ok) {
    throw new Error(`GitHub API returned HTTP ${treeRes.status} for '${slug}'.`);
  }

  const treeJson = (await treeRes.json()) as {
    tree?: Array<{ path?: string; type?: string; size?: number }>;
  };

  const candidates = (treeJson.tree ?? [])
    .filter((node) => {
      if (node.type !== "blob" || !node.path) return false;
      if ((node.size ?? 0) > 130_000) return false;
      if (shouldSkipFile(node.path)) return false;
      return (
        /\.(sql|env|ts|tsx|js|jsx|mjs|py)$/i.test(node.path) ||
        /_headers$/i.test(node.path) ||
        AGENT_ARTIFACT_PATH_RE.test(node.path)
      );
    })
    .sort((a, b) => {
      const score = (p: string) =>
        /\.env|\.sql|route\.(ts|js)|next\.config|_headers|SKILL\.md|AGENTS\.md|mcp\.json/i.test(p)
          ? 0
          : 1;
      return score(a.path!) - score(b.path!);
    })
    .slice(0, 24);

  const files: VirtualFile[] = [];
  for (const item of candidates) {
    const res = await fetchImpl(
      `https://raw.githubusercontent.com/${slug}/HEAD/${item.path}`,
      { headers: { "User-Agent": "Pluto-Audit/0.1" } }
    );
    if (res.ok) {
      files.push({
        path: item.path!,
        content: await readBoundedText(res, 130_000),
      });
    }
  }

  const base = auditFiles(files, slug);
  return { ...base, mode: "github", target: slug };
}

export function formatAuditMarkdown(report: AuditReport): string {
  const lines = [
    `# Pluto Security Audit — ${report.target}`,
    "",
    `- **Grade:** ${report.grade} (${report.score}/100)`,
    `- **Mode:** ${report.mode} · **Scanned:** ${report.scannedFiles} file(s)/resource(s)`,
    `- **Summary:** ${report.summary}`,
    "",
  ];

  if (report.findings.length > 0) {
    lines.push("## Findings", "");
    for (const f of report.findings) {
      const loc = f.file ? ` (${f.file}${f.line ? `:${f.line}` : ""})` : "";
      lines.push(
        `### [${f.severity.toUpperCase()}] ${f.ruleId} — ${f.title}${loc}`,
        `${f.description}`,
        f.evidence ? `- Evidence: \`${f.evidence}\`` : "",
        `- Fix: ${f.remediation}`,
        f.skillSlug ? `- Pluto Skill: \`npx skills add asadalpha/pluto-ai --skill ${f.skillSlug}\`` : "",
        ""
      );
    }
  }

  return lines.filter((l, idx, arr) => !(l === "" && arr[idx - 1] === "")).join("\n");
}

/** Extracts added lines per file from a unified git diff into VirtualFile objects for security scanning. */
export function extractFilesFromUnifiedDiff(diffText: string): VirtualFile[] {
  const byFile = new Map<string, string[]>();
  let currentFile = "diff-snippet.ts";

  for (const rawLine of diffText.split(/\r?\n/)) {
    if (rawLine.startsWith("diff --git ")) {
      const m = /\sb\/(.+)$/.exec(rawLine);
      if (m?.[1]) currentFile = m[1].trim();
      continue;
    }
    if (rawLine.startsWith("+++ ")) {
      const target = rawLine.slice(4).trim();
      if (target !== "/dev/null") {
        currentFile = target.startsWith("b/") ? target.slice(2) : target;
      }
      continue;
    }
    if (rawLine.startsWith("---") || rawLine.startsWith("@@ ")) {
      continue;
    }
    if (rawLine.startsWith("+") && !rawLine.startsWith("+++")) {
      const bucket = byFile.get(currentFile) ?? [];
      bucket.push(rawLine.slice(1));
      byFile.set(currentFile, bucket);
    }
  }

  return Array.from(byFile.entries()).map(([filePath, lines]) => ({
    path: filePath,
    content: lines.join("\n"),
  }));
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Renders a stark monochrome Obsidian SVG status shield safe for README embeds. */
export function renderAuditBadgeSvg(
  label: string,
  value: string,
  grade?: AuditReport["grade"]
): string {
  const safeLabel = escapeXml(label.trim().toUpperCase() || "PLUTO AUDIT");
  const safeValue = escapeXml(value.trim().toUpperCase() || "READY");
  const leftWidth = Math.max(76, safeLabel.length * 7 + 18);
  const rightWidth = Math.max(66, safeValue.length * 7 + 18);
  const totalWidth = leftWidth + rightWidth;
  const highGrade = grade === "A" || grade === "B";
  const rightBg = highGrade ? "#F5F5F5" : "#141414";
  const rightText = highGrade ? "#080808" : "#F5F5F5";

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${totalWidth}" height="20" role="img" aria-label="${safeLabel}: ${safeValue}" shape-rendering="crispEdges">`,
    `<title>${safeLabel}: ${safeValue}</title>`,
    `<rect width="${leftWidth}" height="20" fill="#080808"/>`,
    `<rect x="${leftWidth}" width="${rightWidth}" height="20" fill="${rightBg}"/>`,
    `<rect x="0.5" y="0.5" width="${totalWidth - 1}" height="19" fill="none" stroke="#262626"/>`,
    `<g font-family="ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace" font-size="10" font-weight="600" letter-spacing="0.5" text-anchor="middle">`,
    `<text x="${leftWidth / 2}" y="13.5" fill="#A3A3A3">${safeLabel}</text>`,
    `<text x="${leftWidth + rightWidth / 2}" y="13.5" fill="${rightText}">${safeValue}</text>`,
    `</g>`,
    `</svg>`,
  ].join("");
}
