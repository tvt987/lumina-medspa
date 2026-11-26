import { useState } from 'react';
import { DOCTORS } from '../data/clinicalData';
import { computeDiagnosticProtocol } from '../engines/diagnosticEngine';
import { formatCurrency } from '../engines/pricingEngine';
import type {
  Currency,
  DiagnosticBudget,
  DiagnosticGoal,
  DiagnosticRecommendation,
  DiagnosticTimeline,
  Locale,
} from '../types/clinical';
import { ArrowRightIcon, CheckIcon, SparkleDiamondIcon } from './Icons';

interface DiagnosticQuizProps {
  locale: Locale;
  currency: Currency;
  onApplyRecommendation: (rec: DiagnosticRecommendation, useCombo: boolean) => void;
}

export function DiagnosticQuiz({
  locale,
  currency,
  onApplyRecommendation,
}: DiagnosticQuizProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [goal, setGoal] = useState<DiagnosticGoal>('smile-aesthetics');
  const [timeline, setTimeline] = useState<DiagnosticTimeline>('gradual-90d');
  const [budget, setBudget] = useState<DiagnosticBudget>('executive');

  const recommendation = computeDiagnosticProtocol({ goal, timeline, budget });
  const assignedDoctor = DOCTORS.find((d) => d.id === recommendation.recommendedDoctorId);

  const goalOptions: {
    id: DiagnosticGoal;
    code: string;
    title: { vi: string; en: string };
    desc: { vi: string; en: string };
  }[] = [
    {
      id: 'smile-aesthetics',
      code: 'G-01',
      title: { vi: 'Thẩm Mỹ Nụ Cười', en: 'Smile Aesthetics' },
      desc: {
        vi: 'Trắng sáng ngọc trai, dáng răng hài hòa tự nhiên',
        en: 'Pearlescent shade elevation & bespoke DSD contours',
      },
    },
    {
      id: 'alignment',
      code: 'G-02',
      title: { vi: 'Chỉnh Nha Khớp Cắn', en: '3D Alignment' },
      desc: {
        vi: 'Điều chỉnh răng khấp khểnh không mắc cài kim loại',
        en: 'Invisible clear aligners calibrated with iTero 5D',
      },
    },
    {
      id: 'radiance',
      code: 'G-03',
      title: { vi: 'Sáng Da & Trị Nám', en: 'Glass Skin Radiance' },
      desc: {
        vi: 'Làm mờ sắc tố melanin, thu nhỏ lỗ chân lông',
        en: 'Clear mottled pigment & refine dermal luminosity',
      },
    },
    {
      id: 'anti-aging',
      code: 'G-04',
      title: { vi: 'Nâng Cơ Trẻ Hóa', en: 'Non-Invasive Lifting' },
      desc: {
        vi: 'Kiến tạo đường viền hàm V-line & tăng sinh collagen',
        en: 'SMAS architectural lifting without surgical downtime',
      },
    },
  ];

  const timelineOptions: {
    id: DiagnosticTimeline;
    code: string;
    title: { vi: string; en: string };
    desc: { vi: string; en: string };
  }[] = [
    {
      id: 'express-7d',
      code: 'T-01',
      title: { vi: 'Sự Kiện Trong 7 Ngày · 0 Nghỉ Dưỡng', en: 'Event in 7 Days · Zero Downtime' },
      desc: {
        vi: 'Ưu tiên hiệu quả tức thì, hoàn toàn không sưng đỏ hay ê buốt',
        en: 'Prioritize instant luminous outcomes with zero recovery window',
      },
    },
    {
      id: 'gradual-90d',
      code: 'T-02',
      title: { vi: 'Chuyển Hóa Toàn Diện 30 – 90 Ngày', en: 'Comprehensive 30–90 Day Protocol' },
      desc: {
        vi: 'Phác đồ chuyên sâu đa tầng cho hiệu quả bền vững nhiều năm',
        en: 'Multi-layer clinical transformation engineered for multi-year longevity',
      },
    },
    {
      id: 'sensitive-care',
      code: 'T-03',
      title: { vi: 'Nền Da Nhạy Cảm / Men Răng Ê Buốt', en: 'Sensitive Enamel or Reactive Skin' },
      desc: {
        vi: 'Năng lượng dịu nhẹ kết hợp phục hồi sinh học Exosome & khoáng ACP',
        en: 'Gentle bio-compatible energy paired with Swiss Exosome & ACP care',
      },
    },
  ];

  const budgetOptions: {
    id: DiagnosticBudget;
    code: string;
    title: { vi: string; en: string };
    range: { vi: string; en: string };
  }[] = [
    {
      id: 'essential',
      code: 'B-01',
      title: { vi: 'Essential Signature', en: 'Essential Signature' },
      range: { vi: '15 – 35 Triệu VNĐ', en: '$600 – $1,400 USD' },
    },
    {
      id: 'executive',
      code: 'B-02',
      title: { vi: 'Executive Clinical Protocol', en: 'Executive Clinical Protocol' },
      range: { vi: '35 – 110 Triệu VNĐ', en: '$1,400 – $4,300 USD' },
    },
    {
      id: 'bespoke',
      code: 'B-03',
      title: { vi: 'Bespoke Swiss Full Suite', en: 'Bespoke Swiss Full Suite' },
      range: { vi: '110+ Triệu VNĐ · Chế Tác Riêng', en: '$4,300+ USD · Full Bespoke' },
    },
  ];

  const stepLabels = [
    { num: 1 as const, label: locale === 'vi' ? '01 Mục Tiêu' : '01 Goal' },
    { num: 2 as const, label: locale === 'vi' ? '02 Cơ Địa & Thời Gian' : '02 Sensitivity' },
    { num: 3 as const, label: locale === 'vi' ? '03 Phân Khúc' : '03 Investment' },
  ];

  return (
    <section
      id="diagnostic"
      className="scroll-mt-20 py-16 lg:py-24 border-b swiss-hairline"
      style={{ backgroundColor: 'var(--bg-subtle)' }}
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mb-10">
          <div
            className="font-mono-tech text-[11px] uppercase tracking-[0.2em] mb-3"
            style={{ color: 'var(--accent-strong)' }}
          >
            {locale === 'vi'
              ? 'PROTOCOL 03 / CHẨN ĐOÁN PHÁC ĐỒ AI'
              : 'PROTOCOL 03 / AI SMILE & SKIN DIAGNOSTIC'}
          </div>
          <h2 className="font-serif-display text-3xl sm:text-4xl lg:text-5xl font-medium leading-[1.08]">
            {locale === 'vi'
              ? 'Thiết Kế Phác Đồ Cá Nhân Hóa Trong 3 Bước'
              : '3-Step Personalized Clinical Recommender'}
          </h2>
          <p
            className="mt-3 text-sm sm:text-[15px] leading-relaxed"
            style={{ color: 'var(--ink-secondary)' }}
          >
            {locale === 'vi'
              ? 'Thuật toán lâm sàng Lumina phân tích mục tiêu thẩm mỹ, độ nhạy cảm và ngân sách để đề xuất bộ đôi trị liệu tối ưu kèm ưu đãi -15% hội viên.'
              : 'Our deterministic clinical protocol engine evaluates your aesthetic objective, sensitivity profile, and tier to synthesize a -15% member bundle.'}
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
          {/* Left 3-Step Interactive Selector */}
          <div className="lg:col-span-7 swiss-card rounded-3xl p-6 sm:p-7">
            {/* Step Navigation Tabs */}
            <div className="grid grid-cols-3 gap-2 mb-7">
              {stepLabels.map((s) => {
                const active = step === s.num;
                const completed = step > s.num;
                return (
                  <button
                    key={s.num}
                    type="button"
                    onClick={() => setStep(s.num)}
                    className="rounded-xl border px-3 py-2.5 text-left transition-all cursor-pointer"
                    style={{
                      backgroundColor: active
                        ? 'var(--ink)'
                        : completed
                        ? 'var(--sage-soft)'
                        : 'var(--bg-subtle)',
                      color: active
                        ? 'var(--bg)'
                        : completed
                        ? 'var(--sage)'
                        : 'var(--ink-muted)',
                      borderColor: active
                        ? 'var(--ink)'
                        : completed
                        ? 'var(--sage)'
                        : 'var(--border)',
                    }}
                  >
                    <div className="font-mono-tech text-[10.5px] font-semibold tracking-wide truncate">
                      {s.label}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Step 1: Goal */}
            {step === 1 && (
              <div>
                <h3 className="font-serif-display text-2xl font-medium mb-4">
                  {locale === 'vi'
                    ? 'Bước 1: Ưu tiên cải thiện hàng đầu của bạn là gì?'
                    : 'Step 1: Select your primary aesthetic objective'}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {goalOptions.map((opt) => {
                    const selected = goal === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setGoal(opt.id);
                          setStep(2);
                        }}
                        className="rounded-2xl border p-4 text-left transition-all cursor-pointer"
                        style={{
                          backgroundColor: selected
                            ? 'var(--accent-soft)'
                            : 'var(--surface-elevated)',
                          borderColor: selected ? 'var(--accent)' : 'var(--border)',
                        }}
                      >
                        <div className="flex items-center justify-between mb-2">
                          <span
                            className="font-mono-tech text-[10.5px] tracking-widest"
                            style={{ color: 'var(--accent-strong)' }}
                          >
                            {opt.code}
                          </span>
                          {selected && (
                            <span
                              className="flex h-5 w-5 items-center justify-center rounded-full"
                              style={{
                                backgroundColor: 'var(--accent)',
                                color: 'var(--accent-ink)',
                              }}
                            >
                              <CheckIcon className="h-3 w-3" />
                            </span>
                          )}
                        </div>
                        <div className="font-semibold text-sm">{opt.title[locale]}</div>
                        <p
                          className="text-xs mt-1 leading-relaxed"
                          style={{ color: 'var(--ink-muted)' }}
                        >
                          {opt.desc[locale]}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Step 2: Sensitivity & Timeline */}
            {step === 2 && (
              <div>
                <h3 className="font-serif-display text-2xl font-medium mb-4">
                  {locale === 'vi'
                    ? 'Bước 2: Chọn quỹ thời gian & mức độ nhạy cảm'
                    : 'Step 2: Timeline & sensitivity preference'}
                </h3>
                <div className="space-y-3">
                  {timelineOptions.map((opt) => {
                    const selected = timeline === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setTimeline(opt.id);
                          setStep(3);
                        }}
                        className="w-full rounded-2xl border p-4 text-left transition-all cursor-pointer flex items-start justify-between gap-4"
                        style={{
                          backgroundColor: selected
                            ? 'var(--accent-soft)'
                            : 'var(--surface-elevated)',
                          borderColor: selected ? 'var(--accent)' : 'var(--border)',
                        }}
                      >
                        <div>
                          <div
                            className="font-mono-tech text-[10.5px] tracking-widest mb-1"
                            style={{ color: 'var(--accent-strong)' }}
                          >
                            {opt.code}
                          </div>
                          <div className="font-semibold text-sm">{opt.title[locale]}</div>
                          <p
                            className="text-xs mt-1 leading-relaxed"
                            style={{ color: 'var(--ink-muted)' }}
                          >
                            {opt.desc[locale]}
                          </p>
                        </div>
                        {selected && (
                          <span
                            className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full mt-1"
                            style={{
                              backgroundColor: 'var(--accent)',
                              color: 'var(--accent-ink)',
                            }}
                          >
                            <CheckIcon className="h-3 w-3" />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Step 3: Budget Tier */}
            {step === 3 && (
              <div>
                <h3 className="font-serif-display text-2xl font-medium mb-4">
                  {locale === 'vi'
                    ? 'Bước 3: Chọn phân khúc đầu tư dự kiến'
                    : 'Step 3: Choose your expected clinical tier'}
                </h3>
                <div className="space-y-3">
                  {budgetOptions.map((opt) => {
                    const selected = budget === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setBudget(opt.id)}
                        className="w-full rounded-2xl border p-4 text-left transition-all cursor-pointer flex items-center justify-between gap-4"
                        style={{
                          backgroundColor: selected
                            ? 'var(--accent-soft)'
                            : 'var(--surface-elevated)',
                          borderColor: selected ? 'var(--accent)' : 'var(--border)',
                        }}
                      >
                        <div>
                          <div
                            className="font-mono-tech text-[10.5px] tracking-widest"
                            style={{ color: 'var(--accent-strong)' }}
                          >
                            {opt.code}
                          </div>
                          <div className="font-semibold text-sm mt-0.5">
                            {opt.title[locale]}
                          </div>
                        </div>
                        <div className="text-right">
                          <span className="font-mono-tech text-xs font-semibold">
                            {opt.range[locale]}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Bottom Step Controls */}
            <div className="mt-6 pt-5 border-t swiss-hairline flex items-center justify-between">
              <button
                type="button"
                disabled={step === 1}
                onClick={() => setStep((prev) => (prev > 1 ? ((prev - 1) as 1 | 2 | 3) : 1))}
                className="text-xs font-semibold px-4 py-2 rounded-full border transition-opacity disabled:opacity-35 cursor-pointer"
                style={{ borderColor: 'var(--border-strong)' }}
              >
                {locale === 'vi' ? 'Quay Lại' : 'Previous'}
              </button>

              <div className="font-mono-tech text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                {step} / 3
              </div>

              {step < 3 ? (
                <button
                  type="button"
                  onClick={() => setStep((prev) => (prev < 3 ? ((prev + 1) as 1 | 2 | 3) : 3))}
                  className="text-xs font-semibold px-4 py-2 rounded-full btn-primary cursor-pointer"
                >
                  {locale === 'vi' ? 'Bước Tiếp Theo' : 'Next Step'}
                </button>
              ) : (
                <span
                  className="font-mono-tech text-[11px] font-semibold"
                  style={{ color: 'var(--sage)' }}
                >
                  {locale === 'vi' ? 'PHÁC ĐỒ ĐÃ SẴN SÀNG' : 'PROTOCOL READY'}
                </span>
              )}
            </div>
          </div>

          {/* Right Live AI Recommendation Dossier */}
          <div className="lg:col-span-5">
            <div
              className="rounded-3xl border p-6 sm:p-7"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--accent)',
                boxShadow: 'var(--shadow-float)',
              }}
            >
              <div className="flex items-center justify-between gap-2 mb-4">
                <div className="inline-flex items-center gap-2">
                  <SparkleDiamondIcon
                    className="h-4 w-4"
                    style={{ color: 'var(--accent-strong)' }}
                  />
                  <span className="font-mono-tech text-[11px] uppercase tracking-[0.16em]">
                    {recommendation.protocolCode}
                  </span>
                </div>
                <span
                  className="font-mono-tech text-[11px] font-semibold px-2.5 py-1 rounded-full"
                  style={{
                    backgroundColor: 'var(--sage-soft)',
                    color: 'var(--sage)',
                  }}
                >
                  {recommendation.matchScore}% MATCH
                </span>
              </div>

              <h3 className="font-serif-display text-2xl sm:text-[1.7rem] font-semibold leading-snug">
                {recommendation.protocolName[locale]}
              </h3>

              <p
                className="mt-3 text-[13px] leading-relaxed"
                style={{ color: 'var(--ink-secondary)' }}
              >
                {recommendation.clinicalRationale[locale]}
              </p>

              {/* Bundled Clinical Services */}
              <div className="mt-5 space-y-2.5">
                {[
                  {
                    role: locale === 'vi' ? 'DỊCH VỤ CHỦ LỰC' : 'PRIMARY PROTOCOL',
                    item: recommendation.primaryTreatment,
                  },
                  {
                    role: locale === 'vi' ? 'BỔ TRỢ CỘNG HƯỞNG' : 'SYNERGY COMPLEMENT',
                    item: recommendation.complementaryTreatment,
                  },
                ].map(({ role, item }) => (
                  <div
                    key={item.id}
                    className="rounded-xl border px-3.5 py-3 flex items-center justify-between gap-3"
                    style={{
                      borderColor: 'var(--border)',
                      backgroundColor: 'var(--bg-subtle)',
                    }}
                  >
                    <div className="min-w-0">
                      <div
                        className="font-mono-tech text-[9.5px] uppercase tracking-[0.14em]"
                        style={{ color: 'var(--accent-strong)' }}
                      >
                        {role}
                      </div>
                      <div className="text-xs sm:text-sm font-semibold truncate mt-0.5">
                        {item.name[locale]}
                      </div>
                    </div>
                    <div className="font-mono-tech text-xs font-semibold shrink-0">
                      {formatCurrency(item.priceVnd, currency)}
                    </div>
                  </div>
                ))}
              </div>

              {/* Clinical Metadata */}
              <div
                className="mt-5 pt-4 border-t grid grid-cols-2 gap-3 text-xs"
                style={{ borderColor: 'var(--border)' }}
              >
                <div>
                  <div style={{ color: 'var(--ink-muted)' }}>
                    {locale === 'vi' ? 'Bác sĩ phụ trách' : 'Lead Specialist'}
                  </div>
                  <div className="font-semibold mt-0.5">
                    {assignedDoctor?.name}
                  </div>
                </div>
                <div>
                  <div style={{ color: 'var(--ink-muted)' }}>
                    {locale === 'vi' ? 'Hồi phục dự kiến' : 'Downtime'}
                  </div>
                  <div className="font-semibold mt-0.5">
                    {recommendation.downtimeSummary[locale]}
                  </div>
                </div>
              </div>

              {/* Pricing Breakdown (-15% Member Combo) */}
              <div
                className="mt-5 rounded-2xl p-4 border"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-strong)',
                }}
              >
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span style={{ color: 'var(--ink-muted)' }}>
                    {locale === 'vi' ? 'Giá niêm yết gốc' : 'Standard Subtotal'}
                  </span>
                  <span className="font-mono-tech line-through opacity-75">
                    {formatCurrency(recommendation.pricing.subtotalVnd, currency)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs mb-2.5">
                  <span style={{ color: 'var(--sage)' }} className="font-medium">
                    {locale === 'vi'
                      ? 'Ưu đãi Member Combo (-15%)'
                      : 'Member Combo Privilege (-15%)'}
                  </span>
                  <span className="font-mono-tech font-semibold" style={{ color: 'var(--sage)' }}>
                    -{formatCurrency(recommendation.pricing.discountVnd, currency)}
                  </span>
                </div>
                <div
                  className="pt-2.5 border-t flex items-baseline justify-between"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <span className="text-xs font-semibold uppercase tracking-wider">
                    {locale === 'vi' ? 'Trọn Gói Dự Kiến' : 'Member Package'}
                  </span>
                  <span className="font-mono-tech text-xl font-bold">
                    {formatCurrency(recommendation.pricing.finalVnd, currency)}
                  </span>
                </div>
              </div>

              {/* 1-Click Prefill Booking Actions */}
              <div className="mt-5 space-y-2">
                <button
                  type="button"
                  onClick={() => onApplyRecommendation(recommendation, true)}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-full py-3.5 px-5 text-xs font-semibold tracking-wide btn-primary cursor-pointer"
                >
                  <span>
                    {locale === 'vi'
                      ? 'Đặt Lịch Trọn Gói Phác Đồ (-15%)'
                      : 'Pre-Fill Full Combo Booking (-15%)'}
                  </span>
                  <ArrowRightIcon className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onApplyRecommendation(recommendation, false)}
                  className="w-full rounded-full py-2.5 px-4 text-xs font-medium btn-secondary cursor-pointer"
                >
                  {locale === 'vi'
                    ? `Chỉ đặt dịch vụ chính (${recommendation.primaryTreatment.name.vi})`
                    : `Book primary only (${recommendation.primaryTreatment.name.en})`}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
