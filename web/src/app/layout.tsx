import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { CommandSearch } from "@/components/CommandSearch";
import { ConnectModal } from "@/components/ConnectModal";
import { PlutoProvider } from "@/components/PlutoContext";
import { getAllEcosystemSkills } from "@/data/ecosystem";
import { getAllSkillSummaries } from "@/lib/skills";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Pluto — Minimal Agent Skills Hub",
  description:
    "Ultra-minimal, GitHub-backed Agent Skills Hub and open SKILL.md repository wired with AGENTS.md, llms.txt, and MCP.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  const skills = getAllSkillSummaries();
  const ecosystem = getAllEcosystemSkills();

  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-[#080808] font-sans text-[#F5F5F5] flex flex-col relative selection:bg-[#F5F5F5] selection:text-[#080808]">
        {/* Pre-baked micro-dither overlay (zero SVG filter repaint overhead) */}
        <div
          aria-hidden="true"
          className="pluto-dither-overlay pointer-events-none fixed inset-0 z-40"
        />

        <PlutoProvider skills={skills} ecosystem={ecosystem}>
          <div className="relative z-10 flex min-h-full flex-1 flex-col">
            {children}
          </div>
          <CommandSearch />
          <ConnectModal />
        </PlutoProvider>
      </body>
    </html>
  );
}
