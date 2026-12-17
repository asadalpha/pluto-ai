import { Suspense } from "react";
import type { Metadata } from "next";
import { EcosystemCatalogClient } from "@/components/EcosystemCatalogClient";
import { getAllEcosystemSkills } from "@/data/ecosystem";
import {
  ECOSYSTEM_CATEGORY_CONFIGS,
  type EcosystemCategory,
} from "@/lib/types";

export const metadata: Metadata = {
  title: "Ecosystem & Creative Skills — Pluto",
  description:
    "Curated Anthropic, Vercel, AI Video, UGC, Image Generation, and open-source GitHub Agent Skills linked directly for npx skills add.",
};

const VALID_ECO_CATEGORIES = new Set<string>(
  ECOSYSTEM_CATEGORY_CONFIGS.map((c) => c.id)
);

async function EcosystemCatalogLoader({
  searchParams,
}: {
  searchParams: Promise<{ category?: string }>;
}) {
  const { category } = await searchParams;
  const initialCategory: EcosystemCategory | "all" =
    category && VALID_ECO_CATEGORIES.has(category)
      ? (category as EcosystemCategory)
      : "all";

  const items = getAllEcosystemSkills();
  return (
    <EcosystemCatalogClient
      items={items}
      initialCategory={initialCategory}
    />
  );
}

export default function EcosystemPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string }>;
}) {
  const items = getAllEcosystemSkills();
  return (
    <Suspense fallback={<EcosystemCatalogClient items={items} />}>
      <EcosystemCatalogLoader searchParams={searchParams} />
    </Suspense>
  );
}
