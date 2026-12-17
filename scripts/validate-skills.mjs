import fs from "node:fs";
import path from "node:path";
import process from "node:process";

const ROOT = process.cwd();
const SKILLS_DIR = path.join(ROOT, "skills");
const NAME_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function parseFrontmatter(raw) {
  const normalized = raw.replace(/\r\n/g, "\n");
  if (!normalized.startsWith("---\n")) {
    return { error: "Missing opening YAML frontmatter delimiter '---'." };
  }
  const endIdx = normalized.indexOf("\n---\n", 4);
  if (endIdx === -1) {
    return { error: "Missing closing YAML frontmatter delimiter '---'." };
  }
  const yamlBlock = normalized.slice(4, endIdx);
  const body = normalized.slice(endIdx + 5).trim();

  const data = {};
  let currentMapKey = null;

  for (const line of yamlBlock.split("\n")) {
    if (!line.trim() || line.trim().startsWith("#")) continue;

    if (line.startsWith("  ") && currentMapKey) {
      const colonIdx = line.indexOf(":");
      if (colonIdx === -1) continue;
      const k = line.slice(0, colonIdx).trim();
      const v = stripQuotes(line.slice(colonIdx + 1).trim());
      data[currentMapKey][k] = v;
      continue;
    }

    currentMapKey = null;
    const colonIdx = line.indexOf(":");
    if (colonIdx === -1) continue;
    const key = line.slice(0, colonIdx).trim();
    const rawVal = line.slice(colonIdx + 1).trim();

    if (rawVal === "") {
      data[key] = {};
      currentMapKey = key;
    } else {
      const unquoted =
        !(rawVal.startsWith('"') && rawVal.endsWith('"')) &&
        !(rawVal.startsWith("'") && rawVal.endsWith("'"));
      if (unquoted && /\s#/.test(rawVal)) {
        return {
          error: `Unquoted YAML value for '${key}' contains ' #' which YAML treats as a comment. Wrap the value in quotes.`,
        };
      }
      data[key] = stripQuotes(rawVal);
    }
  }

  return { data, body };
}

function stripQuotes(value) {
  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  ) {
    return value.slice(1, -1);
  }
  return value;
}

function main() {
  if (!fs.existsSync(SKILLS_DIR)) {
    console.error("Error: skills/ directory not found.");
    process.exit(1);
  }

  const categories = fs
    .readdirSync(SKILLS_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();

  const seenNames = new Map();
  const errors = [];
  const results = [];

  for (const category of categories) {
    const catDir = path.join(SKILLS_DIR, category);
    const slugs = fs
      .readdirSync(catDir, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => d.name)
      .sort();

    for (const slug of slugs) {
      const skillFile = path.join(catDir, slug, "SKILL.md");
      const rel = path.relative(ROOT, skillFile).replace(/\\/g, "/");

      if (!fs.existsSync(skillFile)) {
        errors.push(`${rel}: missing SKILL.md`);
        continue;
      }

      const raw = fs.readFileSync(skillFile, "utf8");
      const parsed = parseFrontmatter(raw);
      if (parsed.error) {
        errors.push(`${rel}: ${parsed.error}`);
        continue;
      }

      const { data, body } = parsed;
      const name = typeof data.name === "string" ? data.name : "";
      const description =
        typeof data.description === "string" ? data.description : "";
      const license = typeof data.license === "string" ? data.license : "";
      const metaCategory =
        data.metadata && typeof data.metadata === "object"
          ? data.metadata.category
          : undefined;

      if (!name) {
        errors.push(`${rel}: missing frontmatter 'name'`);
      } else {
        if (!NAME_RE.test(name) || name.length > 64) {
          errors.push(
            `${rel}: invalid name '${name}' (must be lowercase alphanumeric/hyphens, <= 64 chars)`
          );
        }
        if (name !== slug) {
          errors.push(
            `${rel}: name '${name}' does not match directory '${slug}'`
          );
        }
        if (seenNames.has(name)) {
          errors.push(
            `${rel}: duplicate skill name '${name}' (already defined at ${seenNames.get(name)})`
          );
        } else {
          seenNames.set(name, rel);
        }
      }

      if (!description) {
        errors.push(`${rel}: missing frontmatter 'description'`);
      } else if (description.length > 1024) {
        errors.push(
          `${rel}: description exceeds 1024 chars (${description.length})`
        );
      }

      if (!license) {
        errors.push(`${rel}: missing frontmatter 'license'`);
      }

      if (metaCategory && metaCategory !== category) {
        errors.push(
          `${rel}: metadata.category '${metaCategory}' does not match folder '${category}'`
        );
      }

      if (!body) {
        errors.push(`${rel}: empty markdown instruction body`);
      } else {
        const lines = body.split("\n").length;
        if (lines > 500) {
          errors.push(
            `${rel}: body exceeds recommended 500 lines (${lines} lines)`
          );
        }
      }

      results.push({
        category,
        slug,
        descLen: description.length,
        lines: raw.replace(/\r\n/g, "\n").split("\n").length,
      });
    }
  }

  console.log(
    `Validated ${results.length} skills across ${categories.length} categories (${categories.join(", ")}).`
  );
  for (const r of results) {
    console.log(
      `  - ${r.category}/${r.slug} (description: ${r.descLen} chars, total: ${r.lines} lines)`
    );
  }

  if (errors.length > 0) {
    console.error("\nValidation errors:");
    for (const err of errors) {
      console.error(`  x ${err}`);
    }
    process.exit(1);
  }

  console.log("\nAll skills passed agentskills.io validation.");
}

main();
