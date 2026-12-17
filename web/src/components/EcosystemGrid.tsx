"use client";

import { useMemo, useState } from "react";
import {
  ECOSYSTEM_CATEGORY_CONFIGS,
  formatExternalInstallCmd,
  getEcosystemCategoryLabel,
  type EcosystemCategory,
  type EcosystemSkill,
} from "@/lib/types";

interface EcosystemGridProps {
  items: EcosystemSkill[];
  initialCategory?: EcosystemCategory | "all";
}

export function EcosystemGrid({
  items,
  initialCategory = "all",
}: EcosystemGridProps) {
  const [activeCategory, setActiveCategory] = useState<
    EcosystemCategory | "all"
  >(initialCategory);
  const [filterText, setFilterText] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const counts = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of items) {
      map.set(item.category, (map.get(item.category) ?? 0) + 1);
    }
    return map;
  }, [items]);

  const visible = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    return items.filter((item) => {
      if (activeCategory !== "all" && item.category !== activeCategory) {
        return false;
      }
      if (!q) return true;
      return (
        item.id.toLowerCase().includes(q) ||
        item.name.toLowerCase().includes(q) ||
        item.repo.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        item.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [activeCategory, filterText, items]);

  async function copyInstall(item: EcosystemSkill) {
    const cmd = formatExternalInstallCmd(item.repo, item.skillFlag);
    try {
      await navigator.clipboard.writeText(cmd);
      setCopiedId(item.id);
      setTimeout(() => {
        setCopiedId((cur) => (cur === item.id ? null : cur));
      }, 1500);
    } catch {
      // Clipboard unavailable
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div
          role="tablist"
          aria-label="Filter upstream skills by category"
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
                : "border-white/[0.09] text-[#737373] hover:border-white/25 hover:text-[#F5F5F5]"
            }`}
          >
            All ({items.length})
          </button>
          {ECOSYSTEM_CATEGORY_CONFIGS.map((cat) => {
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
                    : "border-white/[0.09] text-[#737373] hover:border-white/25 hover:text-[#F5F5F5]"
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
          placeholder="Filter upstream skills..."
          aria-label="Filter upstream skills"
          className="w-full rounded-[2px] border border-white/[0.1] bg-[#0B0B0B] px-3 py-1.5 font-mono text-[12px] text-[#F5F5F5] placeholder:text-[#666666] focus:border-white/30 focus:outline-none sm:w-56"
        />
      </div>

      {visible.length === 0 ? (
        <div className="border border-white/[0.08] bg-[#080808] px-6 py-12 text-center font-mono text-[12px] text-[#737373]">
          No upstream skills match the current filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-px border border-white/[0.09] bg-white/[0.09] sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((item) => {
            const cmd = formatExternalInstallCmd(item.repo, item.skillFlag);
            const isCopied = copiedId === item.id;

            return (
              <article
                key={item.id}
                className="group flex flex-col justify-between bg-[#080808] p-5 transition-colors hover:bg-[#0E0E0E]"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.09em]">
                    <span className="text-[#737373]">
                      {getEcosystemCategoryLabel(item.category)}
                    </span>
                    <span className="rounded-[2px] border border-white/[0.1] px-1.5 py-0.5 text-[#8A8A8A]">
                      {item.license}
                    </span>
                  </div>

                  <a
                    href={item.githubUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-3 block focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#F5F5F5]"
                  >
                    <h3 className="flex items-center justify-between gap-2 text-[17px] font-medium tracking-[-0.015em] text-[#F5F5F5] group-hover:text-[#FFFFFF]">
                      <span>{item.name}</span>
                      <span className="font-mono text-[12px] text-[#737373] transition-transform group-hover:translate-x-0.5 group-hover:text-[#F5F5F5]">
                        ↗
                      </span>
                    </h3>
                    <p className="mt-1 font-mono text-[11px] text-[#737373]">
                      {item.repo}
                      {item.skillFlag ? ` · ${item.skillFlag}` : ""}
                    </p>
                    <p className="mt-2.5 line-clamp-3 text-[13px] leading-[1.6] text-[#9E9E9E]">
                      {item.summary}
                    </p>
                  </a>
                </div>

                <div className="mt-5 space-y-2.5 border-t border-white/[0.06] pt-3">
                  <div className="flex items-center justify-between gap-2 rounded-[2px] border border-white/[0.08] bg-[#0B0B0B] px-2.5 py-1.5">
                    <code className="truncate font-mono text-[11px] text-[#B5B5B5]">
                      {cmd}
                    </code>
                    <button
                      type="button"
                      onClick={() => copyInstall(item)}
                      className="shrink-0 cursor-pointer font-mono text-[10px] uppercase tracking-[0.07em] text-[#D4D4D4] hover:text-[#FFFFFF]"
                    >
                      {isCopied ? "Copied" : "Copy"}
                    </button>
                  </div>

                  <div className="flex items-center justify-between font-mono text-[10px] text-[#666666]">
                    <span className="truncate">{item.tags.join(" · ")}</span>
                    <a
                      href={item.githubUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="shrink-0 text-[#8A8A8A] hover:text-[#F5F5F5] transition-colors"
                    >
                      GitHub ↗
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
