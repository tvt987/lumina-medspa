import { describe, expect, it } from 'vitest';
import overviewDoc from '../../../docs/01-project-overview.md?raw';
import userGuideDoc from '../../../docs/02-user-guide.md?raw';
import techArchitectureDoc from '../../../docs/03-tech-architecture.md?raw';
import engineeringSkillsDoc from '../../../docs/04-engineering-skills.md?raw';
import { PROJECT_DOCS_CATALOG } from '../ProjectDocsDrawer';

const RAW_DOCS = [
  { name: '01-project-overview.md', content: overviewDoc },
  { name: '02-user-guide.md', content: userGuideDoc },
  { name: '03-tech-architecture.md', content: techArchitectureDoc },
  { name: '04-engineering-skills.md', content: engineeringSkillsDoc },
] as const;

describe('lumina-medspa Wave 18 standalone project documentation dossier', () => {
  it('registers all 4 standalone markdown chapters in PROJECT_DOCS_CATALOG with bilingual metadata', () => {
    expect(PROJECT_DOCS_CATALOG).toHaveLength(4);
    PROJECT_DOCS_CATALOG.forEach((entry, idx) => {
      expect(entry.index).toBe(idx);
      expect(entry.filename).toBe(`docs/${RAW_DOCS[idx].name}`);
      expect(entry.tabLabel.vi.length).toBeGreaterThan(4);
      expect(entry.tabLabel.en.length).toBeGreaterThan(4);
      expect(entry.subtitle.vi.length).toBeGreaterThan(10);
      expect(entry.subtitle.en.length).toBeGreaterThan(10);
      expect(entry.content).toBe(RAW_DOCS[idx].content);
    });
  });

  it('loads all 4 standalone docs non-empty with valid H1 title and multiple H2 sections', () => {
    for (const doc of RAW_DOCS) {
      const normalized = doc.content.replace(/^\uFEFF/, '').trim();
      expect(normalized.length, `${doc.name} is unexpectedly short`).toBeGreaterThan(2000);
      expect(normalized.startsWith('# '), `${doc.name} must start with H1 heading`).toBe(true);

      const h2Matches = normalized.match(/^##\s+.+$/gm) ?? [];
      expect(h2Matches.length, `${doc.name} must contain at least 3 H2 sections`).toBeGreaterThanOrEqual(3);
    }
  });

  it('grounds every document factually in lumina-medspa engines, Living World & .NET 10 stack', () => {
    // 01 Overview
    expect(overviewDoc).toContain('Fitzpatrick');
    expect(overviewDoc).toContain('Arrhenius');
    expect(overviewDoc).toContain('BS. Linh');
    expect(overviewDoc).toContain('Cryogen');
    expect(overviewDoc).toContain('Suite 409');
    expect(overviewDoc).toContain('.NET 10');

    // 02 User Guide (Dr. Linh Living Clinic Bar + key controls)
    expect(userGuideDoc).toContain('Skin Mapping');
    expect(userGuideDoc).toContain('Pico Laser');
    expect(userGuideDoc).toContain('Cryo Sooth');
    expect(userGuideDoc).toContain('Glow Finish');
    expect(userGuideDoc).toContain('Fitzpatrick');
    expect(userGuideDoc).toContain('Cryogen');
    expect(userGuideDoc).toContain('Suite 409');

    // 03 Tech Stack & Architecture
    expect(techArchitectureDoc).toContain('React 19.0.0');
    expect(techArchitectureDoc).toContain('Three.js');
    expect(techArchitectureDoc).toContain('.NET 10');
    expect(techArchitectureDoc).toContain('SwiftShader');
    expect(techArchitectureDoc).toContain('PointLight');
    expect(techArchitectureDoc).toContain('Content-Security-Policy');
    expect(techArchitectureDoc).toContain('tvt:pause-bg-webgl');

    // 04 Engineering Skills Matrix
    expect(engineeringSkillsDoc).toContain('Solution Architect');
    expect(engineeringSkillsDoc).toContain('Golden Vectors');
    expect(engineeringSkillsDoc).toContain('System.Threading.Lock');
    expect(engineeringSkillsDoc).toContain('GLSL');
    expect(engineeringSkillsDoc).toContain('Arrhenius');
  });

  it('contains zero UI emojis, dingbats, or raw HTML/script injection sinks across all 4 docs', () => {
    const emojiAndDingbatRegex = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\p{Extended_Pictographic}]/u;
    const forbiddenHtmlOrXss: readonly RegExp[] = [
      /<script\b/i,
      /<iframe\b/i,
      /<object\b/i,
      /<embed\b/i,
      /<style\b/i,
      /javascript:/i,
      /\bonerror\s*=/i,
      /\bonload\s*=/i,
      /\bonclick\s*=/i,
    ];

    for (const doc of RAW_DOCS) {
      expect(
        emojiAndDingbatRegex.test(doc.content),
        `Forbidden emoji or dingbat found in ${doc.name}`,
      ).toBe(false);

      for (const pattern of forbiddenHtmlOrXss) {
        expect(
          pattern.test(doc.content),
          `Forbidden HTML/XSS pattern ${pattern} found in ${doc.name}`,
        ).toBe(false);
      }
    }
  });
});
