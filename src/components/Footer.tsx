import { BRANCHES, CLINIC_CONTACT } from '../data/clinicalData';
import type { Locale } from '../types/clinical';
import { ArrowUpRightIcon, LuminaMark, PhoneIcon } from './Icons';

interface FooterProps {
  locale: Locale;
}

export function Footer({ locale }: FooterProps) {
  return (
    <footer
      className="pt-14 pb-10"
      style={{ backgroundColor: 'var(--bg)' }}
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 pb-12 border-b swiss-hairline">
          {/* Brand Column */}
          <div className="lg:col-span-4 space-y-4">
            <div className="flex items-center gap-3">
              <span
                className="flex h-10 w-10 items-center justify-center rounded-full border"
                style={{
                  borderColor: 'var(--border-strong)',
                  color: 'var(--accent)',
                  backgroundColor: 'var(--surface)',
                }}
              >
                <LuminaMark className="h-5 w-5" />
              </span>
              <div>
                <div className="font-serif-display text-2xl font-semibold tracking-[0.14em] leading-none">
                  LUMINA
                </div>
                <div
                  className="font-mono-tech text-[10px] uppercase tracking-[0.18em] mt-1"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  SWISS DENTAL &amp; AESTHETIC MEDSPA
                </div>
              </div>
            </div>

            <p
              className="text-xs sm:text-[13px] leading-relaxed max-w-sm"
              style={{ color: 'var(--ink-secondary)' }}
            >
              {locale === 'vi'
                ? 'Chuẩn mực nha khoa thẩm mỹ & da liễu tái tạo Thụy Sĩ ISO-13485. Minh bạch chi phí, bảo mật hồ sơ và cá nhân hóa phác đồ 1:1.'
                : 'Swiss ISO-13485 standards in aesthetic dentistry and regenerative dermatology. Transparent pricing, strict confidentiality, 1:1 specialist care.'}
            </p>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <a
                href={CLINIC_CONTACT.hotlineHref}
                className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-mono-tech font-semibold btn-primary"
              >
                <PhoneIcon className="h-3.5 w-3.5" />
                <span>{CLINIC_CONTACT.hotlineDisplay}</span>
              </a>
              <a
                href={CLINIC_CONTACT.zaloUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold btn-secondary"
              >
                <span>Zalo Concierge</span>
                <ArrowUpRightIcon className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>

          {/* 3 Branches */}
          <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-3 gap-6">
            {BRANCHES.map((branch) => (
              <div key={branch.id} className="space-y-2">
                <div
                  className="font-mono-tech text-[10.5px] uppercase tracking-[0.18em]"
                  style={{ color: 'var(--accent-strong)' }}
                >
                  {branch.code} · {branch.city[locale]}
                </div>
                <div className="text-sm font-semibold">{branch.name[locale]}</div>
                <p
                  className="text-xs leading-relaxed"
                  style={{ color: 'var(--ink-secondary)' }}
                >
                  {branch.address[locale]}
                </p>
                <div
                  className="font-mono-tech text-[11px]"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  {branch.hours}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Bottom Studio Attribution Bar */}
        <div
          className="pt-7 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs"
          style={{ color: 'var(--ink-muted)' }}
        >
          <div>
            &copy; 2026 LUMINA Dental &amp; Aesthetic MedSpa v5.0.{' '}
            {locale === 'vi'
              ? 'Hệ thống quản trị đặt lịch & hồ sơ y khoa số.'
              : 'Digital Clinical Concierge & Scheduling Suite.'}
          </div>

          <a
            href={CLINIC_CONTACT.studioUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 font-mono-tech text-[11.5px] transition-colors hover:underline underline-offset-4"
            style={{ color: 'var(--accent-strong)' }}
          >
            <span>Powered by TVT Studio · tvt987.github.io/tvt-studio/</span>
            <ArrowUpRightIcon className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>
    </footer>
  );
}
