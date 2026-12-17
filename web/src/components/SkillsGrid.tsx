"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { usePluto } from "@/components/PlutoContext";
import {
  CATEGORY_CONFIGS,
  getCategoryLabel,
  type SkillCategory,
  type SkillSummary,
} from "@/lib/types";

interface SkillsGridProps {
  skills: SkillSummary[];
  initialCategory?: SkillCategory | "all";
  showFilterBar?: boolean;
}

export function SkillsGrid({
  skills,
  initialCategory = "all",
  showFilterBar = true,
}: SkillsGridProps) {
  const { selectedSlugs, toggleSkill, repoSlug } = usePluto();
  const [activeCategory, setActiveCategory] = useState<SkillCategory | "all">(
    initialCategory
  );
  const [filterText, setFilterText] = useState("");
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);

  const counts = useMemo(() => {
    const map = new Map<string, number>();
    for (const skill of skills) {
      map.set(skill.category, (map.get(skill.category) ?? 0) + 1);
    }
    return map;
  }, [skills]);

  const visibleSkills = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    return skills.filter((s) => {
      if (activeCategory !== "all" && s.category !== activeCategory) {
        return false;
      }
      if (!q) return true;
      return (
        s.slug.toLowerCase().includes(q) ||
        s.title.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q)
      );
    });
  }, [activeCategory, filterText, skills]);

  async function copyCli(slug: string) {
    const cmd = `npx skills add ${repoSlug || "asadalpha/pluto-ai"} --skill ${slug}`;
    try {
      await navigator.clipboard.writeText(cmd);
      setCopiedSlug(slug);
      setTimeout(() => {
        setCopiedSlug((cur) => (cur === slug ? null : cur));
      }, 1500);
    } catch {
      // Clipboard unavailable
    }
  }

  return (
    <div className="space-y-6">
      {showFilterBar && (
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div
            role="tablist"
            aria-label="Filter skills by category"
            className="flex flex-wrap items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.07em]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeCategory === "all"}
              onClick={() => setActiveCategory("all")}
              className={`cursor-pointer rounded-[2px] border px-2.5 py-1 transition-colors ${
                activeCategory === "all"
                  ? "border-white bg-[#FFFFFF] text-[#080808]"
                  : "border-white/[0.09] text-[#6E6E6E] hover:border-white/25 hover:text-[#F5F5F5]"
              }`}
            >
              All ({skills.length})
            </button>
            {CATEGORY_CONFIGS.map((cat) => {
              const count = counts.get(cat.id) ?? 0;
              if (count === 0) return null;
              const isActive = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveCategory(cat.id)}
                  className={`cursor-pointer rounded-[2px] border px-2.5 py-1 transition-colors ${
                    isActive
                      ? "border-white bg-[#FFFFFF] text-[#080808]"
                      : "border-white/[0.09] text-[#6E6E6E] hover:border-white/25 hover:text-[#F5F5F5]"
                  }`}
                >
                  {cat.shortLabel} ({count})
                </button>
              );
            })}
          </div>

          <input
            type="text"
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            placeholder="Filter skills..."
            aria-label="Filter grid skills"
            className="w-full rounded-[2px] border border-white/[0.1] bg-[#0B0B0B] px-3 py-1.5 font-mono text-[12px] text-[#F5F5F5] placeholder:text-[#525252] focus:border-white/30 focus:outline-none sm:w-56"
          />
        </div>
      )}

      {visibleSkills.length === 0 ? (
        <div className="border border-white/[0.08] bg-[#080808] px-6 py-12 text-center font-mono text-[12px] text-[#6E6E6E]">
          No skills match the current filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-px border border-white/[0.09] bg-white/[0.09] sm:grid-cols-2 lg:grid-cols-3">
          {visibleSkills.map((skill) => {
            const inStack = selectedSlugs.includes(skill.slug);
            const isCopied = copiedSlug === skill.slug;

            return (
              <article
                key={skill.slug}
                className="group flex flex-col justify-between bg-[#080808] p-5 transition-colors hover:bg-[#0E0E0E]"
              >
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-mono text-[10px] uppercase tracking-[0.09em] text-[#737373]">
                      {getCategoryLabel(skill.category)}
                    </span>

                    <button
                      type="button"
                      onClick={() => toggleSkill(skill.slug)}
                      className={`cursor-pointer rounded-[2px] border px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.06em] transition-colors ${
                        inStack
                          ? "border-white bg-[#FFFFFF] text-[#080808]"
                          : "border-white/10 text-[#7A7A7A] hover:border-white/30 hover:text-[#F5F5F5]"
                      }`}
                    >
                      {inStack ? "✓ Stack" : "+ Stack"}
                    </button>
                  </div>

                  <Link
                    href={`/skills/${skill.slug}`}
                    className="mt-3 block focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#F5F5F5]"
                  >
                    <h3 className="flex items-center justify-between gap-2 text-[17px] font-medium tracking-[-0.015em] text-[#F5F5F5] group-hover:text-[#FFFFFF]">
                      <span>{skill.title}</span>
                      <span className="font-mono text-[12px] text-[#737373] transition-transform group-hover:translate-x-0.5 group-hover:text-[#F5F5F5]">
                        →
                      </span>
                    </h3>
                    <p className="mt-2 line-clamp-3 text-[13px] leading-[1.6] text-[#9E9E9E]">
                      {skill.summary}
                    </p>
                    <p className="mt-2 line-clamp-1 font-mono text-[11px] text-[#737373]">
                      {skill.description}
                    </p>
                  </Link>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-white/[0.06] pt-3 font-mono text-[11px] text-[#737373]">
                  <span>
                    {skill.slug} · {skill.lineCount}L
                  </span>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => copyCli(skill.slug)}
                      className="cursor-pointer text-[#6E6E6E] hover:text-[#F5F5F5] transition-colors"
                    >
                      {isCopied ? "Copied" : "Copy CLI"}
                    </button>
                    <a
                      href={skill.rawPath}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#6E6E6E] hover:text-[#F5F5F5] transition-colors"
                    >
                      Raw
                    </a>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
