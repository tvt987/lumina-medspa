import { useMemo } from 'react';
import { TREATMENTS } from '../data/clinicalData';
import {
  INSTALLMENT_TERMS,
  calculateInstallmentPlan,
  calculateVipBundlePlan,
  formatCurrency,
} from '../engines/pricingEngine';
import type {
  Currency,
  InstallmentMonths,
  Locale,
} from '../types/clinical';
import {
  ArrowRightIcon,
  CheckIcon,
  CreditCardIcon,
  LayersIcon,
  MinusIcon,
  PlusIcon,
  PrinterIcon,
} from './Icons';
import { VietQrDepositCard } from './VietQrDepositCard';

interface TreatmentBundleEstimatorProps {
  locale: Locale;
  currency: Currency;
  selectedTreatmentIds: string[];
  sessionMap: Record<string, number>;
  installmentMonths: InstallmentMonths;
  onToggleTreatment: (treatmentId: string) => void;
  onChangeSessions: (treatmentId: string, nextSessions: number) => void;
  onApplyPresetBundle: (treatmentIds: string[], sessions?: Record<string, number>) => void;
  onChangeInstallmentMonths: (months: InstallmentMonths) => void;
  onProceedToBooking: () => void;
  onPrintTreatmentPlan: () => void;
}

const VIP_PRESETS: {
  id: string;
  tierLabel: { vi: string; en: string };
  name: { vi: string; en: string };
  treatmentIds: string[];
}[] = [
  {
    id: 'preset-duo',
    tierLabel: { vi: 'Gói 2 Dịch Vụ · -10%', en: '2-Service Duo · -10%' },
    name: { vi: 'Executive Glow Duo', en: 'Executive Glow Duo' },
    treatmentIds: ['swiss-gbt-whitening', 'hydrafacial-md'],
  },
  {
    id: 'preset-smile-trio',
    tierLabel: { vi: 'Gói 3 Dịch Vụ · -15%', en: '3-Service VIP · -15%' },
    name: { vi: 'Swiss Smile & Glass Skin Trio', en: 'Swiss Smile & Glass Skin Trio' },
    treatmentIds: ['veneer-emax', 'picosure-pro', 'hydrafacial-md'],
  },
  {
    id: 'preset-lift-trio',
    tierLabel: { vi: 'Gói 3 Dịch Vụ · -15%', en: '3-Service VIP · -15%' },
    name: { vi: 'Architectural Lift Trio', en: 'Architectural Lift Trio' },
    treatmentIds: ['ultherapy-prime', 'thermage-flx', 'sylfirm-exosome'],
  },
];

export function TreatmentBundleEstimator({
  locale,
  currency,
  selectedTreatmentIds,
  sessionMap,
  installmentMonths,
  onToggleTreatment,
  onChangeSessions,
  onApplyPresetBundle,
  onChangeInstallmentMonths,
  onProceedToBooking,
  onPrintTreatmentPlan,
}: TreatmentBundleEstimatorProps) {
  const bundleItems = useMemo(() => {
    return TREATMENTS.filter((t) => selectedTreatmentIds.includes(t.id)).map((treatment) => ({
      treatment,
      sessions: sessionMap[treatment.id] ?? 1,
    }));
  }, [selectedTreatmentIds, sessionMap]);

  const bundlePricing = useMemo(
    () => calculateVipBundlePlan(bundleItems, true),
    [bundleItems]
  );

  const installment = useMemo(
    () =>
      calculateInstallmentPlan(
        bundlePricing.finalVnd,
        bundlePricing.depositVnd,
        installmentMonths
      ),
    [bundlePricing.finalVnd, bundlePricing.depositVnd, installmentMonths]
  );

  const vietQrMemo = useMemo(() => {
    const codes = bundlePricing.lineItems.map((li) => li.treatment.code).slice(0, 3).join(' ');
    return codes ? `LUMINA PLAN ${codes}` : 'LUMINA VIP PLAN DEPOSIT';
  }, [bundlePricing.lineItems]);

  const activeUnits = Math.max(
    bundlePricing.distinctTreatmentCount,
    bundlePricing.totalSessions
  );

  return (
    <section
      id="bundle-estimator"
      className="scroll-mt-20 py-16 lg:py-24 border-b swiss-hairline"
      style={{ backgroundColor: 'var(--bg)' }}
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
                ? 'VIP PRO STUDIO / DỰ TOÁN PHÁC ĐỒ, TRẢ GÓP 0% & VIETQR'
                : 'VIP PRO STUDIO / BUNDLE ESTIMATOR, 0% INSTALLMENT & VIETQR'}
            </div>
            <h2 className="font-serif-display text-3xl sm:text-4xl lg:text-5xl font-medium leading-[1.08]">
              {locale === 'vi'
                ? 'Thiết Kế Gói Liệu Trình VIP & Mô Phỏng Trả Góp 0%'
                : 'Custom VIP Treatment Plan & 0% Medical Installment'}
            </h2>
            <p
              className="mt-3 text-sm sm:text-[15px] leading-relaxed"
              style={{ color: 'var(--ink-secondary)' }}
            >
              {locale === 'vi'
                ? 'Kết hợp 2–3 liệu trình hoặc nhiều buổi điều trị để tự động mở khóa ưu đãi gói -10% (từ 2 liệu trình/buổi) và -15% (từ 3+ liệu trình/buổi), chia kỳ trả góp y khoa 0% lãi suất và tạo mã VietQR Techcombank tức thì.'
                : 'Combine 2–3 treatments or multi-session courses to unlock tiered -10% (2+) and -15% (3+) package privileges, simulate 0% APR medical installments across 3/6/12 months, and generate a live Techcombank VietQR deposit.'}
            </p>
          </div>

          {/* 3 Quick VIP Preset Pills */}
          <div className="flex flex-wrap gap-2">
            {VIP_PRESETS.map((preset) => {
              const isMatched =
                preset.treatmentIds.length === selectedTreatmentIds.length &&
                preset.treatmentIds.every((id) => selectedTreatmentIds.includes(id));
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onApplyPresetBundle(preset.treatmentIds)}
                  className="rounded-2xl border px-3.5 py-2 text-left transition-all cursor-pointer"
                  style={{
                    backgroundColor: isMatched ? 'var(--ink)' : 'var(--surface)',
                    color: isMatched ? 'var(--bg)' : 'var(--ink)',
                    borderColor: isMatched ? 'var(--ink)' : 'var(--border-strong)',
                  }}
                >
                  <div
                    className="font-mono-tech text-[9.5px] uppercase tracking-[0.14em]"
                    style={{ color: isMatched ? 'var(--accent)' : 'var(--sage)' }}
                  >
                    {preset.tierLabel[locale]}
                  </div>
                  <div className="text-xs font-semibold mt-0.5">{preset.name[locale]}</div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
          {/* Left Column: Treatment Combinator + Tier Progress + Installment Simulator */}
          <div className="lg:col-span-7 space-y-6">
            {/* Multi-Session Discount Tier Bar */}
            <div className="swiss-card rounded-3xl p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <div className="inline-flex items-center gap-2">
                  <LayersIcon className="h-4 w-4" style={{ color: 'var(--accent-strong)' }} />
                  <span className="font-mono-tech text-[11px] uppercase tracking-[0.16em] font-semibold">
                    {locale === 'vi'
                      ? 'CHỌN 2–3 LIỆU TRÌNH & SỐ BUỔI ĐIỀU TRỊ'
                      : 'COMBINE 2–3 TREATMENTS & SESSION PLAN'}
                  </span>
                </div>
                <span
                  className="font-mono-tech text-[10.5px] font-semibold px-2.5 py-1 rounded-full"
                  style={{
                    backgroundColor:
                      bundlePricing.discountTier === 'vip-15'
                        ? 'var(--sage-soft)'
                        : bundlePricing.discountTier === 'duo-10'
                        ? 'var(--accent-soft)'
                        : 'var(--bg-subtle)',
                    color:
                      bundlePricing.discountTier === 'vip-15'
                        ? 'var(--sage)'
                        : bundlePricing.discountTier === 'duo-10'
                        ? 'var(--accent-strong)'
                        : 'var(--ink-muted)',
                  }}
                >
                  {bundlePricing.discountTier === 'vip-15'
                    ? locale === 'vi'
                      ? 'HẠNG VIP 3+ · GIẢM -15%'
                      : 'VIP 3+ TIER · -15% ACTIVE'
                    : bundlePricing.discountTier === 'duo-10'
                    ? locale === 'vi'
                      ? 'GÓI 2+ · GIẢM -10%'
                      : '2+ PACKAGE · -10% ACTIVE'
                    : locale === 'vi'
                    ? 'THÊM 1 ĐỂ GIẢM -10%'
                    : 'ADD 1 FOR -10% OFF'}
                </span>
              </div>

              {/* 3-Step Tier Meter */}
              <div className="grid grid-cols-3 gap-2 mb-5">
                {[
                  {
                    min: 1,
                    title: locale === 'vi' ? '1 Liệu Trình' : '1 Treatment',
                    badge: '0%',
                    active: activeUnits >= 1 && activeUnits < 2,
                    unlocked: activeUnits >= 1,
                  },
                  {
                    min: 2,
                    title: locale === 'vi' ? '2+ Liệu Trình / Buổi' : '2+ Package',
                    badge: '-10%',
                    active: activeUnits === 2,
                    unlocked: activeUnits >= 2,
                  },
                  {
                    min: 3,
                    title: locale === 'vi' ? '3+ Gói VIP Suite' : '3+ VIP Suite',
                    badge: '-15%',
                    active: activeUnits >= 3,
                    unlocked: activeUnits >= 3,
                  },
                ].map((tier) => (
                  <div
                    key={tier.min}
                    className="rounded-xl border px-3 py-2.5 flex items-center justify-between gap-2 transition-colors"
                    style={{
                      backgroundColor: tier.active
                        ? 'var(--ink)'
                        : tier.unlocked
                        ? 'var(--sage-soft)'
                        : 'var(--bg-subtle)',
                      borderColor: tier.active
                        ? 'var(--ink)'
                        : tier.unlocked
                        ? 'var(--sage)'
                        : 'var(--border)',
                      color: tier.active
                        ? 'var(--bg)'
                        : tier.unlocked
                        ? 'var(--sage)'
                        : 'var(--ink-muted)',
                    }}
                  >
                    <span className="text-[11px] font-semibold truncate">{tier.title}</span>
                    <span className="font-mono-tech text-xs font-bold shrink-0">
                      {tier.badge}
                    </span>
                  </div>
                ))}
              </div>

              {/* 8 Clinical Treatments Interactive Checklist with Multi-Session Stepper */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {TREATMENTS.map((treatment) => {
                  const isSelected = selectedTreatmentIds.includes(treatment.id);
                  const sessions = sessionMap[treatment.id] ?? 1;
                  return (
                    <div
                      key={treatment.id}
                      className="rounded-2xl border p-3.5 transition-all flex flex-col justify-between gap-3"
                      style={{
                        backgroundColor: isSelected
                          ? 'var(--accent-soft)'
                          : 'var(--surface-elevated)',
                        borderColor: isSelected ? 'var(--accent)' : 'var(--border)',
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => onToggleTreatment(treatment.id)}
                        className="flex items-start justify-between gap-2 text-left cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span
                              className="font-mono-tech text-[9.5px] uppercase tracking-widest"
                              style={{ color: 'var(--accent-strong)' }}
                            >
                              {treatment.code}
                            </span>
                            <span
                              className="font-mono-tech text-[10px]"
                              style={{ color: 'var(--ink-muted)' }}
                            >
                              · {treatment.durationMinutes}m
                            </span>
                          </div>
                          <div className="text-xs sm:text-[13px] font-semibold leading-snug mt-0.5">
                            {treatment.name[locale]}
                          </div>
                          <div
                            className="font-mono-tech text-xs font-medium mt-1"
                            style={{ color: 'var(--ink-secondary)' }}
                          >
                            {formatCurrency(treatment.priceVnd, currency)}
                          </div>
                        </div>

                        <span
                          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border mt-0.5"
                          style={{
                            backgroundColor: isSelected ? 'var(--sage)' : 'var(--surface)',
                            borderColor: isSelected ? 'var(--sage)' : 'var(--border-strong)',
                            color: isSelected ? '#FAF8F4' : 'var(--ink-muted)',
                          }}
                        >
                          {isSelected ? (
                            <CheckIcon className="h-3.5 w-3.5" />
                          ) : (
                            <PlusIcon className="h-3.5 w-3.5" />
                          )}
                        </span>
                      </button>

                      {/* Multi-Session Stepper when selected */}
                      {isSelected && (
                        <div
                          className="pt-2.5 border-t flex items-center justify-between gap-2"
                          style={{ borderColor: 'var(--border)' }}
                        >
                          <span
                            className="font-mono-tech text-[10px] uppercase tracking-wider"
                            style={{ color: 'var(--ink-muted)' }}
                          >
                            {locale === 'vi' ? 'Số buổi / đợt' : 'Sessions'}
                          </span>
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              aria-label={`Decrease sessions for ${treatment.code}`}
                              disabled={sessions <= 1}
                              onClick={() => onChangeSessions(treatment.id, Math.max(1, sessions - 1))}
                              className="h-6 w-6 rounded-full border inline-flex items-center justify-center disabled:opacity-35 cursor-pointer"
                              style={{
                                borderColor: 'var(--border-strong)',
                                backgroundColor: 'var(--surface)',
                              }}
                            >
                              <MinusIcon className="h-3 w-3" />
                            </button>
                            <span className="font-mono-tech text-xs font-bold w-6 text-center">
                              {sessions}x
                            </span>
                            <button
                              type="button"
                              aria-label={`Increase sessions for ${treatment.code}`}
                              disabled={sessions >= 3}
                              onClick={() => onChangeSessions(treatment.id, Math.min(3, sessions + 1))}
                              className="h-6 w-6 rounded-full border inline-flex items-center justify-center disabled:opacity-35 cursor-pointer"
                              style={{
                                borderColor: 'var(--border-strong)',
                                backgroundColor: 'var(--surface)',
                              }}
                            >
                              <PlusIcon className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 0% Medical Installment Simulator (3 / 6 / 12 Months) */}
            <div className="swiss-card rounded-3xl p-5 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex items-center gap-2">
                  <CreditCardIcon className="h-4 w-4" style={{ color: 'var(--accent-strong)' }} />
                  <span className="font-mono-tech text-[11px] uppercase tracking-[0.16em] font-semibold">
                    {locale === 'vi'
                      ? 'MÔ PHỎNG TRẢ GÓP Y KHOA 0% LÃI SUẤT'
                      : '0% APR MEDICAL INSTALLMENT SIMULATOR'}
                  </span>
                </div>
                <span
                  className="font-mono-tech text-[10px] uppercase tracking-wider px-2.5 py-1 rounded-full font-semibold"
                  style={{
                    backgroundColor: 'var(--sage-soft)',
                    color: 'var(--sage)',
                  }}
                >
                  0% APR · VISA / MC / JCB
                </span>
              </div>

              {/* 3 / 6 / 12 Month Selector */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {INSTALLMENT_TERMS.map((term) => {
                  const selected = installmentMonths === term;
                  const preview = calculateInstallmentPlan(
                    bundlePricing.finalVnd,
                    bundlePricing.depositVnd,
                    term
                  );
                  return (
                    <button
                      key={term}
                      type="button"
                      onClick={() => onChangeInstallmentMonths(term)}
                      className="rounded-2xl border p-3.5 text-left transition-all cursor-pointer flex items-center justify-between sm:block gap-3"
                      style={{
                        backgroundColor: selected ? 'var(--ink)' : 'var(--surface-elevated)',
                        color: selected ? 'var(--bg)' : 'var(--ink)',
                        borderColor: selected ? 'var(--ink)' : 'var(--border-strong)',
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono-tech text-xs font-bold whitespace-nowrap">
                          {term} {locale === 'vi' ? 'Tháng' : 'Months'}
                        </span>
                        <span
                          className="font-mono-tech text-[10px]"
                          style={{ color: selected ? 'var(--accent)' : 'var(--sage)' }}
                        >
                          0%
                        </span>
                      </div>
                      <div className="font-mono-tech text-xs sm:text-[13px] font-semibold sm:mt-2 whitespace-nowrap">
                        {formatCurrency(preview.monthlyVnd, currency)}
                        <span className="text-[10px] opacity-75">
                          /{locale === 'vi' ? 'th' : 'mo'}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Installment Telemetry Breakdown */}
              <div
                className="rounded-2xl border p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border)',
                }}
              >
                <div>
                  <div style={{ color: 'var(--ink-muted)' }}>
                    {locale === 'vi' ? 'Cọc giữ suất hôm nay (10%)' : 'Booking Deposit Today (10%)'}
                  </div>
                  <div className="font-mono-tech text-sm font-bold mt-1">
                    {formatCurrency(installment.depositVnd, currency)}
                  </div>
                </div>
                <div>
                  <div style={{ color: 'var(--ink-muted)' }}>
                    {locale === 'vi' ? 'Dư nợ trả góp 0%' : '0% Financed Balance'}
                  </div>
                  <div className="font-mono-tech text-sm font-bold mt-1">
                    {formatCurrency(installment.financedVnd, currency)}
                  </div>
                </div>
                <div>
                  <div style={{ color: 'var(--sage)' }} className="font-medium">
                    {locale === 'vi'
                      ? `Thanh toán mỗi tháng (${installment.months} kỳ)`
                      : `Monthly 0% (${installment.months} mos)`}
                  </div>
                  <div
                    className="font-mono-tech text-base font-bold mt-1"
                    style={{ color: 'var(--accent-strong)' }}
                  >
                    {formatCurrency(installment.monthlyVnd, currency)}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Live Package Investment Dossier + Real Techcombank VietQR */}
          <div className="lg:col-span-5 space-y-5">
            <div
              className="rounded-3xl border p-6 space-y-5"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--accent)',
                boxShadow: 'var(--shadow-float)',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className="font-mono-tech text-[11px] uppercase tracking-[0.16em]"
                  style={{ color: 'var(--accent-strong)' }}
                >
                  {locale === 'vi' ? 'PHÁC ĐỒ VIP CÁ NHÂN HÓA' : 'BESPOKE VIP TREATMENT PLAN'}
                </span>
                <span
                  className="font-mono-tech text-[10.5px]"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  {bundlePricing.distinctTreatmentCount}{' '}
                  {locale === 'vi' ? 'dịch vụ' : 'services'} · {bundlePricing.totalSessions}{' '}
                  {locale === 'vi' ? 'buổi' : 'sessions'}
                </span>
              </div>

              {/* Selected Line Items */}
              <div className="space-y-2">
                {bundlePricing.lineItems.map(({ treatment, sessions, lineSubtotalVnd }) => (
                  <div
                    key={treatment.id}
                    className="rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                    style={{
                      backgroundColor: 'var(--bg-subtle)',
                      borderColor: 'var(--border)',
                    }}
                  >
                    <div className="min-w-0">
                      <div className="font-semibold truncate">{treatment.name[locale]}</div>
                      <div
                        className="font-mono-tech text-[10.5px] mt-0.5"
                        style={{ color: 'var(--ink-muted)' }}
                      >
                        {treatment.code} · {sessions}x · {treatment.durationMinutes * sessions}{' '}
                        {locale === 'vi' ? 'phút' : 'min'}
                      </div>
                    </div>
                    <span className="font-mono-tech font-semibold shrink-0">
                      {formatCurrency(lineSubtotalVnd, currency)}
                    </span>
                  </div>
                ))}
              </div>

              {/* Financial Summary */}
              <div
                className="rounded-2xl border p-4 space-y-2 text-xs"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-strong)',
                }}
              >
                <div className="flex justify-between">
                  <span style={{ color: 'var(--ink-muted)' }}>
                    {locale === 'vi' ? 'Tổng giá trị niêm yết' : 'Standard Package Value'}
                  </span>
                  <span className="font-mono-tech">
                    {formatCurrency(bundlePricing.subtotalVnd, currency)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span style={{ color: 'var(--sage)' }} className="font-medium">
                    {bundlePricing.discountRate > 0
                      ? locale === 'vi'
                        ? `Ưu đãi gói VIP (-${Math.round(bundlePricing.discountRate * 100)}%)`
                        : `Package Privilege (-${Math.round(bundlePricing.discountRate * 100)}%)`
                      : locale === 'vi'
                      ? 'Ưu đãi gói (chọn 2+ để giảm 10%–15%)'
                      : 'Package Privilege (pick 2+ for -10%/-15%)'}
                  </span>
                  <span className="font-mono-tech font-semibold" style={{ color: 'var(--sage)' }}>
                    -{formatCurrency(bundlePricing.discountVnd, currency)}
                  </span>
                </div>
                <div
                  className="pt-2.5 border-t flex items-baseline justify-between"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <span className="font-semibold uppercase tracking-wider">
                    {locale === 'vi' ? 'Tổng Đầu Tư Sau Ưu Đãi' : 'Net VIP Investment'}
                  </span>
                  <span className="font-mono-tech text-xl font-bold">
                    {formatCurrency(bundlePricing.finalVnd, currency)}
                  </span>
                </div>
              </div>

              {/* Real Live Techcombank VietQR Deposit */}
              <VietQrDepositCard
                locale={locale}
                currency={currency}
                amountVnd={bundlePricing.depositVnd}
                memo={vietQrMemo}
                compact
              />

              {/* Action Buttons */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={onProceedToBooking}
                  className="inline-flex items-center justify-center gap-2 rounded-full py-3 px-4 text-xs font-semibold btn-primary cursor-pointer"
                >
                  <span>
                    {locale === 'vi' ? 'Khóa Phác Đồ & Đặt Lịch' : 'Lock Plan & Reserve'}
                  </span>
                  <ArrowRightIcon className="h-3.5 w-3.5 shrink-0" />
                </button>
                <button
                  type="button"
                  onClick={onPrintTreatmentPlan}
                  className="inline-flex items-center justify-center gap-2 rounded-full py-3 px-4 text-xs font-semibold btn-secondary cursor-pointer"
                >
                  <PrinterIcon className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    {locale === 'vi' ? 'In Phác Đồ A4' : 'Print A4 Plan'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
