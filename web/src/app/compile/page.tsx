import type { Metadata } from "next";
import { CompileClient } from "@/components/CompileClient";

export const metadata: Metadata = {
  title: "Context Compiler & Rule Sync — Pluto",
  description:
    "Measure AGENTS.md token overhead, detect contradictory directives, compile configs for AGENTS.md, CLAUDE.md, Cursor, Copilot, and Gemini CLI, and generate pluto.lock.json.",
};

export default function CompilePage() {
  return <CompileClient />;
}
