import { useMemo } from 'react';
import {
  FACIAL_TREATMENT_ZONES,
  type FacialZoneId,
  type FitzpatrickLevel,
  type LaserCalibrationResult,
  type LaserWavelengthNm,
} from '../engines/dermalLaser3dEngine';
import {
  ARRHENIUS_EPIDERMAL_SAFETY_LIMIT,
  buildProtocolComparator,
  generateChromophoreSpectrum,
} from '../engines/photobiologyPhysics';
import { formatCurrency } from '../engines/pricingEngine';
import type { Currency, Locale } from '../types/clinical';
import { DownloadIcon, PrinterIcon, ShieldCheckIcon } from './Icons';

// ---------------------------------------------------------------------------
// 1. Crisp 2D Clinical Facial Zone Map (Z1-Z5) synced 1:1 to 3D Laser Arm
// ---------------------------------------------------------------------------

interface FacialZoneSvgMapProps {
  locale: Locale;
  activeZoneId: FacialZoneId;
  beamHex: string;
  onSelectZone: (zoneId: FacialZoneId) => void;
}

const ZONE_MAP_PINS: ReadonlyArray<{
  readonly id: FacialZoneId;
  readonly code: 'Z1' | 'Z2' | 'Z3' | 'Z4' | 'Z5';
  readonly x: number;
  readonly y: number;
}> = [
  { id: 'z1-forehead', code: 'Z1', x: 110, y: 34 },
  { id: 'z2-periorbital', code: 'Z2', x: 148, y: 66 },
  { id: 'z3-malar-cheek', code: 'Z3', x: 152, y: 92 },
  { id: 'z4-nasolabial', code: 'Z4', x: 132, y: 112 },
  { id: 'z5-jawline-contour', code: 'Z5', x: 146, y: 136 },
];

export function ClinicalFacialZoneMap({
  locale,
  activeZoneId,
  beamHex,
  onSelectZone,
}: FacialZoneSvgMapProps) {
  return (
    <div
      className="rounded-xl border p-2.5 flex items-center gap-3"
      style={{
        borderColor: 'var(--border)',
        backgroundColor: 'var(--surface-elevated)',
      }}
    >
      <svg
        viewBox="0 0 220 168"
        className="w-[106px] h-[82px] shrink-0"
        role="img"
        aria-label={locale === 'vi' ? 'Bản đồ vùng da mặt Z1-Z5' : 'Clinical facial zones Z1-Z5 map'}
      >
        {/* Minimalist Swiss clinical facial architectural contour (NOT a 3D mannequin) */}
        <path
          d="M110 12 C72 12 48 40 48 80 C48 118 72 154 110 156 C148 154 172 118 172 80 C172 40 148 12 110 12 Z"
          fill="none"
          stroke="currentColor"
          strokeOpacity="0.26"
          strokeWidth="1.5"
        />
        <path
          d="M68 64 Q85 56 98 64 M122 64 Q135 56 152 64"
          fill="none"
          stroke="currentColor"
          strokeOpacity="0.28"
          strokeWidth="1.3"
          strokeLinecap="round"
        />
        <path
          d="M110 64 L106 96 L114 96"
          fill="none"
          stroke="currentColor"
          strokeOpacity="0.24"
          strokeWidth="1.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M90 122 Q110 130 130 122"
          fill="none"
          stroke="currentColor"
          strokeOpacity="0.26"
          strokeWidth="1.3"
          strokeLinecap="round"
        />
        {/* Anatomical meridian crosshair */}
        <line x1="110" y1="8" x2="110" y2="160" stroke="currentColor" strokeOpacity="0.1" strokeDasharray="3 3" />
        <line x1="42" y1="84" x2="178" y2="84" stroke="currentColor" strokeOpacity="0.1" strokeDasharray="3 3" />

        {ZONE_MAP_PINS.map((pin) => {
          const active = pin.id === activeZoneId;
          return (
            <g
              key={pin.id}
              onClick={() => onSelectZone(pin.id)}
              className="cursor-pointer"
            >
              {active && (
                <circle
                  cx={pin.x}
                  cy={pin.y}
                  r="14"
                  fill={beamHex}
                  fillOpacity="0.2"
                  stroke={beamHex}
                  strokeWidth="1.2"
                />
              )}
              <circle
                cx={pin.x}
                cy={pin.y}
                r={active ? 9.5 : 8}
                fill={active ? beamHex : 'var(--surface)'}
                stroke={active ? beamHex : 'var(--border-strong)'}
                strokeWidth="1.4"
              />
              <text
                x={pin.x}
                y={pin.y + 3}
                textAnchor="middle"
                fontSize="8"
                fontWeight="700"
                fontFamily="JetBrains Mono, monospace"
                fill={active ? '#FAF8F4' : 'currentColor'}
              >
                {pin.code}
              </text>
            </g>
          );
        })}
      </svg>

      <div className="min-w-0 flex-1 grid grid-cols-1 gap-1">
        {FACIAL_TREATMENT_ZONES.map((z) => {
          const active = z.id === activeZoneId;
          return (
            <button
              key={z.id}
              type="button"
              data-testid={`btn-zone-${z.id}`}
              onClick={() => onSelectZone(z.id)}
              className="flex items-center justify-between gap-1.5 rounded-lg border px-2 py-1 text-left font-mono-tech text-[10px] font-semibold transition-colors cursor-pointer"
              style={{
                backgroundColor: active ? 'var(--accent-strong)' : 'var(--surface)',
                color: active ? '#FAF8F4' : 'var(--ink-secondary)',
                borderColor: active ? 'var(--accent-strong)' : 'var(--border)',
              }}
            >
              <span className="truncate">{z.shortLabel[locale]}</span>
              <span className="shrink-0 opacity-80">{z.skinThicknessMm.toFixed(1)}mm</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 2. Live 400-1200nm Spectral Chromophore Absorption Lab
// ---------------------------------------------------------------------------

interface SpectralChromophoreLabProps {
  locale: Locale;
  fitzpatrick: FitzpatrickLevel;
  wavelengthNm: LaserWavelengthNm;
  calibration: LaserCalibrationResult;
  onSelectWavelength: (wl: LaserWavelengthNm) => void;
}

const SPEC_W = 296;
const SPEC_H = 148;
const PAD_L = 30;
const PAD_R = 10;
const PAD_T = 12;
const PAD_B = 22;

function mapWlX(wl: number): number {
  return PAD_L + ((wl - 400) / 800) * (SPEC_W - PAD_L - PAD_R);
}

function mapLogY(muA: number): number {
  const clamped = Math.max(0.001, Math.min(200, muA));
  const logMin = Math.log10(0.001);
  const logMax = Math.log10(200);
  const norm = (Math.log10(clamped) - logMin) / (logMax - logMin);
  return PAD_T + (1 - norm) * (SPEC_H - PAD_T - PAD_B);
}

export function SpectralChromophoreLab({
  locale,
  fitzpatrick,
  wavelengthNm,
  calibration,
  onSelectWavelength,
}: SpectralChromophoreLabProps) {
  const spectrum = useMemo(() => generateChromophoreSpectrum(fitzpatrick), [fitzpatrick]);

  const buildPath = (extractor: (p: (typeof spectrum)[number]) => number) =>
    spectrum
      .map((p, idx) => `${idx === 0 ? 'M' : 'L'}${mapWlX(p.wavelengthNm).toFixed(1)},${mapLogY(extractor(p)).toFixed(1)}`)
      .join(' ');

  const melaninPath = useMemo(() => buildPath((p) => p.melaninAbsorptionMmInv), [spectrum]);
  const hboPath = useMemo(() => buildPath((p) => p.oxyhemoglobinAbsorptionMmInv), [spectrum]);
  const waterPath = useMemo(() => buildPath((p) => p.waterAbsorptionMmInv), [spectrum]);
  const cursorX = mapWlX(wavelengthNm);

  return (
    <div className="space-y-3">
      <div
        className="rounded-xl border p-2.5"
        style={{
          borderColor: 'var(--border)',
          backgroundColor: 'var(--surface-elevated)',
        }}
      >
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <span className="font-mono-tech text-[10px] font-bold uppercase tracking-[0.12em]">
            {locale === 'vi' ? 'Phổ Hấp Thụ 400–1200nm' : '400–1200nm Chromophore Lab'}
          </span>
          <span
            className="font-mono-tech text-[10px] font-bold px-1.5 py-0.5 rounded"
            style={{
              backgroundColor: calibration.wavelength.badgeBg,
              color: calibration.wavelength.beamHex,
            }}
          >
            {wavelengthNm}nm · δ {calibration.diffusionDepthMm.toFixed(2)}mm
          </span>
        </div>

        <svg
          viewBox={`0 0 ${SPEC_W} ${SPEC_H}`}
          className="w-full h-auto block"
          role="img"
          aria-label="400-1200nm chromophore absorption curves"
        >
          {/* Optical Therapeutic Window (650-1100nm) highlight band */}
          <rect
            x={mapWlX(650)}
            y={PAD_T}
            width={mapWlX(1100) - mapWlX(650)}
            height={SPEC_H - PAD_T - PAD_B}
            fill="var(--accent)"
            fillOpacity="0.08"
          />

          {/* Horizontal log-grid lines */}
          {[0.01, 0.1, 1, 10, 100].map((v) => {
            const y = mapLogY(v);
            return (
              <g key={v}>
                <line
                  x1={PAD_L}
                  y1={y}
                  x2={SPEC_W - PAD_R}
                  y2={y}
                  stroke="currentColor"
                  strokeOpacity="0.1"
                />
                <text
                  x={PAD_L - 4}
                  y={y + 3}
                  textAnchor="end"
                  fontSize="7.5"
                  fontFamily="JetBrains Mono, monospace"
                  fill="currentColor"
                  fillOpacity="0.55"
                >
                  {v}
                </text>
              </g>
            );
          })}

          {/* Melanin, Oxyhemoglobin, Water Curves */}
          <path d={melaninPath} fill="none" stroke="#9A5B2C" strokeWidth="1.9" />
          <path d={hboPath} fill="none" stroke="#DC2626" strokeWidth="1.7" />
          <path d={waterPath} fill="none" stroke="#0284C7" strokeWidth="1.7" />

          {/* Active Laser Wavelength Vertical Cursor */}
          <line
            x1={cursorX}
            y1={PAD_T}
            x2={cursorX}
            y2={SPEC_H - PAD_B}
            stroke={calibration.wavelength.beamHex}
            strokeWidth="1.8"
            strokeDasharray="3 2"
          />
          <circle cx={cursorX} cy={PAD_T + 4} r="3.5" fill={calibration.wavelength.beamHex} />

          {/* X-axis ticks */}
          {[400, 532, 755, 1064, 1200].map((wl) => (
            <text
              key={wl}
              x={mapWlX(wl)}
              y={SPEC_H - 6}
              textAnchor="middle"
              fontSize="7.5"
              fontWeight={wl === wavelengthNm ? '700' : '500'}
              fontFamily="JetBrains Mono, monospace"
              fill={wl === wavelengthNm ? calibration.wavelength.beamHex : 'currentColor'}
              fillOpacity={wl === wavelengthNm ? '1' : '0.6'}
            >
              {wl}
            </text>
          ))}
        </svg>

        {/* Legend & Clickable Wavelength Jumps */}
        <div className="mt-2 flex flex-wrap items-center justify-between gap-1.5 font-mono-tech text-[9.5px]">
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-[#9A5B2C]" /> Melanin
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-[#DC2626]" /> HbO₂
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-[#0284C7]" /> H₂O
          </span>
          <div className="flex gap-1">
            {([532, 755, 1064] as const).map((wl) => (
              <button
                key={wl}
                type="button"
                onClick={() => onSelectWavelength(wl)}
                className="rounded border px-1.5 py-0.5 text-[9px] font-bold cursor-pointer"
                style={{
                  backgroundColor: wl === wavelengthNm ? 'var(--ink)' : 'var(--surface)',
                  color: wl === wavelengthNm ? 'var(--bg)' : 'var(--ink-secondary)',
                  borderColor: 'var(--border)',
                }}
              >
                {wl}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Arrhenius Thermal Damage Integral & Cryogen DCD Safety Box */}
      <div
        className="rounded-xl border p-2.5 space-y-2"
        style={{
          borderColor: 'var(--border)',
          backgroundColor: 'var(--surface-elevated)',
        }}
      >
        <div className="flex items-center justify-between">
          <span className="font-mono-tech text-[10px] font-bold uppercase tracking-wider">
            Arrhenius Ω_epi ({locale === 'vi' ? 'Giới hạn' : 'Limit'} &lt; {ARRHENIUS_EPIDERMAL_SAFETY_LIMIT})
          </span>
          <span
            className="font-mono-tech text-xs font-bold"
            style={{
              color: calibration.arrheniusInterlockBlocked ? '#DC2626' : '#059669',
            }}
          >
            {calibration.arrheniusOmegaEpi < 0.0001
              ? '< 1e-4'
              : calibration.arrheniusOmegaEpi.toFixed(4)}
          </span>
        </div>

        <div className="h-2 w-full rounded-full overflow-hidden" style={{ backgroundColor: 'var(--surface-muted)' }}>
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{
              width: `${Math.min(100, (calibration.arrheniusOmegaEpi / ARRHENIUS_EPIDERMAL_SAFETY_LIMIT) * 100)}%`,
              backgroundColor: calibration.arrheniusInterlockBlocked ? '#DC2626' : '#059669',
            }}
          />
        </div>

        <div className="grid grid-cols-2 gap-2 font-mono-tech text-[10px]">
          <div className="rounded-lg border px-2 py-1.5" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}>
            <div className="opacity-65">{locale === 'vi' ? 'Biên Độ Cryogen' : 'Cryogen Margin'}</div>
            <div className="font-bold text-xs mt-0.5" style={{ color: '#0E7490' }}>
              ΔT {calibration.cryogenProtectionMarginC.toFixed(1)}°C
            </div>
          </div>
          <div className="rounded-lg border px-2 py-1.5" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}>
            <div className="opacity-65">{locale === 'vi' ? 'Sắc Tố Fitz' : 'Phototype Cap'}</div>
            <div className="font-bold text-xs mt-0.5">
              {calibration.fitzpatrickRoman} · {calibration.fitzpatrickSafetyFactor.toFixed(2)}×
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 3. 12-Week Collagen Remodeling Simulator (Coupled Live to 3D Helical Matrix)
// ---------------------------------------------------------------------------

interface CollagenWeekScrubberProps {
  locale: Locale;
  roadmapWeek: number;
  fitzpatrick: FitzpatrickLevel;
  onChangeWeek: (week: number) => void;
  onJumpToFullRoadmap: () => void;
}

export function CollagenWeekScrubber({
  locale,
  roadmapWeek,
  fitzpatrick,
  onChangeWeek,
  onJumpToFullRoadmap,
}: CollagenWeekScrubberProps) {
  const ratio = roadmapWeek / 12;
  const collagenThicknessPct = Math.round(100 + ratio * 64);
  const melaninClearedPct = Math.round(12 + ratio * 76 - (fitzpatrick >= 5 ? 6 : 0));
  const fiberAlignmentPct = Math.round(58 + ratio * 38);

  return (
    <div className="space-y-3">
      <div
        className="rounded-xl border p-3 space-y-2.5"
        style={{
          borderColor: 'var(--border)',
          backgroundColor: 'var(--surface-elevated)',
        }}
      >
        <div className="flex items-center justify-between">
          <span className="font-mono-tech text-[10px] font-bold uppercase tracking-wider">
            {locale === 'vi' ? 'Mô Phỏng Collagen 12 Tuần' : '12-Week Collagen Remodel'}
          </span>
          <span
            className="font-mono-tech text-xs font-bold px-2 py-0.5 rounded-full"
            style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-strong)' }}
          >
            W{roadmapWeek} / 12
          </span>
        </div>

        <input
          data-testid="input-week-scrubber"
          type="range"
          min={0}
          max={12}
          step={1}
          value={roadmapWeek}
          onChange={(e) => onChangeWeek(Number(e.target.value))}
          aria-label={locale === 'vi' ? 'Tiến độ tái tạo collagen 12 tuần' : '12-week collagen remodeling scrubber'}
          className="w-full accent-[var(--accent-strong)] cursor-pointer"
        />

        <div className="flex justify-between font-mono-tech text-[9.5px] opacity-70">
          <span>W0 Baseline</span>
          <span>W4 Pro-Collagen</span>
          <span>W8 Crosslink</span>
          <span>W12 Peak</span>
        </div>

        <div className="grid grid-cols-3 gap-1.5 pt-1 font-mono-tech text-center">
          <div className="rounded-lg border p-2" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}>
            <div className="text-[9px] uppercase opacity-65">Collagen</div>
            <div className="text-xs font-bold mt-0.5" style={{ color: 'var(--sage)' }}>
              {collagenThicknessPct}%
            </div>
          </div>
          <div className="rounded-lg border p-2" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}>
            <div className="text-[9px] uppercase opacity-65">Melanin</div>
            <div className="text-xs font-bold mt-0.5">-{melaninClearedPct}%</div>
          </div>
          <div className="rounded-lg border p-2" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}>
            <div className="text-[9px] uppercase opacity-65">Elastin</div>
            <div className="text-xs font-bold mt-0.5">{fiberAlignmentPct}%</div>
          </div>
        </div>

        <p className="text-[11px] leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
          {locale === 'vi'
            ? 'Kéo thanh tuần để quan sát bó sợi xoắn Collagen Type-I/III trong khối mô học 3D dày lên và đan khít trực tiếp theo thời gian thực.'
            : 'Scrub weeks 0 to 12 to watch helical Type-I/III reticular collagen bundles visibly thicken and tighten inside the live 3D dermal cross-section.'}
        </p>

        <button
          type="button"
          onClick={onJumpToFullRoadmap}
          className="w-full rounded-lg border py-2 font-mono-tech text-[10.5px] font-semibold uppercase tracking-wider btn-secondary cursor-pointer"
        >
          {locale === 'vi' ? 'Mở Phác Đồ 12 Tuần Đầy Đủ' : 'Open Full 12-Week Roadmap'}
        </button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 4. 3-Protocol Side-by-Side Clinical & UV-Protection ROI Comparator + Exports
// ---------------------------------------------------------------------------

interface ProtocolComparatorDrawerProps {
  locale: Locale;
  currency: Currency;
  fitzpatrick: FitzpatrickLevel;
  roadmapWeek: number;
  activeWavelengthNm: LaserWavelengthNm;
  onSelectWavelength: (wl: LaserWavelengthNm) => void;
  onExportJson: () => void;
  onPrintPlan: () => void;
}

export function ProtocolComparatorDrawer({
  locale,
  currency,
  fitzpatrick,
  roadmapWeek,
  activeWavelengthNm,
  onSelectWavelength,
  onExportJson,
  onPrintPlan,
}: ProtocolComparatorDrawerProps) {
  const protocols = useMemo(
    () => buildProtocolComparator(fitzpatrick, roadmapWeek),
    [fitzpatrick, roadmapWeek],
  );

  return (
    <div className="space-y-2.5">
      <div className="font-mono-tech text-[10px] font-bold uppercase tracking-[0.12em] opacity-75">
        {locale === 'vi' ? 'So Sánh 3 Phác Đồ & ROI Bảo Vệ UV' : '3-Protocol Clinical & UV ROI Compare'}
      </div>

      <div className="space-y-2">
        {protocols.map((p) => {
          const active = p.wavelengthNm === activeWavelengthNm;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => onSelectWavelength(p.wavelengthNm)}
              className="w-full rounded-xl border p-2.5 text-left transition-colors cursor-pointer"
              style={{
                borderColor: active ? 'var(--accent-strong)' : 'var(--border)',
                backgroundColor: active ? 'var(--accent-soft)' : 'var(--surface-elevated)',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono-tech text-[11px] font-bold truncate">
                  {p.title[locale]}
                </span>
                <span className="font-mono-tech text-[10px] font-bold shrink-0" style={{ color: 'var(--sage)' }}>
                  ROI {p.clinicMarginPct}%
                </span>
              </div>
              <div className="mt-1 grid grid-cols-3 gap-1 font-mono-tech text-[9.5px]">
                <span>Collagen +{p.collagenGainPct}%</span>
                <span>Melanin -{p.melaninClearancePct}%</span>
                <span className="text-right">{formatCurrency(p.estimatedPackageVnd, currency)}</span>
              </div>
              <div className="mt-1 flex items-center justify-between text-[9.5px] opacity-75">
                <span className="truncate">{p.spfComplianceRequired}</span>
                <span className="shrink-0 font-mono-tech">
                  {p.recommendedSessions} {locale === 'vi' ? 'buổi' : 'sess'}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* 1-Click JSON & A4 PDF Dossier Export */}
      <div className="grid grid-cols-2 gap-2 pt-1">
        <button
          type="button"
          data-testid="btn-export-json"
          onClick={onExportJson}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl border py-2 px-2.5 font-mono-tech text-[10px] font-bold uppercase tracking-wide btn-secondary cursor-pointer"
        >
          <DownloadIcon className="h-3.5 w-3.5 shrink-0" />
          <span>JSON Plan</span>
        </button>
        <button
          type="button"
          data-testid="btn-print-plan"
          onClick={onPrintPlan}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl py-2 px-2.5 font-mono-tech text-[10px] font-bold uppercase tracking-wide btn-primary cursor-pointer"
        >
          <PrinterIcon className="h-3.5 w-3.5 shrink-0" />
          <span>A4 PDF</span>
        </button>
      </div>

      <div
        className="rounded-lg border px-2.5 py-1.5 flex items-center gap-2 text-[10px]"
        style={{ borderColor: 'var(--border)', color: 'var(--ink-secondary)' }}
      >
        <ShieldCheckIcon className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--sage)' }} />
        <span>
          {locale === 'vi'
            ? 'Đồng bộ 1:1 với khóa phòng HTTP 409 & VietQR bên dưới.'
            : 'Synced 1:1 with HTTP 409 suite lock & VietQR below.'}
        </span>
      </div>
    </div>
  );
}
