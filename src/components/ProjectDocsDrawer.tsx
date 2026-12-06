import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import overviewDoc from '../../docs/01-project-overview.md?raw';
import userGuideDoc from '../../docs/02-user-guide.md?raw';
import techArchitectureDoc from '../../docs/03-tech-architecture.md?raw';
import engineeringSkillsDoc from '../../docs/04-engineering-skills.md?raw';
import type { Locale } from '../types/clinical';
import { BookOpenIcon, CheckIcon, CloseIcon, CopyIcon } from './Icons';

export interface ProjectDocEntry {
  readonly id: string;
  readonly index: 0 | 1 | 2 | 3;
  readonly filename: string;
  readonly tabLabel: Readonly<Record<Locale, string>>;
  readonly subtitle: Readonly<Record<Locale, string>>;
  readonly content: string;
}

export const PROJECT_DOCS_CATALOG: readonly ProjectDocEntry[] = [
  {
    id: 'overview',
    index: 0,
    filename: 'docs/01-project-overview.md',
    tabLabel: { vi: '01 Tổng Quan', en: '01 Overview' },
    subtitle: {
      vi: 'Bài toán lâm sàng, 3D OCT 4.2mm, Thế Giới Sống BS. Linh & ROI',
      en: 'Domain Problem, 4.2mm 3D OCT Twin, Dr. Linh Living World & ROI',
    },
    content: overviewDoc,
  },
  {
    id: 'user-guide',
    index: 1,
    filename: 'docs/02-user-guide.md',
    tabLabel: { vi: '02 Hướng Dẫn', en: '02 User Guide' },
    subtitle: {
      vi: 'Điều khiển 3D, Thanh BS. Linh 4 Pha, Fitzpatrick I-VI & Suite 409',
      en: '3D Controls, Dr. Linh 4-Phase Bar, Fitzpatrick I-VI & Suite 409',
    },
    content: userGuideDoc,
  },
  {
    id: 'tech-architecture',
    index: 2,
    filename: 'docs/03-tech-architecture.md',
    tabLabel: { vi: '03 Công Nghệ', en: '03 Tech Stack' },
    subtitle: {
      vi: 'React 19, Three.js r187, .NET 10, 5 GLSL Shaders, 60 FPS & OWASP CSP',
      en: 'React 19, Three.js r187, .NET 10, 5 GLSL Shaders, 60 FPS & OWASP CSP',
    },
    content: techArchitectureDoc,
  },
  {
    id: 'engineering-skills',
    index: 3,
    filename: 'docs/04-engineering-skills.md',
    tabLabel: { vi: '04 Kỹ Năng', en: '04 Skills' },
    subtitle: {
      vi: 'Ma trận năng lực Solution Architect, Quang sinh học & Kiểm thử Parity',
      en: 'Solution Architect Matrix, Photobiology Math & Cross-Stack Parity',
    },
    content: engineeringSkillsDoc,
  },
] as const;

type MarkdownBlock =
  | { readonly type: 'heading'; readonly level: 1 | 2 | 3 | 4; readonly text: string; readonly slug: string }
  | { readonly type: 'paragraph'; readonly text: string }
  | { readonly type: 'blockquote'; readonly lines: readonly string[] }
  | { readonly type: 'code'; readonly lang: string; readonly code: string }
  | { readonly type: 'ul'; readonly items: readonly string[] }
  | { readonly type: 'ol'; readonly items: readonly string[] }
  | { readonly type: 'table'; readonly headers: readonly string[]; readonly alignments: readonly ('left' | 'center' | 'right')[]; readonly rows: readonly (readonly string[])[] }
  | { readonly type: 'hr' };

export interface DocSectionAnchor {
  readonly slug: string;
  readonly text: string;
}

function slugifyHeading(raw: string, used: Set<string>): string {
  const base = raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .slice(0, 56) || 'section';

  let candidate = base;
  let counter = 2;
  while (used.has(candidate)) {
    candidate = `${base}-${counter}`;
    counter += 1;
  }
  used.add(candidate);
  return candidate;
}

function splitTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  return trimmed.split('|').map((cell) => cell.trim());
}

function isTableSeparatorLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes('|') || !trimmed.includes('-')) return false;
  const cells = splitTableRow(trimmed);
  return cells.length > 0 && cells.every((c) => /^:?-{3,}:?$/.test(c));
}

function parseTableAlignments(line: string): ('left' | 'center' | 'right')[] {
  return splitTableRow(line).map((cell) => {
    const starts = cell.startsWith(':');
    const ends = cell.endsWith(':');
    if (starts && ends) return 'center';
    if (ends) return 'right';
    return 'left';
  });
}

function parseMarkdownBlocks(rawContent: string): {
  blocks: MarkdownBlock[];
  sections: DocSectionAnchor[];
} {
  const clean = rawContent.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
  const lines = clean.split('\n');
  const blocks: MarkdownBlock[] = [];
  const sections: DocSectionAnchor[] = [];
  const usedSlugs = new Set<string>();

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (trimmed === '') {
      i += 1;
      continue;
    }

    // Fenced code block
    if (trimmed.startsWith('```')) {
      const lang = trimmed.slice(3).trim() || 'text';
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1;
      blocks.push({ type: 'code', lang, code: codeLines.join('\n') });
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push({ type: 'hr' });
      i += 1;
      continue;
    }

    // Heading (# .. ####)
    const headingMatch = /^(#{1,4})\s+(.+)$/.exec(trimmed);
    if (headingMatch) {
      const level = headingMatch[1].length as 1 | 2 | 3 | 4;
      const text = headingMatch[2].trim();
      const slug = slugifyHeading(text, usedSlugs);
      blocks.push({ type: 'heading', level, text, slug });
      if (level === 2) {
        sections.push({ slug, text });
      }
      i += 1;
      continue;
    }

    // Blockquote
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i += 1;
      }
      blocks.push({ type: 'blockquote', lines: quoteLines });
      continue;
    }

    // GFM Table
    if (
      trimmed.includes('|') &&
      i + 1 < lines.length &&
      isTableSeparatorLine(lines[i + 1])
    ) {
      const headers = splitTableRow(line);
      const alignments = parseTableAlignments(lines[i + 1]);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim() !== '' && lines[i].includes('|')) {
        rows.push(splitTableRow(lines[i]));
        i += 1;
      }
      blocks.push({ type: 'table', headers, alignments, rows });
      continue;
    }

    // Unordered list
    if (/^[-*]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length) {
        const cur = lines[i];
        const curTrim = cur.trim();
        if (/^[-*]\s+/.test(curTrim)) {
          items.push(curTrim.replace(/^[-*]\s+/, ''));
          i += 1;
        } else if (cur.startsWith('  ') && curTrim !== '' && !curTrim.startsWith('```') && items.length > 0) {
          items[items.length - 1] = `${items[items.length - 1]} ${curTrim}`;
          i += 1;
        } else {
          break;
        }
      }
      blocks.push({ type: 'ul', items });
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length) {
        const cur = lines[i];
        const curTrim = cur.trim();
        if (/^\d+\.\s+/.test(curTrim)) {
          items.push(curTrim.replace(/^\d+\.\s+/, ''));
          i += 1;
        } else if (cur.startsWith('  ') && curTrim !== '' && !curTrim.startsWith('```') && items.length > 0) {
          items[items.length - 1] = `${items[items.length - 1]} ${curTrim}`;
          i += 1;
        } else {
          break;
        }
      }
      blocks.push({ type: 'ol', items });
      continue;
    }

    // Paragraph (coalesce contiguous non-special lines)
    const paraLines: string[] = [];
    while (i < lines.length) {
      const curTrim = lines[i].trim();
      if (
        curTrim === '' ||
        curTrim.startsWith('```') ||
        curTrim.startsWith('>') ||
        /^(#{1,4})\s+/.test(curTrim) ||
        /^(-{3,}|\*{3,}|_{3,})$/.test(curTrim) ||
        /^[-*]\s+/.test(curTrim) ||
        /^\d+\.\s+/.test(curTrim) ||
        (curTrim.includes('|') && i + 1 < lines.length && isTableSeparatorLine(lines[i + 1]))
      ) {
        break;
      }
      paraLines.push(curTrim);
      i += 1;
    }
    if (paraLines.length > 0) {
      blocks.push({ type: 'paragraph', text: paraLines.join(' ') });
    } else {
      i += 1;
    }
  }

  return { blocks, sections };
}

function isSafeHttpUrl(url: string): boolean {
  return /^https?:\/\/[^\s<>]+$/i.test(url.trim());
}

/**
 * Pure React JSX inline Markdown parser (`code`, **bold**, *italic*, [link](https://...)).
 * Strictly pure React JSX nodes with zero raw HTML string injection.
 */
function renderInlineMarkdown(text: string, keyPrefix: string): ReactNode[] {
  const tokenRegex = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*\n]+\*|\[[^\]]+\]\([^)]+\))/g;
  const nodes: ReactNode[] = [];
  let lastIndex = 0;
  let tokenIdx = 0;

  let match = tokenRegex.exec(text);
  while (match !== null) {
    if (match.index > lastIndex) {
      nodes.push(
        <Fragment key={`${keyPrefix}-t-${tokenIdx}`}>
          {text.slice(lastIndex, match.index)}
        </Fragment>,
      );
      tokenIdx += 1;
    }

    const token = match[0];
    if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code
          key={`${keyPrefix}-c-${tokenIdx}`}
          className="font-mono-tech rounded px-1.5 py-0.5 text-[11.5px] font-medium"
          style={{
            backgroundColor: 'var(--accent-soft)',
            color: 'var(--accent-strong)',
          }}
        >
          {token.slice(1, -1)}
        </code>,
      );
    } else if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(
        <strong
          key={`${keyPrefix}-b-${tokenIdx}`}
          className="font-semibold"
          style={{ color: 'var(--ink)' }}
        >
          {renderInlineMarkdown(token.slice(2, -2), `${keyPrefix}-bi-${tokenIdx}`)}
        </strong>,
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      nodes.push(
        <em key={`${keyPrefix}-i-${tokenIdx}`} className="italic">
          {token.slice(1, -1)}
        </em>,
      );
    } else if (token.startsWith('[')) {
      const linkMatch = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(token);
      if (linkMatch && isSafeHttpUrl(linkMatch[2])) {
        nodes.push(
          <a
            key={`${keyPrefix}-a-${tokenIdx}`}
            href={linkMatch[2]}
            target="_blank"
            rel="noopener noreferrer"
            className="underline decoration-1 underline-offset-2 font-medium"
            style={{ color: 'var(--accent-strong)' }}
          >
            {linkMatch[1]}
          </a>,
        );
      } else {
        nodes.push(
          <Fragment key={`${keyPrefix}-l-${tokenIdx}`}>{linkMatch ? linkMatch[1] : token}</Fragment>,
        );
      }
    }

    tokenIdx += 1;
    lastIndex = match.index + token.length;
    match = tokenRegex.exec(text);
  }

  if (lastIndex < text.length) {
    nodes.push(
      <Fragment key={`${keyPrefix}-tail`}>{text.slice(lastIndex)}</Fragment>,
    );
  }

  return nodes;
}

export interface ProjectDocsDrawerProps {
  readonly open: boolean;
  readonly locale: Locale;
  readonly onClose: () => void;
  readonly initialTabIndex?: 0 | 1 | 2 | 3;
}

export function ProjectDocsDrawer({
  open,
  locale,
  onClose,
  initialTabIndex = 0,
}: ProjectDocsDrawerProps) {
  const [activeTab, setActiveTab] = useState<number>(initialTabIndex);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  const activeDoc = PROJECT_DOCS_CATALOG[activeTab] ?? PROJECT_DOCS_CATALOG[0];

  const parsed = useMemo(
    () => (open ? parseMarkdownBlocks(activeDoc.content) : { blocks: [], sections: [] }),
    [open, activeDoc.content],
  );

  const wordCount = useMemo(
    () => (open ? activeDoc.content.trim().split(/\s+/).filter(Boolean).length : 0),
    [open, activeDoc.content],
  );

  const wasOpenRef = useRef<boolean>(false);

  // Dispatch tvt:pause-bg-webgl so background 3D stage uses 0% GPU while reading docs
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    if (open) {
      wasOpenRef.current = true;
      window.dispatchEvent(new CustomEvent('tvt:pause-bg-webgl', { detail: { paused: true } }));
      return () => {
        window.dispatchEvent(new CustomEvent('tvt:pause-bg-webgl', { detail: { paused: false } }));
      };
    }
    if (wasOpenRef.current) {
      wasOpenRef.current = false;
      window.dispatchEvent(new CustomEvent('tvt:pause-bg-webgl', { detail: { paused: false } }));
    }
    return undefined;
  }, [open]);

  // Body scroll lock + Escape key dismiss
  useEffect(() => {
    if (!open || typeof window === 'undefined') return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        ev.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [open, onClose]);

  // Reset article scroll position when switching tabs
  useEffect(() => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    }
  }, [activeTab]);

  if (!open) {
    return null;
  }

  const handleCopyMarkdown = async () => {
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(activeDoc.content);
      }
      setCopiedId(activeDoc.id);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === activeDoc.id ? null : prev));
      }, 2000);
    } catch {
      setCopiedId(null);
    }
  };

  const handleJumpSection = (slug: string) => {
    const rootEl = scrollContainerRef.current;
    if (!rootEl) return;
    const target = rootEl.querySelector<HTMLElement>(`[data-doc-section="${slug}"]`);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const isCopied = copiedId === activeDoc.id;

  return (
    <div
      className="no-print fixed inset-0 z-[60] flex items-center justify-center p-2.5 sm:p-5"
      style={{ backgroundColor: 'rgba(17, 16, 15, 0.64)' }}
      onClick={(ev) => {
        if (ev.target === ev.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={
          locale === 'vi'
            ? 'Tài liệu dự án & kiến trúc kỹ thuật LUMINA'
            : 'LUMINA Project Documentation & Engineering Dossier'
        }
        data-testid="project-docs-drawer"
        className="flex h-[min(92vh,840px)] w-[min(96vw,1080px)] flex-col overflow-hidden rounded-2xl border"
        style={{
          backgroundColor: 'var(--surface)',
          borderColor: 'var(--border-strong)',
          boxShadow: 'var(--shadow-float)',
          color: 'var(--ink)',
        }}
      >
        {/* Top Editorial Header */}
        <div
          className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3 sm:px-6 shrink-0"
          style={{
            borderColor: 'var(--border)',
            backgroundColor: 'var(--surface-elevated)',
          }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <span
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border"
              style={{
                borderColor: 'var(--border-strong)',
                backgroundColor: 'var(--accent-soft)',
                color: 'var(--accent-strong)',
              }}
            >
              <BookOpenIcon className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <div
                className="font-mono-tech text-[9.5px] font-semibold uppercase tracking-[0.16em]"
                style={{ color: 'var(--accent-strong)' }}
              >
                LUMINA v6.0 · ENGINEERING DOSSIER · 4 STANDALONE DOCS
              </div>
              <h2 className="font-serif-display text-lg sm:text-xl font-semibold leading-tight truncate">
                {locale === 'vi'
                  ? 'Tài Liệu Dự Án & Kiến Trúc Kỹ Thuật'
                  : 'Project Documentation & Architecture Dossier'}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="project-docs-copy"
              onClick={handleCopyMarkdown}
              className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-mono-tech text-[10.5px] font-semibold transition-colors cursor-pointer whitespace-nowrap"
              style={{
                borderColor: isCopied ? 'var(--sage)' : 'var(--border-strong)',
                backgroundColor: isCopied ? 'var(--sage-soft)' : 'var(--surface)',
                color: isCopied ? 'var(--sage)' : 'var(--ink)',
              }}
            >
              {isCopied ? (
                <CheckIcon className="h-3.5 w-3.5 shrink-0" />
              ) : (
                <CopyIcon className="h-3.5 w-3.5 shrink-0" />
              )}
              <span>
                {isCopied
                  ? locale === 'vi'
                    ? 'Đã chép MD'
                    : 'Copied MD'
                  : locale === 'vi'
                  ? 'Chép Markdown'
                  : 'Copy Markdown'}
              </span>
            </button>

            <button
              type="button"
              data-testid="project-docs-close"
              onClick={onClose}
              aria-label={locale === 'vi' ? 'Đóng tài liệu (Esc)' : 'Close documentation (Esc)'}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border transition-colors cursor-pointer"
              style={{
                borderColor: 'var(--border-strong)',
                backgroundColor: 'var(--surface)',
                color: 'var(--ink)',
              }}
            >
              <CloseIcon className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* 4 Standalone Document Tabs */}
        <div
          role="tablist"
          aria-label={locale === 'vi' ? 'Danh mục tài liệu dự án' : 'Project documentation chapters'}
          className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 border-b px-4 py-2.5 sm:px-6 shrink-0"
          style={{
            borderColor: 'var(--border)',
            backgroundColor: 'var(--bg-subtle)',
          }}
        >
          {PROJECT_DOCS_CATALOG.map((doc) => {
            const selected = doc.index === activeTab;
            return (
              <button
                key={doc.id}
                type="button"
                role="tab"
                aria-selected={selected}
                data-testid={`project-docs-tab-${doc.index}`}
                onClick={() => setActiveTab(doc.index)}
                className="flex flex-col items-start rounded-xl border px-3 py-2 text-left transition-colors cursor-pointer"
                style={{
                  backgroundColor: selected ? 'var(--ink)' : 'var(--surface)',
                  borderColor: selected ? 'var(--ink)' : 'var(--border)',
                  color: selected ? 'var(--bg)' : 'var(--ink)',
                }}
              >
                <span className="font-mono-tech text-[11px] font-bold tracking-wide whitespace-nowrap">
                  {doc.tabLabel[locale]}
                </span>
                <span
                  className="mt-0.5 text-[10px] leading-snug line-clamp-1 opacity-80"
                  style={{ color: selected ? 'var(--bg)' : 'var(--ink-muted)' }}
                >
                  {doc.filename.replace('docs/', '')}
                </span>
              </button>
            );
          })}
        </div>

        {/* Main Split Body: Quick Section Jump Rail + Scrollable Pure JSX Markdown Article */}
        <div className="flex flex-1 min-h-0 overflow-hidden">
          {/* Desktop Quick Section Jump Sidebar */}
          <aside
            aria-label={locale === 'vi' ? 'Mục lục nhanh' : 'Quick section jump'}
            className="hidden md:flex w-60 shrink-0 flex-col border-r p-4 overflow-y-auto scroll-contain"
            style={{
              borderColor: 'var(--border)',
              backgroundColor: 'var(--surface-elevated)',
            }}
          >
            <div
              className="font-mono-tech text-[9.5px] font-bold uppercase tracking-[0.14em]"
              style={{ color: 'var(--accent-strong)' }}
            >
              {locale === 'vi' ? 'Tệp Nguồn & Mục Lục' : 'Source & Sections'}
            </div>

            <div
              className="mt-2 rounded-xl border p-2.5 font-mono-tech text-[10px]"
              style={{
                borderColor: 'var(--border)',
                backgroundColor: 'var(--surface)',
                color: 'var(--ink-secondary)',
              }}
            >
              <div className="font-semibold truncate" style={{ color: 'var(--ink)' }}>
                {activeDoc.filename}
              </div>
              <div className="mt-1 flex items-center justify-between text-[9.5px]" style={{ color: 'var(--ink-muted)' }}>
                <span>~{wordCount} words</span>
                <span>WebGL Paused</span>
              </div>
            </div>

            <nav className="mt-4 space-y-1">
              {parsed.sections.map((sec) => (
                <button
                  key={sec.slug}
                  type="button"
                  onClick={() => handleJumpSection(sec.slug)}
                  className="block w-full rounded-lg px-2.5 py-1.5 text-left text-[11.5px] leading-snug transition-colors cursor-pointer hover:opacity-100"
                  style={{
                    color: 'var(--ink-secondary)',
                    backgroundColor: 'transparent',
                  }}
                >
                  {sec.text}
                </button>
              ))}
            </nav>

            <div
              className="mt-auto pt-4 border-t text-[10.5px] leading-relaxed"
              style={{
                borderColor: 'var(--border)',
                color: 'var(--ink-muted)',
              }}
            >
              {activeDoc.subtitle[locale]}
            </div>
          </aside>

          {/* Scrollable Article Pane */}
          <article
            ref={scrollContainerRef}
            className="flex-1 min-w-0 overflow-y-auto scroll-contain px-4 py-5 sm:px-7 sm:py-6"
            style={{ backgroundColor: 'var(--surface)' }}
          >
            {/* Mobile Section Jump Strip */}
            {parsed.sections.length > 0 && (
              <div className="mb-4 flex flex-wrap gap-1.5 md:hidden">
                {parsed.sections.map((sec) => (
                  <button
                    key={sec.slug}
                    type="button"
                    onClick={() => handleJumpSection(sec.slug)}
                    className="rounded-full border px-2.5 py-1 font-mono-tech text-[10px] font-medium cursor-pointer"
                    style={{
                      borderColor: 'var(--border-strong)',
                      backgroundColor: 'var(--surface-elevated)',
                      color: 'var(--ink-secondary)',
                    }}
                  >
                    {sec.text.split('/')[0].trim()}
                  </button>
                ))}
              </div>
            )}

            <div className="max-w-3xl space-y-4">
              {parsed.blocks.map((block, idx) => {
                const blockKey = `${activeDoc.id}-blk-${idx}`;

                if (block.type === 'hr') {
                  return (
                    <hr
                      key={blockKey}
                      className="my-5 border-t"
                      style={{ borderColor: 'var(--border)' }}
                    />
                  );
                }

                if (block.type === 'heading') {
                  if (block.level === 1) {
                    return (
                      <h1
                        key={blockKey}
                        data-doc-section={block.slug}
                        className="font-serif-display text-2xl sm:text-3xl font-semibold tracking-tight pb-2 border-b"
                        style={{
                          color: 'var(--ink)',
                          borderColor: 'var(--border)',
                        }}
                      >
                        {renderInlineMarkdown(block.text, blockKey)}
                      </h1>
                    );
                  }
                  if (block.level === 2) {
                    return (
                      <h2
                        key={blockKey}
                        data-doc-section={block.slug}
                        className="pt-3 font-serif-display text-xl sm:text-[22px] font-semibold leading-snug scroll-mt-4"
                        style={{ color: 'var(--ink)' }}
                      >
                        {renderInlineMarkdown(block.text, blockKey)}
                      </h2>
                    );
                  }
                  if (block.level === 3) {
                    return (
                      <h3
                        key={blockKey}
                        data-doc-section={block.slug}
                        className="pt-2 text-sm sm:text-[15px] font-bold tracking-wide"
                        style={{ color: 'var(--accent-strong)' }}
                      >
                        {renderInlineMarkdown(block.text, blockKey)}
                      </h3>
                    );
                  }
                  return (
                    <h4
                      key={blockKey}
                      data-doc-section={block.slug}
                      className="pt-1 font-mono-tech text-xs font-bold uppercase tracking-wider"
                      style={{ color: 'var(--ink-secondary)' }}
                    >
                      {renderInlineMarkdown(block.text, blockKey)}
                    </h4>
                  );
                }

                if (block.type === 'blockquote') {
                  return (
                    <blockquote
                      key={blockKey}
                      className="rounded-r-xl border-l-2 px-4 py-3 text-[13px] leading-relaxed space-y-1"
                      style={{
                        borderColor: 'var(--accent)',
                        backgroundColor: 'var(--surface-elevated)',
                        color: 'var(--ink-secondary)',
                      }}
                    >
                      {block.lines.map((line, lineIdx) => (
                        <p key={`${blockKey}-q-${lineIdx}`}>
                          {renderInlineMarkdown(line, `${blockKey}-q-${lineIdx}`)}
                        </p>
                      ))}
                    </blockquote>
                  );
                }

                if (block.type === 'code') {
                  return (
                    <div
                      key={blockKey}
                      className="overflow-hidden rounded-xl border"
                      style={{
                        borderColor: 'var(--border-strong)',
                        backgroundColor: 'var(--bg-subtle)',
                      }}
                    >
                      <div
                        className="flex items-center justify-between border-b px-3 py-1.5 font-mono-tech text-[9.5px] font-semibold uppercase tracking-[0.12em]"
                        style={{
                          borderColor: 'var(--border)',
                          color: 'var(--ink-muted)',
                        }}
                      >
                        <span>{block.lang}</span>
                        <span>LUMINA SPEC</span>
                      </div>
                      <pre
                        className="overflow-x-auto p-3.5 font-mono-tech text-[11.5px] leading-relaxed"
                        style={{ color: 'var(--ink)' }}
                      >
                        <code>{block.code}</code>
                      </pre>
                    </div>
                  );
                }

                if (block.type === 'table') {
                  return (
                    <div
                      key={blockKey}
                      className="overflow-x-auto rounded-xl border"
                      style={{ borderColor: 'var(--border-strong)' }}
                    >
                      <table className="w-full border-collapse text-left text-[12.5px]">
                        <thead>
                          <tr style={{ backgroundColor: 'var(--bg-subtle)' }}>
                            {block.headers.map((header, hIdx) => (
                              <th
                                key={`${blockKey}-th-${hIdx}`}
                                className="border-b px-3 py-2 font-mono-tech text-[10.5px] font-bold uppercase tracking-wider"
                                style={{
                                  borderColor: 'var(--border-strong)',
                                  color: 'var(--ink)',
                                  textAlign: block.alignments[hIdx] ?? 'left',
                                }}
                              >
                                {renderInlineMarkdown(header, `${blockKey}-th-${hIdx}`)}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {block.rows.map((row, rIdx) => (
                            <tr
                              key={`${blockKey}-tr-${rIdx}`}
                              style={{
                                backgroundColor:
                                  rIdx % 2 === 1 ? 'var(--surface-elevated)' : 'var(--surface)',
                              }}
                            >
                              {row.map((cell, cIdx) => (
                                <td
                                  key={`${blockKey}-td-${rIdx}-${cIdx}`}
                                  className="border-b px-3 py-2 align-top leading-relaxed"
                                  style={{
                                    borderColor: 'var(--border)',
                                    color: 'var(--ink-secondary)',
                                    textAlign: block.alignments[cIdx] ?? 'left',
                                  }}
                                >
                                  {renderInlineMarkdown(cell, `${blockKey}-td-${rIdx}-${cIdx}`)}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  );
                }

                if (block.type === 'ul') {
                  return (
                    <ul key={blockKey} className="space-y-1.5 pl-4 text-[13.5px] leading-relaxed">
                      {block.items.map((item, itemIdx) => (
                        <li
                          key={`${blockKey}-ul-${itemIdx}`}
                          className="relative pl-3"
                          style={{ color: 'var(--ink-secondary)' }}
                        >
                          <span
                            aria-hidden="true"
                            className="absolute left-0 top-[9px] h-1.5 w-1.5 rounded-full"
                            style={{ backgroundColor: 'var(--accent)' }}
                          />
                          {renderInlineMarkdown(item, `${blockKey}-ul-${itemIdx}`)}
                        </li>
                      ))}
                    </ul>
                  );
                }

                if (block.type === 'ol') {
                  return (
                    <ol key={blockKey} className="space-y-1.5 pl-1 text-[13.5px] leading-relaxed">
                      {block.items.map((item, itemIdx) => (
                        <li
                          key={`${blockKey}-ol-${itemIdx}`}
                          className="flex items-start gap-2.5"
                          style={{ color: 'var(--ink-secondary)' }}
                        >
                          <span
                            className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono-tech text-[10px] font-bold"
                            style={{
                              backgroundColor: 'var(--accent-soft)',
                              color: 'var(--accent-strong)',
                            }}
                          >
                            {itemIdx + 1}
                          </span>
                          <span className="flex-1 min-w-0">
                            {renderInlineMarkdown(item, `${blockKey}-ol-${itemIdx}`)}
                          </span>
                        </li>
                      ))}
                    </ol>
                  );
                }

                return (
                  <p
                    key={blockKey}
                    className="text-[13.5px] leading-relaxed"
                    style={{ color: 'var(--ink-secondary)' }}
                  >
                    {renderInlineMarkdown(block.text, blockKey)}
                  </p>
                );
              })}
            </div>
          </article>
        </div>
      </div>
    </div>
  );
}

export default ProjectDocsDrawer;
