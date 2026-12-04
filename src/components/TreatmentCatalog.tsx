import { useState } from 'react';
import { DOCTORS, TREATMENTS } from '../data/clinicalData';
import { calculateVipBundlePlan, formatCurrency } from '../engines/pricingEngine';
import type {
  Currency,
  Locale,
  Treatment,
  TreatmentCategory,
} from '../types/clinical';
import {
  ArrowRightIcon,
  CheckIcon,
  ClockIcon,
  PlusIcon,
} from './Icons';

interface TreatmentCatalogProps {
  locale: Locale;
  currency: Currency;
  selectedTreatmentIds: string[];
  onSelectForBooking: (treatment: Treatment) => void;
  onToggleComboTreatment: (treatmentId: string) => void;
  onProceedToBooking: () => void;
}

type FilterKey = 'all' | TreatmentCategory;

export function TreatmentCatalog({
  locale,
  currency,
  selectedTreatmentIds,
  onSelectForBooking,
  onToggleComboTreatment,
  onProceedToBooking,
}: TreatmentCatalogProps) {
  const [activeFilter, setActiveFilter] = useState<FilterKey>('all');

  const filters: { key: FilterKey; label: { vi: string; en: string }; count: number }[] = [
    { key: 'all', label: { vi: 'Tất Cả Dịch Vụ', en: 'All Treatments' }, count: TREATMENTS.length },
    {
      key: 'dental',
      label: { vi: 'Nha Khoa Thẩm Mỹ', en: 'Aesthetic Dentistry' },
      count: TREATMENTS.filter((t) => t.category === 'dental').length,
    },
    {
      key: 'dermatology',
      label: { vi: 'Da Liễu Công Nghệ Cao', en: 'High-Tech Dermatology' },
      count: TREATMENTS.filter((t) => t.category === 'dermatology').length,
    },
    {
      key: 'rejuvenation',
      label: { vi: 'Trẻ Hóa Không Xâm Lấn', en: 'Regenerative Lifting' },
      count: TREATMENTS.filter((t) => t.category === 'rejuvenation').length,
    },
  ];

  const visibleTreatments =
    activeFilter === 'all'
      ? TREATMENTS
      : TREATMENTS.filter((t) => t.category === activeFilter);

  const selectedTreatments = TREATMENTS.filter((t) =>
    selectedTreatmentIds.includes(t.id)
  );
  const comboPricing = calculateVipBundlePlan(
    selectedTreatments.map((treatment) => ({ treatment, sessions: 1 })),
    true
  );
  const discountPct = Math.round(comboPricing.discountRate * 100);

  const getDoctorName = (doctorId: string) =>
    DOCTORS.find((d) => d.id === doctorId)?.name ?? '';

  return (
    <section
      id="treatments"
      className="scroll-mt-20 py-16 lg:py-24 border-b swiss-hairline"
      style={{ backgroundColor: 'var(--bg-subtle)' }}
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
          <div className="max-w-2xl">
            <div
              className="font-mono-tech text-[11px] uppercase tracking-[0.2em] mb-3"
              style={{ color: 'var(--accent-strong)' }}
            >
              {locale === 'vi'
                ? 'PROTOCOL 01 / DANH MỤC LÂM SÀNG'
                : 'PROTOCOL 01 / CLINICAL MENU'}
            </div>
            <h2 className="font-serif-display text-3xl sm:text-4xl lg:text-5xl font-medium leading-[1.08]">
              {locale === 'vi'
                ? '8 Phác Đồ Điều Trị Chuẩn Y Khoa Thụy Sĩ'
                : '8 Swiss-Grade Clinical Treatments'}
            </h2>
            <p
              className="mt-3 text-sm sm:text-[15px] leading-relaxed"
              style={{ color: 'var(--ink-secondary)' }}
            >
              {locale === 'vi'
                ? 'Bảng giá minh bạch tuyệt đối, trực tiếp thăm khám và thực hiện bởi bác sĩ chuyên khoa. Kết hợp 2+ dịch vụ giảm -10%, từ 3+ dịch vụ tự động ưu đãi -15% VIP Master Suite.'
                : 'Transparent investment with zero hidden fees. Combine 2+ clinical services for -10% or 3+ services to unlock our -15% VIP Master Suite privilege.'}
            </p>
          </div>

          {/* Filter Pills */}
          <div
            className="flex flex-wrap gap-2"
            role="tablist"
            aria-label={locale === 'vi' ? 'Lọc nhóm dịch vụ' : 'Filter treatments'}
          >
            {filters.map((f) => {
              const active = activeFilter === f.key;
              return (
                <button
                  key={f.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveFilter(f.key)}
                  className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold tracking-wide border transition-all cursor-pointer"
                  style={{
                    backgroundColor: active ? 'var(--ink)' : 'var(--surface)',
                    color: active ? 'var(--bg)' : 'var(--ink-secondary)',
                    borderColor: active ? 'var(--ink)' : 'var(--border-strong)',
                  }}
                >
                  <span>{f.label[locale]}</span>
                  <span
                    className="font-mono-tech text-[10px] opacity-75"
                  >
                    {f.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Active Combo Tray Banner */}
        {selectedTreatments.length > 0 && (
          <div
            className="mb-8 rounded-2xl border p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
            style={{
              backgroundColor: 'var(--surface)',
              borderColor: 'var(--accent)',
              boxShadow: 'var(--shadow-card)',
            }}
          >
            <div className="flex flex-wrap items-center gap-3">
              <span
                className="font-mono-tech text-[11px] uppercase tracking-[0.14em] px-2.5 py-1 rounded-full"
                style={{
                  backgroundColor:
                    discountPct > 0 ? 'var(--sage-soft)' : 'var(--accent-soft)',
                  color: discountPct > 0 ? 'var(--sage)' : 'var(--accent-strong)',
                }}
              >
                {discountPct > 0
                  ? locale === 'vi'
                    ? `ƯU ĐÃI GÓI VIP -${discountPct}% ĐÃ KÍCH HOẠT`
                    : `VIP PACKAGE -${discountPct}% ACTIVE`
                  : locale === 'vi'
                  ? `ĐÃ CHỌN ${selectedTreatments.length} DỊCH VỤ · THÊM 1 ĐỂ GIẢM -10%`
                  : `${selectedTreatments.length} SELECTED · ADD 1 FOR -10%`}
              </span>
              <span className="text-sm font-medium">
                {selectedTreatments.map((t) => t.name[locale]).join(' + ')}
              </span>
            </div>

            <div className="flex items-center gap-4 shrink-0">
              <div className="text-right">
                {discountPct > 0 && (
                  <div
                    className="font-mono-tech text-xs line-through"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    {formatCurrency(comboPricing.subtotalVnd, currency)}
                  </div>
                )}
                <div className="font-mono-tech text-base font-semibold">
                  {formatCurrency(comboPricing.finalVnd, currency)}
                </div>
              </div>
              <button
                type="button"
                onClick={onProceedToBooking}
                className="inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-xs font-semibold btn-accent cursor-pointer"
              >
                <span>{locale === 'vi' ? 'Tiến Hành Đặt Lịch' : 'Book Protocol'}</span>
                <ArrowRightIcon className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* 8 Clinical Treatment Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
          {visibleTreatments.map((treatment) => {
            const isInCombo = selectedTreatmentIds.includes(treatment.id);
            const downtimeColor =
              treatment.downtimeLevel === 'none'
                ? 'var(--sage)'
                : 'var(--accent-strong)';
            const downtimeBg =
              treatment.downtimeLevel === 'none'
                ? 'var(--sage-soft)'
                : 'var(--accent-soft)';

            return (
              <article
                key={treatment.id}
                className="swiss-card rounded-2xl overflow-hidden flex flex-col justify-between group"
              >
                <div>
                  {/* Photo Frame */}
                  <div className="relative aspect-[4/3] overflow-hidden bg-stone-900">
                    <img
                      src={treatment.image}
                      alt={treatment.name[locale]}
                      width={960}
                      height={720}
                      loading="lazy"
                      decoding="async"
                      style={{ objectPosition: treatment.imageObjectPosition ?? '50% 50%' }}
                      className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                    />
                    <div
                      className="absolute inset-0 pointer-events-none"
                      style={{
                        background:
                          'linear-gradient(to top, rgba(17,16,15,0.68) 0%, rgba(17,16,15,0.08) 48%, transparent 100%)',
                      }}
                    />
                    <div className="absolute top-3 left-3 flex items-center gap-1.5">
                      <span
                        className="font-mono-tech text-[10px] uppercase tracking-[0.14em] px-2.5 py-1 rounded-full backdrop-blur-md text-[#FAF8F4] border"
                        style={{
                          backgroundColor: 'rgba(17, 16, 15, 0.58)',
                          borderColor: 'rgba(250, 248, 244, 0.2)',
                        }}
                      >
                        {treatment.code}
                      </span>
                    </div>

                    <div className="absolute bottom-3 left-3 right-3 flex items-end justify-between gap-2 text-[#FAF8F4]">
                      <div className="font-mono-tech text-base font-semibold tracking-tight">
                        {formatCurrency(treatment.priceVnd, currency)}
                      </div>
                      <div className="inline-flex items-center gap-1 font-mono-tech text-[11px] opacity-90">
                        <ClockIcon className="h-3.5 w-3.5" />
                        <span>
                          {treatment.durationMinutes}
                          {locale === 'vi' ? 'p' : 'm'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Card Body */}
                  <div className="p-5">
                    <div className="flex flex-wrap items-center gap-2 mb-2.5">
                      <span
                        className="font-mono-tech text-[10px] uppercase tracking-[0.1em] px-2 py-0.5 rounded-md font-medium"
                        style={{
                          backgroundColor: downtimeBg,
                          color: downtimeColor,
                        }}
                      >
                        {treatment.downtime[locale]}
                      </span>
                      <span
                        className="font-mono-tech text-[10px]"
                        style={{ color: 'var(--ink-muted)' }}
                      >
                        {treatment.sessions[locale]}
                      </span>
                    </div>

                    <h3 className="font-serif-display text-[1.4rem] font-semibold leading-snug">
                      {treatment.name[locale]}
                    </h3>
                    <p
                      className="text-xs font-medium mt-1"
                      style={{ color: 'var(--accent-strong)' }}
                    >
                      {treatment.subtitle[locale]}
                    </p>
                    <p
                      className="mt-2.5 text-[13px] leading-relaxed"
                      style={{ color: 'var(--ink-secondary)' }}
                    >
                      {treatment.description[locale]}
                    </p>

                    {/* Lead Specialist */}
                    <div
                      className="mt-4 pt-3 border-t text-xs flex items-center justify-between gap-2"
                      style={{
                        borderColor: 'var(--border)',
                        color: 'var(--ink-muted)',
                      }}
                    >
                      <span className="truncate font-medium" style={{ color: 'var(--ink-secondary)' }}>
                        {getDoctorName(treatment.leadDoctorId)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Card Actions */}
                <div className="px-5 pb-5 pt-1 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectForBooking(treatment)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-full py-2.5 px-3.5 text-xs font-semibold tracking-wide btn-primary cursor-pointer"
                  >
                    <span>{locale === 'vi' ? 'Chọn Đặt Lịch' : 'Book Now'}</span>
                    <ArrowRightIcon className="h-3.5 w-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onToggleComboTreatment(treatment.id)}
                    title={
                      locale === 'vi'
                        ? 'Thêm vào gói Combo ưu đãi -15%'
                        : 'Toggle in -15% Member Combo'
                    }
                    aria-label={
                      isInCombo
                        ? locale === 'vi'
                          ? `Bỏ ${treatment.name.vi} khỏi combo`
                          : `Remove ${treatment.name.en} from combo`
                        : locale === 'vi'
                        ? `Thêm ${treatment.name.vi} vào combo`
                        : `Add ${treatment.name.en} to combo`
                    }
                    className="inline-flex items-center justify-center h-9 w-9 shrink-0 rounded-full border transition-colors cursor-pointer"
                    style={{
                      backgroundColor: isInCombo ? 'var(--sage)' : 'var(--surface-elevated)',
                      borderColor: isInCombo ? 'var(--sage)' : 'var(--border-strong)',
                      color: isInCombo ? '#FAF8F4' : 'var(--ink)',
                    }}
                  >
                    {isInCombo ? (
                      <CheckIcon className="h-4 w-4" />
                    ) : (
                      <PlusIcon className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
