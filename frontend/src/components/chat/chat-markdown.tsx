"use client";

import { Fragment, type ReactNode } from "react";

interface ChatMarkdownProps {
  content: string;
  validLabels?: Set<string>;
  onCitationClick?: (label: string) => void;
}

const INLINE_TOKEN_RE = /(\*\*[^*]+\*\*|`[^`]+`|\[(?:S\d+(?:\s*,\s*S\d+)*)\])/g;
const BULLET_LINE_RE = /^(?:[-*•])\s+(.+)$/;
const ORDERED_LINE_RE = /^\d+\.\s+(.+)$/;
const HEADING_LINE_RE = /^#{1,3}\s+(.+)$/;

/**
 * Lightweight, XSS-safe Markdown + interactive [S#] citation renderer
 * for grounded AI Chat responses.
 */
export function ChatMarkdown({
  content,
  validLabels,
  onCitationClick,
}: ChatMarkdownProps) {
  const renderInline = (text: string, keyPrefix: string): ReactNode[] => {
    const parts: ReactNode[] = [];
    let lastIndex = 0;

    for (const match of text.matchAll(INLINE_TOKEN_RE)) {
      const idx = match.index ?? 0;
      if (idx > lastIndex) {
        parts.push(text.slice(lastIndex, idx));
      }

      const token = match[0];
      const key = `${keyPrefix}-${idx}`;

      if (token.startsWith("**") && token.endsWith("**")) {
        const inner = token.slice(2, -2);
        parts.push(
          <strong key={key} className="font-semibold text-[var(--foreground)]">
            {renderInline(inner, `${key}-b`)}
          </strong>
        );
      } else if (token.startsWith("`") && token.endsWith("`")) {
        parts.push(
          <code
            key={key}
            className="rounded-md border border-[var(--border)] bg-[var(--surface)]/80 px-1.5 py-0.5 font-mono text-[12px] text-[var(--foreground)]"
          >
            {token.slice(1, -1)}
          </code>
        );
      } else if (token.startsWith("[S") && token.endsWith("]")) {
        const labels = token.slice(1, -1).match(/S\d+/g) ?? [];
        parts.push(
          <span key={key} className="inline-flex items-center gap-0.5 align-baseline">
            {labels.map((label, labelIdx) => {
              const interactive =
                Boolean(onCitationClick) && (!validLabels || validLabels.has(label));
              return interactive ? (
                <button
                  key={`${key}-${label}-${labelIdx}`}
                  type="button"
                  onClick={() => onCitationClick?.(label)}
                  title={`Inspect source [${label}]`}
                  className="mx-0.5 inline-flex -translate-y-[1px] items-center rounded-md border border-[var(--primary)]/50 bg-[var(--primary)]/15 px-1.5 py-[1px] font-[family-name:var(--font-space)] font-semibold text-[10px] font-medium leading-tight text-[var(--primary-deep)] transition-all hover:scale-105 hover:border-[var(--primary)] hover:bg-[var(--primary)] hover:text-[var(--primary-foreground)] cursor-pointer"
                >
                  {label}
                </button>
              ) : (
                <span
                  key={`${key}-${label}-${labelIdx}`}
                  className="mx-0.5 inline-flex -translate-y-[1px] items-center rounded-md border border-[var(--border)] bg-[var(--surface)]/70 px-1.5 py-[1px] font-[family-name:var(--font-space)] font-semibold text-[10px] font-medium leading-tight text-[var(--muted-foreground)]"
                >
                  {label}
                </span>
              );
            })}
          </span>
        );
      } else {
        parts.push(token);
      }

      lastIndex = idx + token.length;
    }

    if (lastIndex < text.length) {
      parts.push(text.slice(lastIndex));
    }

    return parts;
  };

  const lines = content.replace(/\r\n/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i].trim();

    if (!line) {
      i += 1;
      continue;
    }

    const headingMatch = line.match(HEADING_LINE_RE);
    if (headingMatch) {
      blocks.push(
        <h4
          key={`h-${i}`}
          className="pt-1 font-[family-name:var(--font-crimson)] text-[18px] font-bold tracking-tight text-[var(--foreground)] dark:text-white"
        >
          {renderInline(headingMatch[1], `h-${i}`)}
        </h4>
      );
      i += 1;
      continue;
    }

    if (BULLET_LINE_RE.test(line)) {
      const items: string[] = [];
      const startIdx = i;
      while (i < lines.length) {
        const m = lines[i].trim().match(BULLET_LINE_RE);
        if (!m) break;
        items.push(m[1]);
        i += 1;
      }
      blocks.push(
        <ul
          key={`ul-${startIdx}`}
          className="space-y-2 pl-4.5 list-disc marker:text-[var(--primary-deep)]"
        >
          {items.map((item, idx) => (
            <li key={`ul-${startIdx}-${idx}`} className="leading-relaxed">
              {renderInline(item, `ul-${startIdx}-${idx}`)}
            </li>
          ))}
        </ul>
      );
      continue;
    }

    if (ORDERED_LINE_RE.test(line)) {
      const items: string[] = [];
      const startIdx = i;
      while (i < lines.length) {
        const m = lines[i].trim().match(ORDERED_LINE_RE);
        if (!m) break;
        items.push(m[1]);
        i += 1;
      }
      blocks.push(
        <ol
          key={`ol-${startIdx}`}
          className="space-y-2 pl-5 list-decimal marker:font-mono marker:text-xs marker:font-semibold marker:text-[var(--primary-deep)]"
        >
          {items.map((item, idx) => (
            <li key={`ol-${startIdx}-${idx}`} className="leading-relaxed">
              {renderInline(item, `ol-${startIdx}-${idx}`)}
            </li>
          ))}
        </ol>
      );
      continue;
    }

    const paragraphLines: string[] = [];
    const startIdx = i;
    while (i < lines.length) {
      const current = lines[i].trim();
      if (
        !current ||
        HEADING_LINE_RE.test(current) ||
        BULLET_LINE_RE.test(current) ||
        ORDERED_LINE_RE.test(current)
      ) {
        break;
      }
      paragraphLines.push(current);
      i += 1;
    }

    blocks.push(
      <p key={`p-${startIdx}`} className="leading-[1.7] text-[var(--foreground)]/95">
        {paragraphLines.map((pLine, idx) => (
          <Fragment key={`p-${startIdx}-${idx}`}>
            {idx > 0 ? <br /> : null}
            {renderInline(pLine, `p-${startIdx}-${idx}`)}
          </Fragment>
        ))}
      </p>
    );
  }

  return <div className="space-y-3 text-[14px]">{blocks}</div>;
}
