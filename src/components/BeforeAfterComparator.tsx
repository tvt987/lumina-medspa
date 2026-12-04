import { useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { BEFORE_AFTER_CASES, TREATMENTS } from '../data/clinicalData';
import type { Locale, Treatment } from '../types/clinical';
import { ArrowRightIcon, CompareArrowsIcon } from './Icons';

interface BeforeAfterComparatorProps {
  locale: Locale;
  onBookCaseTreatment: (treatment: Treatment) => void;
}

export function BeforeAfterComparator({
  locale,
  onBookCaseTreatment,
}: BeforeAfterComparatorProps) {
  const [activeCaseId, setActiveCaseId] = useState(BEFORE_AFTER_CASES[0].id);
  const [sliderPos, setSliderPos] = useState(52);
  const [isDragging, setIsDragging] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);

  const activeCase =
    BEFORE_AFTER_CASES.find((c) => c.id === activeCaseId) ?? BEFORE_AFTER_CASES[0];

  const updateFromClientX = (clientX: number) => {
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const pct = ((clientX - rect.left) / rect.width) * 100;
    const clamped = Math.max(4, Math.min(96, Math.round(pct)));
    setSliderPos(clamped);
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
    updateFromClientX(e.clientX);
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    updateFromClientX(e.clientX);
  };

  const handlePointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setIsDragging(false);
  };

  const handleBookCase = () => {
    const linked = TREATMENTS.find((t) => t.id === activeCase.treatmentId);
    if (linked) {
      onBookCaseTreatment(linked);
    }
  };

  return (
    <section
      id="results"
      className="scroll-mt-20 py-16 lg:py-24 border-b swiss-hairline"
      style={{ backgroundColor: 'var(--bg)' }}
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
          <div className="max-w-2xl">
            <div
              className="font-mono-tech text-[11px] uppercase tracking-[0.2em] mb-3"
              style={{ color: 'var(--accent-strong)' }}
            >
              {locale === 'vi'
                ? 'PROTOCOL 02 / ĐỐI CHIẾU KẾT QUẢ LÂM SÀNG'
                : 'PROTOCOL 02 / CLINICAL OUTCOMES'}
            </div>
            <h2 className="font-serif-display text-3xl sm:text-4xl lg:text-5xl font-medium leading-[1.08]">
              {locale === 'vi'
                ? 'Kéo Thanh So Sánh Trước & Sau Điều Trị'
                : 'Interactive Before & After Clinical Comparison'}
            </h2>
          </div>

          {/* Case Tabs */}
          <div className="flex flex-wrap gap-2">
            {BEFORE_AFTER_CASES.map((item, idx) => {
              const selected = item.id === activeCase.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveCaseId(item.id);
                    setSliderPos(52);
                  }}
                  className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold border transition-all cursor-pointer"
                  style={{
                    backgroundColor: selected ? 'var(--ink)' : 'var(--surface)',
                    color: selected ? 'var(--bg)' : 'var(--ink-secondary)',
                    borderColor: selected ? 'var(--ink)' : 'var(--border-strong)',
                  }}
                >
                  <span className="font-mono-tech text-[10px] opacity-75">
                    0{idx + 1}
                  </span>
                  <span>{item.title[locale]}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Main Comparator Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Interactive Split-Screen Frame */}
          <div className="lg:col-span-7">
            <div
              className="rounded-3xl p-2.5 sm:p-3 border h-full flex flex-col"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--border-strong)',
                boxShadow: 'var(--shadow-card)',
              }}
            >
              <div
                ref={stageRef}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl select-none touch-none cursor-ew-resize bg-stone-900"
                role="region"
                aria-label={
                  locale === 'vi'
                    ? 'Khung so sánh trước và sau điều trị'
                    : 'Interactive before and after clinical comparator'
                }
              >
                {/* AFTER Layer (Base) */}
                <img
                  src={activeCase.image}
                  alt={`${activeCase.title[locale]} — ${locale === 'vi' ? 'Sau điều trị' : 'After treatment'}`}
                  width={960}
                  height={720}
                  loading="lazy"
                  decoding="async"
                  draggable={false}
                  style={{
                    filter: activeCase.afterFilter,
                    objectPosition: activeCase.imageObjectPosition,
                  }}
                  className="absolute inset-0 h-full w-full object-cover pointer-events-none"
                />

                {/* BEFORE Layer (Clipped from right based on sliderPos) */}
                <div
                  className="absolute inset-0 pointer-events-none"
                  style={{
                    clipPath: `inset(0 ${100 - sliderPos}% 0 0)`,
                  }}
                >
                  <img
                    src={activeCase.image}
                    alt={`${activeCase.title[locale]} — ${locale === 'vi' ? 'Trước điều trị' : 'Before treatment'}`}
                    width={960}
                    height={720}
                    loading="lazy"
                    decoding="async"
                    draggable={false}
                    style={{
                      filter: activeCase.beforeFilter,
                      objectPosition: activeCase.imageObjectPosition,
                    }}
                    className="h-full w-full object-cover"
                  />
                  <div
                    className="absolute inset-0"
                    style={{ background: activeCase.beforeOverlayGradient }}
                  />
                </div>

                {/* Top Corner Labels */}
                <div
                  className="absolute top-3.5 left-3.5 z-20 rounded-full px-3 py-1 backdrop-blur-md border font-mono-tech text-[10.5px] uppercase tracking-[0.14em] text-[#FAF8F4]"
                  style={{
                    backgroundColor: 'rgba(17, 16, 15, 0.68)',
                    borderColor: 'rgba(250, 248, 244, 0.24)',
                  }}
                >
                  {locale === 'vi' ? 'TRƯỚC · BEFORE' : 'BEFORE'}
                </div>

                <div
                  className="absolute top-3.5 right-3.5 z-20 rounded-full px-3 py-1 backdrop-blur-md border font-mono-tech text-[10.5px] uppercase tracking-[0.14em] text-[#FAF8F4]"
                  style={{
                    backgroundColor: 'rgba(46, 91, 76, 0.86)',
                    borderColor: 'rgba(250, 248, 244, 0.26)',
                  }}
                >
                  {locale === 'vi' ? 'SAU · AFTER' : 'AFTER · LUMINA'}
                </div>

                {/* Vertical Brass Split Line & Circular Handle */}
                <div
                  className="absolute top-0 bottom-0 z-10 pointer-events-none"
                  style={{ left: `${sliderPos}%` }}
                >
                  <div className="h-full w-[2px] -translate-x-1/2 bg-[#FAF8F4]/90 shadow-[0_0_12px_rgba(0,0,0,0.45)]" />
                  <div
                    className="absolute top-1/2 left-0 -translate-x-1/2 -translate-y-1/2 flex h-11 w-11 items-center justify-center rounded-full border-2 shadow-lg"
                    style={{
                      backgroundColor: 'var(--surface)',
                      borderColor: 'var(--accent)',
                      color: 'var(--ink)',
                    }}
                  >
                    <CompareArrowsIcon className="h-4.5 w-4.5" />
                  </div>
                </div>
              </div>

              {/* Accessible Range Bar + Quick Snap */}
              <div className="mt-3 px-2 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 flex-1 min-w-[180px]">
                  <span
                    className="font-mono-tech text-[11px] uppercase tracking-wider"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    {locale === 'vi' ? 'Kéo so sánh' : 'Compare'}
                  </span>
                  <input
                    type="range"
                    min={4}
                    max={96}
                    value={sliderPos}
                    onChange={(e) => setSliderPos(Number(e.target.value))}
                    aria-label={
                      locale === 'vi'
                        ? 'Thanh trượt tỷ lệ so sánh trước và sau'
                        : 'Before and after split percentage'
                    }
                    className="lumina-range flex-1 h-1.5 rounded-full cursor-ew-resize"
                    style={{
                      background: `linear-gradient(to right, var(--accent) ${sliderPos}%, var(--border-strong) ${sliderPos}%)`,
                    }}
                  />
                  <span className="font-mono-tech text-xs font-semibold w-10 text-right">
                    {sliderPos}%
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  {[20, 50, 85].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setSliderPos(preset)}
                      className="font-mono-tech text-[10.5px] px-2.5 py-1 rounded-full border cursor-pointer transition-colors"
                      style={{
                        borderColor:
                          sliderPos === preset ? 'var(--accent)' : 'var(--border)',
                        backgroundColor:
                          sliderPos === preset ? 'var(--accent-soft)' : 'transparent',
                        color: 'var(--ink-secondary)',
                      }}
                    >
                      {preset}%
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Right Clinical Case Telemetry Panel */}
          <div className="lg:col-span-5 flex flex-col">
            <div
              className="swiss-card rounded-3xl p-6 sm:p-7 flex-1 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-4">
                  <span
                    className="font-mono-tech text-[11px] uppercase tracking-[0.16em]"
                    style={{ color: 'var(--accent-strong)' }}
                  >
                    {activeCase.code}
                  </span>
                  <span
                    className="font-mono-tech text-[10.5px] px-2.5 py-1 rounded-full"
                    style={{
                      backgroundColor: 'var(--sage-soft)',
                      color: 'var(--sage)',
                    }}
                  >
                    {locale === 'vi' ? 'ĐÃ KIỂM CHỨNG LÂM SÀNG' : 'CLINICALLY VERIFIED'}
                  </span>
                </div>

                <h3 className="font-serif-display text-3xl font-medium leading-tight">
                  {activeCase.title[locale]}
                </h3>
                <p
                  className="text-xs font-medium mt-1.5"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  {activeCase.categoryLabel[locale]}
                </p>

                <p
                  className="mt-5 text-sm leading-relaxed"
                  style={{ color: 'var(--ink-secondary)' }}
                >
                  {activeCase.clinicalNote[locale]}
                </p>

                {/* Clinical Telemetry Grid */}
                <div className="mt-6 space-y-3">
                  <div
                    className="rounded-xl border px-4 py-3 flex items-center justify-between gap-3"
                    style={{
                      borderColor: 'var(--border)',
                      backgroundColor: 'var(--bg-subtle)',
                    }}
                  >
                    <span className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                      {activeCase.improvementLabel[locale]}
                    </span>
                    <span
                      className="font-mono-tech text-xs sm:text-sm font-semibold"
                      style={{ color: 'var(--sage)' }}
                    >
                      {activeCase.improvementMetric[locale]}
                    </span>
                  </div>

                  <div
                    className="rounded-xl border px-4 py-3 flex items-center justify-between gap-3"
                    style={{
                      borderColor: 'var(--border)',
                      backgroundColor: 'var(--bg-subtle)',
                    }}
                  >
                    <span className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                      {locale === 'vi' ? 'Liệu Trình Thực Hiện' : 'Clinical Sessions'}
                    </span>
                    <span className="font-mono-tech text-xs sm:text-sm font-semibold">
                      {activeCase.sessions[locale]}
                    </span>
                  </div>

                  <div
                    className="rounded-xl border px-4 py-3 flex items-center justify-between gap-3"
                    style={{
                      borderColor: 'var(--border)',
                      backgroundColor: 'var(--bg-subtle)',
                    }}
                  >
                    <span className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                      {locale === 'vi' ? 'Thời Gian Hồi Phục' : 'Recovery Profile'}
                    </span>
                    <span className="font-mono-tech text-xs sm:text-sm font-semibold">
                      {activeCase.recovery[locale]}
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-7 pt-5 border-t swiss-hairline">
                <button
                  type="button"
                  onClick={handleBookCase}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-full py-3.5 px-5 text-xs font-semibold tracking-wide btn-primary cursor-pointer"
                >
                  <span>
                    {locale === 'vi'
                      ? 'Đặt Lịch Tư Vấn Ca Tương Tự'
                      : 'Book Consultation for This Protocol'}
                  </span>
                  <ArrowRightIcon className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
