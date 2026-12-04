import { useState } from 'react';
import type { Currency, Locale, Theme } from '../types/clinical';
import {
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
  selectedCount: number;
  vaultCount: number;
  onToggleLocale: () => void;
  onToggleCurrency: () => void;
  onToggleTheme: () => void;
  onToggleShortcuts?: () => void;
  onNavigate: (sectionId: string) => void;
}

export function Header({
  locale,
  currency,
  theme,
  selectedCount,
  vaultCount,
  onToggleLocale,
  onToggleCurrency,
  onToggleTheme,
  onToggleShortcuts,
  onNavigate,
}: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    { id: 'treatments', label: locale === 'vi' ? 'Liệu Trình' : 'Treatments' },
    { id: 'roadmap', label: locale === 'vi' ? 'Phác Đồ 12T' : '12-Wk Plan' },
    { id: 'uv-protection-lab', label: locale === 'vi' ? 'Lab UV & ROI' : 'UV & ROI Lab' },
    { id: 'results', label: locale === 'vi' ? 'Kết Quả' : 'Results' },
    { id: 'diagnostic', label: locale === 'vi' ? 'Chẩn Đoán AI' : 'AI Skin' },
    { id: 'bundle-estimator', label: locale === 'vi' ? 'Gói VIP' : 'VIP Bundle' },
    { id: 'booking', label: locale === 'vi' ? 'Đặt Lịch' : 'Booking' },
    { id: 'vault', label: locale === 'vi' ? 'Vault' : 'Vault', badge: vaultCount },
  ];

  const handleLink = (id: string) => {
    setMobileOpen(false);
    onNavigate(id);
  };

  return (
    <header className="sticky top-0 z-50 swiss-glass border-b swiss-hairline">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-18 items-center justify-between gap-3">
          {/* Brand Signature */}
          <button
            type="button"
            onClick={() => handleLink('hero')}
            className="flex items-center gap-3 text-left group cursor-pointer"
          >
            <span
              className="flex h-9 w-9 items-center justify-center rounded-full border transition-colors"
              style={{
                borderColor: 'var(--border-strong)',
                color: 'var(--accent)',
                backgroundColor: 'var(--surface)',
              }}
            >
              <LuminaMark className="h-5 w-5" />
            </span>
            <span className="flex flex-col leading-none shrink-0">
              <span className="font-serif-display text-lg sm:text-xl font-semibold tracking-[0.14em] whitespace-nowrap">
                LUMINA
              </span>
              <span
                className="font-mono-tech text-[9px] sm:text-[9.5px] uppercase tracking-[0.16em] sm:tracking-[0.2em] mt-1 whitespace-nowrap"
                style={{ color: 'var(--ink-muted)' }}
              >
                {locale === 'vi' ? 'ZÜRICH · MEDSPA v5.0' : 'SWISS MEDSPA v5.0'}
              </span>
            </span>
          </button>

          {/* Desktop Navigation */}
          <nav className="hidden lg:flex items-center gap-4 xl:gap-5" aria-label="Main navigation">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleLink(item.id)}
                className="inline-flex items-center gap-1.5 text-[13px] font-medium tracking-wide whitespace-nowrap transition-colors cursor-pointer hover:opacity-100"
                style={{ color: 'var(--ink-secondary)' }}
              >
                <span>{item.label}</span>
                {item.badge !== undefined && item.badge > 0 && (
                  <span
                    className="font-mono-tech inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[9.5px] font-semibold"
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

          {/* Controls */}
          <div className="flex items-center gap-2">
            {/* Language Toggle */}
            <button
              type="button"
              onClick={onToggleLocale}
              aria-label="Toggle language"
              className="font-mono-tech text-[11px] font-medium px-2.5 py-1.5 rounded-full border transition-colors cursor-pointer"
              style={{
                borderColor: 'var(--border-strong)',
                backgroundColor: 'var(--surface)',
                color: 'var(--ink)',
              }}
            >
              <span style={{ color: locale === 'vi' ? 'var(--accent-strong)' : 'var(--ink-muted)' }}>
                VI
              </span>
              <span className="mx-1 opacity-35">/</span>
              <span style={{ color: locale === 'en' ? 'var(--accent-strong)' : 'var(--ink-muted)' }}>
                EN
              </span>
            </button>

            {/* Currency Toggle */}
            <button
              type="button"
              onClick={onToggleCurrency}
              aria-label="Toggle currency"
              className="font-mono-tech text-[11px] font-medium px-2.5 py-1.5 rounded-full border transition-colors cursor-pointer"
              style={{
                borderColor: 'var(--border-strong)',
                backgroundColor: 'var(--surface)',
                color: 'var(--ink)',
              }}
            >
              {currency === 'VND' ? 'VNĐ' : 'USD'}
            </button>

            {/* Keyboard Shortcuts Legend Pill */}
            {onToggleShortcuts && (
              <button
                type="button"
                data-testid="shortcut-legend-trigger"
                onClick={onToggleShortcuts}
                aria-label={locale === 'vi' ? 'Phím tắt Studio (?)' : 'Studio keyboard shortcuts (?)'}
                title={locale === 'vi' ? 'Phím tắt Studio (?)' : 'Studio shortcuts (?)'}
                className="hidden sm:flex h-8 w-8 items-center justify-center rounded-full border font-mono-tech text-xs font-bold transition-colors cursor-pointer"
                style={{
                  borderColor: 'var(--border-strong)',
                  backgroundColor: 'var(--surface)',
                  color: 'var(--accent-strong)',
                }}
              >
                ?
              </button>
            )}

            {/* Theme Toggle */}
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
              className="flex h-8 w-8 items-center justify-center rounded-full border transition-colors cursor-pointer"
              style={{
                borderColor: 'var(--border-strong)',
                backgroundColor: 'var(--surface)',
                color: 'var(--ink)',
              }}
            >
              {theme === 'light' ? (
                <MoonIcon className="h-4 w-4" />
              ) : (
                <SunIcon className="h-4 w-4" />
              )}
            </button>

            {/* Primary CTA */}
            <button
              type="button"
              onClick={() => handleLink('booking')}
              className="hidden sm:inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold tracking-wide btn-primary cursor-pointer"
            >
              <span>{locale === 'vi' ? 'Đặt Lịch VIP' : 'Reserve Suite'}</span>
              {selectedCount > 0 && (
                <span
                  className="font-mono-tech inline-flex h-4.5 min-w-4.5 items-center justify-center rounded-full px-1 text-[10px]"
                  style={{
                    backgroundColor: 'var(--accent)',
                    color: 'var(--accent-ink)',
                  }}
                >
                  {selectedCount}
                </span>
              )}
            </button>

            {/* Mobile Menu Button */}
            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label="Open menu"
              className="lg:hidden flex h-8 w-8 items-center justify-center rounded-full border cursor-pointer"
              style={{
                borderColor: 'var(--border-strong)',
                backgroundColor: 'var(--surface)',
                color: 'var(--ink)',
              }}
            >
              {mobileOpen ? (
                <CloseIcon className="h-4 w-4" />
              ) : (
                <MenuIcon className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div
          className="lg:hidden border-t swiss-hairline px-4 py-4 space-y-2"
          style={{ backgroundColor: 'var(--surface)' }}
        >
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleLink(item.id)}
              className="flex items-center justify-between w-full text-left px-3 py-2.5 rounded-xl text-sm font-medium transition-colors"
              style={{ color: 'var(--ink)' }}
            >
              <span>{item.label}</span>
              {item.badge !== undefined && item.badge > 0 && (
                <span
                  className="font-mono-tech inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[10px] font-semibold"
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
          <button
            type="button"
            onClick={() => handleLink('booking')}
            className="w-full rounded-full py-2.5 text-xs font-semibold tracking-wide btn-primary mt-2"
          >
            {locale === 'vi' ? 'Đặt Lịch Khám Ngay' : 'Book Consultation Now'}
          </button>
        </div>
      )}
    </header>
  );
}
