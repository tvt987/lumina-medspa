/// <reference types="vite/client" />
import { describe, expect, it } from 'vitest';

const SOURCE_MODULES = import.meta.glob<string>(
  ['../../**/*.ts', '../../**/*.tsx', '!../../**/*.test.ts'],
  { query: '?raw', eager: true, import: 'default' }
);

const INDEX_HTML_MODULES = import.meta.glob<string>('../../../index.html', {
  query: '?raw',
  eager: true,
  import: 'default',
});

describe('security & UI hygiene compliance', () => {
  it('contains zero dangerous XSS sinks across production source files', () => {
    const entries = Object.entries(SOURCE_MODULES);
    expect(entries.length).toBeGreaterThan(10);

    const forbiddenPatterns = [
      /\bdangerouslySetInnerHTML\b/,
      /\.innerHTML\b/,
      /\.outerHTML\b/,
      /\beval\s*\(/,
      /\bnew\s+Function\s*\(/,
      /\bdocument\.write\s*\(/,
    ];

    for (const [file, content] of entries) {
      for (const pattern of forbiddenPatterns) {
        expect(pattern.test(content), `Forbidden pattern ${pattern} found in ${file}`).toBe(false);
      }
    }
  });

  it('contains zero emojis in UI components (inline SVGs only)', () => {
    const tsxEntries = Object.entries(SOURCE_MODULES).filter(([file]) =>
      file.endsWith('.tsx')
    );
    expect(tsxEntries.length).toBeGreaterThan(8);

    const emojiRegex = /[\p{Extended_Pictographic}]/u;
    for (const [file, content] of tsxEntries) {
      expect(emojiRegex.test(content), `Unexpected emoji found in ${file}`).toBe(false);
    }
  });

  it('enforces strict meta Content-Security-Policy and Referrer-Policy in index.html without meta-invalid directives', () => {
    const html = Object.values(INDEX_HTML_MODULES)[0] ?? '';
    expect(html.length).toBeGreaterThan(100);
    expect(html).toContain('http-equiv="Content-Security-Policy"');
    expect(html).toContain("default-src 'self'");
    expect(html).toContain("script-src 'self'");
    expect(html).toContain("object-src 'none'");
    expect(html).toContain('https://img.vietqr.io');
    expect(html).toContain('name="referrer" content="strict-origin-when-cross-origin"');
    expect(html).not.toContain('frame-ancestors');
  });

  it('contains zero custom cursor overrides across production source files', () => {
    const entries = Object.entries(SOURCE_MODULES);
    for (const [file, content] of entries) {
      expect(/cursor\s*:\s*none/i.test(content), `Custom cursor hide found in ${file}`).toBe(false);
    }
  });
});
