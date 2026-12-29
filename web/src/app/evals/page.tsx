import type { Metadata } from "next";
import { EvalsClient } from "@/components/EvalsClient";
import { getEvalsIndex } from "@/lib/evals";

export const metadata: Metadata = {
  title: "Verification Gate & Skill Evals — Pluto",
  description:
    "Inspect agent diffs for skipped tests, tautologies, and swallowed errors, and compare raw model prompts against SKILL.md benchmarks.",
};

export default function EvalsPage() {
  const index = getEvalsIndex();
  return <EvalsClient index={index} />;
}
