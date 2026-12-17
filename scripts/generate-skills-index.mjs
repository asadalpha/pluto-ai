import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const CATEGORY_ORDER = [
  "languages",
  "frontend",
  "backend",
  "mobile",
  "infra",
  "systems",
];

function stripQuotes(value) {
  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  ) {
    return value.slice(1, -1);
  }
  return value;
}

function parseFrontmatter(raw) {
  const normalized = raw.replace(/\r\n/g, "\n");
  if (!normalized.startsWith("---\n")) {
    return {
      name: "",
      description: "",
      license: "MIT",
      metadata: {},
      body: normalized.trim(),
    };
  }

  const endIdx = normalized.indexOf("\n---\n", 4);
  if (endIdx === -1) {
    return {
      name: "",
      description: "",
      license: "MIT",
      metadata: {},
      body: normalized.trim(),
    };
  }

  const yamlBlock = normalized.slice(4, endIdx);
  const body = normalized.slice(endIdx + 5).trim();

  let name = "";
  let description = "";
  let license = "MIT";
  const metadata = {};
  let inMetadata = false;

  for (const line of yamlBlock.split("\n")) {
    if (!line.trim() || line.trim().startsWith("#")) continue;

    if (line.startsWith("  ") && inMetadata) {
      const colonIdx = line.indexOf(":");
      if (colonIdx === -1) continue;
      const k = line.slice(0, colonIdx).trim();
      const v = stripQuotes(line.slice(colonIdx + 1).trim());
      metadata[k] = v;
      continue;
    }

    inMetadata = false;
    const colonIdx = line.indexOf(":");
    if (colonIdx === -1) continue;
    const key = line.slice(0, colonIdx).trim();
    const val = line.slice(colonIdx + 1).trim();

    if (key === "metadata" && val === "") {
      inMetadata = true;
    } else if (key === "name") {
      name = stripQuotes(val);
    } else if (key === "description") {
      description = stripQuotes(val);
    } else if (key === "license") {
      license = stripQuotes(val);
    }
  }

  return { name, description, license, metadata, body };
}

function extractTitle(body, fallbackSlug) {
  for (const line of body.split("\n")) {
    const trimmed = line.trim();
    if (trimmed.startsWith("# ")) {
      return trimmed.slice(2).trim();
    }
  }
  return fallbackSlug
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function extractSummary(body, fallbackDescription) {
  const lines = body.split("\n");
  let pastH1 = false;
  const para = [];
  for (const line of lines) {
    const trimmed = line.trim();
    if (!pastH1) {
      if (trimmed.startsWith("# ")) pastH1 = true;
      continue;
    }
    if (!trimmed) {
      if (para.length > 0) break;
      continue;
    }
    if (trimmed.startsWith("#") || trimmed.startsWith("```") || trimmed.startsWith("- ")) {
      break;
    }
    para.push(trimmed);
  }
  return para.join(" ") || fallbackDescription;
}

export function generateSkillsIndex() {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const rootDir = path.resolve(here, "..");
  const skillsDir = path.join(rootDir, "skills");
  const outFile = path.join(rootDir, "web", "src", "generated", "skills.json");

  if (!fs.existsSync(skillsDir)) {
    throw new Error(`skills directory not found at ${skillsDir}`);
  }

  const orderMap = new Map(CATEGORY_ORDER.map((c, idx) => [c, idx]));
  const categories = fs
    .readdirSync(skillsDir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !d.name.startsWith("."))
    .map((d) => d.name)
    .sort((a, b) => {
      const oa = orderMap.get(a) ?? 99;
      const ob = orderMap.get(b) ?? 99;
      return oa !== ob ? oa - ob : a.localeCompare(b);
    });

  const docs = [];

  for (const category of categories) {
    const catPath = path.join(skillsDir, category);
    const slugs = fs
      .readdirSync(catPath, { withFileTypes: true })
      .filter((d) => d.isDirectory() && !d.name.startsWith("."))
      .map((d) => d.name)
      .sort();

    for (const slug of slugs) {
      const filePath = path.join(catPath, slug, "SKILL.md");
      if (!fs.existsSync(filePath)) continue;

      const rawContent = fs.readFileSync(filePath, "utf8");
      const parsed = parseFrontmatter(rawContent);
      const effectiveSlug = parsed.name || slug;
      const title = extractTitle(parsed.body, effectiveSlug);
      const summary = extractSummary(parsed.body, parsed.description);

      docs.push({
        slug: effectiveSlug,
        title,
        category,
        summary,
        description: parsed.description,
        license: parsed.license || "MIT",
        metadata: parsed.metadata,
        rawPath: `/raw/${category}/${effectiveSlug}/SKILL.md`,
        body: parsed.body,
        rawContent,
        lineCount: rawContent.replace(/\r\n/g, "\n").split("\n").length,
      });
    }
  }

  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, `${JSON.stringify(docs, null, 2)}\n`, "utf8");
  return { count: docs.length, outFile };
}

const isDirectRun =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  const res = generateSkillsIndex();
  console.log(`Generated ${res.count} skills -> ${res.outFile}`);
}
