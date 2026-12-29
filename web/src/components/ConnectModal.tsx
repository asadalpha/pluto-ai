"use client";

import { useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  buildAgentsMd,
  buildClaudeMdPointer,
  CATEGORY_CONFIGS,
} from "@/lib/types";
import { useDialogFocusTrap } from "@/lib/useDialogFocusTrap";
import { usePluto, type ConnectTab } from "./PlutoContext";

const emptySubscribe = () => () => {};

function useOrigin(): string {
  return useSyncExternalStore(
    emptySubscribe,
    () => window.location.origin,
    () => "https://pluto.example.com"
  );
}

function CopyButton({
  value,
  label = "Copy",
  variant = "ghost",
}: {
  value: string;
  label?: string;
  variant?: "ghost" | "solid";
}) {
  const [copied, setCopied] = useState(false);

  async function onCopy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard blocked
    }
  }

  return (
    <button
      type="button"
      onClick={onCopy}
      className={
        variant === "solid"
          ? "rounded-[2px] bg-[#FFFFFF] px-3.5 py-1.5 text-[12px] font-medium text-[#080808] hover:bg-[#E5E5E5] transition-colors"
          : "rounded-[2px] border border-white/15 px-2.5 py-1 font-mono text-[11px] uppercase tracking-[0.06em] text-[#B5B5B5] hover:border-white/35 hover:text-[#F5F5F5] transition-colors"
      }
    >
      {copied ? "Copied" : label}
    </button>
  );
}

export function ConnectModal() {
  const {
    skills,
    selectedSlugs,
    toggleSkill,
    setSelectedSlugs,
    repoSlug,
    setRepoSlug,
    connectOpen,
    connectTab,
    openConnect,
    closeConnect,
  } = usePluto();

  const [focusedCliSkill, setFocusedCliSkill] = useState<string>(
    skills[0]?.slug ?? "nextjs"
  );
  const origin = useOrigin();
  const dialogRef = useRef<HTMLDivElement | null>(null);
  useDialogFocusTrap(dialogRef, connectOpen);

  const selectedSkills = useMemo(
    () => skills.filter((s) => selectedSlugs.includes(s.slug)),
    [skills, selectedSlugs]
  );

  const agentsMd = useMemo(
    () => buildAgentsMd(selectedSkills, repoSlug, origin),
    [selectedSkills, repoSlug, origin]
  );

  const claudeMd = useMemo(() => buildClaudeMdPointer(), []);

  if (!connectOpen) return null;

  const cleanRepo = repoSlug.trim() || "asadalpha/pluto-ai";
  const selectedListArg =
    selectedSlugs.length > 0 ? ` --skill ${selectedSlugs.join(" ")}` : "";

  const mcpHttpSnippet = JSON.stringify(
    {
      mcpServers: {
        pluto: {
          url: `${origin}/api/mcp`,
        },
      },
    },
    null,
    2
  );

  const mcpStdioSnippet = JSON.stringify(
    {
      mcpServers: {
        pluto: {
          command: "node",
          args: ["/path/to/pluto/mcp/dist/index.js"],
        },
      },
    },
    null,
    2
  );

  function handleDownloadAgentsMd() {
    const blob = new Blob([agentsMd], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "AGENTS.md";
    a.click();
    URL.revokeObjectURL(url);
  }

  const tabs: { id: ConnectTab; label: string }[] = [
    { id: "cli", label: "npx skills" },
    { id: "agents", label: `AGENTS.md (${selectedSlugs.length})` },
    { id: "mcp", label: "MCP" },
    { id: "hooks", label: "Hooks" },
  ];

  const claudeStopHookSnippet = JSON.stringify(
    {
      hooks: {
        Stop: [
          {
            matcher: "",
            hooks: [
              {
                type: "command",
                command: "pnpm audit:scan . && pnpm verify:gate",
              },
            ],
          },
        ],
      },
    },
    null,
    2
  );

  const gitPrePushHookSnippet = [
    "#!/usr/bin/env sh",
    "set -e",
    "pnpm context:lint",
    "pnpm audit:scan .",
    "pnpm verify:gate",
  ].join("\n");

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Connect Agent"
      className="pluto-backdrop-enter fixed inset-0 z-50 flex items-center justify-center bg-black/80 px-4 py-6 backdrop-blur-[2px]"
      onClick={closeConnect}
    >
      <div
        ref={dialogRef}
        className="pluto-dialog-enter flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-[2px] border border-white/[0.14] bg-[#0A0A0A] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar */}
        <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-4">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#525252]">
              Agent Connection
            </p>
            <h2 className="mt-0.5 text-[16px] font-medium text-[#F5F5F5]">
              Wire Pluto skills into any coding agent
            </h2>
          </div>
          <button
            type="button"
            onClick={closeConnect}
            className="rounded-[2px] border border-white/10 px-2 py-1 font-mono text-[10px] uppercase tracking-[0.06em] text-[#6E6E6E] hover:text-[#F5F5F5]"
          >
            Esc
          </button>
        </div>

        {/* Tabs & Repo input */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] px-5 py-3">
          <div className="flex items-center gap-1">
            {tabs.map((tab) => {
              const active = connectTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => openConnect(tab.id)}
                  className={`rounded-[2px] px-3 py-1.5 text-[12px] transition-colors ${
                    active
                      ? "bg-[#FFFFFF] font-medium text-[#080808]"
                      : "text-[#7A7A7A] hover:text-[#F5F5F5]"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <label className="flex items-center gap-2 text-[11px] text-[#525252]">
            <span className="font-mono uppercase tracking-[0.06em]">Repo</span>
            <input
              type="text"
              value={repoSlug}
              onChange={(e) => setRepoSlug(e.target.value)}
              aria-label="GitHub owner and repo"
              className="w-36 rounded-[2px] border border-white/10 bg-[#0F0F0F] px-2 py-1 font-mono text-[11px] text-[#D4D4D4] focus:border-white/30 focus:outline-none"
            />
          </label>
        </div>

        {/* Tab content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {connectTab === "cli" && (
            <div className="space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#525252]">
                    Install Selected Stack ({selectedSlugs.length})
                  </span>
                  <CopyButton
                    value={`npx skills add ${cleanRepo}${selectedListArg}`}
                  />
                </div>
                <pre className="overflow-x-auto rounded-[2px] border border-white/10 bg-[#0E0E0E] p-3.5 font-mono text-[12px] text-[#F5F5F5]">
                  <code>{`npx skills add ${cleanRepo}${selectedListArg}`}</code>
                </pre>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#525252]">
                      Single Skill
                    </span>
                    <select
                      value={focusedCliSkill}
                      onChange={(e) => setFocusedCliSkill(e.target.value)}
                      aria-label="Choose a skill"
                      className="rounded-[2px] border border-white/10 bg-[#0F0F0F] px-2 py-0.5 font-mono text-[11px] text-[#D4D4D4] focus:outline-none"
                    >
                      {skills.map((s) => (
                        <option key={s.slug} value={s.slug}>
                          {s.slug}
                        </option>
                      ))}
                    </select>
                  </div>
                  <CopyButton
                    value={`npx skills add ${cleanRepo} --skill ${focusedCliSkill}`}
                  />
                </div>
                <pre className="overflow-x-auto rounded-[2px] border border-white/10 bg-[#0E0E0E] p-3.5 font-mono text-[12px] text-[#E5E5E5]">
                  <code>{`npx skills add ${cleanRepo} --skill ${focusedCliSkill}`}</code>
                </pre>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#525252]">
                    List All Available Skills
                  </span>
                  <CopyButton value={`npx skills add ${cleanRepo} --list`} />
                </div>
                <pre className="overflow-x-auto rounded-[2px] border border-white/10 bg-[#0E0E0E] p-3.5 font-mono text-[12px] text-[#B5B5B5]">
                  <code>{`npx skills add ${cleanRepo} --list`}</code>
                </pre>
              </div>
            </div>
          )}

          {connectTab === "agents" && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#525252]">
                  Select Stack Skills
                </span>
                <div className="flex items-center gap-3 font-mono text-[11px]">
                  <button
                    type="button"
                    onClick={() => setSelectedSlugs(skills.map((s) => s.slug))}
                    className="text-[#7A7A7A] hover:text-[#F5F5F5]"
                  >
                    Select All
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedSlugs([])}
                    className="text-[#7A7A7A] hover:text-[#F5F5F5]"
                  >
                    Clear
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {CATEGORY_CONFIGS.map((cat) => {
                  const catSkills = skills.filter((s) => s.category === cat.id);
                  if (catSkills.length === 0) return null;
                  return (
                    <div
                      key={cat.id}
                      className="space-y-2 rounded-[2px] border border-white/[0.08] bg-[#0D0D0D] p-3"
                    >
                      <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#525252]">
                        {cat.label}
                      </div>
                      <div className="space-y-1.5">
                        {catSkills.map((s) => {
                          const checked = selectedSlugs.includes(s.slug);
                          return (
                            <label
                              key={s.slug}
                              className="flex cursor-pointer items-center justify-between gap-2 text-[13px] text-[#D4D4D4] hover:text-[#FFFFFF]"
                            >
                              <span className="flex items-center gap-2">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => toggleSkill(s.slug)}
                                  className="h-3.5 w-3.5 accent-white"
                                />
                                <span>{s.title}</span>
                              </span>
                              <span className="font-mono text-[10px] text-[#525252]">
                                {s.slug}
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#525252]">
                    Generated AGENTS.md
                  </span>
                  <div className="flex items-center gap-2">
                    <CopyButton value={claudeMd} label="Copy CLAUDE.md" />
                    <button
                      type="button"
                      onClick={handleDownloadAgentsMd}
                      className="rounded-[2px] border border-white/15 px-2.5 py-1 font-mono text-[11px] uppercase tracking-[0.06em] text-[#B5B5B5] hover:border-white/35 hover:text-[#F5F5F5]"
                    >
                      Download
                    </button>
                    <CopyButton
                      value={agentsMd}
                      label="Copy AGENTS.md"
                      variant="solid"
                    />
                  </div>
                </div>
                <pre className="max-h-56 overflow-auto rounded-[2px] border border-white/10 bg-[#0E0E0E] p-3.5 font-mono text-[12px] leading-[1.55] text-[#D4D4D4]">
                  <code>{agentsMd}</code>
                </pre>
              </div>
            </div>
          )}

          {connectTab === "mcp" && (
            <div className="space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#525252]">
                    HTTP MCP Config (Hosted / Running Web)
                  </span>
                  <CopyButton value={mcpHttpSnippet} label="Copy JSON" />
                </div>
                <pre className="overflow-x-auto rounded-[2px] border border-white/10 bg-[#0E0E0E] p-3.5 font-mono text-[12px] leading-[1.55] text-[#E5E5E5]">
                  <code>{mcpHttpSnippet}</code>
                </pre>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#525252]">
                    Local Stdio MCP (After pnpm mcp:build)
                  </span>
                  <CopyButton value={mcpStdioSnippet} label="Copy JSON" />
                </div>
                <pre className="overflow-x-auto rounded-[2px] border border-white/10 bg-[#0E0E0E] p-3.5 font-mono text-[12px] leading-[1.55] text-[#D4D4D4]">
                  <code>{mcpStdioSnippet}</code>
                </pre>
                <p className="text-[12px] text-[#6E6E6E]">
                  Exposes <code className="text-[#D4D4D4]">search_skills</code>,{" "}
                  <code className="text-[#D4D4D4]">get_skill</code>,{" "}
                  <code className="text-[#D4D4D4]">generate_agents_md</code>,{" "}
                  <code className="text-[#D4D4D4]">audit_url</code>,{" "}
                  <code className="text-[#D4D4D4]">audit_diff</code>,{" "}
                  <code className="text-[#D4D4D4]">get_skill_evals</code>, and{" "}
                  <code className="text-[#D4D4D4]">compile_context</code>.
                </p>
              </div>

              <div className="space-y-2 border-t border-white/[0.08] pt-4">
                <div className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#525252]">
                  Agent-Native HTTP Endpoints
                </div>
                <div className="space-y-2 text-[13px]">
                  <div className="flex items-center justify-between gap-2 rounded-[2px] border border-white/[0.08] bg-[#0D0D0D] px-3 py-2">
                    <a
                      href="/llms.txt"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-mono text-[12px] text-[#F5F5F5] hover:underline"
                    >
                      GET /llms.txt
                    </a>
                    <CopyButton value={`${origin}/llms.txt`} label="Copy URL" />
                  </div>
                  <div className="flex items-center justify-between gap-2 rounded-[2px] border border-white/[0.08] bg-[#0D0D0D] px-3 py-2">
                    <a
                      href="/raw/frontend/nextjs/SKILL.md"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-mono text-[12px] text-[#F5F5F5] hover:underline"
                    >
                      GET /raw/[category]/[slug]/SKILL.md
                    </a>
                    <CopyButton
                      value={`${origin}/raw/frontend/nextjs/SKILL.md`}
                      label="Copy Sample"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2 rounded-[2px] border border-white/[0.08] bg-[#0D0D0D] px-3 py-2">
                    <span className="font-mono text-[12px] text-[#D4D4D4]">
                      POST /api/mcp
                    </span>
                    <CopyButton value={`${origin}/api/mcp`} label="Copy URL" />
                  </div>
                </div>
              </div>
            </div>
          )}

          {connectTab === "hooks" && (
            <div className="space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#525252]">
                    Claude Code Stop Gate (.claude/settings.json)
                  </span>
                  <CopyButton value={claudeStopHookSnippet} label="Copy JSON" />
                </div>
                <pre className="overflow-x-auto rounded-[2px] border border-white/10 bg-[#0E0E0E] p-3.5 font-mono text-[12px] leading-[1.55] text-[#E5E5E5]">
                  <code>{claudeStopHookSnippet}</code>
                </pre>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#525252]">
                    Git Pre-Push Gate (.git/hooks/pre-push)
                  </span>
                  <CopyButton value={gitPrePushHookSnippet} label="Copy Script" />
                </div>
                <pre className="overflow-x-auto rounded-[2px] border border-white/10 bg-[#0E0E0E] p-3.5 font-mono text-[12px] leading-[1.55] text-[#D4D4D4]">
                  <code>{gitPrePushHookSnippet}</code>
                </pre>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
