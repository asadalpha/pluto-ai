"use client";

import { useState } from "react";
import Link from "next/link";
import { EcosystemGrid } from "@/components/EcosystemGrid";
import { usePluto } from "@/components/PlutoContext";
import { SkillsGrid } from "@/components/SkillsGrid";
import type {
  EcosystemCategory,
  EcosystemSkill,
  SkillCategory,
  SkillSummary,
} from "@/lib/types";

export function SkillsCatalogClient({
  skills,
  ecosystem,
  initialTab = "core",
  initialCategory = "all",
  initialEcoCategory = "all",
}: {
  skills: SkillSummary[];
  ecosystem: EcosystemSkill[];
  initialTab?: "core" | "ecosystem";
  initialCategory?: SkillCategory | "all";
  initialEcoCategory?: EcosystemCategory | "all";
}) {
  const { selectedSlugs, setSearchOpen, openConnect } = usePluto();
  const [activeTab, setActiveTab] = useState<"core" | "ecosystem">(initialTab);

  return (
    <div className="flex flex-1 flex-col bg-[#080808]">
      <header className="mx-auto flex w-full max-w-[1100px] items-center justify-between px-6 py-6 sm:px-10">
        <div className="flex items-center gap-4 font-mono text-[11px] uppercase tracking-[0.12em]">
          <Link
            href="/"
            className="text-[#737373] hover:text-[#F5F5F5] transition-colors"
          >
            ← Pluto
          </Link>
          <span className="text-[#333333]">/</span>
          <span className="text-[#F5F5F5]">Skills Grid</span>
        </div>

        <nav
          aria-label="Catalog actions"
          className="flex items-center gap-5 font-mono text-[11px] uppercase tracking-[0.08em]"
        >
          <Link
            href="/ecosystem"
            className="hidden text-[#737373] hover:text-[#F5F5F5] transition-colors sm:inline"
          >
            Ecosystem
          </Link>
          <Link
            href="/compile"
            className="hidden text-[#737373] hover:text-[#F5F5F5] transition-colors sm:inline"
          >
            Compile
          </Link>
          <Link
            href="/audit"
            className="hidden text-[#737373] hover:text-[#F5F5F5] transition-colors sm:inline"
          >
            Audit
          </Link>
          <Link
            href="/evals"
            className="hidden text-[#737373] hover:text-[#F5F5F5] transition-colors sm:inline"
          >
            Evals
          </Link>
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="text-[#737373] hover:text-[#F5F5F5] transition-colors"
          >
            Search ⌘K
          </button>
          <button
            type="button"
            onClick={() => openConnect("agents")}
            className="text-[#737373] hover:text-[#F5F5F5] transition-colors"
          >
            AGENTS.md ({selectedSlugs.length})
          </button>
          <button
            type="button"
            onClick={() => openConnect("cli")}
            className="cursor-pointer rounded-[2px] bg-[#FFFFFF] px-3 py-1.5 font-sans text-[12px] font-medium normal-case tracking-normal text-[#080808] hover:bg-[#E4E4E4] transition-colors"
          >
            Connect Agent
          </button>
        </nav>
      </header>

      <main className="mx-auto w-full max-w-[1100px] flex-1 px-6 pb-20 pt-4 sm:px-10">
        <div className="mb-8 flex flex-col gap-5 border-b border-white/[0.08] pb-7 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.09em] text-[#737373]">
              {activeTab === "core"
                ? `Pluto Core · ${skills.length} Skills · MIT`
                : `Upstream Ecosystem · ${ecosystem.length} Curated Packs`}
            </p>
            <h1 className="mt-2 text-[30px] font-normal tracking-[-0.03em] text-[#F5F5F5] sm:text-[36px]">
              {activeTab === "core"
                ? "All Pluto Skills"
                : "Ecosystem & Creative Skills"}
            </h1>
          </div>

          <div className="flex flex-col items-start gap-3 sm:items-end">
            <div
              role="tablist"
              aria-label="Catalog source"
              className="flex items-center rounded-[2px] border border-white/[0.1] p-0.5 font-mono text-[11px] uppercase tracking-[0.07em]"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "core"}
                onClick={() => setActiveTab("core")}
                className={`cursor-pointer rounded-[1px] px-3 py-1 transition-colors ${
                  activeTab === "core"
                    ? "bg-[#FFFFFF] font-medium text-[#080808]"
                    : "text-[#737373] hover:text-[#D4D4D4]"
                }`}
              >
                Pluto Core ({skills.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "ecosystem"}
                onClick={() => setActiveTab("ecosystem")}
                className={`cursor-pointer rounded-[1px] px-3 py-1 transition-colors ${
                  activeTab === "ecosystem"
                    ? "bg-[#FFFFFF] font-medium text-[#080808]"
                    : "text-[#737373] hover:text-[#D4D4D4]"
                }`}
              >
                Ecosystem ({ecosystem.length})
              </button>
            </div>

            <p className="max-w-md text-[13px] leading-[1.55] text-[#8E8E8E] sm:text-right">
              {activeTab === "core"
                ? "Pluto-owned MIT skills served from skills/** and wired to AGENTS.md."
                : "Curated Claude, Vercel, AI Video, UGC, Image Gen, and GitHub packs."}
            </p>
          </div>
        </div>

        {activeTab === "core" ? (
          <SkillsGrid skills={skills} initialCategory={initialCategory} />
        ) : (
          <EcosystemGrid
            items={ecosystem}
            initialCategory={initialEcoCategory}
          />
        )}
      </main>
    </div>
  );
}
