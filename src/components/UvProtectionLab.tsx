import { useMemo, useState } from 'react';
import { calculateClinicCapacityRoi } from '../engines/clinicCapacityEngine';
import { formatCurrency } from '../engines/pricingEngine';
import { FITZPATRICK_METADATA } from '../engines/treatmentRoadmapEngine';
import {
  UV_CLIMATE_PRESETS,
  generateUvProtectionPlan,
} from '../engines/uvProtectionEngine';
import type {
  Currency,
  FitzpatrickType,
  Locale,
  PaProtectionGrade,
  PostProcedureMode,
  SpfRating,
} from '../types/clinical';
import {
  ActivityPulseIcon,
  AlertTriangleIcon,
  BuildingSuiteIcon,
  CheckIcon,
  ClockIcon,
  DropletShieldIcon,
  ShieldCheckIcon,
  SunIcon,
} from './Icons';

interface UvProtectionLabProps {
  locale: Locale;
  currency: Currency;
}

const FITZPATRICK_TYPES: readonly FitzpatrickType[] = ['I', 'II', 'III', 'IV', 'V', 'VI'];
const SPF_OPTIONS: readonly SpfRating[] = [15, 30, 50];
const PA_OPTIONS: readonly PaProtectionGrade[] = ['PA++', 'PA+++', 'PA++++'];

// SVG Geometry for 12-Hour Diurnal UV & Safe Exposure Curve (06:00 - 18:00)
const UV_SVG_W = 680;
const UV_SVG_H = 248;
const UV_PAD_L = 44;
const UV_PAD_R = 46;
const UV_PAD_T = 26;
const UV_PAD_B = 36;

function mapUvX(hourDecimal: number): number {
  const usableW = UV_SVG_W - UV_PAD_L - UV_PAD_R;
  const clamped = Math.max(6, Math.min(18, hourDecimal));
  return UV_PAD_L + ((clamped - 6) / 12) * usableW;
}

function mapUvY(uvIndex: number): number {
  const usableH = UV_SVG_H - UV_PAD_T - UV_PAD_B;
  const clamped = Math.max(0, Math.min(12, uvIndex));
  return UV_PAD_T + (1 - clamped / 12) * usableH;
}

function mapMedY(safeMedMinutes: number): number {
  const usableH = UV_SVG_H - UV_PAD_T - UV_PAD_B;
  const clamped = Math.max(0, Math.min(180, safeMedMinutes));
  return UV_PAD_T + (1 - clamped / 180) * usableH;
}

// SVG Geometry for 24-Month Laser CapEx Payback Trajectory
const ROI_SVG_W = 540;
const ROI_SVG_H = 196;
const ROI_PAD_L = 42;
const ROI_PAD_R = 22;
const ROI_PAD_T = 22;
const ROI_PAD_B = 32;

function mapRoiX(month: number): number {
  const usableW = ROI_SVG_W - ROI_PAD_L - ROI_PAD_R;
  return ROI_PAD_L + (Math.max(0, Math.min(24, month)) / 24) * usableW;
}

export function UvProtectionLab({ locale, currency }: UvProtectionLabProps) {
  // Part 1: UV-Index & Post-Laser SPF Protection Lab State
  const [fitzpatrick, setFitzpatrick] = useState<FitzpatrickType>('IV');
  const [peakUvIndex, setPeakUvIndex] = useState<number>(11);
  const [spfRating, setSpfRating] = useState<SpfRating>(50);
  const [paGrade, setPaGrade] = useState<PaProtectionGrade>('PA++++');
  const [postLaserActive, setPostLaserActive] = useState<boolean>(true);
  const [procedureMode, setProcedureMode] = useState<PostProcedureMode>('picosure-755');
  const [selectedHour, setSelectedHour] = useState<number>(12);

  // Part 2: Multi-Suite Clinic Utilization & Laser CapEx Optimizer State
  const [treatmentSuites, setTreatmentSuites] = useState<number>(5);
  const [laserDevices, setLaserDevices] = useState<number>(2);
  const [operatingHoursPerDay, setOperatingHoursPerDay] = useState<number>(10);
  const [utilizationRatePct, setUtilizationRatePct] = useState<number>(72);

  const uvPlan = useMemo(
    () =>
      generateUvProtectionPlan({
        fitzpatrick,
        peakUvIndex,
        spfRating,
        paGrade,
        postLaserActive,
        procedureMode: postLaserActive ? procedureMode : 'none',
      }),
    [fitzpatrick, peakUvIndex, spfRating, paGrade, postLaserActive, procedureMode]
  );

  const capacityRoi = useMemo(
    () =>
      calculateClinicCapacityRoi({
        treatmentSuites,
        laserDevices,
        operatingHoursPerDay,
        utilizationRatePct,
      }),
    [treatmentSuites, laserDevices, operatingHoursPerDay, utilizationRatePct]
  );

  const focusedHourPoint = useMemo(
    () =>
      uvPlan.diurnalCurve.find((pt) => pt.hour === selectedHour) ??
      uvPlan.diurnalCurve[6],
    [uvPlan.diurnalCurve, selectedHour]
  );

  const uvPolyline = useMemo(
    () =>
      uvPlan.diurnalCurve
        .map((pt) => `${mapUvX(pt.hour).toFixed(1)},${mapUvY(pt.uvIndex).toFixed(1)}`)
        .join(' '),
    [uvPlan.diurnalCurve]
  );

  const uvAreaPath = useMemo(() => {
    const first = uvPlan.diurnalCurve[0];
    const last = uvPlan.diurnalCurve[uvPlan.diurnalCurve.length - 1];
    const baseY = (UV_SVG_H - UV_PAD_B).toFixed(1);
    const pts = uvPlan.diurnalCurve
      .map((pt) => `L ${mapUvX(pt.hour).toFixed(1)} ${mapUvY(pt.uvIndex).toFixed(1)}`)
      .join(' ');
    return `M ${mapUvX(first.hour).toFixed(1)} ${baseY} ${pts} L ${mapUvX(last.hour).toFixed(1)} ${baseY} Z`;
  }, [uvPlan.diurnalCurve]);

  const safeMedPolyline = useMemo(
    () =>
      uvPlan.diurnalCurve
        .map(
          (pt) => `${mapUvX(pt.hour).toFixed(1)},${mapMedY(pt.safeMedMinutes).toFixed(1)}`
        )
        .join(' '),
    [uvPlan.diurnalCurve]
  );

  // Payback SVG geometry
  const roiChartMetrics = useMemo(() => {
    const maxCumulative = Math.max(
      capacityRoi.laserCapExVnd * 1.3,
      ...capacityRoi.cashFlowTimeline.map((pt) => pt.cumulativeLaserNetVnd)
    );
    const minCumulative = Math.min(
      0,
      ...capacityRoi.cashFlowTimeline.map((pt) => pt.cumulativeLaserNetVnd)
    );
    const span = Math.max(1, maxCumulative - minCumulative);
    const usableH = ROI_SVG_H - ROI_PAD_T - ROI_PAD_B;
    const mapY = (val: number) =>
      ROI_PAD_T + (1 - (val - minCumulative) / span) * usableH;

    const polyline = capacityRoi.cashFlowTimeline
      .map(
        (pt) =>
          `${mapRoiX(pt.month).toFixed(1)},${mapY(pt.cumulativeLaserNetVnd).toFixed(1)}`
      )
      .join(' ');

    const capExLineY = mapY(capacityRoi.laserCapExVnd);
    const zeroLineY = mapY(0);

    return { polyline, capExLineY, zeroLineY, mapY };
  }, [capacityRoi]);

  const pihBadgeColors =
    uvPlan.pihRiskGrade === 'critical' || uvPlan.pihRiskGrade === 'high'
      ? { bg: 'var(--danger-soft)', fg: 'var(--danger)' }
      : uvPlan.pihRiskGrade === 'moderate'
      ? { bg: 'var(--accent-soft)', fg: 'var(--accent-strong)' }
      : { bg: 'var(--sage-soft)', fg: 'var(--sage)' };

  const pihGradeLabel =
    uvPlan.pihRiskGrade === 'critical'
      ? locale === 'vi'
        ? 'PIH RẤT CAO'
        : 'CRITICAL PIH'
      : uvPlan.pihRiskGrade === 'high'
      ? locale === 'vi'
        ? 'PIH CAO'
        : 'HIGH PIH'
      : uvPlan.pihRiskGrade === 'moderate'
      ? locale === 'vi'
        ? 'PIH TRUNG BÌNH'
        : 'MODERATE PIH'
      : locale === 'vi'
      ? 'PIH THẤP'
      : 'LOW PIH';

  const healthBadgeColors =
    capacityRoi.healthStatus === 'device-bottleneck' ||
    capacityRoi.healthStatus === 'under-utilized'
      ? { bg: 'var(--danger-soft)', fg: 'var(--danger)' }
      : capacityRoi.healthStatus === 'high-throughput'
      ? { bg: 'var(--accent-soft)', fg: 'var(--accent-strong)' }
      : { bg: 'var(--sage-soft)', fg: 'var(--sage)' };

  const healthLabel =
    capacityRoi.healthStatus === 'device-bottleneck'
      ? locale === 'vi'
        ? 'NGHẼN PHÒNG LASER'
        : 'SUITE BOTTLENECK'
      : capacityRoi.healthStatus === 'under-utilized'
      ? locale === 'vi'
        ? 'DƯỚI ĐIỂM HÒA VỐN'
        : 'BELOW BREAK-EVEN'
      : capacityRoi.healthStatus === 'high-throughput'
      ? locale === 'vi'
        ? 'CÔNG SUẤT ĐỈNH'
        : 'PEAK THROUGHPUT'
      : locale === 'vi'
      ? 'CÂN BẰNG CHUẨN THỤY SĨ'
      : 'SWISS OPTIMAL';

  return (
    <section
      id="uv-protection-lab"
      data-testid="uv-protection-lab"
      className="scroll-mt-20 py-16 lg:py-24 border-b swiss-hairline"
      style={{ backgroundColor: 'var(--bg)' }}
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-12">
        {/* Section Editorial Masthead */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl">
            <div
              className="font-mono-tech text-[11px] uppercase tracking-[0.2em] mb-3"
              style={{ color: 'var(--accent-strong)' }}
            >
              {locale === 'vi'
                ? 'V4.0 SWISS PHOTOBIOLOGY & CLINIC ECONOMICS'
                : 'V4.0 SWISS PHOTOBIOLOGY & CLINIC ECONOMICS'}
            </div>
            <h2 className="font-serif-display text-3xl sm:text-4xl lg:text-5xl font-medium leading-[1.08]">
              {locale === 'vi'
                ? 'Phòng Lab Chống Nắng Sau Laser & Tối Ưu Công Suất Phòng Khám'
                : 'Post-Laser UV Photobiology Lab & Clinic Suite Capacity Optimizer'}
            </h2>
            <p
              className="mt-3 text-sm sm:text-[15px] leading-relaxed"
              style={{ color: 'var(--ink-secondary)' }}
            >
              {locale === 'vi'
                ? 'Tính toán liều ban đỏ tối thiểu (MED) theo thang Fitzpatrick I–VI dưới chỉ số UV nhiệt đới (1–12), tích hợp hệ số nhạy nắng sau Laser/Peel (0.45x trong 14 ngày) và mô phỏng kinh tế vận hành phòng điều trị & hoàn vốn máy Laser.'
                : 'Calibrates Minimal Erythema Dose (MED) across Fitzpatrick I–VI under tropical UV Index (1–12), enforces the 0.45x 14-day post-PicoSure/CO2 photosensitivity multiplier, and models multi-suite laser CapEx payback economics.'}
            </p>
          </div>

          {/* Active Protocol Code Telemetry */}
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
              {locale === 'vi' ? 'MÃ QUANG HỌC LÂM SÀNG' : 'ACTIVE PHOTOBIOLOGY CODE'}
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <span
                data-testid="uv-protocol-code"
                className="font-mono-tech text-xs sm:text-sm font-bold tracking-wider"
                style={{ color: 'var(--accent-strong)' }}
              >
                {uvPlan.protocolCode}
              </span>
              <span
                data-testid="uv-pih-risk-badge"
                className="font-mono-tech text-[10px] font-semibold px-2.5 py-0.5 rounded-full"
                style={{
                  backgroundColor: pihBadgeColors.bg,
                  color: pihBadgeColors.fg,
                }}
              >
                {pihGradeLabel} · {uvPlan.pihRiskScore}/100
              </span>
            </div>
          </div>
        </div>

        {/* ================================================================= */}
        {/* MODULE 1: FITZPATRICK I-VI UV-INDEX & POST-LASER SPF PROTECTION LAB */}
        {/* ================================================================= */}
        <div className="space-y-6">
          {/* Interactive Controls Bar */}
          <div className="swiss-card rounded-3xl p-5 sm:p-6 lg:p-7 space-y-6">
            {/* Row 1: Climate Presets + Post-Laser 0.45x Toggle */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b swiss-hairline">
              <div className="space-y-2.5">
                <span className="font-mono-tech text-[11px] uppercase tracking-[0.16em] font-semibold inline-flex items-center gap-2">
                  <SunIcon className="h-4 w-4" style={{ color: 'var(--accent-strong)' }} />
                  <span>
                    {locale === 'vi'
                      ? '01 · MÔI TRƯỜNG UV NHIỆT ĐỚI / VÙNG BIỂN (1–12)'
                      : '01 · HCMC / COASTAL UV-INDEX PRESETS (1–12)'}
                  </span>
                </span>
                <div className="flex flex-wrap gap-2">
                  {UV_CLIMATE_PRESETS.map((preset) => {
                    const active = peakUvIndex === preset.uvIndex;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        data-testid={`uv-preset-${preset.id}`}
                        onClick={() => setPeakUvIndex(preset.uvIndex)}
                        className="rounded-full border px-3 py-1.5 text-[11.5px] font-medium transition-colors cursor-pointer"
                        style={{
                          backgroundColor: active ? 'var(--ink)' : 'var(--surface-elevated)',
                          color: active ? 'var(--bg)' : 'var(--ink-secondary)',
                          borderColor: active ? 'var(--ink)' : 'var(--border-strong)',
                        }}
                      >
                        {preset.label[locale]}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Post-Laser / Post-Peel 0.45x Photosensitivity Toggle */}
              <div
                className="rounded-2xl border p-3.5 sm:p-4 flex items-center justify-between gap-4 shrink-0"
                style={{
                  backgroundColor: postLaserActive
                    ? 'var(--danger-soft)'
                    : 'var(--surface-elevated)',
                  borderColor: postLaserActive ? 'var(--danger)' : 'var(--border-strong)',
                }}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className="font-mono-tech text-[10.5px] uppercase tracking-[0.14em] font-bold"
                      style={{
                        color: postLaserActive ? 'var(--danger)' : 'var(--ink)',
                      }}
                    >
                      {locale === 'vi'
                        ? 'NHẠY NẮNG SAU LASER / PEEL'
                        : 'POST-LASER / PEEL SENSITIVITY'}
                    </span>
                    <span
                      className="font-mono-tech text-[10px] font-bold px-2 py-0.5 rounded-full"
                      style={{
                        backgroundColor: postLaserActive ? 'var(--danger)' : 'var(--bg-subtle)',
                        color: postLaserActive ? '#FAF8F4' : 'var(--ink-muted)',
                      }}
                    >
                      {postLaserActive ? '0.45x · 14D' : '1.0x STD'}
                    </span>
                  </div>
                  <div
                    className="text-[11.5px] mt-1"
                    style={{ color: 'var(--ink-secondary)' }}
                  >
                    {locale === 'vi'
                      ? 'PicoSure / CO2 Fractional: ngưỡng an toàn MED giảm còn 45%'
                      : 'PicoSure / CO2: safe MED threshold reduced to 45% for 14 days'}
                  </div>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={postLaserActive}
                  data-testid="post-laser-toggle"
                  onClick={() => setPostLaserActive((prev) => !prev)}
                  className="relative inline-flex h-7 w-13 shrink-0 items-center rounded-full border transition-colors cursor-pointer"
                  style={{
                    backgroundColor: postLaserActive ? 'var(--danger)' : 'var(--surface-muted)',
                    borderColor: postLaserActive ? 'var(--danger)' : 'var(--border-strong)',
                  }}
                >
                  <span className="sr-only">
                    {locale === 'vi'
                      ? 'Bật chế độ nhạy nắng sau Laser/Peel'
                      : 'Toggle post-laser photosensitivity mode'}
                  </span>
                  <span
                    className="inline-block h-5 w-5 rounded-full transition-transform"
                    style={{
                      backgroundColor: '#FFFFFF',
                      transform: postLaserActive ? 'translateX(26px)' : 'translateX(3px)',
                    }}
                  />
                </button>
              </div>
            </div>

            {/* Row 2: Fitzpatrick Phototype + UV Slider + SPF/PA Controls */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Fitzpatrick I-VI */}
              <div className="lg:col-span-5">
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="font-mono-tech text-[10.5px] uppercase tracking-[0.15em] font-semibold">
                    {locale === 'vi'
                      ? '02 · SẮC TỐ FITZPATRICK (I–VI)'
                      : '02 · FITZPATRICK PHOTOTYPE (I–VI)'}
                  </span>
                  <span
                    className="font-mono-tech text-[10.5px]"
                    style={{ color: 'var(--accent-strong)' }}
                  >
                    MED {uvPlan.medThresholdJoulesPerM2} J/m²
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
                        data-testid={`uv-fitzpatrick-${type}`}
                        aria-pressed={active}
                        onClick={() => setFitzpatrick(type)}
                        className="rounded-2xl border px-2 py-2.5 flex flex-col items-center gap-1.5 transition-all cursor-pointer"
                        style={{
                          backgroundColor: active
                            ? 'var(--accent-soft)'
                            : 'var(--surface-elevated)',
                          borderColor: active ? 'var(--accent)' : 'var(--border-strong)',
                        }}
                      >
                        <span
                          className="h-5 w-5 rounded-full border"
                          style={{
                            backgroundColor: meta.swatchHex,
                            borderColor: 'rgba(27,24,21,0.25)',
                          }}
                        />
                        <span className="font-mono-tech text-xs font-bold">T{type}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* UV Index Slider (1-12) */}
              <div className="lg:col-span-3 flex flex-col justify-between">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <label
                    htmlFor="uv-index-range"
                    className="font-mono-tech text-[10.5px] uppercase tracking-[0.15em] font-semibold"
                  >
                    {locale === 'vi' ? '03 · ĐỈNH UV INDEX' : '03 · PEAK UV INDEX'}
                  </label>
                  <span
                    data-testid="uv-index-value"
                    className="font-mono-tech text-sm font-bold px-2.5 py-0.5 rounded-full"
                    style={{
                      backgroundColor:
                        peakUvIndex >= 10 ? 'var(--danger-soft)' : 'var(--accent-soft)',
                      color: peakUvIndex >= 10 ? 'var(--danger)' : 'var(--accent-strong)',
                    }}
                  >
                    UV {peakUvIndex}
                  </span>
                </div>

                <div
                  className="rounded-2xl border p-3.5"
                  style={{
                    backgroundColor: 'var(--surface-elevated)',
                    borderColor: 'var(--border)',
                  }}
                >
                  <input
                    id="uv-index-range"
                    data-testid="uv-index-slider"
                    type="range"
                    min={1}
                    max={12}
                    step={1}
                    value={peakUvIndex}
                    onChange={(e) => setPeakUvIndex(Number(e.target.value))}
                    className="w-full lumina-range h-2 rounded-full cursor-pointer"
                    style={{
                      background:
                        'linear-gradient(90deg, var(--sage) 0%, var(--accent) 55%, var(--danger) 100%)',
                    }}
                  />
                  <div
                    className="mt-2 flex justify-between font-mono-tech text-[10px]"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    <span>1 · LOW</span>
                    <span>6 · HIGH</span>
                    <span>12 · EXTREME</span>
                  </div>
                </div>
              </div>

              {/* SPF + PA Grade Selectors */}
              <div className="lg:col-span-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono-tech text-[10.5px] uppercase tracking-[0.15em] font-semibold">
                    {locale === 'vi' ? '04 · MÀNG LỌC SPF & PA' : '04 · SPF & PA FILTER'}
                  </span>
                  <span
                    className="font-mono-tech text-[10.5px]"
                    style={{ color: 'var(--sage)' }}
                  >
                    UVA -{uvPlan.uvaProtectionPct}%
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {SPF_OPTIONS.map((spf) => {
                    const active = spfRating === spf;
                    return (
                      <button
                        key={spf}
                        type="button"
                        data-testid={`uv-spf-${spf}`}
                        aria-pressed={active}
                        onClick={() => setSpfRating(spf)}
                        className="rounded-xl border py-2 font-mono-tech text-xs font-semibold transition-colors cursor-pointer"
                        style={{
                          backgroundColor: active ? 'var(--ink)' : 'var(--surface-elevated)',
                          color: active ? 'var(--bg)' : 'var(--ink)',
                          borderColor: active ? 'var(--ink)' : 'var(--border-strong)',
                        }}
                      >
                        SPF {spf === 50 ? '50+' : spf}
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {PA_OPTIONS.map((pa) => {
                    const active = paGrade === pa;
                    return (
                      <button
                        key={pa}
                        type="button"
                        data-testid={`uv-pa-${pa}`}
                        aria-pressed={active}
                        onClick={() => setPaGrade(pa)}
                        className="rounded-xl border py-2 font-mono-tech text-xs font-semibold transition-colors cursor-pointer"
                        style={{
                          backgroundColor: active
                            ? 'var(--accent-soft)'
                            : 'var(--surface-elevated)',
                          color: active ? 'var(--accent-strong)' : 'var(--ink-secondary)',
                          borderColor: active ? 'var(--accent)' : 'var(--border-strong)',
                        }}
                      >
                        {pa}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {postLaserActive && (
              <div className="pt-3 border-t swiss-hairline flex flex-wrap items-center gap-2">
                <span
                  className="font-mono-tech text-[10px] uppercase tracking-[0.14em]"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  {locale === 'vi' ? 'THỦ THUẬT VỪA THỰC HIỆN:' : 'ACTIVE PROCEDURE GUARD:'}
                </span>
                {(
                  [
                    {
                      id: 'picosure-755' as const,
                      vi: 'PicoSure Pro 755nm (14 ngày)',
                      en: 'PicoSure Pro 755nm (14d Guard)',
                    },
                    {
                      id: 'co2-peel' as const,
                      vi: 'CO2 Fractional / Clinical Peel (14 ngày)',
                      en: 'CO2 Fractional / Clinical Peel (14d Guard)',
                    },
                  ] as const
                ).map((item) => {
                  const active = procedureMode === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setProcedureMode(item.id)}
                      className="rounded-full border px-3 py-1 text-[11px] font-medium cursor-pointer"
                      style={{
                        backgroundColor: active ? 'var(--danger-soft)' : 'transparent',
                        color: active ? 'var(--danger)' : 'var(--ink-secondary)',
                        borderColor: active ? 'var(--danger)' : 'var(--border-strong)',
                      }}
                    >
                      {item[locale]}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* UV Photobiology Output Grid: Left 7 Cols SVG Diurnal Curve + KPIs | Right 5 Cols Skincare Regimen & Alerts */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
            {/* Left 7 Cols */}
            <div className="lg:col-span-7 space-y-5 min-w-0">
              {/* 4 Clinical Photobiology KPIs */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="swiss-card rounded-2xl p-4">
                  <div
                    className="font-mono-tech text-[9.5px] uppercase tracking-[0.14em]"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    {locale === 'vi' ? 'MED AN TOÀN (KHÔNG SPF)' : 'SAFE MED (UNPROTECTED)'}
                  </div>
                  <div
                    data-testid="uv-effective-med-minutes"
                    className="font-mono-tech text-2xl font-bold mt-1"
                    style={{
                      color: postLaserActive ? 'var(--danger)' : 'var(--ink)',
                    }}
                  >
                    {uvPlan.effectiveSafeMedMinutes}m
                  </div>
                  <div
                    className="font-mono-tech text-[10px] mt-0.5"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    {postLaserActive
                      ? `${locale === 'vi' ? 'Gốc' : 'Base'} ${uvPlan.unprotectedMedMinutes}m × 0.45`
                      : `Fitz ${fitzpatrick} · 1.0x`}
                  </div>
                </div>

                <div className="swiss-card rounded-2xl p-4">
                  <div
                    className="font-mono-tech text-[9.5px] uppercase tracking-[0.14em]"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    {locale === 'vi' ? 'CHU KỲ THOA LẠI SPF' : 'REAPPLY INTERVAL'}
                  </div>
                  <div
                    data-testid="uv-reapplication-interval"
                    className="font-mono-tech text-2xl font-bold mt-1"
                    style={{ color: 'var(--accent-strong)' }}
                  >
                    {uvPlan.reapplicationIntervalMinutes}m
                  </div>
                  <div
                    className="font-mono-tech text-[10px] mt-0.5"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    {uvPlan.reapplicationSlots.length}{' '}
                    {locale === 'vi' ? 'lần / ngày' : 'coats / day'}
                  </div>
                </div>

                <div className="swiss-card rounded-2xl p-4">
                  <div
                    className="font-mono-tech text-[9.5px] uppercase tracking-[0.14em]"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    {locale === 'vi' ? 'NGƯỠNG BẢO VỆ CÓ SPF' : 'SPF PROTECTED CAP'}
                  </div>
                  <div
                    className="font-mono-tech text-2xl font-bold mt-1"
                    style={{ color: 'var(--sage)' }}
                  >
                    {uvPlan.protectedExposureCapMinutes}m
                  </div>
                  <div
                    className="font-mono-tech text-[10px] mt-0.5"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    SPF {spfRating === 50 ? '50+' : spfRating} · {paGrade}
                  </div>
                </div>

                <div className="swiss-card rounded-2xl p-4">
                  <div
                    className="font-mono-tech text-[9.5px] uppercase tracking-[0.14em]"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    {locale === 'vi' ? 'CHỈ SỐ RỦI RO PIH' : 'MELANIN PIH RISK'}
                  </div>
                  <div
                    className="font-mono-tech text-2xl font-bold mt-1"
                    style={{ color: pihBadgeColors.fg }}
                  >
                    {uvPlan.pihRiskScore}
                    <span className="text-xs font-normal opacity-70">/100</span>
                  </div>
                  <div
                    className="font-mono-tech text-[10px] mt-0.5 uppercase"
                    style={{ color: pihBadgeColors.fg }}
                  >
                    {pihGradeLabel}
                  </div>
                </div>
              </div>

              {/* Interactive SVG 12-Hour Diurnal UV-Exposure & Safe Reapplication Curve */}
              <div className="swiss-card rounded-3xl p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                  <div>
                    <div className="font-mono-tech text-[10.5px] uppercase tracking-[0.16em] font-semibold">
                      {locale === 'vi'
                        ? 'BIỂU ĐỒ UV TRONG NGÀY (06:00–18:00) & MỐC THOA LẠI SPF'
                        : '12-HOUR DIURNAL UV-EXPOSURE & SAFE REAPPLICATION CURVE (06:00–18:00)'}
                    </div>
                    <div className="text-xs mt-1" style={{ color: 'var(--ink-muted)' }}>
                      {locale === 'vi'
                        ? 'Chạm từng mốc giờ để xem chỉ số UV tức thời và ngưỡng MED an toàn.'
                        : 'Select any hourly telemetry node to inspect ambient UV irradiance and safe MED threshold.'}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 font-mono-tech text-[10.5px]">
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{
                          backgroundColor: postLaserActive
                            ? 'var(--danger)'
                            : 'var(--accent-strong)',
                        }}
                      />
                      <span>UV Index</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: 'var(--sage)' }}
                      />
                      <span>{locale === 'vi' ? 'MED An Toàn (phút)' : 'Safe MED (min)'}</span>
                    </span>
                  </div>
                </div>

                <div
                  className="rounded-2xl border p-2.5 sm:p-3 overflow-hidden"
                  style={{
                    backgroundColor: 'var(--surface-elevated)',
                    borderColor: 'var(--border)',
                  }}
                >
                  <svg
                    data-testid="uv-diurnal-svg"
                    viewBox={`0 0 ${UV_SVG_W} ${UV_SVG_H}`}
                    role="img"
                    aria-label={
                      locale === 'vi'
                        ? 'Biểu đồ chỉ số UV 12 giờ từ 06:00 đến 18:00 và lịch thoa lại kem chống nắng'
                        : '12-hour diurnal UV-exposure curve from 06:00 to 18:00 with SPF reapplication markers'
                    }
                    className="w-full h-auto block"
                  >
                    <defs>
                      <linearGradient id="luminaUvArea" x1="0" y1="0" x2="0" y2="1">
                        <stop
                          offset="0%"
                          stopColor={postLaserActive ? 'var(--danger)' : 'var(--accent)'}
                          stopOpacity="0.28"
                        />
                        <stop
                          offset="100%"
                          stopColor={postLaserActive ? 'var(--danger)' : 'var(--accent)'}
                          stopOpacity="0.02"
                        />
                      </linearGradient>
                    </defs>

                    {/* Horizontal UV Reference Gridlines (0, 3, 6, 9, 12) */}
                    {[3, 6, 9, 12].map((uv) => {
                      const y = mapUvY(uv);
                      return (
                        <g key={uv}>
                          <line
                            x1={UV_PAD_L}
                            y1={y}
                            x2={UV_SVG_W - UV_PAD_R}
                            y2={y}
                            stroke="var(--border)"
                            strokeDasharray="3 4"
                          />
                          <text
                            x={UV_PAD_L - 8}
                            y={y + 3.5}
                            textAnchor="end"
                            fontSize="9.5"
                            fontFamily="JetBrains Mono, monospace"
                            fill="var(--ink-muted)"
                          >
                            UV{uv}
                          </text>
                        </g>
                      );
                    })}

                    {/* Peak Danger Zone Band (10:00 - 14:30) */}
                    <rect
                      x={mapUvX(10)}
                      y={UV_PAD_T}
                      width={mapUvX(14.5) - mapUvX(10)}
                      height={UV_SVG_H - UV_PAD_T - UV_PAD_B}
                      fill={postLaserActive ? 'var(--danger-soft)' : 'var(--accent-soft)'}
                      opacity="0.45"
                    />
                    <text
                      x={(mapUvX(10) + mapUvX(14.5)) / 2}
                      y={UV_PAD_T + 12}
                      textAnchor="middle"
                      fontSize="8.5"
                      fontFamily="JetBrains Mono, monospace"
                      fill={postLaserActive ? 'var(--danger)' : 'var(--accent-strong)'}
                    >
                      PEAK ZENITH WINDOW
                    </text>

                    {/* UV Area & Diurnal Curve */}
                    <path d={uvAreaPath} fill="url(#luminaUvArea)" />
                    <polyline
                      data-testid="uv-diurnal-curve-path"
                      fill="none"
                      stroke={postLaserActive ? 'var(--danger)' : 'var(--accent-strong)'}
                      strokeWidth="2.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      points={uvPolyline}
                    />

                    {/* Safe MED Minutes Inverse Curve */}
                    <polyline
                      data-testid="uv-med-curve-path"
                      fill="none"
                      stroke="var(--sage)"
                      strokeWidth="2"
                      strokeDasharray="5 3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      points={safeMedPolyline}
                    />

                    {/* Exact SPF Reapplication Vertical Stems & Markers */}
                    {uvPlan.reapplicationSlots.map((slot) => {
                      const x = mapUvX(slot.hourDecimal);
                      const y = mapUvY(slot.uvAtSlot);
                      return (
                        <g key={slot.timeLabel}>
                          <line
                            x1={x}
                            y1={y + 6}
                            x2={x}
                            y2={UV_SVG_H - UV_PAD_B}
                            stroke="var(--accent-strong)"
                            strokeWidth="1.2"
                            strokeDasharray="2 3"
                          />
                          <circle
                            cx={x}
                            cy={y}
                            r="4.5"
                            fill="var(--surface)"
                            stroke="var(--accent-strong)"
                            strokeWidth="2"
                          />
                        </g>
                      );
                    })}

                    {/* Clickable Hourly Nodes + Axis Labels */}
                    {uvPlan.diurnalCurve.map((pt) => {
                      const cx = mapUvX(pt.hour);
                      const cy = mapUvY(pt.uvIndex);
                      const isSelected = pt.hour === focusedHourPoint.hour;
                      return (
                        <g
                          key={pt.hour}
                          role="button"
                          tabIndex={0}
                          aria-label={`${pt.timeLabel} UV ${pt.uvIndex} MED ${pt.safeMedMinutes}m`}
                          onClick={() => setSelectedHour(pt.hour)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setSelectedHour(pt.hour);
                            }
                          }}
                          className="cursor-pointer"
                        >
                          {pt.hour % 2 === 0 && (
                            <text
                              x={cx}
                              y={UV_SVG_H - 10}
                              textAnchor="middle"
                              fontSize="9.5"
                              fontFamily="JetBrains Mono, monospace"
                              fill={isSelected ? 'var(--ink)' : 'var(--ink-muted)'}
                              fontWeight={isSelected ? '700' : '400'}
                            >
                              {pt.timeLabel}
                            </text>
                          )}
                          <circle
                            cx={cx}
                            cy={cy}
                            r={isSelected ? '7.5' : '4'}
                            fill={
                              isSelected
                                ? 'var(--ink)'
                                : postLaserActive
                                ? 'var(--danger)'
                                : 'var(--accent-strong)'
                            }
                            stroke="var(--surface)"
                            strokeWidth="1.8"
                          />
                        </g>
                      );
                    })}
                  </svg>
                </div>

                {/* Selected Hour Readout + Exact Reapplication Timestamp Strip */}
                <div className="mt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t swiss-hairline">
                  <div className="flex items-center gap-3 text-xs">
                    <ClockIcon
                      className="h-4 w-4 shrink-0"
                      style={{ color: 'var(--accent-strong)' }}
                    />
                    <span className="font-mono-tech font-semibold">
                      {focusedHourPoint.timeLabel}
                    </span>
                    <span style={{ color: 'var(--ink-secondary)' }}>
                      UV <strong>{focusedHourPoint.uvIndex}</strong> ·{' '}
                      {locale === 'vi' ? 'MED an toàn' : 'Safe MED'}{' '}
                      <strong>{focusedHourPoint.safeMedMinutes}m</strong> ·{' '}
                      {locale === 'vi' ? 'Có SPF' : 'With SPF'}{' '}
                      <strong>{focusedHourPoint.protectedSafeMinutes}m</strong>
                    </span>
                  </div>
                </div>

                {/* Exact Reapplication Timestamp Chips */}
                <div className="mt-3">
                  <div
                    className="font-mono-tech text-[9.5px] uppercase tracking-[0.14em] mb-2"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    {locale === 'vi'
                      ? 'MỐC GIỜ THOA LẠI KEM CHỐNG NẮNG KHUYẾN NGHỊ'
                      : 'EXACT SPF REAPPLICATION TIMESTAMPS'}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {uvPlan.reapplicationSlots.map((slot, idx) => (
                      <span
                        key={slot.timeLabel}
                        className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono-tech text-[11px]"
                        style={{
                          backgroundColor:
                            idx === 0 ? 'var(--ink)' : 'var(--surface-elevated)',
                          color: idx === 0 ? 'var(--bg)' : 'var(--ink)',
                          borderColor:
                            idx === 0 ? 'var(--ink)' : 'var(--border-strong)',
                        }}
                      >
                        <DropletShieldIcon className="h-3 w-3" />
                        <span>{slot.timeLabel}</span>
                        <span className="opacity-65">UV {slot.uvAtSlot}</span>
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Right 5 Cols: Clinical Alerts + Customized 4-Step Swiss Post-Procedure Skincare Regimen */}
            <div className="lg:col-span-5 space-y-5 min-w-0">
              {/* Clinical Safety Alerts */}
              <div className="swiss-card rounded-3xl p-5 space-y-3">
                <div className="flex items-center gap-2 font-mono-tech text-[10.5px] uppercase tracking-[0.16em] font-semibold">
                  <ShieldCheckIcon
                    className="h-4 w-4"
                    style={{ color: 'var(--sage)' }}
                  />
                  <span>
                    {locale === 'vi'
                      ? 'CẢNH BÁO QUANG SINH HỌC & SẮC TỐ PIH'
                      : 'PHOTOBIOLOGY & PIH GUARDRAILS'}
                  </span>
                </div>

                <div className="space-y-2.5">
                  {uvPlan.alerts.map((alert) => {
                    const isCritical = alert.severity === 'critical';
                    const isCaution = alert.severity === 'caution';
                    return (
                      <div
                        key={alert.code}
                        className="rounded-2xl border p-3.5"
                        style={{
                          backgroundColor: isCritical
                            ? 'var(--danger-soft)'
                            : isCaution
                            ? 'var(--accent-soft)'
                            : 'var(--sage-soft)',
                          borderColor: isCritical
                            ? 'var(--danger)'
                            : isCaution
                            ? 'var(--accent)'
                            : 'var(--sage)',
                        }}
                      >
                        <div className="flex items-start gap-2.5">
                          <AlertTriangleIcon
                            className="h-4 w-4 shrink-0 mt-0.5"
                            style={{
                              color: isCritical
                                ? 'var(--danger)'
                                : isCaution
                                ? 'var(--accent-strong)'
                                : 'var(--sage)',
                            }}
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold leading-snug">
                              {alert.title[locale]}
                            </div>
                            <p
                              className="text-[11.5px] mt-1 leading-relaxed"
                              style={{ color: 'var(--ink-secondary)' }}
                            >
                              {alert.detail[locale]}
                            </p>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Swiss Post-Procedure Skincare Regimen */}
              <div className="swiss-card rounded-3xl p-5 space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-tech text-[10.5px] uppercase tracking-[0.16em] font-semibold">
                    {postLaserActive
                      ? locale === 'vi'
                        ? 'PHÁC ĐỒ DƯỠNG DA THỤY SĨ 14 NGÀY SAU LASER'
                        : 'SWISS 14-DAY POST-LASER SKINCARE REGIMEN'
                      : locale === 'vi'
                      ? 'PHÁC ĐỒ CHỐNG NẮNG & PHỤC HỒI HẰNG NGÀY'
                      : 'DAILY SWISS PHOTOPROTECTION REGIMEN'}
                  </span>
                  <CheckIcon className="h-4 w-4" style={{ color: 'var(--sage)' }} />
                </div>

                <div className="space-y-2.5">
                  {uvPlan.skincareProtocol.map((step) => (
                    <div
                      key={step.phase}
                      className="rounded-2xl border p-3.5"
                      style={{
                        backgroundColor: 'var(--surface-elevated)',
                        borderColor: 'var(--border)',
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold leading-snug">
                          {step.title[locale]}
                        </span>
                        <span
                          className="font-mono-tech text-[9.5px] font-bold px-2 py-0.5 rounded-full shrink-0"
                          style={{
                            backgroundColor: 'var(--bg-subtle)',
                            color: 'var(--accent-strong)',
                          }}
                        >
                          {step.phase}
                        </span>
                      </div>
                      <div
                        className="font-mono-tech text-[10.5px] mt-1.5"
                        style={{ color: 'var(--sage)' }}
                      >
                        {step.actives[locale]}
                      </div>
                      <p
                        className="text-[11.5px] mt-1 leading-relaxed"
                        style={{ color: 'var(--ink-secondary)' }}
                      >
                        {step.guidance[locale]}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ================================================================= */}
        {/* MODULE 2: MULTI-SUITE CLINIC CAPACITY & LASER CAPEX PAYBACK OPTIMIZER */}
        {/* ================================================================= */}
        <div
          id="clinic-capacity-optimizer"
          data-testid="clinic-capacity-optimizer"
          className="swiss-card rounded-3xl p-5 sm:p-7 lg:p-8 space-y-6"
        >
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b swiss-hairline">
            <div className="max-w-2xl">
              <div
                className="font-mono-tech text-[10.5px] uppercase tracking-[0.18em] inline-flex items-center gap-2 mb-2"
                style={{ color: 'var(--accent-strong)' }}
              >
                <BuildingSuiteIcon className="h-4 w-4" />
                <span>
                  {locale === 'vi'
                    ? 'CLINIC OPERATOR ECONOMICS · TỐI ƯU PHÒNG & HOÀN VỐN LASER'
                    : 'CLINIC OPERATOR ECONOMICS · MULTI-SUITE & LASER CAPEX OPTIMIZER'}
                </span>
              </div>
              <h3 className="font-serif-display text-2xl sm:text-3xl font-medium leading-tight">
                {locale === 'vi'
                  ? 'Mô Phỏng Công Suất Phòng Điều Trị & Thời Gian Hoàn Vốn Thiết Bị Laser'
                  : 'Multi-Suite Aesthetic Clinic Utilization & Laser CapEx Payback Optimizer'}
              </h3>
              <p
                className="mt-1.5 text-xs sm:text-sm leading-relaxed"
                style={{ color: 'var(--ink-secondary)' }}
              >
                {locale === 'vi'
                  ? 'Hiệu chỉnh quy mô 2–8 phòng vô trùng ISO-13485, 1–4 hệ thống PicoSure/HIFU, khung giờ 8–12h/ngày và tỷ lệ lấp đầy 45%–90% để tính doanh thu tháng, biên vật tư tiêu hao và chính xác tháng hoàn vốn CapEx thiết bị Laser.'
                  : 'Tune 2–8 ISO-13485 treatment suites, 1–4 PicoSure/HIFU capital laser units, 8–12h operating schedules, and 45%–90% utilization to project monthly clinic revenue, consumable gross margin, and exact Laser Device CapEx Payback Month.'}
              </p>
            </div>

            <span
              data-testid="capacity-health-badge"
              className="font-mono-tech text-[10.5px] font-bold px-3 py-1.5 rounded-full self-start lg:self-end shrink-0"
              style={{
                backgroundColor: healthBadgeColors.bg,
                color: healthBadgeColors.fg,
              }}
            >
              {healthLabel}
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
            {/* Left 5 Cols: Interactive Sliders */}
            <div className="lg:col-span-5 space-y-4">
              {/* Treatment Suites (2-8) */}
              <div
                className="rounded-2xl border p-4"
                style={{
                  backgroundColor: 'var(--surface-elevated)',
                  borderColor: 'var(--border)',
                }}
              >
                <div className="flex items-center justify-between gap-2 mb-2">
                  <label
                    htmlFor="capacity-suites-range"
                    className="font-mono-tech text-[10.5px] uppercase tracking-[0.14em] font-semibold"
                  >
                    {locale === 'vi' ? 'SỐ PHÒNG ĐIỀU TRỊ (SUITES)' : 'TREATMENT SUITES'}
                  </label>
                  <span
                    data-testid="capacity-suites-value"
                    className="font-mono-tech text-sm font-bold"
                    style={{ color: 'var(--accent-strong)' }}
                  >
                    {treatmentSuites} {locale === 'vi' ? 'Phòng' : 'Suites'}
                  </span>
                </div>
                <input
                  id="capacity-suites-range"
                  data-testid="capacity-suites-slider"
                  type="range"
                  min={2}
                  max={8}
                  step={1}
                  value={treatmentSuites}
                  onChange={(e) => setTreatmentSuites(Number(e.target.value))}
                  className="w-full lumina-range h-2 rounded-full cursor-pointer"
                  style={{ backgroundColor: 'var(--surface-muted)' }}
                />
                <div
                  className="mt-1.5 flex justify-between font-mono-tech text-[10px]"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  <span>2</span>
                  <span>5</span>
                  <span>8</span>
                </div>
              </div>

              {/* PicoSure / HIFU Laser Devices (1-4) */}
              <div
                className="rounded-2xl border p-4"
                style={{
                  backgroundColor: 'var(--surface-elevated)',
                  borderColor: 'var(--border)',
                }}
              >
                <div className="flex items-center justify-between gap-2 mb-2">
                  <label
                    htmlFor="capacity-lasers-range"
                    className="font-mono-tech text-[10.5px] uppercase tracking-[0.14em] font-semibold"
                  >
                    {locale === 'vi'
                      ? 'MÁY PICOSURE / HIFU LASER'
                      : 'PICOSURE / HIFU LASERS'}
                  </label>
                  <span
                    data-testid="capacity-lasers-value"
                    className="font-mono-tech text-sm font-bold"
                    style={{ color: 'var(--accent-strong)' }}
                  >
                    {laserDevices} {locale === 'vi' ? 'Hệ Thống' : 'Units'}
                  </span>
                </div>
                <input
                  id="capacity-lasers-range"
                  data-testid="capacity-lasers-slider"
                  type="range"
                  min={1}
                  max={4}
                  step={1}
                  value={laserDevices}
                  onChange={(e) => setLaserDevices(Number(e.target.value))}
                  className="w-full lumina-range h-2 rounded-full cursor-pointer"
                  style={{ backgroundColor: 'var(--surface-muted)' }}
                />
                <div
                  className="mt-1.5 flex justify-between font-mono-tech text-[10px]"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  <span>1 Unit</span>
                  <span>CapEx {formatCurrency(capacityRoi.laserCapExVnd, currency)}</span>
                  <span>4 Units</span>
                </div>
              </div>

              {/* Operating Hours (8-12h/day) */}
              <div
                className="rounded-2xl border p-4"
                style={{
                  backgroundColor: 'var(--surface-elevated)',
                  borderColor: 'var(--border)',
                }}
              >
                <div className="flex items-center justify-between gap-2 mb-2">
                  <label
                    htmlFor="capacity-hours-range"
                    className="font-mono-tech text-[10.5px] uppercase tracking-[0.14em] font-semibold"
                  >
                    {locale === 'vi' ? 'GIỜ VẬN HÀNH / NGÀY' : 'OPERATING HOURS / DAY'}
                  </label>
                  <span
                    data-testid="capacity-hours-value"
                    className="font-mono-tech text-sm font-bold"
                    style={{ color: 'var(--accent-strong)' }}
                  >
                    {operatingHoursPerDay}h / {locale === 'vi' ? 'ngày' : 'day'}
                  </span>
                </div>
                <input
                  id="capacity-hours-range"
                  data-testid="capacity-hours-slider"
                  type="range"
                  min={8}
                  max={12}
                  step={1}
                  value={operatingHoursPerDay}
                  onChange={(e) => setOperatingHoursPerDay(Number(e.target.value))}
                  className="w-full lumina-range h-2 rounded-full cursor-pointer"
                  style={{ backgroundColor: 'var(--surface-muted)' }}
                />
                <div
                  className="mt-1.5 flex justify-between font-mono-tech text-[10px]"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  <span>8h</span>
                  <span>10h (26d/mo)</span>
                  <span>12h</span>
                </div>
              </div>

              {/* Utilization Rate (45-90%) */}
              <div
                className="rounded-2xl border p-4"
                style={{
                  backgroundColor: 'var(--surface-elevated)',
                  borderColor: 'var(--border)',
                }}
              >
                <div className="flex items-center justify-between gap-2 mb-2">
                  <label
                    htmlFor="capacity-utilization-range"
                    className="font-mono-tech text-[10.5px] uppercase tracking-[0.14em] font-semibold"
                  >
                    {locale === 'vi' ? 'TỶ LỆ LẤP ĐẦY LỊCH' : 'SUITE UTILIZATION RATE'}
                  </label>
                  <span
                    data-testid="capacity-utilization-value"
                    className="font-mono-tech text-sm font-bold"
                    style={{ color: 'var(--sage)' }}
                  >
                    {utilizationRatePct}%
                  </span>
                </div>
                <input
                  id="capacity-utilization-range"
                  data-testid="capacity-utilization-slider"
                  type="range"
                  min={45}
                  max={90}
                  step={1}
                  value={utilizationRatePct}
                  onChange={(e) => setUtilizationRatePct(Number(e.target.value))}
                  className="w-full lumina-range h-2 rounded-full cursor-pointer"
                  style={{ backgroundColor: 'var(--surface-muted)' }}
                />
                <div
                  className="mt-1.5 flex justify-between font-mono-tech text-[10px]"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  <span>45%</span>
                  <span>
                    {locale === 'vi' ? 'Hòa vốn' : 'Break-even'}{' '}
                    {capacityRoi.breakEvenUtilizationPct}%
                  </span>
                  <span>90%</span>
                </div>
              </div>
            </div>

            {/* Right 7 Cols: KPI Telemetry + 24-Month Laser CapEx Payback Curve + Advisory */}
            <div className="lg:col-span-7 space-y-5 min-w-0">
              {/* 3 Executive Operator Economics Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div
                  className="rounded-2xl border p-4"
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    borderColor: 'var(--border)',
                  }}
                >
                  <div
                    className="font-mono-tech text-[9.5px] uppercase tracking-[0.14em]"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    {locale === 'vi' ? 'DOANH THU THÁNG DỰ KIẾN' : 'MONTHLY CLINIC REVENUE'}
                  </div>
                  <div
                    data-testid="capacity-monthly-revenue"
                    className="font-mono-tech text-base sm:text-[17px] tracking-tight whitespace-nowrap font-bold mt-1.5"
                    style={{ color: 'var(--ink)' }}
                  >
                    {formatCurrency(capacityRoi.monthlyRevenueVnd, currency)}
                  </div>
                  <div
                    className="font-mono-tech text-[10px] mt-1"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    {capacityRoi.monthlyTotalSessions}{' '}
                    {locale === 'vi' ? 'ca/tháng' : 'sessions/mo'} ({capacityRoi.monthlyLaserSessions}{' '}
                    Laser)
                  </div>
                </div>

                <div
                  className="rounded-2xl border p-4"
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    borderColor: 'var(--border)',
                  }}
                >
                  <div
                    className="font-mono-tech text-[9.5px] uppercase tracking-[0.14em]"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    {locale === 'vi' ? 'BIÊN LỢI NHUẬN VẬT TƯ' : 'CONSUMABLE GROSS MARGIN'}
                  </div>
                  <div
                    data-testid="capacity-consumable-margin"
                    className="font-mono-tech text-lg sm:text-xl font-bold mt-1.5"
                    style={{ color: 'var(--sage)' }}
                  >
                    {capacityRoi.consumableMarginPct}%
                  </div>
                  <div
                    className="font-mono-tech text-[10px] mt-1"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    EBITDA {formatCurrency(Math.max(0, capacityRoi.monthlyNetOperatingProfitVnd), currency)}
                  </div>
                </div>

                <div
                  className="rounded-2xl border p-4"
                  style={{
                    backgroundColor:
                      capacityRoi.laserCapExPaybackMonthNumber === null
                        ? 'var(--danger-soft)'
                        : 'var(--accent-soft)',
                    borderColor:
                      capacityRoi.laserCapExPaybackMonthNumber === null
                        ? 'var(--danger)'
                        : 'var(--accent)',
                  }}
                >
                  <div
                    className="font-mono-tech text-[9.5px] uppercase tracking-[0.14em]"
                    style={{
                      color:
                        capacityRoi.laserCapExPaybackMonthNumber === null
                          ? 'var(--danger)'
                          : 'var(--accent-strong)',
                    }}
                  >
                    {locale === 'vi'
                      ? 'HOÀN VỐN CAPEX MÁY LASER'
                      : 'LASER CAPEX PAYBACK'}
                  </div>
                  <div
                    data-testid="capacity-payback-months"
                    className="font-mono-tech text-base sm:text-[17px] tracking-tight whitespace-nowrap font-bold mt-1.5"
                    style={{
                      color:
                        capacityRoi.laserCapExPaybackMonthNumber === null
                          ? 'var(--danger)'
                          : 'var(--ink)',
                    }}
                  >
                    {capacityRoi.laserCapExPaybackMonthNumber !== null
                      ? locale === 'vi'
                        ? `Tháng ${capacityRoi.laserCapExPaybackMonthNumber} (${capacityRoi.laserCapExPaybackMonths}m)`
                        : `Month ${capacityRoi.laserCapExPaybackMonthNumber} (${capacityRoi.laserCapExPaybackMonths}m)`
                      : locale === 'vi'
                      ? 'Chưa Hòa Vốn'
                      : 'Below Break-Even'}
                  </div>
                  <div
                    className="font-mono-tech text-[10px] mt-1"
                    style={{ color: 'var(--ink-secondary)' }}
                  >
                    {locale === 'vi' ? 'Tổng CapEx Laser' : 'Laser CapEx'}:{' '}
                    {formatCurrency(capacityRoi.laserCapExVnd, currency)}
                  </div>
                </div>
              </div>

              {/* 24-Month Cumulative Laser Cash Flow vs CapEx SVG Chart */}
              <div
                className="rounded-2xl border p-4"
                style={{
                  backgroundColor: 'var(--surface-elevated)',
                  borderColor: 'var(--border)',
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <span className="font-mono-tech text-[10px] uppercase tracking-[0.15em] font-semibold inline-flex items-center gap-1.5">
                    <ActivityPulseIcon
                      className="h-3.5 w-3.5"
                      style={{ color: 'var(--accent-strong)' }}
                    />
                    <span>
                      {locale === 'vi'
                        ? 'ĐƯỜNG CONG HOÀN VỐN CAPEX LASER (0–24 THÁNG)'
                        : '24-MONTH CUMULATIVE LASER CAPEX PAYBACK TRAJECTORY'}
                    </span>
                  </span>
                  <span
                    className="font-mono-tech text-[10px]"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    {locale === 'vi' ? 'Đóng góp ròng Laser/tháng' : 'Laser Net/mo'}:{' '}
                    {formatCurrency(Math.max(0, capacityRoi.monthlyLaserNetContributionVnd), currency)}
                  </span>
                </div>

                <svg
                  data-testid="capacity-payback-svg"
                  viewBox={`0 0 ${ROI_SVG_W} ${ROI_SVG_H}`}
                  role="img"
                  aria-label={
                    locale === 'vi'
                      ? 'Biểu đồ dòng tiền tích lũy hoàn vốn thiết bị Laser trong 24 tháng'
                      : '24-month cumulative laser device CapEx payback trajectory'
                  }
                  className="w-full h-auto block"
                >
                  {/* Zero baseline */}
                  <line
                    x1={ROI_PAD_L}
                    y1={roiChartMetrics.zeroLineY}
                    x2={ROI_SVG_W - ROI_PAD_R}
                    y2={roiChartMetrics.zeroLineY}
                    stroke="var(--border-strong)"
                    strokeWidth="1"
                  />

                  {/* CapEx Target Threshold Line */}
                  <line
                    x1={ROI_PAD_L}
                    y1={roiChartMetrics.capExLineY}
                    x2={ROI_SVG_W - ROI_PAD_R}
                    y2={roiChartMetrics.capExLineY}
                    stroke="var(--accent-strong)"
                    strokeWidth="1.5"
                    strokeDasharray="5 4"
                  />
                  <text
                    x={ROI_SVG_W - ROI_PAD_R - 4}
                    y={roiChartMetrics.capExLineY - 5}
                    textAnchor="end"
                    fontSize="9"
                    fontFamily="JetBrains Mono, monospace"
                    fill="var(--accent-strong)"
                  >
                    LASER CAPEX TARGET
                  </text>

                  {/* Cumulative Net Contribution Line */}
                  <polyline
                    fill="none"
                    stroke={
                      capacityRoi.monthlyLaserNetContributionVnd > 0
                        ? 'var(--sage)'
                        : 'var(--danger)'
                    }
                    strokeWidth="2.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={roiChartMetrics.polyline}
                  />

                  {/* Payback Crossing Marker (if within 24 months) */}
                  {capacityRoi.laserCapExPaybackMonths !== null &&
                    capacityRoi.laserCapExPaybackMonths <= 24 && (
                      <g>
                        <line
                          x1={mapRoiX(capacityRoi.laserCapExPaybackMonths)}
                          y1={roiChartMetrics.capExLineY}
                          x2={mapRoiX(capacityRoi.laserCapExPaybackMonths)}
                          y2={ROI_SVG_H - ROI_PAD_B}
                          stroke="var(--sage)"
                          strokeWidth="1.4"
                          strokeDasharray="2 3"
                        />
                        <circle
                          cx={mapRoiX(capacityRoi.laserCapExPaybackMonths)}
                          cy={roiChartMetrics.capExLineY}
                          r="5.5"
                          fill="var(--ink)"
                          stroke="var(--accent)"
                          strokeWidth="2"
                        />
                        <text
                          x={mapRoiX(capacityRoi.laserCapExPaybackMonths)}
                          y={roiChartMetrics.capExLineY - 9}
                          textAnchor="middle"
                          fontSize="9.5"
                          fontWeight="700"
                          fontFamily="JetBrains Mono, monospace"
                          fill="var(--ink)"
                        >
                          M{capacityRoi.laserCapExPaybackMonthNumber}
                        </text>
                      </g>
                    )}

                  {/* Month Axis Ticks */}
                  {[0, 6, 12, 18, 24].map((m) => (
                    <text
                      key={m}
                      x={mapRoiX(m)}
                      y={ROI_SVG_H - 10}
                      textAnchor="middle"
                      fontSize="9.5"
                      fontFamily="JetBrains Mono, monospace"
                      fill="var(--ink-muted)"
                    >
                      M{m}
                    </text>
                  ))}
                </svg>
              </div>

              {/* Advisory Banner */}
              <div
                className="rounded-2xl border p-4 flex items-start gap-3"
                style={{
                  backgroundColor: healthBadgeColors.bg,
                  borderColor: healthBadgeColors.fg,
                }}
              >
                <ShieldCheckIcon
                  className="h-4.5 w-4.5 shrink-0 mt-0.5"
                  style={{ color: healthBadgeColors.fg }}
                />
                <div className="min-w-0 text-xs leading-relaxed">
                  <div className="font-mono-tech text-[10px] uppercase tracking-[0.14em] font-bold mb-1">
                    {locale === 'vi' ? 'KHUYẾN NGHỊ VẬN HÀNH' : 'ARCHITECT CAPACITY ADVISORY'}
                  </div>
                  <p style={{ color: 'var(--ink)' }}>
                    {capacityRoi.bottleneckAdvisory[locale]}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export default UvProtectionLab;
