import skillsJson from "@/generated/skills.json";
import type { SkillDocument, SkillSummary } from "./types";

const ALL_SKILLS = skillsJson as SkillDocument[];

export function getAllSkillDocuments(): SkillDocument[] {
  return ALL_SKILLS;
}

export function getAllSkillSummaries(): SkillSummary[] {
  return ALL_SKILLS.map((doc) => ({
    slug: doc.slug,
    title: doc.title,
    category: doc.category,
    summary: doc.summary,
    description: doc.description,
    license: doc.license,
    metadata: doc.metadata,
    rawPath: doc.rawPath,
    lineCount: doc.lineCount,
  }));
}

export function getSkillBySlug(slug: string): SkillDocument | undefined {
  return ALL_SKILLS.find((doc) => doc.slug === slug);
}

export function getSkillByCategoryAndSlug(
  category: string,
  slug: string
): SkillDocument | undefined {
  return ALL_SKILLS.find(
    (doc) => doc.category === category && doc.slug === slug
  );
}
