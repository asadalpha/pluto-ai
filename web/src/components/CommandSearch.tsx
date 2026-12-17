"use client";

import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  formatExternalInstallCmd,
  getCategoryLabel,
  getEcosystemCategoryLabel,
  type EcosystemSkill,
  type SkillSummary,
} from "@/lib/types";
import { useDialogFocusTrap } from "@/lib/useDialogFocusTrap";
import { usePluto } from "./PlutoContext";

type SearchHit =
  | { kind: "core"; skill: SkillSummary }
  | { kind: "external"; item: EcosystemSkill };

function CommandSearchDialog() {
  const router = useRouter();
  const {
    skills,
    ecosystem,
    selectedSlugs,
    toggleSkill,
    setSearchOpen,
    openConnect,
  } = usePluto();

  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useDialogFocusTrap(dialogRef, true);

  const hits = useMemo<SearchHit[]>(() => {
    const q = query.trim().toLowerCase();

    const coreHits: SearchHit[] = skills
      .filter((s) => {
        if (!q) return true;
        return (
          s.slug.toLowerCase().includes(q) ||
          s.title.toLowerCase().includes(q) ||
          s.category.toLowerCase().includes(q) ||
          s.summary.toLowerCase().includes(q) ||
          s.description.toLowerCase().includes(q)
        );
      })
      .map((skill) => ({ kind: "core", skill }));

    const extHits: SearchHit[] = ecosystem
      .filter((item) => {
        if (!q) return true;
        return (
          item.id.toLowerCase().includes(q) ||
          item.name.toLowerCase().includes(q) ||
          item.repo.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q) ||
          item.summary.toLowerCase().includes(q) ||
          item.tags.some((t) => t.toLowerCase().includes(q))
        );
      })
      .map((item) => ({ kind: "external", item }));

    return [...coreHits, ...extHits];
  }, [ecosystem, query, skills]);

  function activateHit(hit: SearchHit) {
    setSearchOpen(false);
    if (hit.kind === "core") {
      router.push(`/skills/${hit.skill.slug}`);
    } else {
      window.open(hit.item.githubUrl, "_blank", "noopener,noreferrer");
    }
  }

  async function copyCli(item: EcosystemSkill) {
    const cmd = formatExternalInstallCmd(item.repo, item.skillFlag);
    try {
      await navigator.clipboard.writeText(cmd);
      setCopiedId(item.id);
      setTimeout(() => {
        setCopiedId((cur) => (cur === item.id ? null : cur));
      }, 1500);
    } catch {
      // Clipboard blocked
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) =>
        hits.length === 0 ? 0 : (prev + 1) % hits.length
      );
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) =>
        hits.length === 0 ? 0 : (prev - 1 + hits.length) % hits.length
      );
    } else if (e.key === "Enter" && hits[activeIndex]) {
      e.preventDefault();
      activateHit(hits[activeIndex]);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Search skills"
      className="pluto-backdrop-enter fixed inset-0 z-50 flex items-start justify-center bg-black/75 px-4 pt-[14vh] backdrop-blur-[2px]"
      onClick={() => setSearchOpen(false)}
    >
      <div
        ref={dialogRef}
        className="pluto-dialog-enter w-full max-w-xl overflow-hidden rounded-[2px] border border-white/[0.14] bg-[#0B0B0B] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-white/[0.08] px-4 py-3.5">
          <span className="font-mono text-[12px] text-[#737373]">/</span>
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={handleKeyDown}
            placeholder="Search Pluto core & ecosystem (remotion, ugc, flux, nextjs)..."
            aria-label="Filter skills"
            className="w-full bg-transparent text-[14px] text-[#F5F5F5] placeholder:text-[#666666] focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setSearchOpen(false)}
            className="shrink-0 rounded-[2px] border border-white/10 px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.06em] text-[#737373] hover:text-[#F5F5F5]"
          >
            Esc
          </button>
        </div>

        <div className="max-h-[54vh] overflow-y-auto divide-y divide-white/[0.05]">
          {hits.length === 0 ? (
            <div className="px-4 py-8 text-center text-[13px] text-[#737373]">
              No matching skills found for &ldquo;{query}&rdquo;.
            </div>
          ) : (
            hits.map((hit, idx) => {
              const isActive = idx === activeIndex;
              if (hit.kind === "core") {
                const { skill } = hit;
                const isSelected = selectedSlugs.includes(skill.slug);
                return (
                  <div
                    key={`core-${skill.slug}`}
                    onMouseEnter={() => setActiveIndex(idx)}
                    className={`flex items-center justify-between gap-4 px-4 py-3 transition-colors ${
                      isActive ? "bg-white/[0.04]" : "bg-transparent"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => activateHit(hit)}
                      className="min-w-0 flex-1 text-left focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#F5F5F5]"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="text-[14px] font-medium text-[#F5F5F5]">
                          {skill.title}
                        </span>
                        <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#737373]">
                          PLUTO · {getCategoryLabel(skill.category)}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-[12px] text-[#7A7A7A]">
                        {skill.summary}
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleSkill(skill.slug)}
                      title={
                        isSelected
                          ? "Remove from AGENTS.md"
                          : "Add to AGENTS.md"
                      }
                      className={`shrink-0 rounded-[2px] border px-2 py-1 font-mono text-[10px] uppercase tracking-[0.06em] transition-colors ${
                        isSelected
                          ? "border-white/30 bg-white text-[#080808]"
                          : "border-white/10 text-[#7A7A7A] hover:border-white/25 hover:text-[#F5F5F5]"
                      }`}
                    >
                      {isSelected ? "In Stack" : "+ Stack"}
                    </button>
                  </div>
                );
              }

              const { item } = hit;
              const isCopied = copiedId === item.id;
              return (
                <div
                  key={`ext-${item.id}`}
                  onMouseEnter={() => setActiveIndex(idx)}
                  className={`flex items-center justify-between gap-4 px-4 py-3 transition-colors ${
                    isActive ? "bg-white/[0.04]" : "bg-transparent"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => activateHit(hit)}
                    className="min-w-0 flex-1 text-left focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#F5F5F5]"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="text-[14px] font-medium text-[#F5F5F5]">
                        {item.name} ↗
                      </span>
                      <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#737373]">
                        UPSTREAM · {getEcosystemCategoryLabel(item.category)}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-[12px] text-[#7A7A7A]">
                      {item.repo} — {item.summary}
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => copyCli(item)}
                    className="shrink-0 rounded-[2px] border border-white/10 px-2 py-1 font-mono text-[10px] uppercase tracking-[0.06em] text-[#7A7A7A] hover:border-white/25 hover:text-[#F5F5F5] transition-colors"
                  >
                    {isCopied ? "Copied" : "Copy CLI"}
                  </button>
                </div>
              );
            })
          )}
        </div>

        <div className="flex items-center justify-between border-t border-white/[0.08] px-4 py-2.5 text-[11px] text-[#737373]">
          <div className="flex items-center gap-4 font-mono">
            <span>↑↓ Navigate</span>
            <span>↵ Open Skill / Repo</span>
          </div>
          <button
            type="button"
            onClick={() => openConnect("agents")}
            className="text-[#9A9A9A] hover:text-[#F5F5F5] transition-colors"
          >
            Export AGENTS.md ({selectedSlugs.length}) →
          </button>
        </div>
      </div>
    </div>
  );
}

export function CommandSearch() {
  const { searchOpen } = usePluto();
  if (!searchOpen) return null;
  return <CommandSearchDialog />;
}
