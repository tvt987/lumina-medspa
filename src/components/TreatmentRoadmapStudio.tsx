import { useMemo, useState } from 'react';
import { DOCTORS } from '../data/clinicalData';
import { formatCurrency } from '../engines/pricingEngine';
import {
  CONCERN_METADATA,
  FITZPATRICK_METADATA,
  generateClinicalRoadmap,
} from '../engines/treatmentRoadmapEngine';
import type {
  ClinicalRoadmapPlan,
  Currency,
  FitzpatrickType,
  IntensityTolerance,
  Locale,
  PaymentPlanOptionId,
  SkinConcern,
} from '../types/clinical';
import {
  ActivityPulseIcon,
  AlertTriangleIcon,
  ArrowRightIcon,
  CalendarIcon,
  CheckIcon,
  ClockIcon,
  CreditCardIcon,
  LayersIcon,
  ShieldCheckIcon,
  SparkleDiamondIcon,
} from './Icons';

interface TreatmentRoadmapStudioProps {
  locale: Locale;
  currency: Currency;
  onApplyToBooking: (plan: ClinicalRoadmapPlan, paymentOption: PaymentPlanOptionId) => void;
  onApplyToQuote: (plan: ClinicalRoadmapPlan, paymentOption: PaymentPlanOptionId) => void;
}

const CONCERNS: readonly SkinConcern[] = [
  'melasma-pigmentation',
  'acne-scars',
  'collagen-hifu',
  'glass-skin-barrier',
];

const FITZPATRICK_TYPES: readonly FitzpatrickType[] = ['I', 'II', 'III', 'IV', 'V', 'VI'];

const INTENSITIES: readonly {
  id: IntensityTolerance;
  label: { vi: string; en: string };
  sub: { vi: string; en: string };
}[] = [
  {
    id: 'gentle',
    label: { vi: 'Nhẹ Nhàng · Gentle', en: 'Gentle' },
    sub: { vi: 'Không nghỉ dưỡng · 0 downtime', en: 'Zero downtime · Barrier-first' },
  },
  {
    id: 'clinical',
    label: { vi: 'Chuẩn Lâm Sàng · Clinical', en: 'Clinical' },
    sub: { vi: 'Cân bằng hiệu quả & an toàn', en: 'Balanced dermal remodeling' },
  },
  {
    id: 'intensive',
    label: { vi: 'Chuyên Sâu · Intensive', en: 'Intensive' },
    sub: { vi: 'Tối đa tốc độ tái tạo collagen', en: 'Maximum neocollagenesis velocity' },
  },
];

// SVG geometry constants for 12-week recovery curve
const SVG_W = 680;
const SVG_H = 236;
const PAD_L = 44;
const PAD_R = 24;
const PAD_T = 22;
const PAD_B = 34;

function mapX(week: number): number {
  const usableW = SVG_W - PAD_L - PAD_R;
  return PAD_L + (week / 12) * usableW;
}

function mapY(value: number): number {
  const usableH = SVG_H - PAD_T - PAD_B;
  const clamped = Math.max(30, Math.min(100, value));
  const norm = (clamped - 30) / 70;
  return PAD_T + (1 - norm) * usableH;
}

export function TreatmentRoadmapStudio({
  locale,
  currency,
  onApplyToBooking,
  onApplyToQuote,
}: TreatmentRoadmapStudioProps) {
  const [concern, setConcern] = useState<SkinConcern>('melasma-pigmentation');
  const [fitzpatrick, setFitzpatrick] = useState<FitzpatrickType>('IV');
  const [intensity, setIntensity] = useState<IntensityTolerance>('clinical');
  const [selectedSessionIdx, setSelectedSessionIdx] = useState<number>(1);
  const [selectedPaymentId, setSelectedPaymentId] =
    useState<PaymentPlanOptionId>('full-bundle-12');
  const [appliedProtocolCode, setAppliedProtocolCode] = useState<string | null>(null);

  const plan = useMemo(
    () => generateClinicalRoadmap({ concern, fitzpatrick, intensity }),
    [concern, fitzpatrick, intensity]
  );

  const leadDoctor = useMemo(
    () => DOCTORS.find((d) => d.id === plan.leadDoctorId) ?? DOCTORS[2],
    [plan.leadDoctorId]
  );

  const activeSession = useMemo(
    () =>
      plan.sessions.find((s) => s.sessionIndex === selectedSessionIdx) ??
      plan.sessions[0],
    [plan.sessions, selectedSessionIdx]
  );

  const selectedPayment = useMemo(
    () =>
      plan.paymentOptions.find((opt) => opt.id === selectedPaymentId) ??
      plan.paymentOptions[0],
    [plan.paymentOptions, selectedPaymentId]
  );

  const clarityPolyline = useMemo(
    () =>
      plan.recoveryCurve
        .map((pt) => `${mapX(pt.week).toFixed(1)},${mapY(pt.clarityIndex).toFixed(1)}`)
        .join(' '),
    [plan.recoveryCurve]
  );

  const collagenPolyline = useMemo(
    () =>
      plan.recoveryCurve
        .map(
          (pt) =>
            `${mapX(pt.week).toFixed(1)},${mapY(pt.collagenDensityIndex).toFixed(1)}`
        )
        .join(' '),
    [plan.recoveryCurve]
  );

  const clarityAreaPath = useMemo(() => {
    const first = plan.recoveryCurve[0];
    const last = plan.recoveryCurve[plan.recoveryCurve.length - 1];
    const baselineY = (SVG_H - PAD_B).toFixed(1);
    const pts = plan.recoveryCurve
      .map((pt) => `L ${mapX(pt.week).toFixed(1)} ${mapY(pt.clarityIndex).toFixed(1)}`)
      .join(' ');
    return `M ${mapX(first.week).toFixed(1)} ${baselineY} ${pts} L ${mapX(last.week).toFixed(1)} ${baselineY} Z`;
  }, [plan.recoveryCurve]);

  const week12Point = plan.recoveryCurve[plan.recoveryCurve.length - 1];
  const week0Point = plan.recoveryCurve[0];

  const handleApplyBooking = () => {
    setAppliedProtocolCode(plan.protocolCode);
    onApplyToBooking(plan, selectedPaymentId);
  };

  const handleApplyQuote = () => {
    setAppliedProtocolCode(plan.protocolCode);
    onApplyToQuote(plan, selectedPaymentId);
  };

  return (
    <section
      id="roadmap"
      data-testid="treatment-roadmap-studio"
      className="scroll-mt-20 py-16 lg:py-24 border-b swiss-hairline"
      style={{ backgroundColor: 'var(--bg-subtle)' }}
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Editorial Section Masthead */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
          <div className="max-w-2xl">
            <div
              className="font-mono-tech text-[11px] uppercase tracking-[0.2em] mb-3"
              style={{ color: 'var(--accent-strong)' }}
            >
              {locale === 'vi'
                ? 'V3.0 CLINICAL ARCHITECT / PHÁC ĐỒ 12 TUẦN & TRẢ GÓP 0%'
                : 'V3.0 CLINICAL ARCHITECT / 12-WEEK PROTOCOL & 0% INSTALLMENT'}
            </div>
            <h2 className="font-serif-display text-3xl sm:text-4xl lg:text-5xl font-medium leading-[1.08]">
              {locale === 'vi'
                ? 'Lộ Trình Điều Trị Da Liễu 12 Tuần & So Sánh Thanh Toán'
                : '12-Week Clinical Dermatology Roadmap & Payment Comparator'}
            </h2>
            <p
              className="mt-3 text-sm sm:text-[15px] leading-relaxed"
              style={{ color: 'var(--ink-secondary)' }}
            >
              {locale === 'vi'
                ? 'Lập phác đồ đa buổi tự động theo thang sắc tố Fitzpatrick I–VI. Hệ thống khóa an toàn khoảng nghỉ phục hồi biểu bì, chặn chồng chéo laser/peel gây tăng sắc tố PIH và so sánh trực tiếp ưu đãi trọn gói -12% với trả góp 0% ngân hàng.'
                : 'Deterministic multi-session dermatology scheduling calibrated to Fitzpatrick phototypes I–VI. Enforces mandatory epidermal recovery intervals, blocks unsafe laser-over-peel stacking, and compares Full Package (-12%) against 0% bank installments.'}
            </p>
          </div>

          {/* Live Protocol Code Telemetry Badge */}
          <div
            className="rounded-2xl border px-4 py-3 shrink-0 self-start lg:self-end"
            style={{
              backgroundColor: 'var(--surface)',
              borderColor: 'var(--border-strong)',
            }}
          >
            <div
              className="font-mono-tech text-[9.5px] uppercase tracking-[0.18em]"
              style={{ color: 'var(--ink-muted)' }}
            >
              {locale === 'vi' ? 'MÃ PHÁC ĐỒ ĐANG HIỆU CHỈNH' : 'ACTIVE CLINICAL PROTOCOL'}
            </div>
            <div className="mt-1 flex items-center gap-2.5">
              <span
                data-testid="roadmap-protocol-code"
                className="font-mono-tech text-sm font-bold tracking-wider"
                style={{ color: 'var(--accent-strong)' }}
              >
                {plan.protocolCode}
              </span>
              <span
                className="font-mono-tech text-[10px] font-semibold px-2 py-0.5 rounded-full"
                style={{
                  backgroundColor: 'var(--sage-soft)',
                  color: 'var(--sage)',
                }}
              >
                {plan.totalSessions} {locale === 'vi' ? 'BUỔI / 12 TUẦN' : 'SESSIONS / 12 WK'}
              </span>
            </div>
          </div>
        </div>

        {/* Step 1: Interactive Clinical Parameters (Concern + Fitzpatrick I-VI + Intensity) */}
        <div className="swiss-card rounded-3xl p-5 sm:p-6 lg:p-7 mb-7 space-y-6">
          {/* Primary Dermatology Concern */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <span className="font-mono-tech text-[11px] uppercase tracking-[0.16em] font-semibold inline-flex items-center gap-2">
                <SparkleDiamondIcon
                  className="h-4 w-4"
                  style={{ color: 'var(--accent-strong)' }}
                />
                <span>
                  {locale === 'vi'
                    ? '01 · CHỌN MỤC TIÊU LÂM SÀNG CHÍNH'
                    : '01 · PRIMARY CLINICAL CONCERN'}
                </span>
              </span>
              <span
                className="font-mono-tech text-[10.5px] hidden sm:inline"
                style={{ color: 'var(--ink-muted)' }}
              >
                {leadDoctor.name}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {CONCERNS.map((concernId) => {
                const meta = CONCERN_METADATA[concernId];
                const active = concern === concernId;
                return (
                  <button
                    key={concernId}
                    type="button"
                    data-testid={`concern-${concernId}`}
                    aria-pressed={active}
                    onClick={() => {
                      setConcern(concernId);
                      setSelectedSessionIdx(1);
                    }}
                    className="rounded-2xl border p-4 text-left transition-all cursor-pointer flex flex-col justify-between gap-2"
                    style={{
                      backgroundColor: active ? 'var(--ink)' : 'var(--surface-elevated)',
                      color: active ? 'var(--bg)' : 'var(--ink)',
                      borderColor: active ? 'var(--ink)' : 'var(--border-strong)',
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="font-mono-tech text-[10px] uppercase tracking-[0.16em] font-semibold"
                        style={{ color: active ? 'var(--accent)' : 'var(--accent-strong)' }}
                      >
                        {meta.code}
                      </span>
                      {active && (
                        <span
                          className="h-5 w-5 rounded-full inline-flex items-center justify-center"
                          style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
                        >
                          <CheckIcon className="h-3 w-3" />
                        </span>
                      )}
                    </div>
                    <div>
                      <div className="text-sm font-semibold leading-snug">
                        {meta.title[locale]}
                      </div>
                      <div
                        className="text-[11.5px] mt-1 leading-relaxed"
                        style={{
                          color: active ? 'rgba(250,248,244,0.78)' : 'var(--ink-muted)',
                        }}
                      >
                        {meta.subtitle[locale]}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Fitzpatrick Phototype + Intensity Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-5 border-t swiss-hairline">
            {/* Fitzpatrick I-VI Selector */}
            <div className="lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <span className="font-mono-tech text-[11px] uppercase tracking-[0.16em] font-semibold inline-flex items-center gap-2">
                  <ShieldCheckIcon
                    className="h-4 w-4"
                    style={{ color: 'var(--sage)' }}
                  />
                  <span>
                    {locale === 'vi'
                      ? '02 · PHÂN LOẠI TÔNG DA FITZPATRICK (I–VI)'
                      : '02 · FITZPATRICK SKIN PHOTOTYPE (I–VI)'}
                  </span>
                </span>
                <span
                  data-testid="fitzpatrick-active-label"
                  className="font-mono-tech text-[10.5px]"
                  style={{ color: 'var(--accent-strong)' }}
                >
                  {FITZPATRICK_METADATA[fitzpatrick].label[locale]}
                </span>
              </div>

              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                {FITZPATRICK_TYPES.map((type) => {
                  const meta = FITZPATRICK_METADATA[type];
                  const active = fitzpatrick === type;
                  return (
                    <button
                      key={type}
                      type="button"
                      data-testid={`fitzpatrick-${type}`}
                      aria-pressed={active}
                      onClick={() => {
                        setFitzpatrick(type);
                        setSelectedSessionIdx(1);
                      }}
                      className="rounded-2xl border px-3 py-2.5 flex flex-col items-center gap-1.5 transition-all cursor-pointer"
                      style={{
                        backgroundColor: active
                          ? 'var(--accent-soft)'
                          : 'var(--surface-elevated)',
                        borderColor: active ? 'var(--accent)' : 'var(--border-strong)',
                        color: 'var(--ink)',
                      }}
                    >
                      <span
                        className="h-6 w-6 rounded-full border shadow-inner"
                        style={{
                          backgroundColor: meta.swatchHex,
                          borderColor: 'rgba(27, 24, 21, 0.24)',
                        }}
                      />
                      <span className="font-mono-tech text-xs font-bold">
                        Type {type}
                      </span>
                      <span
                        className="font-mono-tech text-[9px] uppercase tracking-wider"
                        style={{
                          color:
                            meta.melaninRisk === 'high'
                              ? 'var(--danger)'
                              : meta.melaninRisk === 'elevated'
                              ? 'var(--accent-strong)'
                              : 'var(--sage)',
                        }}
                      >
                        {meta.melaninRisk === 'high'
                          ? 'PIH GUARD'
                          : meta.melaninRisk === 'elevated'
                          ? '+7D GAP'
                          : 'STD'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Intensity Tolerance Selector */}
            <div className="lg:col-span-5">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <span className="font-mono-tech text-[11px] uppercase tracking-[0.16em] font-semibold inline-flex items-center gap-2">
                  <ActivityPulseIcon
                    className="h-4 w-4"
                    style={{ color: 'var(--accent-strong)' }}
                  />
                  <span>
                    {locale === 'vi'
                      ? '03 · NGƯỠNG CƯỜNG ĐỘ ĐIỀU TRỊ'
                      : '03 · INTENSITY TOLERANCE'}
                  </span>
                </span>
                {plan.requestedIntensity !== plan.effectiveIntensity && (
                  <span
                    data-testid="intensity-downshift-badge"
                    className="font-mono-tech text-[10px] font-semibold px-2 py-0.5 rounded-full"
                    style={{
                      backgroundColor: 'var(--danger-soft)',
                      color: 'var(--danger)',
                    }}
                  >
                    {locale === 'vi' ? 'ĐÃ HẠ AN TOÀN → CLINICAL' : 'GUARDED → CLINICAL'}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {INTENSITIES.map((opt) => {
                  const active = intensity === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      data-testid={`intensity-${opt.id}`}
                      aria-pressed={active}
                      onClick={() => {
                        setIntensity(opt.id);
                        setSelectedSessionIdx(1);
                      }}
                      className="rounded-2xl border p-3 text-left transition-all cursor-pointer"
                      style={{
                        backgroundColor: active ? 'var(--ink)' : 'var(--surface-elevated)',
                        color: active ? 'var(--bg)' : 'var(--ink)',
                        borderColor: active ? 'var(--ink)' : 'var(--border-strong)',
                      }}
                    >
                      <div className="text-xs font-semibold">{opt.label[locale]}</div>
                      <div
                        className="text-[10.5px] mt-1 leading-snug"
                        style={{
                          color: active ? 'rgba(250,248,244,0.74)' : 'var(--ink-muted)',
                        }}
                      >
                        {opt.sub[locale]}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Main 12-Column Clinical Dashboard */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
          {/* Left 7 Columns: SVG Recovery Curve + 12-Week Multi-Session Rail + Safety Dossier */}
          <div className="lg:col-span-7 space-y-6 min-w-0">
            {/* Interactive SVG 12-Week Clinical Recovery & Collagen Curve */}
            <div className="swiss-card rounded-3xl p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div>
                  <div className="font-mono-tech text-[10.5px] uppercase tracking-[0.16em] font-semibold">
                    {locale === 'vi'
                      ? 'BIỂU ĐỒ TÁI TẠO COLLAGEN & ĐỘ TRONG BIỂU BÌ (12 TUẦN)'
                      : '12-WEEK CLINICAL CLARITY & COLLAGEN RECOVERY CURVE'}
                  </div>
                  <div
                    className="text-xs mt-1"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    {locale === 'vi'
                      ? 'Chạm từng mốc buổi điều trị trên biểu đồ để xem thông số năng lượng & thời gian nghỉ dưỡng.'
                      : 'Select any clinical visit node along the 12-week axis to inspect fluence & recovery intervals.'}
                  </div>
                </div>

                {/* Legend */}
                <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono-tech">
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: 'var(--accent-strong)' }}
                    />
                    <span>
                      {locale === 'vi' ? 'Độ Sáng' : 'Clarity'} +{week12Point.clarityIndex - week0Point.clarityIndex}%
                    </span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: 'var(--sage)' }}
                    />
                    <span>
                      {locale === 'vi' ? 'Collagen' : 'Collagen'} +{week12Point.collagenDensityIndex - week0Point.collagenDensityIndex}%
                    </span>
                  </span>
                </div>
              </div>

              {/* Crisp Responsive Inline SVG */}
              <div
                className="rounded-2xl border p-2 sm:p-3 overflow-hidden"
                style={{
                  backgroundColor: 'var(--surface-elevated)',
                  borderColor: 'var(--border)',
                }}
              >
                <svg
                  viewBox={`0 0 ${SVG_W} ${SVG_H}`}
                  role="img"
                  aria-label={
                    locale === 'vi'
                      ? 'Biểu đồ phục hồi sắc tố và tăng sinh collagen trong 12 tuần'
                      : '12-week clinical clarity and collagen recovery timeline'
                  }
                  className="w-full h-auto block"
                >
                  <defs>
                    <linearGradient id="luminaClarityFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.24" />
                      <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.01" />
                    </linearGradient>
                  </defs>

                  {/* Horizontal reference gridlines (40, 60, 80, 100) */}
                  {[40, 60, 80, 100].map((val) => {
                    const y = mapY(val);
                    return (
                      <g key={val}>
                        <line
                          x1={PAD_L}
                          y1={y}
                          x2={SVG_W - PAD_R}
                          y2={y}
                          stroke="var(--border)"
                          strokeDasharray="3 4"
                        />
                        <text
                          x={PAD_L - 8}
                          y={y + 3.5}
                          textAnchor="end"
                          fontSize="10"
                          fontFamily="JetBrains Mono, monospace"
                          fill="var(--ink-muted)"
                        >
                          {val}
                        </text>
                      </g>
                    );
                  })}

                  {/* Week axis ticks (W0, W2, W4, W6, W8, W10, W12) */}
                  {[0, 2, 4, 6, 8, 10, 12].map((w) => {
                    const x = mapX(w);
                    return (
                      <text
                        key={w}
                        x={x}
                        y={SVG_H - 10}
                        textAnchor="middle"
                        fontSize="10"
                        fontFamily="JetBrains Mono, monospace"
                        fill="var(--ink-muted)"
                      >
                        W{w}
                      </text>
                    );
                  })}

                  {/* Soft Clarity Area Fill */}
                  <path d={clarityAreaPath} fill="url(#luminaClarityFill)" />

                  {/* Collagen Density Curve */}
                  <polyline
                    fill="none"
                    stroke="var(--sage)"
                    strokeWidth="2.4"
                    strokeDasharray="5 3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={collagenPolyline}
                  />

                  {/* Skin Clarity Curve */}
                  <polyline
                    fill="none"
                    stroke="var(--accent-strong)"
                    strokeWidth="2.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={clarityPolyline}
                  />

                  {/* Interactive Session Visit Nodes */}
                  {plan.sessions.map((session) => {
                    const curvePt =
                      plan.recoveryCurve.find((p) => p.week === session.week) ??
                      plan.recoveryCurve[0];
                    const cx = mapX(session.week);
                    const cy = mapY(curvePt.clarityIndex);
                    const isActive = activeSession.sessionIndex === session.sessionIndex;
                    return (
                      <g
                        key={session.sessionIndex}
                        role="button"
                        tabIndex={0}
                        aria-label={`Session ${session.sessionIndex} Week ${session.week}`}
                        onClick={() => setSelectedSessionIdx(session.sessionIndex)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setSelectedSessionIdx(session.sessionIndex);
                          }
                        }}
                        className="cursor-pointer"
                      >
                        <line
                          x1={cx}
                          y1={cy + 8}
                          x2={cx}
                          y2={SVG_H - PAD_B}
                          stroke={isActive ? 'var(--accent-strong)' : 'var(--border-strong)'}
                          strokeWidth={isActive ? '1.6' : '1'}
                          strokeDasharray="2 3"
                        />
                        {isActive && (
                          <circle
                            cx={cx}
                            cy={cy}
                            r="11"
                            fill="var(--accent-soft)"
                            stroke="var(--accent)"
                            strokeWidth="1.2"
                          />
                        )}
                        <circle
                          cx={cx}
                          cy={cy}
                          r={isActive ? '6.5' : '5'}
                          fill={isActive ? 'var(--ink)' : 'var(--surface)'}
                          stroke="var(--accent-strong)"
                          strokeWidth="2.2"
                        />
                        <text
                          x={cx}
                          y={cy - 13}
                          textAnchor="middle"
                          fontSize="10"
                          fontWeight="600"
                          fontFamily="JetBrains Mono, monospace"
                          fill={isActive ? 'var(--ink)' : 'var(--accent-strong)'}
                        >
                          S{session.sessionIndex}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>

              {/* 4 Clinical KPI Pills under SVG */}
              <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div
                  className="rounded-xl border px-3 py-2.5"
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    borderColor: 'var(--border)',
                  }}
                >
                  <div
                    className="font-mono-tech text-[9.5px] uppercase tracking-wider"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    {locale === 'vi' ? 'Số Buổi 12 Tuần' : 'Total Visits'}
                  </div>
                  <div className="font-mono-tech text-base font-bold mt-0.5">
                    {plan.totalSessions} {locale === 'vi' ? 'Buổi' : 'Sessions'}
                  </div>
                </div>

                <div
                  className="rounded-xl border px-3 py-2.5"
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    borderColor: 'var(--border)',
                  }}
                >
                  <div
                    className="font-mono-tech text-[9.5px] uppercase tracking-wider"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    {locale === 'vi' ? 'Tổng Nghỉ Dưỡng' : 'Total Downtime'}
                  </div>
                  <div className="font-mono-tech text-base font-bold mt-0.5">
                    {plan.totalDowntimeDays} {locale === 'vi' ? 'Ngày' : 'Days'}
                  </div>
                </div>

                <div
                  className="rounded-xl border px-3 py-2.5"
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    borderColor: 'var(--border)',
                  }}
                >
                  <div
                    className="font-mono-tech text-[9.5px] uppercase tracking-wider"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    {locale === 'vi' ? 'Khoảng Nghỉ Tối Thiểu' : 'Min Safe Gap'}
                  </div>
                  <div
                    className="font-mono-tech text-base font-bold mt-0.5"
                    style={{ color: 'var(--sage)' }}
                  >
                    {plan.minSafeGapDaysEnforced}d
                  </div>
                </div>

                <div
                  className="rounded-xl border px-3 py-2.5"
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    borderColor: 'var(--border)',
                  }}
                >
                  <div
                    className="font-mono-tech text-[9.5px] uppercase tracking-wider"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    {locale === 'vi' ? 'Độ Sáng Tuần 12' : 'Week 12 Clarity'}
                  </div>
                  <div
                    className="font-mono-tech text-base font-bold mt-0.5"
                    style={{ color: 'var(--accent-strong)' }}
                  >
                    {week12Point.clarityIndex}/100
                  </div>
                </div>
              </div>
            </div>

            {/* Session-by-Session 12-Week Protocol Schedule */}
            <div className="swiss-card rounded-3xl p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-2">
                  <CalendarIcon
                    className="h-4 w-4"
                    style={{ color: 'var(--accent-strong)' }}
                  />
                  <span className="font-mono-tech text-[11px] uppercase tracking-[0.16em] font-semibold">
                    {locale === 'vi'
                      ? 'LỊCH TRÌNH ĐA BUỔI & KHOẢNG PHỤC HỒI BẮT BUỘC'
                      : 'MULTI-SESSION TIMELINE & MANDATORY RECOVERY INTERVALS'}
                  </span>
                </div>
                <span
                  className="font-mono-tech text-[10.5px]"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  {locale === 'vi' ? 'Đạt chuẩn Fitzpatrick' : 'Fitzpatrick Validated'}{' '}
                  {plan.fitzpatrick}
                </span>
              </div>

              <div className="space-y-2.5">
                {plan.sessions.map((session) => {
                  const isFocused = activeSession.sessionIndex === session.sessionIndex;
                  return (
                    <button
                      key={session.sessionIndex}
                      type="button"
                      data-testid={`roadmap-session-${session.sessionIndex}`}
                      onClick={() => setSelectedSessionIdx(session.sessionIndex)}
                      className="w-full text-left rounded-2xl border p-4 transition-all cursor-pointer"
                      style={{
                        backgroundColor: isFocused
                          ? 'var(--accent-soft)'
                          : 'var(--surface-elevated)',
                        borderColor: isFocused ? 'var(--accent)' : 'var(--border)',
                      }}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className="font-mono-tech text-[10.5px] font-bold px-2 py-0.5 rounded-full"
                              style={{
                                backgroundColor: isFocused ? 'var(--ink)' : 'var(--bg-subtle)',
                                color: isFocused ? 'var(--bg)' : 'var(--ink)',
                              }}
                            >
                              {locale === 'vi' ? `TUẦN ${session.week}` : `WEEK ${session.week}`} · DAY{' '}
                              {session.dayOffset}
                            </span>
                            <span
                              className="font-mono-tech text-[10px] uppercase tracking-wider"
                              style={{ color: 'var(--accent-strong)' }}
                            >
                              {session.treatmentCode}
                            </span>
                            {session.safetyAdjusted && (
                              <span
                                className="font-mono-tech text-[9.5px] font-semibold px-2 py-0.5 rounded-full"
                                style={{
                                  backgroundColor: 'var(--sage-soft)',
                                  color: 'var(--sage)',
                                }}
                              >
                                {locale === 'vi' ? 'ĐÃ HIỆU CHỈNH FITZ' : 'FITZ GUARDED'}
                              </span>
                            )}
                          </div>

                          <div className="text-sm font-semibold mt-1.5">
                            {session.sessionIndex}. {session.treatmentName[locale]}
                          </div>
                          <div
                            className="text-xs mt-1 leading-relaxed"
                            style={{ color: 'var(--ink-secondary)' }}
                          >
                            {session.energyProtocolNote[locale]}
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <div className="font-mono-tech text-xs font-bold">
                            {formatCurrency(session.unitPriceVnd, currency)}
                          </div>
                          <div
                            className="font-mono-tech text-[10.5px] mt-1 inline-flex items-center gap-1"
                            style={{ color: 'var(--ink-muted)' }}
                          >
                            <ClockIcon className="h-3 w-3" />
                            <span>
                              {session.durationMinutes}m · {session.downtimeDays}d{' '}
                              {locale === 'vi' ? 'nghỉ' : 'downtime'}
                            </span>
                          </div>
                          {session.actualGapFromPreviousDays > 0 && (
                            <div
                              className="font-mono-tech text-[10px] mt-1"
                              style={{ color: 'var(--sage)' }}
                            >
                              +{session.actualGapFromPreviousDays}d{' '}
                              {locale === 'vi' ? 'sau buổi trước' : 'recovery gap'}
                            </div>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Contraindication & Clinical Safety Dossier */}
            <div className="swiss-card rounded-3xl p-5 sm:p-6 space-y-3">
              <div className="flex items-center gap-2">
                <AlertTriangleIcon
                  className="h-4 w-4"
                  style={{ color: 'var(--danger)' }}
                />
                <span className="font-mono-tech text-[11px] uppercase tracking-[0.16em] font-semibold">
                  {locale === 'vi'
                    ? 'CẢNH BÁO CHỐNG CHỈ ĐỊNH & AN TOÀN LÂM SÀNG'
                    : 'CONTRAINDICATION & CLINICAL SAFETY GUARDRAILS'}
                </span>
              </div>

              <div className="space-y-2.5" data-testid="roadmap-warnings-list">
                {plan.warnings.map((warning) => {
                  const palette =
                    warning.severity === 'critical'
                      ? {
                          bg: 'var(--danger-soft)',
                          border: 'var(--danger)',
                          accent: 'var(--danger)',
                          tag: 'CRITICAL GUARD',
                        }
                      : warning.severity === 'caution'
                      ? {
                          bg: 'var(--accent-soft)',
                          border: 'var(--accent)',
                          accent: 'var(--accent-strong)',
                          tag: 'PIH CAUTION',
                        }
                      : {
                          bg: 'var(--sage-soft)',
                          border: 'var(--sage)',
                          accent: 'var(--sage)',
                          tag: 'VERIFIED SAFE',
                        };

                  return (
                    <div
                      key={warning.code}
                      className="rounded-2xl border p-3.5"
                      style={{
                        backgroundColor: palette.bg,
                        borderColor: palette.border,
                      }}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span
                          className="text-xs font-semibold"
                          style={{ color: 'var(--ink)' }}
                        >
                          {warning.title[locale]}
                        </span>
                        <span
                          className="font-mono-tech text-[9.5px] font-bold uppercase tracking-wider"
                          style={{ color: palette.accent }}
                        >
                          {palette.tag}
                        </span>
                      </div>
                      <p
                        className="text-xs mt-1.5 leading-relaxed"
                        style={{ color: 'var(--ink-secondary)' }}
                      >
                        {warning.detail[locale]}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right 5 Columns: Live 5-Tier Payment Plan Comparator & 1-Click Booking Integration */}
          <div className="lg:col-span-5 space-y-5 min-w-0">
            <div
              className="rounded-3xl border p-5 sm:p-6 space-y-5"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--accent)',
                boxShadow: 'var(--shadow-float)',
              }}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div
                    className="font-mono-tech text-[10.5px] uppercase tracking-[0.16em] inline-flex items-center gap-1.5"
                    style={{ color: 'var(--accent-strong)' }}
                  >
                    <CreditCardIcon className="h-3.5 w-3.5" />
                    <span>
                      {locale === 'vi'
                        ? 'SO SÁNH PHƯƠNG ÁN THANH TOÁN'
                        : 'LIVE PAYMENT PLAN COMPARATOR'}
                    </span>
                  </div>
                  <h3 className="font-serif-display text-2xl font-medium mt-1">
                    {locale === 'vi'
                      ? 'Trọn Gói -12% vs Trả Góp 0%'
                      : 'Full Package (-12%) vs 0% Bank'}
                  </h3>
                </div>
                <div className="text-right shrink-0">
                  <div
                    className="font-mono-tech text-[9.5px] uppercase tracking-wider"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    {locale === 'vi' ? 'GIÁ LẺ CHUẨN' : 'STANDARD SUM'}
                  </div>
                  <div className="font-mono-tech text-sm font-bold mt-0.5">
                    {formatCurrency(plan.standardSubtotalVnd, currency)}
                  </div>
                </div>
              </div>

              {/* 5 Selectable Payment Options */}
              <div className="space-y-2.5" data-testid="payment-comparator-options">
                {plan.paymentOptions.map((option) => {
                  const selected = option.id === selectedPaymentId;
                  const isBundle = option.id === 'full-bundle-12';
                  const isPayPerSession = option.id === 'pay-per-session';

                  return (
                    <button
                      key={option.id}
                      type="button"
                      data-testid={`payment-option-${option.id}`}
                      aria-pressed={selected}
                      onClick={() => setSelectedPaymentId(option.id)}
                      className="w-full rounded-2xl border p-3.5 text-left transition-all cursor-pointer"
                      style={{
                        backgroundColor: selected
                          ? 'var(--ink)'
                          : isBundle
                          ? 'var(--accent-soft)'
                          : 'var(--surface-elevated)',
                        color: selected ? 'var(--bg)' : 'var(--ink)',
                        borderColor: selected
                          ? 'var(--ink)'
                          : isBundle
                          ? 'var(--accent)'
                          : 'var(--border-strong)',
                      }}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div
                            className="font-mono-tech text-[9.5px] uppercase tracking-[0.14em] font-semibold"
                            style={{
                              color: selected
                                ? 'var(--accent)'
                                : isBundle
                                ? 'var(--sage)'
                                : 'var(--accent-strong)',
                            }}
                          >
                            {option.badge[locale]}
                          </div>
                          <div className="text-xs sm:text-[13px] font-semibold mt-0.5">
                            {option.label[locale]}
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          {isBundle ? (
                            <>
                              <div className="font-mono-tech text-sm font-bold">
                                {formatCurrency(option.totalPayableVnd, currency)}
                              </div>
                              <div
                                className="font-mono-tech text-[10px] font-semibold"
                                style={{
                                  color: selected ? 'var(--accent)' : 'var(--sage)',
                                }}
                              >
                                {locale === 'vi' ? 'Tiết kiệm ' : 'Save '}
                                {formatCurrency(option.savingsVsPayPerSessionVnd, currency)}
                              </div>
                            </>
                          ) : isPayPerSession ? (
                            <>
                              <div className="font-mono-tech text-sm font-bold">
                                {formatCurrency(option.monthlyVnd, currency)}
                                <span className="text-[10px] opacity-75">
                                  /{locale === 'vi' ? 'buổi' : 'visit'}
                                </span>
                              </div>
                              <div
                                className="font-mono-tech text-[10px]"
                                style={{
                                  color: selected
                                    ? 'rgba(250,248,244,0.72)'
                                    : 'var(--ink-muted)',
                                }}
                              >
                                {locale === 'vi' ? 'Tổng ' : 'Total '}
                                {formatCurrency(option.totalPayableVnd, currency)}
                              </div>
                            </>
                          ) : (
                            <>
                              <div className="font-mono-tech text-sm font-bold">
                                {formatCurrency(option.monthlyVnd, currency)}
                                <span className="text-[10px] opacity-75">
                                  /{locale === 'vi' ? 'th' : 'mo'}
                                </span>
                              </div>
                              <div
                                className="font-mono-tech text-[10px]"
                                style={{
                                  color: selected
                                    ? 'rgba(250,248,244,0.72)'
                                    : 'var(--ink-muted)',
                                }}
                              >
                                {locale === 'vi' ? 'Cọc ' : 'Deposit '}
                                {formatCurrency(option.upfrontVnd, currency)}
                              </div>
                            </>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Active Payment Selection Summary Box */}
              <div
                data-testid="roadmap-selected-payment-summary"
                className="rounded-2xl border p-4 space-y-2 text-xs"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-strong)',
                }}
              >
                <div className="flex justify-between gap-2">
                  <span style={{ color: 'var(--ink-muted)' }}>
                    {locale === 'vi' ? 'Phương án đang chọn' : 'Selected Financing'}
                  </span>
                  <span className="font-semibold text-right">
                    {selectedPayment.label[locale]}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span style={{ color: 'var(--ink-muted)' }}>
                    {locale === 'vi' ? 'Thanh toán ban đầu / Cọc' : 'Upfront / Booking Deposit'}
                  </span>
                  <span className="font-mono-tech font-semibold">
                    {formatCurrency(selectedPayment.upfrontVnd, currency)}
                  </span>
                </div>
                {selectedPayment.monthlyVnd > 0 && (
                  <div className="flex justify-between gap-2">
                    <span style={{ color: 'var(--ink-muted)' }}>
                      {selectedPayment.id === 'pay-per-session'
                        ? locale === 'vi'
                          ? `Trung bình mỗi buổi (${selectedPayment.months} buổi)`
                          : `Avg per visit (${selectedPayment.months} visits)`
                        : locale === 'vi'
                        ? `Trả góp 0% mỗi tháng (${selectedPayment.months} kỳ)`
                        : `0% Monthly (${selectedPayment.months} mos)`}
                    </span>
                    <span
                      className="font-mono-tech font-bold"
                      style={{ color: 'var(--accent-strong)' }}
                    >
                      {formatCurrency(selectedPayment.monthlyVnd, currency)}
                    </span>
                  </div>
                )}
                <div
                  className="pt-2.5 border-t flex items-baseline justify-between gap-2"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <span className="font-semibold uppercase tracking-wider">
                    {locale === 'vi' ? 'Tổng Chi Phí 12 Tuần' : 'Total 12-Week Payable'}
                  </span>
                  <span
                    data-testid="roadmap-total-payable"
                    className="font-mono-tech text-lg font-bold"
                  >
                    {formatCurrency(selectedPayment.totalPayableVnd, currency)}
                  </span>
                </div>
              </div>

              {/* 1-Click Apply Protocol to Booking / Quote Actions */}
              <div className="space-y-2.5">
                <button
                  type="button"
                  data-testid="apply-roadmap-to-booking"
                  onClick={handleApplyBooking}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-full py-3.5 px-5 text-xs font-semibold tracking-wide btn-primary cursor-pointer"
                >
                  <span>
                    {locale === 'vi'
                      ? 'Áp Dụng Phác Đồ Vào Đặt Lịch & Khóa Phòng'
                      : 'Apply Protocol to Booking / Quote'}
                  </span>
                  <ArrowRightIcon className="h-4 w-4 shrink-0" />
                </button>

                <button
                  type="button"
                  data-testid="apply-roadmap-to-quote"
                  onClick={handleApplyQuote}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-full py-3 px-5 text-xs font-semibold tracking-wide btn-secondary cursor-pointer"
                >
                  <LayersIcon className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    {locale === 'vi'
                      ? 'Mở Chi Tiết Trong Dự Toán VIP & VietQR'
                      : 'Inspect in VIP Bundle & VietQR Estimator'}
                  </span>
                </button>
              </div>

              {appliedProtocolCode && (
                <div
                  data-testid="roadmap-applied-banner"
                  className="rounded-xl border px-3.5 py-2.5 flex items-center gap-2 text-xs"
                  style={{
                    backgroundColor: 'var(--sage-soft)',
                    borderColor: 'var(--sage)',
                    color: 'var(--sage)',
                  }}
                >
                  <CheckIcon className="h-4 w-4 shrink-0" />
                  <span>
                    {locale === 'vi'
                      ? `Đã đồng bộ phác đồ ${appliedProtocolCode} sang hệ thống Đặt Lịch & Dự Toán.`
                      : `Synced protocol ${appliedProtocolCode} to Booking & VIP Estimator.`}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export default TreatmentRoadmapStudio;
