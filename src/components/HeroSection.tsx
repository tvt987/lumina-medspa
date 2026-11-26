import type { Locale } from '../types/clinical';
import {
  ArrowRightIcon,
  Scan3DIcon,
  ShieldCheckIcon,
  SparkleDiamondIcon,
  StarIcon,
} from './Icons';

interface HeroSectionProps {
  locale: Locale;
  onBookNow: () => void;
  onStartDiagnostic: () => void;
}

export function HeroSection({
  locale,
  onBookNow,
  onStartDiagnostic,
}: HeroSectionProps) {
  return (
    <section
      id="hero"
      className="relative overflow-hidden border-b swiss-hairline"
      style={{ backgroundColor: 'var(--bg)' }}
    >
      {/* Subtle architectural background coordinate lines */}
      <div className="pointer-events-none absolute inset-0 opacity-[0.35] clinical-grid-bg" />

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-10 pb-14 lg:pt-16 lg:pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          {/* Left Editorial Column */}
          <div className="lg:col-span-5 flex flex-col items-start">
            <div
              className="inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 mb-6"
              style={{
                borderColor: 'var(--border-strong)',
                backgroundColor: 'var(--surface)',
              }}
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: 'var(--sage)' }}
              />
              <span
                className="font-mono-tech text-[10.5px] uppercase tracking-[0.16em]"
                style={{ color: 'var(--ink-secondary)' }}
              >
                {locale === 'vi'
                  ? 'ZÜRICH PROTOCOL · ISO-13485 CERTIFIED'
                  : 'ZÜRICH PROTOCOL · ISO-13485 CERTIFIED'}
              </span>
            </div>

            <h1 className="font-serif-display text-4xl sm:text-5xl lg:text-[3.55rem] font-medium leading-[1.05] tracking-tight">
              {locale === 'vi' ? (
                <>
                  Nghệ Thuật{' '}
                  <span className="italic font-normal" style={{ color: 'var(--accent-strong)' }}>
                    Nha Khoa
                  </span>{' '}
                  &amp; Thẩm Mỹ Chuẩn Thụy Sĩ
                </>
              ) : (
                <>
                  Swiss-Grade{' '}
                  <span className="italic font-normal" style={{ color: 'var(--accent-strong)' }}>
                    Dental
                  </span>{' '}
                  &amp; Aesthetic Sanctuary
                </>
              )}
            </h1>

            <p
              className="mt-5 text-[15px] sm:text-base leading-relaxed max-w-xl"
              style={{ color: 'var(--ink-secondary)' }}
            >
              {locale === 'vi'
                ? 'Không gian kiến trúc tĩnh tại kết hợp y học tái tạo hiện đại từ Zürich. Phác đồ cá nhân hóa 1:1 bởi đội ngũ bác sĩ chuyên khoa II, minh bạch chi phí và bảo tồn tối đa nét đẹp tự nhiên.'
                : 'An architectural sanctuary uniting Zürich precision dentistry with FDA-cleared regenerative dermatology. One-to-one specialist care, transparent pricing, and natural longevity.'}
            </p>

            {/* Primary CTAs */}
            <div className="mt-8 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 w-full sm:w-auto">
              <button
                type="button"
                onClick={onBookNow}
                className="inline-flex items-center justify-center gap-2.5 rounded-full px-6 py-3.5 text-sm font-semibold tracking-wide whitespace-nowrap btn-primary cursor-pointer"
              >
                <span>
                  {locale === 'vi' ? 'Đặt Lịch Khám Ngay' : 'Book Consultation'}
                </span>
                <ArrowRightIcon className="h-4 w-4 shrink-0" />
              </button>

              <button
                type="button"
                onClick={onStartDiagnostic}
                className="inline-flex items-center justify-center gap-2 rounded-full px-6 py-3.5 text-sm font-semibold tracking-wide whitespace-nowrap btn-secondary cursor-pointer"
              >
                <SparkleDiamondIcon
                  className="h-4 w-4 shrink-0"
                  style={{ color: 'var(--accent-strong)' }}
                />
                <span>
                  {locale === 'vi' ? 'Tư Vấn AI Miễn Phí' : 'Free AI Diagnostic'}
                </span>
              </button>
            </div>

            {/* Branch Signature Telemetry */}
            <div
              className="mt-8 pt-6 border-t w-full flex flex-col sm:flex-row sm:items-center gap-y-2 gap-x-4 text-xs"
              style={{
                borderColor: 'var(--border)',
                color: 'var(--ink-muted)',
              }}
            >
              <span className="font-mono-tech text-[10.5px] uppercase tracking-[0.14em] shrink-0">
                {locale === 'vi' ? '3 CHI NHÁNH VIP' : '3 PRIVATE SUITES'}
              </span>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px]">
                <span>{locale === 'vi' ? 'Q.1 Thảo Điền' : 'D1 Thao Dien'}</span>
                <span className="opacity-40" aria-hidden="true">/</span>
                <span>{locale === 'vi' ? 'Q.3 Pasteur' : 'D3 Pasteur'}</span>
                <span className="opacity-40" aria-hidden="true">/</span>
                <span>{locale === 'vi' ? 'Hà Nội Hoàn Kiếm' : 'Hanoi Hoan Kiem'}</span>
              </div>
            </div>
          </div>

          {/* Right Architectural Image Frame */}
          <div className="lg:col-span-7">
            <div
              className="relative rounded-3xl p-2 sm:p-3 border"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--border-strong)',
                boxShadow: 'var(--shadow-float)',
              }}
            >
              <div className="relative overflow-hidden rounded-2xl aspect-[16/10] bg-stone-900">
                <img
                  src="./media/hero-suite.webp"
                  alt={
                    locale === 'vi'
                      ? 'Sảnh đón tiếp kiến trúc travertine tại Lumina Swiss Dental & Aesthetic MedSpa'
                      : 'Architectural travertine reception lounge at Lumina Swiss Dental & Aesthetic MedSpa'
                  }
                  width={1400}
                  height={788}
                  className="h-full w-full object-cover object-center transition-transform duration-700 hover:scale-[1.02]"
                />
                {/* Top Left Architectural Coordinate Tag */}
                <div
                  className="absolute top-3.5 left-3.5 rounded-full px-3 py-1.5 backdrop-blur-md border text-[10.5px] font-mono-tech tracking-[0.14em] uppercase text-[#FAF8F4]"
                  style={{
                    backgroundColor: 'rgba(17, 16, 15, 0.56)',
                    borderColor: 'rgba(250, 248, 244, 0.22)',
                  }}
                >
                  {locale === 'vi'
                    ? 'FLAGSHIP SUITE · 18 XUÂN THỦY'
                    : 'FLAGSHIP SUITE · ZÜRICH STANDARD'}
                </div>
              </div>

              {/* Floating Live Clinic KPI Strip (3-Column Precision Telemetry) */}
              <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div
                  className="rounded-xl border px-4 py-3 flex items-center gap-3"
                  style={{
                    borderColor: 'var(--border)',
                    backgroundColor: 'var(--surface-elevated)',
                  }}
                >
                  <span
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
                    style={{
                      backgroundColor: 'var(--accent-soft)',
                      color: 'var(--accent-strong)',
                    }}
                  >
                    <StarIcon className="h-4.5 w-4.5" />
                  </span>
                  <div className="min-w-0">
                    <div className="font-mono-tech text-sm font-semibold leading-tight">
                      4.98 / 5.0
                    </div>
                    <div
                      className="text-[11.5px] truncate mt-0.5"
                      style={{ color: 'var(--ink-muted)' }}
                    >
                      {locale === 'vi'
                        ? '12,400+ Ca Lâm Sàng'
                        : '12,400+ Clinical Cases'}
                    </div>
                  </div>
                </div>

                <div
                  className="rounded-xl border px-4 py-3 flex items-center gap-3"
                  style={{
                    borderColor: 'var(--border)',
                    backgroundColor: 'var(--surface-elevated)',
                  }}
                >
                  <span
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
                    style={{
                      backgroundColor: 'var(--sage-soft)',
                      color: 'var(--sage)',
                    }}
                  >
                    <ShieldCheckIcon className="h-4.5 w-4.5" />
                  </span>
                  <div className="min-w-0">
                    <div className="font-mono-tech text-sm font-semibold leading-tight">
                      ISO-13485
                    </div>
                    <div
                      className="text-[11.5px] truncate mt-0.5"
                      style={{ color: 'var(--ink-muted)' }}
                    >
                      {locale === 'vi'
                        ? 'Chuẩn Vô Trùng Thụy Sĩ'
                        : 'Swiss Sterile Standard'}
                    </div>
                  </div>
                </div>

                <div
                  className="rounded-xl border px-4 py-3 flex items-center gap-3"
                  style={{
                    borderColor: 'var(--border)',
                    backgroundColor: 'var(--surface-elevated)',
                  }}
                >
                  <span
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
                    style={{
                      backgroundColor: 'var(--accent-soft)',
                      color: 'var(--accent-strong)',
                    }}
                  >
                    <Scan3DIcon className="h-4.5 w-4.5" />
                  </span>
                  <div className="min-w-0">
                    <div className="font-mono-tech text-[13px] font-semibold leading-tight whitespace-nowrap">
                      {locale === 'vi' ? '3D iTero · 0đ' : '3D iTero · $0'}
                    </div>
                    <div
                      className="text-[11px] truncate mt-0.5"
                      style={{ color: 'var(--ink-muted)' }}
                    >
                      {locale === 'vi'
                        ? 'Tặng Khám Đầu Tiên'
                        : 'Complimentary 1st Visit'}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
