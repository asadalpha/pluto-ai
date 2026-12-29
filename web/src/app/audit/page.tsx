import { Suspense } from "react";
import type { Metadata } from "next";
import { AuditClient } from "@/components/AuditClient";

export const metadata: Metadata = {
  title: "Security Audit — Pluto",
  description:
    "Inspect live deployments, public GitHub repositories, SKILL.md manifests, and agent-generated diffs for exposed secrets, open database RLS, missing auth guards, and supply-chain risks.",
};

async function AuditLoader({
  searchParams,
}: {
  searchParams: Promise<{ target?: string; repo?: string; url?: string }>;
}) {
  const params = await searchParams;
  const initialTarget = (params.target ?? params.repo ?? params.url ?? "").trim();
  return <AuditClient initialTarget={initialTarget} />;
}

export default function AuditPage({
  searchParams,
}: {
  searchParams: Promise<{ target?: string; repo?: string; url?: string }>;
}) {
  return (
    <Suspense fallback={<AuditClient />}>
      <AuditLoader searchParams={searchParams} />
    </Suspense>
  );
}
