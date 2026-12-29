"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import {
  DEFAULT_GITHUB_REPO,
  type EcosystemSkill,
  type SkillSummary,
} from "@/lib/types";

export type ConnectTab = "cli" | "agents" | "mcp" | "hooks";

interface PlutoContextValue {
  skills: SkillSummary[];
  ecosystem: EcosystemSkill[];
  selectedSlugs: string[];
  toggleSkill: (slug: string) => void;
  setSelectedSlugs: (slugs: string[]) => void;
  repoSlug: string;
  setRepoSlug: (repo: string) => void;
  searchOpen: boolean;
  setSearchOpen: (open: boolean) => void;
  connectOpen: boolean;
  connectTab: ConnectTab;
  openConnect: (tab?: ConnectTab) => void;
  closeConnect: () => void;
}

const PlutoContext = createContext<PlutoContextValue | null>(null);

const STORAGE_STACK_KEY = "pluto:agents-stack:v1";
const STORAGE_REPO_KEY = "pluto:repo-slug:v1";
const STORAGE_EVENT = "pluto:storage-sync";
const DEFAULT_STACK = ["nextjs", "typescript", "monochrome-editorial"];
const DEFAULT_STACK_SERIALIZED = JSON.stringify(DEFAULT_STACK);

function subscribeStorage(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(STORAGE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(STORAGE_EVENT, callback);
  };
}

function readRawStack(): string {
  try {
    return window.localStorage.getItem(STORAGE_STACK_KEY) ?? DEFAULT_STACK_SERIALIZED;
  } catch {
    return DEFAULT_STACK_SERIALIZED;
  }
}

function readRepoSlug(): string {
  try {
    const saved = window.localStorage.getItem(STORAGE_REPO_KEY);
    return saved && saved.trim() ? saved.trim() : DEFAULT_GITHUB_REPO;
  } catch {
    return DEFAULT_GITHUB_REPO;
  }
}

export function PlutoProvider({
  skills,
  ecosystem,
  children,
}: {
  skills: SkillSummary[];
  ecosystem: EcosystemSkill[];
  children: ReactNode;
}) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [connectOpen, setConnectOpen] = useState(false);
  const [connectTab, setConnectTab] = useState<ConnectTab>("cli");

  const validSlugs = useMemo(
    () => new Set(skills.map((s) => s.slug)),
    [skills]
  );

  const rawStack = useSyncExternalStore(
    subscribeStorage,
    readRawStack,
    () => DEFAULT_STACK_SERIALIZED
  );

  const selectedSlugs = useMemo(() => {
    try {
      const parsed: unknown = JSON.parse(rawStack);
      if (Array.isArray(parsed)) {
        return parsed.filter(
          (item): item is string =>
            typeof item === "string" && validSlugs.has(item)
        );
      }
    } catch {
      // Ignore malformed storage
    }
    return DEFAULT_STACK.filter((slug) => validSlugs.has(slug));
  }, [rawStack, validSlugs]);

  const repoSlug = useSyncExternalStore(
    subscribeStorage,
    readRepoSlug,
    () => DEFAULT_GITHUB_REPO
  );

  const setSelectedSlugs = useCallback((slugs: string[]) => {
    try {
      window.localStorage.setItem(STORAGE_STACK_KEY, JSON.stringify(slugs));
      window.dispatchEvent(new Event(STORAGE_EVENT));
    } catch {
      // Ignore storage failures
    }
  }, []);

  const toggleSkill = useCallback(
    (slug: string) => {
      const next = selectedSlugs.includes(slug)
        ? selectedSlugs.filter((item) => item !== slug)
        : [...selectedSlugs, slug];
      setSelectedSlugs(next);
    },
    [selectedSlugs, setSelectedSlugs]
  );

  const setRepoSlug = useCallback((repo: string) => {
    try {
      window.localStorage.setItem(STORAGE_REPO_KEY, repo);
      window.dispatchEvent(new Event(STORAGE_EVENT));
    } catch {
      // Ignore storage failures
    }
  }, []);

  const openConnect = useCallback((tab: ConnectTab = "cli") => {
    setConnectTab(tab);
    setSearchOpen(false);
    setConnectOpen(true);
  }, []);

  const closeConnect = useCallback(() => {
    setConnectOpen(false);
  }, []);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.isContentEditable;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setConnectOpen(false);
        setSearchOpen((prev) => !prev);
        return;
      }

      if (e.key === "/" && !isTyping && !connectOpen && !searchOpen) {
        e.preventDefault();
        setSearchOpen(true);
        return;
      }

      if (e.key === "Escape") {
        if (searchOpen) setSearchOpen(false);
        if (connectOpen) setConnectOpen(false);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [connectOpen, searchOpen]);

  const value = useMemo<PlutoContextValue>(
    () => ({
      skills,
      ecosystem,
      selectedSlugs,
      toggleSkill,
      setSelectedSlugs,
      repoSlug,
      setRepoSlug,
      searchOpen,
      setSearchOpen,
      connectOpen,
      connectTab,
      openConnect,
      closeConnect,
    }),
    [
      skills,
      ecosystem,
      selectedSlugs,
      toggleSkill,
      setSelectedSlugs,
      repoSlug,
      setRepoSlug,
      searchOpen,
      connectOpen,
      connectTab,
      openConnect,
      closeConnect,
    ]
  );

  return (
    <PlutoContext.Provider value={value}>{children}</PlutoContext.Provider>
  );
}

export function usePluto() {
  const ctx = useContext(PlutoContext);
  if (!ctx) {
    throw new Error("usePluto must be used within PlutoProvider");
  }
  return ctx;
}
