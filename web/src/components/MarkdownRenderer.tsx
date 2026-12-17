"use client";

import { useState, type ReactNode } from "react";

interface MarkdownRendererProps {
  markdown: string;
}

function CopyCodeButton({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard blocked in non-secure context
    }
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="text-[11px] uppercase tracking-[0.08em] text-[#6E6E6E] hover:text-[#F5F5F5] transition-colors focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#F5F5F5]"
    >
      {copied ? "Copied" : "Copy"}
    </button>
  );
}

function renderInline(text: string): ReactNode[] {
  const tokens: ReactNode[] = [];
  const pattern =
    /(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\([^)]+\))/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      tokens.push(text.slice(lastIndex, match.index));
    }

    const token = match[0];
    if (token.startsWith("`") && token.endsWith("`")) {
      tokens.push(
        <code
          key={key++}
          className="rounded-[2px] border border-white/10 bg-white/[0.04] px-1.5 py-0.5 font-mono text-[0.86em] text-[#F5F5F5]"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith("**") && token.endsWith("**")) {
      tokens.push(
        <strong key={key++} className="font-medium text-[#F5F5F5]">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith("*") && token.endsWith("*")) {
      tokens.push(
        <em key={key++} className="italic text-[#D4D4D4]">
          {token.slice(1, -1)}
        </em>
      );
    } else if (token.startsWith("[")) {
      const splitIdx = token.indexOf("](");
      if (splitIdx !== -1) {
        const label = token.slice(1, splitIdx);
        const href = token.slice(splitIdx + 2, -1);
        const isSafeHref =
          href.startsWith("http://") ||
          href.startsWith("https://") ||
          href.startsWith("/") ||
          href.startsWith("#");
        tokens.push(
          isSafeHref ? (
            <a
              key={key++}
              href={href}
              target={href.startsWith("http") ? "_blank" : undefined}
              rel={href.startsWith("http") ? "noopener noreferrer" : undefined}
              className="text-[#F5F5F5] underline decoration-white/25 underline-offset-4 hover:decoration-white transition-colors"
            >
              {label}
            </a>
          ) : (
            <span key={key++}>{label}</span>
          )
        );
      } else {
        tokens.push(token);
      }
    }

    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < text.length) {
    tokens.push(text.slice(lastIndex));
  }

  return tokens;
}

type Block =
  | { type: "h1"; text: string }
  | { type: "h2"; text: string }
  | { type: "h3"; text: string }
  | { type: "code"; lang: string; code: string }
  | { type: "blockquote"; lines: string[] }
  | { type: "ul"; items: { text: string; children: string[] }[] }
  | { type: "ol"; items: { num: string; text: string; children: string[] }[] }
  | { type: "hr" }
  | { type: "p"; text: string };

function parseBlocks(markdown: string): Block[] {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const blocks: Block[] = [];
  let i = 0;

  while (i < lines.length) {
    const startI = i;
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Fenced code block (with optional indentation inside list items)
    if (trimmed.startsWith("```")) {
      const lang = trimmed.slice(3).trim();
      const indent = line.match(/^(\s*)/)?.[1].length ?? 0;
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        const rawCodeLine = lines[i];
        codeLines.push(
          indent > 0 && rawCodeLine.startsWith(" ".repeat(indent))
            ? rawCodeLine.slice(indent)
            : rawCodeLine
        );
        i++;
      }
      i++; // skip closing ```
      blocks.push({ type: "code", lang, code: codeLines.join("\n") });
      continue;
    }

    if (trimmed === "---" || trimmed === "***") {
      blocks.push({ type: "hr" });
      i++;
      continue;
    }

    if (trimmed.startsWith("# ")) {
      blocks.push({ type: "h1", text: trimmed.slice(2).trim() });
      i++;
      continue;
    }
    if (trimmed.startsWith("## ")) {
      blocks.push({ type: "h2", text: trimmed.slice(3).trim() });
      i++;
      continue;
    }
    if (trimmed.startsWith("### ")) {
      blocks.push({ type: "h3", text: trimmed.slice(4).trim() });
      i++;
      continue;
    }

    if (trimmed.startsWith("> ")) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith("> ")) {
        quoteLines.push(lines[i].trim().slice(2));
        i++;
      }
      blocks.push({ type: "blockquote", lines: quoteLines });
      continue;
    }

    if (/^[-*]\s+/.test(trimmed)) {
      const baseIndent = line.match(/^(\s*)/)?.[1].length ?? 0;
      const items: { text: string; children: string[] }[] = [];
      while (i < lines.length) {
        const cur = lines[i];
        const curTrim = cur.trim();
        const curIndent = cur.match(/^(\s*)/)?.[1].length ?? 0;
        if (
          /^[-*]\s+/.test(curTrim) &&
          (items.length === 0 || curIndent <= baseIndent)
        ) {
          items.push({ text: curTrim.replace(/^[-*]\s+/, ""), children: [] });
          i++;
        } else if (
          items.length > 0 &&
          /^[-*]\s+/.test(curTrim) &&
          curIndent > baseIndent
        ) {
          items[items.length - 1].children.push(
            curTrim.replace(/^[-*]\s+/, "")
          );
          i++;
        } else if (!curTrim) {
          break;
        } else if (
          items.length > 0 &&
          curIndent > baseIndent &&
          !curTrim.startsWith("```")
        ) {
          items[items.length - 1].text += " " + curTrim;
          i++;
        } else {
          break;
        }
      }
      if (items.length > 0) {
        blocks.push({ type: "ul", items });
      }
      if (i === startI) i++;
      continue;
    }

    if (/^\d+\.\s+/.test(trimmed)) {
      const baseIndent = line.match(/^(\s*)/)?.[1].length ?? 0;
      const items: { num: string; text: string; children: string[] }[] = [];
      while (i < lines.length) {
        const cur = lines[i];
        const curTrim = cur.trim();
        const curIndent = cur.match(/^(\s*)/)?.[1].length ?? 0;
        const numMatch = curTrim.match(/^(\d+)\.\s+(.*)$/);
        if (numMatch && (items.length === 0 || curIndent <= baseIndent)) {
          items.push({
            num: numMatch[1],
            text: numMatch[2],
            children: [],
          });
          i++;
        } else if (
          items.length > 0 &&
          /^[-*]\s+/.test(curTrim) &&
          curIndent > baseIndent
        ) {
          items[items.length - 1].children.push(
            curTrim.replace(/^[-*]\s+/, "")
          );
          i++;
        } else if (!curTrim) {
          break;
        } else if (
          items.length > 0 &&
          curIndent > baseIndent &&
          !curTrim.startsWith("```")
        ) {
          items[items.length - 1].children.push(curTrim);
          i++;
        } else {
          break;
        }
      }
      if (items.length > 0) {
        blocks.push({ type: "ol", items });
      }
      if (i === startI) i++;
      continue;
    }

    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== "" &&
      !lines[i].trim().startsWith("#") &&
      !lines[i].trim().startsWith("```") &&
      !lines[i].trim().startsWith("> ") &&
      !/^[-*]\s+/.test(lines[i].trim()) &&
      !/^\d+\.\s+/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i].trim());
      i++;
    }
    if (paraLines.length > 0) {
      blocks.push({ type: "p", text: paraLines.join(" ") });
    }
    if (i === startI) {
      i++;
    }
  }

  return blocks;
}

export function MarkdownRenderer({ markdown }: MarkdownRendererProps) {
  const blocks = parseBlocks(markdown);

  return (
    <div className="space-y-6 text-[15px] leading-[1.7] text-[#C8C8C8]">
      {blocks.map((block, idx) => {
        switch (block.type) {
          case "h1":
            // Skip duplicate top H1 if already rendered in page header
            if (idx === 0) return null;
            return (
              <h1
                key={idx}
                className="pt-4 text-2xl font-medium tracking-[-0.02em] text-[#F5F5F5]"
              >
                {renderInline(block.text)}
              </h1>
            );
          case "h2":
            return (
              <h2
                key={idx}
                className="border-t border-white/[0.07] pt-7 text-[11px] font-medium uppercase tracking-[0.09em] text-[#7A7A7A]"
              >
                {renderInline(block.text)}
              </h2>
            );
          case "h3":
            return (
              <h3
                key={idx}
                className="pt-2 text-[15px] font-medium text-[#F5F5F5]"
              >
                {renderInline(block.text)}
              </h3>
            );
          case "hr":
            return <hr key={idx} className="border-white/[0.08]" />;
          case "blockquote":
            return (
              <blockquote
                key={idx}
                className="border-l border-white/20 pl-4 text-[#A3A3A3]"
              >
                {block.lines.map((l, j) => (
                  <p key={j}>{renderInline(l)}</p>
                ))}
              </blockquote>
            );
          case "code":
            return (
              <div
                key={idx}
                className="overflow-hidden rounded-[2px] border border-white/[0.09] bg-[#0D0D0D]"
              >
                <div className="flex items-center justify-between border-b border-white/[0.07] px-3.5 py-2">
                  <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-[#525252]">
                    {block.lang || "text"}
                  </span>
                  <CopyCodeButton code={block.code} />
                </div>
                <pre className="overflow-x-auto p-4 font-mono text-[13px] leading-[1.6] text-[#E5E5E5]">
                  <code>{block.code}</code>
                </pre>
              </div>
            );
          case "ul":
            return (
              <ul key={idx} className="space-y-2.5 pl-4">
                {block.items.map((item, j) => (
                  <li key={j} className="relative pl-3 before:absolute before:left-0 before:top-[0.68em] before:h-1 before:w-1 before:rounded-full before:bg-[#525252]">
                    <div>{renderInline(item.text)}</div>
                    {item.children.length > 0 && (
                      <ul className="mt-2 space-y-1.5 pl-3 text-[#A3A3A3]">
                        {item.children.map((child, k) => (
                          <li key={k} className="relative pl-3 before:absolute before:left-0 before:top-[0.68em] before:h-[1px] before:w-1.5 before:bg-[#525252]">
                            {renderInline(child)}
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                ))}
              </ul>
            );
          case "ol":
            return (
              <ol key={idx} className="space-y-4">
                {block.items.map((item, j) => (
                  <li key={j} className="flex gap-3">
                    <span className="mt-0.5 shrink-0 font-mono text-[12px] text-[#525252]">
                      {item.num.padStart(2, "0")}
                    </span>
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="text-[#D4D4D4]">{renderInline(item.text)}</div>
                      {item.children.length > 0 && (
                        <ul className="space-y-1.5 pl-1 text-[14px] text-[#A8A8A8]">
                          {item.children.map((child, k) => (
                            <li
                              key={k}
                              className="relative pl-3.5 before:absolute before:left-0 before:top-[0.68em] before:h-[1px] before:w-2 before:bg-[#444444]"
                            >
                              {renderInline(child)}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </li>
                ))}
              </ol>
            );
          case "p":
            return <p key={idx}>{renderInline(block.text)}</p>;
        }
      })}
    </div>
  );
}
