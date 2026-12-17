import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SkillReaderClient } from "@/components/SkillReaderClient";
import { getAllSkillSummaries, getSkillBySlug } from "@/lib/skills";

export function generateStaticParams() {
  return getAllSkillSummaries().map((s) => ({ slug: s.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const skill = getSkillBySlug(slug);
  if (!skill) {
    return { title: "Skill Not Found — Pluto" };
  }
  return {
    title: `${skill.title} — Pluto Skills`,
    description: skill.description,
  };
}

async function SkillLoader({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const skill = getSkillBySlug(slug);
  if (!skill) {
    notFound();
  }

  const all = getAllSkillSummaries();
  const idx = all.findIndex((s) => s.slug === slug);
  const prevSkill = idx > 0 ? all[idx - 1] : null;
  const nextSkill = idx >= 0 && idx < all.length - 1 ? all[idx + 1] : null;

  return (
    <SkillReaderClient
      skill={skill}
      prevSkill={prevSkill}
      nextSkill={nextSkill}
    />
  );
}

function SkillLoadingShell() {
  return (
    <div className="mx-auto w-full max-w-[860px] flex-1 px-6 py-16 sm:px-8">
      <div className="h-3 w-28 bg-white/[0.06]" />
      <div className="mt-5 h-9 w-64 bg-white/[0.08]" />
      <div className="mt-4 h-4 w-full max-w-xl bg-white/[0.05]" />
    </div>
  );
}

export default function SkillPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense fallback={<SkillLoadingShell />}>
      <SkillLoader params={params} />
    </Suspense>
  );
}
