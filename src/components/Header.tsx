import { useState } from 'react';
import type { LuminaApiMode } from '../engines/apiClient';
import type { Currency, Locale, Theme } from '../types/clinical';
import {
  BookOpenIcon,
  CloseIcon,
  LuminaMark,
  MenuIcon,
  MoonIcon,
  SunIcon,
} from './Icons';

interface HeaderProps {
  locale: Locale;
  currency: Currency;
  theme: Theme;
  apiMode: LuminaApiMode;
  selectedCount: number;
  vaultCount: number;
  onToggleLocale: () => void;
  onToggleCurrency: () => void;
  onToggleTheme: () => void;
  onToggleShortcuts?: () => void;
  onOpenDocs?: () => void;
  onNavigate: (sectionId: string) => void;
}

export function Header({
  locale,
  currency,
  theme,
  apiMode,
  selectedCount,
  vaultCount,
  onToggleLocale,
  onToggleCurrency,
  onToggleTheme,
  onToggleShortcuts,
  onOpenDocs,
  onNavigate,
}: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    { id: 'hero', label: locale === 'vi' ? 'Mô Học 3D' : '3D OCT Twin' },
    { id: 'treatments', label: locale === 'vi' ? 'Liệu Trình' : 'Treatments' },
    { id: 'roadmap', label: locale === 'vi' ? 'Phác Đồ 12T' : '12-Wk Plan' },
    { id: 'uv-protection-lab', label: locale === 'vi' ? 'Lab UV & ROI' : 'UV & ROI' },
    { id: 'booking', label: locale === 'vi' ? 'Đặt Lịch' : 'Suite 409' },
    { id: 'vault', label: 'Vault', badge: vaultCount },
  ];

  const handleLink = (id: string) => {
    setMobileOpen(false);
    onNavigate(id);
  };

  return (
    <header className="sticky top-0 z-50 swiss-glass border-b swiss-hairline">
      <div className="mx-auto max-w-[1600px] px-3 sm:px-5">
        <div className="flex h-[52px] items-center justify-between gap-2">
          {/* Compact Brand Signature + API Mode Status Pill */}
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => handleLink('hero')}
              className="flex items-center gap-2 text-left group cursor-pointer shrink-0"
            >
              <span
                className="flex h-7 w-7 items-center justify-center rounded-full border transition-colors"
                style={{
                  borderColor: 'var(--border-strong)',
                  color: 'var(--accent)',
                  backgroundColor: 'var(--surface)',
                }}
              >
                <LuminaMark className="h-4 w-4" />
              </span>
              <span className="flex flex-col leading-none">
                <span className="font-serif-display text-base font-semibold tracking-[0.14em] whitespace-nowrap">
                  LUMINA
                </span>
                <span
                  className="font-mono-tech text-[8.5px] uppercase tracking-[0.16em] mt-0.5 whitespace-nowrap"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  ZÜRICH · OCT v6.0
                </span>
              </span>
            </button>

            <span
              data-testid="api-mode-badge"
              className="hidden xl:inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 font-mono-tech text-[9.5px] font-semibold uppercase tracking-[0.08em] whitespace-nowrap"
              style={{
                borderColor: 'var(--border)',
                backgroundColor: 'var(--surface)',
                color: 'var(--ink-secondary)',
              }}
            >
              <span
                className="h-1.5 w-1.5 rounded-full shrink-0"
                style={{ backgroundColor: apiMode === 'live' ? '#059669' : 'var(--accent)' }}
              />
              <span>{apiMode === 'live' ? 'LIVE API' : 'DETERMINISTIC TWIN'}</span>
            </span>
          </div>

          {/* Concise Single-Row Desktop Navigation */}
          <nav className="hidden lg:flex items-center gap-4" aria-label="Main navigation">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleLink(item.id)}
                className="inline-flex items-center gap-1 text-xs font-medium tracking-wide whitespace-nowrap transition-colors cursor-pointer hover:opacity-100"
                style={{ color: 'var(--ink-secondary)' }}
              >
                <span>{item.label}</span>
                {item.badge !== undefined && item.badge > 0 && (
                  <span
                    className="font-mono-tech inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[9px] font-semibold"
                    style={{
                      backgroundColor: 'var(--sage)',
                      color: '#FAF8F4',
                    }}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            ))}
          </nav>

          {/* Compact Utility Controls */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              data-testid="btn-toggle-locale"
              onClick={onToggleLocale}
              aria-label="Toggle language"
              className="font-mono-tech text-[10.5px] font-medium px-2 py-1 rounded-full border transition-colors cursor-pointer"
              style={{
                borderColor: 'var(--border-strong)',
                backgroundColor: 'var(--surface)',
                color: 'var(--ink)',
              }}
            >
              <span style={{ color: locale === 'vi' ? 'var(--accent-strong)' : 'var(--ink-muted)' }}>
                VI
              </span>
              <span className="mx-0.5 opacity-35">/</span>
              <span style={{ color: locale === 'en' ? 'var(--accent-strong)' : 'var(--ink-muted)' }}>
                EN
              </span>
            </button>

            <button
              type="button"
              onClick={onToggleCurrency}
              aria-label="Toggle currency"
              className="hidden sm:inline-flex font-mono-tech text-[10.5px] font-medium px-2 py-1 rounded-full border transition-colors cursor-pointer"
              style={{
                borderColor: 'var(--border-strong)',
                backgroundColor: 'var(--surface)',
                color: 'var(--ink)',
              }}
            >
              {currency === 'VND' ? 'VNĐ' : 'USD'}
            </button>

            {onToggleShortcuts && (
              <button
                type="button"
                data-testid="shortcut-legend-trigger"
                onClick={onToggleShortcuts}
                aria-label={locale === 'vi' ? 'Phím tắt Studio (?)' : 'Studio keyboard shortcuts (?)'}
                className="hidden md:flex h-7 w-7 items-center justify-center rounded-full border font-mono-tech text-[11px] font-bold transition-colors cursor-pointer"
                style={{
                  borderColor: 'var(--border-strong)',
                  backgroundColor: 'var(--surface)',
                  color: 'var(--accent-strong)',
                }}
              >
                ?
              </button>
            )}

            <button
              type="button"
              data-testid="btn-suite-lighting"
              onClick={onToggleTheme}
              aria-label={theme === 'light' ? 'Switch to Darkroom OCT mode' : 'Switch to Sunlit Zurich mode'}
              title={theme === 'light' ? 'Darkroom OCT Mode' : 'Sunlit Zurich Mode'}
              className="inline-flex items-center gap-1 h-7 px-2 rounded-full border font-mono-tech text-[10px] font-semibold transition-colors cursor-pointer"
              style={{
                borderColor: 'var(--border-strong)',
                backgroundColor: 'var(--surface)',
                color: 'var(--ink)',
              }}
            >
              {theme === 'light' ? (
                <MoonIcon className="h-3.5 w-3.5 shrink-0" />
              ) : (
                <SunIcon className="h-3.5 w-3.5 shrink-0" />
              )}
              <span className="hidden sm:inline">
                {theme === 'light'
                  ? locale === 'vi'
                    ? 'Tối OCT'
                    : 'Darkroom'
                  : locale === 'vi'
                  ? 'Sáng'
                  : 'Daylight'}
              </span>
            </button>

            {onOpenDocs && (
              <button
                type="button"
                data-testid="project-docs-launcher"
                onClick={onOpenDocs}
                aria-label={
                  locale === 'vi'
                    ? 'Mở Tài Liệu Dự Án & Kiến Trúc Kỹ Thuật'
                    : 'Open Project Documentation & Tech Stack'
                }
                className="inline-flex items-center gap-1 h-7 px-2.5 rounded-full border font-mono-tech text-[10px] font-semibold tracking-wide transition-colors cursor-pointer whitespace-nowrap"
                style={{
                  borderColor: 'var(--accent)',
                  backgroundColor: 'var(--accent-soft)',
                  color: 'var(--accent-strong)',
                }}
              >
                <BookOpenIcon className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden sm:inline">
                  {locale === 'vi' ? 'Tài Liệu' : 'Docs & Tech'}
                </span>
                <span className="sm:hidden">Docs</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => handleLink('booking')}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold tracking-wide btn-primary cursor-pointer whitespace-nowrap"
            >
              <span>{locale === 'vi' ? 'Suite 409' : 'Reserve 409'}</span>
              {selectedCount > 0 && (
                <span
                  className="font-mono-tech inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[9.5px]"
                  style={{
                    backgroundColor: 'var(--accent)',
                    color: 'var(--accent-ink)',
                  }}
                >
                  {selectedCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label="Open menu"
              className="lg:hidden flex h-7 w-7 items-center justify-center rounded-full border cursor-pointer"
              style={{
                borderColor: 'var(--border-strong)',
                backgroundColor: 'var(--surface)',
                color: 'var(--ink)',
              }}
            >
              {mobileOpen ? <CloseIcon className="h-3.5 w-3.5" /> : <MenuIcon className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div
          className="lg:hidden border-t swiss-hairline px-4 py-3 space-y-1.5"
          style={{ backgroundColor: 'var(--surface)' }}
        >
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleLink(item.id)}
              className="flex items-center justify-between w-full text-left px-3 py-2 rounded-xl text-xs font-medium"
              style={{ color: 'var(--ink)' }}
            >
              <span>{item.label}</span>
              {item.badge !== undefined && item.badge > 0 && (
                <span
                  className="font-mono-tech inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1.5 text-[9.5px] font-semibold"
                  style={{ backgroundColor: 'var(--sage)', color: '#FAF8F4' }}
                >
                  {item.badge}
                </span>
              )}
            </button>
          ))}
        </div>
      )}
    </header>
  );
}
