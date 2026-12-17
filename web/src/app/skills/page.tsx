import { Suspense } from "react";
import type { Metadata } from "next";
import { SkillsCatalogClient } from "@/components/SkillsCatalogClient";
import { getAllEcosystemSkills } from "@/data/ecosystem";
import { getAllSkillSummaries } from "@/lib/skills";
import {
  CATEGORY_CONFIGS,
  ECOSYSTEM_CATEGORY_CONFIGS,
  type EcosystemCategory,
  type SkillCategory,
} from "@/lib/types";

export const metadata: Metadata = {
  title: "All Skills Grid — Pluto",
  description:
    "Browse Pluto Core MIT skills and curated upstream skills across Claude, Vercel, AI Video, UGC, Image Gen, and GitHub.",
};

const VALID_CATEGORIES = new Set<string>(CATEGORY_CONFIGS.map((c) => c.id));
const VALID_ECO_CATEGORIES = new Set<string>(
  ECOSYSTEM_CATEGORY_CONFIGS.map((c) => c.id)
);

async function SkillsCatalogLoader({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; category?: string }>;
}) {
  const { tab, category } = await searchParams;
  const initialTab: "core" | "ecosystem" =
    tab === "ecosystem" ||
    (category && VALID_ECO_CATEGORIES.has(category))
      ? "ecosystem"
      : "core";

  const initialCategory: SkillCategory | "all" =
    category && VALID_CATEGORIES.has(category)
      ? (category as SkillCategory)
      : "all";

  const initialEcoCategory: EcosystemCategory | "all" =
    category && VALID_ECO_CATEGORIES.has(category)
      ? (category as EcosystemCategory)
      : "all";

  const skills = getAllSkillSummaries();
  const ecosystem = getAllEcosystemSkills();

  return (
    <SkillsCatalogClient
      skills={skills}
      ecosystem={ecosystem}
      initialTab={initialTab}
      initialCategory={initialCategory}
      initialEcoCategory={initialEcoCategory}
    />
  );
}

export default function SkillsIndexPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; category?: string }>;
}) {
  const skills = getAllSkillSummaries();
  const ecosystem = getAllEcosystemSkills();
  return (
    <Suspense
      fallback={
        <SkillsCatalogClient skills={skills} ecosystem={ecosystem} />
      }
    >
      <SkillsCatalogLoader searchParams={searchParams} />
    </Suspense>
  );
}
