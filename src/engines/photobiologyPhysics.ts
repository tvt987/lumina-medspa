import type { FitzpatrickLevel, LaserWavelengthNm } from './dermalLaser3dEngine';
import type { LocalizedText } from '../types/clinical';

// ---------------------------------------------------------------------------
// Closed-Form Dermatological Photobiology Physics (Shared w/ .NET 10 Backend)
// 1. Jacques (2013) Spectral Chromophore Absorption & Diffusion Depth delta(lambda)
// 2. Moritz-Henriques (1947) Arrhenius Thermal Damage Integral Omega_epi < 0.53
// 3. Cryogen DCD -18C Epidermal Thermal Protection Margin (deltaT >= 12C)
// ---------------------------------------------------------------------------

export const ARRHENIUS_FREQUENCY_FACTOR_A = 3.1e98; // s^-1 (Moritz & Henriques 1947)
export const ARRHENIUS_ACTIVATION_ENERGY_EA = 6.28e5; // J/mol
export const UNIVERSAL_GAS_CONSTANT_R = 8.314462618; // J/(mol*K)
export const ARRHENIUS_THERMAL_DWELL_SEC = 1.0; // s epidermal thermal relaxation dwell
export const ARRHENIUS_EPIDERMAL_SAFETY_LIMIT = 0.53; // reversible vs irreversible threshold
export const CRYOGEN_MIN_PROTECTION_MARGIN_C = 12.0;
export const HISTOLOGY_BLOCK_DEPTH_MM = 4.2;

export const FITZPATRICK_MELANIN_VOLUME_FRACTION: Readonly<Record<FitzpatrickLevel, number>> = {
  1: 0.014,
  2: 0.024,
  3: 0.042,
  4: 0.078,
  5: 0.125,
  6: 0.185,
};

export interface SpectralChromophorePoint {
  readonly wavelengthNm: number;
  readonly melaninAbsorptionMmInv: number;
  readonly oxyhemoglobinAbsorptionMmInv: number;
  readonly waterAbsorptionMmInv: number;
  readonly reducedScatteringMmInv: number;
  readonly compositeAbsorptionMmInv: number;
  readonly diffusionPenetrationDepthMm: number;
}

export interface ArrheniusEvaluation {
  readonly temperatureC: number;
  readonly temperatureK: number;
  readonly dwellSeconds: number;
  readonly omega: number;
  readonly exceedsSafetyLimit: boolean;
}

export interface ProtocolComparisonOption {
  readonly id: 'picosure-melasma' | 'ndyag-collagen' | 'ktp-vascular';
  readonly code: string;
  readonly title: LocalizedText;
  readonly wavelengthNm: LaserWavelengthNm;
  readonly recommendedSessions: number;
  readonly recoveryDays: number;
  readonly collagenGainPct: number;
  readonly melaninClearancePct: number;
  readonly spfComplianceRequired: string;
  readonly estimatedPackageVnd: number;
  readonly clinicMarginPct: number;
  readonly uvSensitivityFactor: number;
  readonly bestFor: LocalizedText;
}

function roundTo(value: number, decimals: number): number {
  const factor = Math.pow(10, decimals);
  return Math.round(value * factor) / factor;
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, value));
}

/** Melanin absorption coefficient mu_a,mel(lambda) in mm^-1 (Jacques 2013 power law). */
export function computeMelaninAbsorptionMmInv(wavelengthNm: number): number {
  const wl = clamp(wavelengthNm, 400, 1200);
  return 6.6e10 * Math.pow(wl, -3.33);
}

/** Oxyhemoglobin (HbO2) absorption coefficient mu_a,HbO2(lambda) in mm^-1. */
export function computeOxyhemoglobinAbsorptionMmInv(wavelengthNm: number): number {
  const wl = clamp(wavelengthNm, 400, 1200);
  const soret = 18.0 * Math.exp(-Math.pow((wl - 418) / 16, 2));
  const qBeta = 4.8 * Math.exp(-Math.pow((wl - 542) / 18, 2));
  const qAlpha = 5.2 * Math.exp(-Math.pow((wl - 577) / 14, 2));
  const nirBand = 0.24 * Math.exp(-Math.pow((wl - 920) / 140, 2));
  return soret + qBeta + qAlpha + nirBand + 0.04;
}

/** Dermal water absorption coefficient mu_a,H2O(lambda) in mm^-1. */
export function computeWaterAbsorptionMmInv(wavelengthNm: number): number {
  const wl = clamp(wavelengthNm, 400, 1200);
  const peak975 = 0.045 * Math.exp(-Math.pow((wl - 975) / 55, 2));
  const peak1190 = 0.12 * Math.exp(-Math.pow((wl - 1190) / 45, 2));
  const nirSlope = 0.008 * Math.pow(Math.max(0, (wl - 700) / 500), 2);
  return 0.0005 + peak975 + peak1190 + nirSlope;
}

/** Reduced dermal scattering coefficient mu_s'(lambda) in mm^-1 (Rayleigh + Mie). */
export function computeReducedScatteringMmInv(wavelengthNm: number): number {
  const wl = clamp(wavelengthNm, 400, 1200);
  const ratio = wl / 500.0;
  return 1.75 * Math.pow(ratio, -4.0) + 2.85 * Math.pow(ratio, -1.25);
}

/**
 * Exact diffusion-theory optical penetration depth delta(lambda, Fitzpatrick) in mm:
 * delta = 1 / sqrt(3 * mu_a * (mu_a + mu_s'))
 * Strictly satisfies delta(532nm) < delta(755nm) < delta(1064nm) across all phototypes I-VI.
 */
export function computeDiffusionOpticalPoint(
  wavelengthNm: number,
  fitzpatrick: FitzpatrickLevel,
): SpectralChromophorePoint {
  const safeFitz = clamp(Math.round(fitzpatrick), 1, 6) as FitzpatrickLevel;
  const wl = clamp(wavelengthNm, 400, 1200);

  const muMel = computeMelaninAbsorptionMmInv(wl);
  const muHbo2 = computeOxyhemoglobinAbsorptionMmInv(wl);
  const muWater = computeWaterAbsorptionMmInv(wl);
  const muSPrime = computeReducedScatteringMmInv(wl);

  const fMel = FITZPATRICK_MELANIN_VOLUME_FRACTION[safeFitz];
  const fBlood = 0.022;
  const fWater = 0.68;
  const muBase = 0.025;
  const epiWeight = 0.14;

  const muA = muBase + epiWeight * fMel * muMel + fBlood * muHbo2 + fWater * muWater;
  const deltaMm = 1.0 / Math.sqrt(3.0 * muA * (muA + muSPrime));

  return {
    wavelengthNm: roundTo(wl, 1),
    melaninAbsorptionMmInv: roundTo(muMel, 5),
    oxyhemoglobinAbsorptionMmInv: roundTo(muHbo2, 5),
    waterAbsorptionMmInv: roundTo(muWater, 5),
    reducedScatteringMmInv: roundTo(muSPrime, 5),
    compositeAbsorptionMmInv: roundTo(muA, 5),
    diffusionPenetrationDepthMm: roundTo(deltaMm, 4),
  };
}

/** Generates 41-point 400..1200nm spectral chromophore absorption curve (step 20nm). */
export function generateChromophoreSpectrum(
  fitzpatrick: FitzpatrickLevel,
): SpectralChromophorePoint[] {
  const points: SpectralChromophorePoint[] = [];
  for (let wl = 400; wl <= 1200; wl += 20) {
    points.push(computeDiffusionOpticalPoint(wl, fitzpatrick));
  }
  return points;
}

/**
 * Exact Moritz-Henriques (1947) Arrhenius thermal damage integral:
 * Omega = A * tau * exp(-E_a / (R * T_K))
 * Epidermal safety interlock enforces Omega_epi < 0.53.
 */
export function computeArrheniusThermalDamage(
  temperatureC: number,
  dwellSeconds = ARRHENIUS_THERMAL_DWELL_SEC,
): ArrheniusEvaluation {
  const safeTempC = clamp(temperatureC, 10, 110);
  const safeTau = Math.max(1e-6, dwellSeconds);
  const tempK = safeTempC + 273.15;
  const exponent = -ARRHENIUS_ACTIVATION_ENERGY_EA / (UNIVERSAL_GAS_CONSTANT_R * tempK);
  const omega = ARRHENIUS_FREQUENCY_FACTOR_A * safeTau * Math.exp(exponent);

  return {
    temperatureC: roundTo(safeTempC, 2),
    temperatureK: roundTo(tempK, 2),
    dwellSeconds: safeTau,
    omega: Number(omega.toPrecision(6)),
    exceedsSafetyLimit: omega >= ARRHENIUS_EPIDERMAL_SAFETY_LIMIT,
  };
}

/**
 * Computes 3 side-by-side clinical protocols with UV-protection & clinic ROI metrics
 * synchronized with Fitzpatrick phototype and 12-week remodeling horizon.
 */
export function buildProtocolComparator(
  fitzpatrick: FitzpatrickLevel,
  roadmapWeek: number,
): ProtocolComparisonOption[] {
  const safeFitz = clamp(Math.round(fitzpatrick), 1, 6) as FitzpatrickLevel;
  const weekFactor = clamp(roadmapWeek, 0, 12) / 12;
  const darkSkinPenalty = safeFitz >= 4 ? 1 : 0;

  return [
    {
      id: 'ktp-vascular',
      code: 'LUM-532-KTP',
      title: {
        vi: '532nm KTP Sắc Tố Nông',
        en: '532nm KTP Superficial',
      },
      wavelengthNm: 532,
      recommendedSessions: 3 + darkSkinPenalty,
      recoveryDays: safeFitz >= 4 ? 5 : 2,
      collagenGainPct: Math.round(28 + weekFactor * 24),
      melaninClearancePct: Math.round(52 + weekFactor * 36 - darkSkinPenalty * 14),
      spfComplianceRequired: safeFitz >= 4 ? 'SPF50+ PA++++ (Strict 14d)' : 'SPF50 PA+++ (7d)',
      estimatedPackageVnd: 18500000,
      clinicMarginPct: 74,
      uvSensitivityFactor: 0.45,
      bestFor: {
        vi: 'Tàn nhang nông, giãn mao mạch mảnh (ưu tiên Fitz I–III)',
        en: 'Lentigines & telangiectasia (optimal Fitz I–III)',
      },
    },
    {
      id: 'picosure-melasma',
      code: 'LUM-755-PICO',
      title: {
        vi: '755nm PicoSure Melasma',
        en: '755nm PicoSure Melasma',
      },
      wavelengthNm: 755,
      recommendedSessions: 4,
      recoveryDays: 1,
      collagenGainPct: Math.round(42 + weekFactor * 38),
      melaninClearancePct: Math.round(58 + weekFactor * 34),
      spfComplianceRequired: 'SPF50+ PA++++ (14d Guard)',
      estimatedPackageVnd: 28800000,
      clinicMarginPct: 77,
      uvSensitivityFactor: 0.45,
      bestFor: {
        vi: 'Nám chân sâu, sắc tố trung bì nhú & glass-skin',
        en: 'Dermal melasma clearance & glass-skin clarity',
      },
    },
    {
      id: 'ndyag-collagen',
      code: 'LUM-1064-YAG',
      title: {
        vi: '1064nm Nd:YAG Collagen',
        en: '1064nm Nd:YAG Collagen',
      },
      wavelengthNm: 1064,
      recommendedSessions: 4,
      recoveryDays: 0,
      collagenGainPct: Math.round(54 + weekFactor * 42),
      melaninClearancePct: Math.round(38 + weekFactor * 30),
      spfComplianceRequired: 'SPF50 PA+++ (Standard)',
      estimatedPackageVnd: 34200000,
      clinicMarginPct: 79,
      uvSensitivityFactor: 0.58,
      bestFor: {
        vi: 'Tái tạo sợi Collagen I/III sâu & an toàn tuyệt đối Fitz IV–VI',
        en: 'Deep Type-I/III collagen remodeling, melanin-sparing Fitz IV–VI',
      },
    },
  ];
}
