import type { FitzpatrickType, LocalizedText } from '../types/clinical';
import {
  ARRHENIUS_EPIDERMAL_SAFETY_LIMIT,
  computeArrheniusThermalDamage,
  computeDiffusionOpticalPoint,
} from './photobiologyPhysics';

export type Vec3 = readonly [number, number, number];

export type FacialZoneId =
  | 'z1-forehead'
  | 'z2-periorbital'
  | 'z3-malar-cheek'
  | 'z4-nasolabial'
  | 'z5-jawline-contour';

export type FitzpatrickLevel = 1 | 2 | 3 | 4 | 5 | 6;

export type LaserWavelengthNm = 532 | 755 | 1064;

export type ErythemaRiskStatus = 'SAFE' | 'CAUTION' | 'THERMAL GUARD BLOCK';

export type SkinStratumId = 'epidermis' | 'papillary-dermis' | 'reticular-collagen';

export type HistologicalStratumId =
  | 'stratum-corneum'
  | 'epidermis'
  | 'papillary-dermis'
  | 'reticular-collagen'
  | 'subcutis';

export type CameraMode3D =
  | 'clinical-orbit'
  | 'dermal-xray'
  | 'side-profile'
  | 'collagen-xray';

export interface LaserWavelengthProfile {
  wavelengthNm: LaserWavelengthNm;
  code: string;
  name: LocalizedText;
  indication: LocalizedText;
  beamHex: string;
  glowHex: string;
  badgeBg: string;
  basePenetrationMm: number;
  maxPenetrationMm: number;
  melaninAffinity: number;
  dermalCoupling: number;
  baseMaxFluenceJcm2: number;
  minSliderFluenceJcm2: number;
  maxSliderFluenceJcm2: number;
  defaultFluenceJcm2: number;
  sliderStepJcm2: number;
}

export interface FacialTreatmentZone {
  id: FacialZoneId;
  code: 'Z1' | 'Z2' | 'Z3' | 'Z4' | 'Z5';
  label: LocalizedText;
  shortLabel: LocalizedText;
  clinicalFocus: LocalizedText;
  surfaceTheta: number;
  surfaceV: number;
  targetPosition: Vec3;
  surfaceNormal: Vec3;
  skinThicknessMm: number;
  collagenTargetDepthMm: number;
  recommendedWavelengthNm: LaserWavelengthNm;
  zoneFluenceFactor: number;
  linkedTreatmentId: string;
  linkedDoctorId: string;
  suiteCode: string;
}

export interface SkinStratumSpec {
  id: SkinStratumId;
  label: LocalizedText;
  sublabel: LocalizedText;
  minDepthMm: number;
  maxDepthMm: number;
  thicknessMm: number;
  tintHex: string;
  opacity: number;
}

export interface LaserCalibrationResult {
  zone: FacialTreatmentZone;
  fitzpatrick: FitzpatrickLevel;
  fitzpatrickRoman: FitzpatrickType;
  wavelength: LaserWavelengthProfile;
  fluenceJcm2: number;
  cryogenOn: boolean;
  fitzpatrickSafetyFactor: number;
  baseFluenceCeilingJcm2: number;
  safeFluenceCeilingJcm2: number;
  recommendedSafeFluenceJcm2: number;
  recommendedSafeWavelengthNm: LaserWavelengthNm;
  penetrationDepthMm: number;
  diffusionDepthMm: number;
  targetStratum: SkinStratumId;
  peakEpidermalTempC: number;
  peakDermalTempC: number;
  cryogenCoolingDropC: number;
  cryogenProtectionMarginC: number;
  arrheniusOmegaEpi: number;
  arrheniusInterlockBlocked: boolean;
  collagenRemodelingIndex: number;
  erythemaRisk: ErythemaRiskStatus;
  interlockBlocked: boolean;
  canUnlockWithCryogenOnly: boolean;
  interlockReason: LocalizedText | null;
  epidermalMelaninHex: string;
  calibrationCode: string;
}

export interface HistologicalStratumSpec {
  readonly id: HistologicalStratumId;
  readonly label: LocalizedText;
  readonly sublabel: LocalizedText;
  readonly minDepthMm: number;
  readonly maxDepthMm: number;
  readonly colorHex: string;
  readonly recommendedWavelengthNm: LaserWavelengthNm;
}

export const HISTOLOGICAL_STRATA_42MM: readonly HistologicalStratumSpec[] = [
  {
    id: 'stratum-corneum',
    label: { vi: 'Lớp Sừng (Stratum Corneum)', en: 'Stratum Corneum' },
    sublabel: { vi: '0.00 – 0.12 mm · Hàng Rào Lipid Bảo Vệ', en: '0.00–0.12 mm · Lipid Barrier' },
    minDepthMm: 0.0,
    maxDepthMm: 0.12,
    colorHex: '#EED6C4',
    recommendedWavelengthNm: 532,
  },
  {
    id: 'epidermis',
    label: { vi: 'Biểu Bì & Melanosomes', en: 'Epidermis & Melanosomes' },
    sublabel: { vi: '0.12 – 0.32 mm · Màng Đáy Sắc Tố DEJ', en: '0.12–0.32 mm · Basal Melanosomes' },
    minDepthMm: 0.12,
    maxDepthMm: 0.32,
    colorHex: '#D8A986',
    recommendedWavelengthNm: 532,
  },
  {
    id: 'papillary-dermis',
    label: { vi: 'Trung Bì Nhú & Vi Mao Mạch', en: 'Papillary Capillaries' },
    sublabel: { vi: '0.32 – 1.10 mm · Mạng Mao Mạch & Melasma', en: '0.32–1.10 mm · Micro-Capillary Loops' },
    minDepthMm: 0.32,
    maxDepthMm: 1.1,
    colorHex: '#D66B6B',
    recommendedWavelengthNm: 755,
  },
  {
    id: 'reticular-collagen',
    label: { vi: 'Trung Bì Sâu Collagen I/III', en: 'Reticular Collagen I/III' },
    sublabel: { vi: '1.10 – 3.20 mm · Mạng Sợi Xoắn Collagen', en: '1.10–3.20 mm · Helical Collagen Matrix' },
    minDepthMm: 1.1,
    maxDepthMm: 3.2,
    colorHex: '#D8B78E',
    recommendedWavelengthNm: 1064,
  },
  {
    id: 'subcutis',
    label: { vi: 'Mô Dưới Da (Subcutis)', en: 'Subcutis Adipose Layer' },
    sublabel: { vi: '3.20 – 4.20 mm · Tiểu Thùy Mỡ Đệm', en: '3.20–4.20 mm · Adipose Lobule Matrix' },
    minDepthMm: 3.2,
    maxDepthMm: 4.2,
    colorHex: '#DFBE70',
    recommendedWavelengthNm: 1064,
  },
] as const;

export interface FractionalMicroColumn {
  index: number;
  row: number;
  col: number;
  u: number; // -1..1
  v: number; // -1..1
  radialNorm: number; // 0..1
  depthMm: number;
  thermalRadiusMm: number;
  intensity01: number;
  phaseDelayMs: number;
  stratumReached: SkinStratumId;
}

export interface CryogenMistParticle {
  index: number;
  dirX: number;
  dirY: number;
  dirZ: number;
  speed: number;
  spreadRadius: number;
  size: number;
  phaseOffset: number;
}

export interface BustSurfaceSample {
  position: Vec3;
  normal: Vec3;
}

export const DARK_PHOTOTYPE_SAFETY_CEILING = 0.45;
export const CRYOGEN_EPIDERMAL_COOLING_DROP_C = -18;
export const MAX_SKIN_SLAB_DEPTH_MM = 2.6;
export const BASELINE_EPIDERMAL_TEMP_C = 33.5;
export const BASELINE_DERMAL_TEMP_C = 36.2;

export const FITZPATRICK_SAFETY_FACTOR: Record<FitzpatrickLevel, number> = {
  1: 1.0,
  2: 0.9,
  3: 0.75,
  4: DARK_PHOTOTYPE_SAFETY_CEILING,
  5: DARK_PHOTOTYPE_SAFETY_CEILING,
  6: DARK_PHOTOTYPE_SAFETY_CEILING,
};

export const FITZPATRICK_MELANIN_DENSITY: Record<FitzpatrickLevel, number> = {
  1: 0.48,
  2: 0.68,
  3: 0.94,
  4: 1.42,
  5: 1.78,
  6: 2.15,
};

export const FITZPATRICK_EPIDERMIS_HEX: Record<FitzpatrickLevel, string> = {
  1: '#F7E5DA',
  2: '#F0D5C3',
  3: '#DFB99B',
  4: '#C28F6B',
  5: '#966547',
  6: '#6A4430',
};

export const FITZPATRICK_ROMAN_MAP: Record<FitzpatrickLevel, FitzpatrickType> = {
  1: 'I',
  2: 'II',
  3: 'III',
  4: 'IV',
  5: 'V',
  6: 'VI',
};

export const SKIN_STRATA: readonly SkinStratumSpec[] = [
  {
    id: 'epidermis',
    label: { vi: 'Biểu Bì (Epidermis)', en: 'Epidermis' },
    sublabel: { vi: '0.00 – 0.18 mm · Tầng Sắc Tố Melanin', en: '0.00–0.18 mm · Basal Melanin Barrier' },
    minDepthMm: 0.0,
    maxDepthMm: 0.18,
    thicknessMm: 0.18,
    tintHex: '#EED6C4',
    opacity: 0.68,
  },
  {
    id: 'papillary-dermis',
    label: { vi: 'Trung Bì Nhú (Papillary Dermis)', en: 'Papillary Dermis' },
    sublabel: { vi: '0.18 – 0.85 mm · Vi Mao Mạch & Sắc Tố Sâu', en: '0.18–0.85 mm · Micro-Vasculature & Pigment' },
    minDepthMm: 0.18,
    maxDepthMm: 0.85,
    thicknessMm: 0.67,
    tintHex: '#E8B8B8',
    opacity: 0.46,
  },
  {
    id: 'reticular-collagen',
    label: { vi: 'Lưới Collagen Trung Bì Sâu', en: 'Reticular Collagen Matrix' },
    sublabel: { vi: '0.85 – 2.60 mm · Mạng Sợi Collagen I & III', en: '0.85–2.60 mm · Type I/III Collagen Matrix' },
    minDepthMm: 0.85,
    maxDepthMm: 2.6,
    thicknessMm: 1.75,
    tintHex: '#E6D4BC',
    opacity: 0.36,
  },
] as const;

export const LASER_WAVELENGTH_PROFILES: Record<LaserWavelengthNm, LaserWavelengthProfile> = {
  532: {
    wavelengthNm: 532,
    code: '532nm KTP',
    name: { vi: '532nm KTP · Sắc Tố Nông', en: '532nm KTP Pigment' },
    indication: {
      vi: 'Tàn nhang, đốm nâu biểu bì & giãn mao mạch mảnh vùng mỏng',
      en: 'Superficial lentigines, delicate peri-ocular pigment & micro-vessels',
    },
    beamHex: '#059669',
    glowHex: '#34D399',
    badgeBg: 'rgba(5, 150, 105, 0.12)',
    basePenetrationMm: 0.42,
    maxPenetrationMm: 0.82,
    melaninAffinity: 1.85,
    dermalCoupling: 0.72,
    baseMaxFluenceJcm2: 4.0,
    minSliderFluenceJcm2: 0.6,
    maxSliderFluenceJcm2: 4.5,
    defaultFluenceJcm2: 2.2,
    sliderStepJcm2: 0.1,
  },
  755: {
    wavelengthNm: 755,
    code: '755nm Alexandrite',
    name: { vi: '755nm Alexandrite · Nám & Melasma', en: '755nm Alexandrite Melasma' },
    indication: {
      vi: 'PicoSure Pro phá vỡ hạt melanin trung bì nhú, thu nhỏ lỗ chân lông',
      en: 'PicoSure Pro photo-mechanical melasma shatter & glass-skin clarity',
    },
    beamHex: '#BE123C',
    glowHex: '#FB7185',
    badgeBg: 'rgba(190, 18, 60, 0.12)',
    basePenetrationMm: 0.84,
    maxPenetrationMm: 1.48,
    melaninAffinity: 1.28,
    dermalCoupling: 0.88,
    baseMaxFluenceJcm2: 6.8,
    minSliderFluenceJcm2: 1.0,
    maxSliderFluenceJcm2: 7.6,
    defaultFluenceJcm2: 3.8,
    sliderStepJcm2: 0.1,
  },
  1064: {
    wavelengthNm: 1064,
    code: '1064nm Nd:YAG',
    name: { vi: '1064nm Nd:YAG · Collagen Sâu', en: '1064nm Nd:YAG Deep Collagen' },
    indication: {
      vi: 'Xuyên sâu lưới collagen trung bì sâu, an toàn vượt trội cho da sẫm màu',
      en: 'Deep reticular neocollagenesis & melanin-sparing dermal remodeling',
    },
    beamHex: '#B45309',
    glowHex: '#F59E0B',
    badgeBg: 'rgba(180, 83, 9, 0.13)',
    basePenetrationMm: 1.48,
    maxPenetrationMm: 2.38,
    melaninAffinity: 0.42,
    dermalCoupling: 1.0,
    baseMaxFluenceJcm2: 14.0,
    minSliderFluenceJcm2: 2.0,
    maxSliderFluenceJcm2: 15.5,
    defaultFluenceJcm2: 8.6,
    sliderStepJcm2: 0.2,
  },
};

export const LASER_WAVELENGTH_LIST: readonly LaserWavelengthProfile[] = [
  LASER_WAVELENGTH_PROFILES[532],
  LASER_WAVELENGTH_PROFILES[755],
  LASER_WAVELENGTH_PROFILES[1064],
];

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, value));
}

function roundTo(value: number, decimals: number): number {
  const factor = Math.pow(10, decimals);
  return Math.round(value * factor) / factor;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function gauss(value: number, center: number, sigma: number): number {
  const d = (value - center) / sigma;
  return Math.exp(-0.5 * d * d);
}

/**
 * Evaluates a point on the sculpted pearlescent alabaster 3D Swiss facial bust.
 * Shared deterministically between the clinical engine and Three.js geometry builder
 * so clickable facial zones, laser beam impact points, and handpiece vectors align with 0mm drift.
 *
 * @param theta Azimuth angle in radians (-PI..PI), where 0 faces directly forward (+Z).
 * @param v Vertical parameter in [0..1], from classical bust base (-1.14) to cranial crown (+0.96).
 */
export function evaluateAlabasterBustPosition(theta: number, v: number): Vec3 {
  const vc = clamp(v, 0.0001, 0.9999);
  const y = -1.14 + vc * 2.1; // [-1.14 .. +0.96]
  const ax = Math.abs(theta);
  const sinT = Math.sin(theta);
  const cosT = Math.cos(theta);
  const frontFactor = Math.max(0, cosT);

  // 1. Cranium & Face envelope (y in [-0.54 .. +0.96], centered at y=0.20)
  const tHead = clamp((y - 0.2) / 0.76, -1, 1);
  const headDome = Math.sqrt(Math.max(0.0001, 1 - tHead * tHead));
  // Graceful V-line jaw taper below cheekbones
  const jawTaperX = 1 - 0.3 * smoothstep(0.08, -0.5, y) * (0.45 + 0.55 * frontFactor);
  const templeInset = 1 - 0.055 * gauss(y, 0.34, 0.14) * gauss(ax, 1.08, 0.32);
  // Subtle occipital volume at back of head for authentic side profile
  const occiputBulge = 1 + 0.11 * smoothstep(0.2, 0.85, -cosT) * gauss(y, 0.26, 0.34);

  const headRx = 0.57 * headDome * jawTaperX * templeInset;
  const headRz = 0.65 * headDome * occiputBulge;

  // 2. Slender Classical Neck & Bust Shoulder Pedestal Cut
  const shoulderT = smoothstep(-0.76, -1.12, y);
  const neckRx = 0.245 + 0.03 * smoothstep(-0.46, -0.78, y);
  const neckRz = 0.25 + 0.02 * smoothstep(-0.46, -0.78, y);
  const bustRx = neckRx + 0.56 * Math.pow(shoulderT, 0.88);
  const bustRz = neckRz + 0.2 * Math.pow(shoulderT, 0.92);

  // Submental jaw-to-throat cut sits lower at chin (+Z) than under occiput (-Z)
  const jawCutY = -0.31 - 0.21 * Math.pow(frontFactor, 1.35);
  const neckBlend = smoothstep(jawCutY + 0.09, jawCutY - 0.15, y);

  let rx = lerp(headRx, bustRx, neckBlend);
  let rz = lerp(headRz, bustRz, neckBlend);
  const zOffset = lerp(0.0, -0.105, neckBlend * (1 - 0.28 * shoulderT));

  // Keep crown completely smooth without needle artifacts
  const crownFade = smoothstep(0.955, 0.78, y);
  const frontFaceMask = smoothstep(1.45, 0.55, ax) * smoothstep(-0.62, -0.34, y) * crownFade;

  // 3. Classical Anatomical Facial Reliefs
  let relief = 0;

  // Smooth luminous forehead prominence (Z1 Forehead)
  relief += 0.024 * gauss(y, 0.49, 0.16) * gauss(theta, 0, 0.68) * crownFade;

  // Supraorbital brow arch
  const browY = 0.275 + 0.032 * Math.sin(Math.min(Math.PI, ax * 2.5));
  relief += 0.034 * gauss(y, browY, 0.044) * gauss(ax, 0.34, 0.27) * smoothstep(0.95, 0.52, ax);

  // Orbital sockets & serene closed sculpted eyelids (Z2 Periorbital)
  relief -= 0.056 * gauss(ax, 0.37, 0.165) * gauss(y, 0.165, 0.068);
  relief += 0.038 * gauss(ax, 0.37, 0.112) * gauss(y, 0.155, 0.035);
  relief -= 0.011 * gauss(ax, 0.37, 0.118) * gauss(y, 0.2, 0.013); // upper lid fold
  relief -= 0.01 * gauss(ax, 0.37, 0.105) * gauss(y, 0.145, 0.01); // closed lash line

  // Sculpted classical straight nasal bridge, tip & delicate alar wings
  const noseRise = smoothstep(0.26, -0.04, y) * smoothstep(-0.125, -0.055, y);
  const noseSigmaTheta = 0.072 + 0.052 * smoothstep(0.18, -0.055, y);
  relief += 0.155 * noseRise * gauss(theta, 0, noseSigmaTheta);
  // Subtle rounded nasal tip projection
  relief += 0.042 * gauss(y, -0.048, 0.036) * gauss(theta, 0, 0.088);
  // Alar wings (nostrils)
  relief += 0.034 * gauss(ax, 0.145, 0.048) * gauss(y, -0.072, 0.028);
  relief -= 0.015 * gauss(ax, 0.105, 0.028) * gauss(y, -0.104, 0.015);

  // Sculpted zygomatic / malar cheekbones (Z3 Malar Cheek)
  relief += 0.054 * gauss(ax, 0.58, 0.23) * gauss(y, 0.035, 0.095);
  // Subtle sub-malar elegance
  relief -= 0.02 * gauss(ax, 0.72, 0.21) * gauss(y, -0.18, 0.085);

  // Philtrum, Cupid's bow lips, and nasolabial contour (Z4 Nasolabial)
  relief -= 0.012 * gauss(theta, 0, 0.045) * gauss(y, -0.155, 0.032);
  const cupid = 1 - 0.2 * gauss(theta, 0, 0.052) + 0.15 * gauss(ax, 0.088, 0.05);
  relief += 0.05 * cupid * gauss(theta, 0, 0.21) * gauss(y, -0.215, 0.025);
  relief -= 0.025 * gauss(theta, 0, 0.215) * gauss(y, -0.246, 0.011); // lip line
  relief += 0.052 * gauss(theta, 0, 0.185) * gauss(y, -0.28, 0.029); // lower lip
  relief -= 0.028 * gauss(theta, 0, 0.24) * gauss(y, -0.35, 0.031); // labiomental crease

  // Refined chin apex
  relief += 0.052 * gauss(theta, 0, 0.26) * gauss(y, -0.445, 0.068) * smoothstep(-0.58, -0.46, y);

  // Mandibular jawline definition (Z5 Jawline Contour)
  const jawLineY = -0.455 + 0.255 * smoothstep(0.18, 1.12, ax);
  relief +=
    0.026 *
    gauss(y, jawLineY, 0.052) *
    smoothstep(1.32, 1.0, ax) *
    smoothstep(0.15, 0.42, ax);

  // Minimal sculpted classical ears for crisp side-profile silhouette
  const earRelief = 0.046 * gauss(ax, 1.54, 0.135) * gauss(y, 0.035, 0.12);

  // Delicate clavicle collarbones across bust shoulder line
  const clavicleRelief =
    0.024 *
    gauss(y, -0.92, 0.038) *
    smoothstep(0.14, 0.36, ax) *
    smoothstep(1.22, 0.9, ax) *
    smoothstep(0.0, 0.45, frontFactor);

  // Subtle sternocleidomastoid neck elegance
  const neckTendon =
    0.012 *
    gauss(ax, 0.56 - 0.22 * smoothstep(-0.56, -0.9, y), 0.11) *
    smoothstep(-0.48, -0.62, y) *
    smoothstep(-0.98, -0.84, y);

  // Apply facial relief predominantly along outward front-radial direction
  const totalOutward = relief * frontFaceMask + clavicleRelief + neckTendon;
  rx += totalOutward * 0.58 + earRelief;
  rz += totalOutward * 1.02;

  const x = rx * sinT;
  const z = zOffset + rz * cosT;

  return [roundTo(x, 5), roundTo(y, 5), roundTo(z, 5)];
}

/**
 * Computes surface position and unit outward normal on the sculpted alabaster bust
 * via centered finite differences.
 */
export function sampleAlabasterBustSurface(theta: number, v: number): BustSurfaceSample {
  const epsT = 0.004;
  const epsV = 0.0025;
  const p = evaluateAlabasterBustPosition(theta, v);
  const pT1 = evaluateAlabasterBustPosition(theta + epsT, v);
  const pT0 = evaluateAlabasterBustPosition(theta - epsT, v);
  const pV1 = evaluateAlabasterBustPosition(theta, clamp(v + epsV, 0.0005, 0.9995));
  const pV0 = evaluateAlabasterBustPosition(theta, clamp(v - epsV, 0.0005, 0.9995));

  const dT: [number, number, number] = [pT1[0] - pT0[0], pT1[1] - pT0[1], pT1[2] - pT0[2]];
  const dV: [number, number, number] = [pV1[0] - pV0[0], pV1[1] - pV0[1], pV1[2] - pV0[2]];

  // Cross product dV x dT gives outward normal (since +theta rotates +Z toward +X and +v goes +Y)
  let nx = dV[1] * dT[2] - dV[2] * dT[1];
  let ny = dV[2] * dT[0] - dV[0] * dT[2];
  let nz = dV[0] * dT[1] - dV[1] * dT[0];

  // Ensure outward orientation away from central Y axis
  if (nx * p[0] + nz * p[2] < 0) {
    nx = -nx;
    ny = -ny;
    nz = -nz;
  }

  const len = Math.hypot(nx, ny, nz) || 1;
  return {
    position: p,
    normal: [roundTo(nx / len, 5), roundTo(ny / len, 5), roundTo(nz / len, 5)],
  };
}

interface RawZoneSeed {
  id: FacialZoneId;
  code: 'Z1' | 'Z2' | 'Z3' | 'Z4' | 'Z5';
  label: LocalizedText;
  shortLabel: LocalizedText;
  clinicalFocus: LocalizedText;
  surfaceTheta: number;
  surfaceV: number;
  skinThicknessMm: number;
  collagenTargetDepthMm: number;
  recommendedWavelengthNm: LaserWavelengthNm;
  zoneFluenceFactor: number;
  linkedTreatmentId: string;
  linkedDoctorId: string;
  suiteCode: string;
}

const RAW_FACIAL_ZONES: readonly RawZoneSeed[] = [
  {
    id: 'z1-forehead',
    code: 'Z1',
    label: { vi: 'Z1 Trán & Rãnh Cau Mày', en: 'Z1 Forehead' },
    shortLabel: { vi: 'Z1 Trán', en: 'Z1 Forehead' },
    clinicalFocus: {
      vi: 'Tái tạo collagen nếp nhăn mảnh & đều màu vùng trán',
      en: 'Fine horizontal expression lines & smooth luminous brow plane',
    },
    surfaceTheta: 0.08,
    surfaceV: 0.77, // y ≈ +0.48
    skinThicknessMm: 1.55,
    collagenTargetDepthMm: 1.25,
    recommendedWavelengthNm: 1064,
    zoneFluenceFactor: 0.96,
    linkedTreatmentId: 'thermage-flx',
    linkedDoctorId: 'dr-julian-le',
    suiteCode: 'SUITE-409-A',
  },
  {
    id: 'z2-periorbital',
    code: 'Z2',
    label: { vi: 'Z2 Quanh Mắt & Đuôi Mắt', en: 'Z2 Periorbital' },
    shortLabel: { vi: 'Z2 Quanh Mắt', en: 'Z2 Periorbital' },
    clinicalFocus: {
      vi: 'Vùng da siêu mỏng 0.62mm · Sắc tố quầng mắt & vi mao mạch',
      en: 'Ultra-thin 0.62mm orbital dermis · Delicate pigment & fine crow’s feet',
    },
    surfaceTheta: 0.56,
    surfaceV: 0.612, // y ≈ +0.145 (lateral periorbital rim)
    skinThicknessMm: 0.62,
    collagenTargetDepthMm: 0.45,
    recommendedWavelengthNm: 532,
    zoneFluenceFactor: 0.72,
    linkedTreatmentId: 'picosure-pro',
    linkedDoctorId: 'dr-claire-tran',
    suiteCode: 'SUITE-409-B',
  },
  {
    id: 'z3-malar-cheek',
    code: 'Z3',
    label: { vi: 'Z3 Gò Má & Nám Sắc Tố', en: 'Z3 Malar Cheek' },
    shortLabel: { vi: 'Z3 Gò Má', en: 'Z3 Malar Cheek' },
    clinicalFocus: {
      vi: 'Phá vỡ sắc tố nám chân sâu Melasma 755nm & se khít lỗ chân lông',
      en: 'Dermal melasma photo-mechanical clearance & porcelain cheek luminance',
    },
    surfaceTheta: 0.58,
    surfaceV: 0.555, // y ≈ +0.025 (zygomatic prominence)
    skinThicknessMm: 1.88,
    collagenTargetDepthMm: 0.95,
    recommendedWavelengthNm: 755,
    zoneFluenceFactor: 0.98,
    linkedTreatmentId: 'picosure-pro',
    linkedDoctorId: 'dr-claire-tran',
    suiteCode: 'SUITE-409-B',
  },
  {
    id: 'z4-nasolabial',
    code: 'Z4',
    label: { vi: 'Z4 Rãnh Cười & Khóe Miệng', en: 'Z4 Nasolabial' },
    shortLabel: { vi: 'Z4 Rãnh Cười', en: 'Z4 Nasolabial' },
    clinicalFocus: {
      vi: 'Tăng mật độ sợi collagen tầng trung bì sâu làm đầy rãnh mũi má',
      en: 'Deep reticular dermal tightening & nasolabial fold elastin lift',
    },
    surfaceTheta: 0.34,
    surfaceV: 0.455, // y ≈ -0.185
    skinThicknessMm: 2.05,
    collagenTargetDepthMm: 1.65,
    recommendedWavelengthNm: 1064,
    zoneFluenceFactor: 1.0,
    linkedTreatmentId: 'thermage-flx',
    linkedDoctorId: 'dr-julian-le',
    suiteCode: 'SUITE-409-A',
  },
  {
    id: 'z5-jawline-contour',
    code: 'Z5',
    label: { vi: 'Z5 Đường Viền Hàm V-Line', en: 'Z5 Jawline Contour' },
    shortLabel: { vi: 'Z5 Viền Hàm', en: 'Z5 Jawline' },
    clinicalFocus: {
      vi: 'Kiến tạo đường viền hàm sắc nét & kích thích collagen tầng 2.15mm',
      en: 'Deep structural collagen remodeling at 2.15mm for sculpted V-line contour',
    },
    surfaceTheta: 0.74,
    surfaceV: 0.382, // y ≈ -0.338 (mandibular border)
    skinThicknessMm: 2.35,
    collagenTargetDepthMm: 2.15,
    recommendedWavelengthNm: 1064,
    zoneFluenceFactor: 1.06,
    linkedTreatmentId: 'ultherapy-prime',
    linkedDoctorId: 'dr-julian-le',
    suiteCode: 'SUITE-409-C',
  },
];

export const FACIAL_TREATMENT_ZONES: readonly FacialTreatmentZone[] = RAW_FACIAL_ZONES.map(
  (seed) => {
    const sample = sampleAlabasterBustSurface(seed.surfaceTheta, seed.surfaceV);
    return {
      ...seed,
      targetPosition: sample.position,
      surfaceNormal: sample.normal,
    };
  }
);

export function getFacialZoneById(zoneId: FacialZoneId): FacialTreatmentZone {
  return (
    FACIAL_TREATMENT_ZONES.find((z) => z.id === zoneId) ?? FACIAL_TREATMENT_ZONES[2]
  );
}

export function resolveSkinStratum(depthMm: number): SkinStratumId {
  if (depthMm <= 0.18) {
    return 'epidermis';
  }
  if (depthMm <= 0.85) {
    return 'papillary-dermis';
  }
  return 'reticular-collagen';
}

function getWavelengthFitzpatrickAttenuation(
  fitzpatrick: FitzpatrickLevel,
  wavelengthNm: LaserWavelengthNm
): number {
  if (fitzpatrick <= 3) {
    return 1.0;
  }
  // Darker phototypes IV-VI carry significantly higher epidermal melanin absorption at 532/755nm
  if (wavelengthNm === 532) {
    return fitzpatrick === 4 ? 0.82 : fitzpatrick === 5 ? 0.66 : 0.54;
  }
  if (wavelengthNm === 755) {
    return fitzpatrick === 4 ? 0.92 : fitzpatrick === 5 ? 0.78 : 0.68;
  }
  // 1064nm Nd:YAG is melanin-sparing — full 0.45x phototype ceiling applies cleanly
  return 1.0;
}

/**
 * Pure deterministic clinical photobiology calibration engine.
 * Enforces the 0.45x safety fluence ceiling for Fitzpatrick IV–VI,
 * models -18°C cryogen epidermal dynamic cooling protection,
 * and computes optical penetration depth, peak dermal/epidermal temperature,
 * collagen remodeling index, and Thermal Guard Interlock status.
 */
export function computeLaserCalibration(
  zoneId: FacialZoneId,
  fitzpatrick: FitzpatrickLevel,
  wavelengthNm: LaserWavelengthNm,
  fluenceJcm2: number,
  cryogenOn: boolean
): LaserCalibrationResult {
  const zone = getFacialZoneById(zoneId);
  const wavelength = LASER_WAVELENGTH_PROFILES[wavelengthNm];
  const safeFitz = clamp(Math.round(fitzpatrick), 1, 6) as FitzpatrickLevel;
  const safeFluence = roundTo(
    clamp(fluenceJcm2, wavelength.minSliderFluenceJcm2, wavelength.maxSliderFluenceJcm2),
    2
  );

  const fitzpatrickSafetyFactor = FITZPATRICK_SAFETY_FACTOR[safeFitz];
  const wavelengthFitzAtten = getWavelengthFitzpatrickAttenuation(safeFitz, wavelengthNm);
  const baseFluenceCeilingJcm2 = roundTo(
    wavelength.baseMaxFluenceJcm2 * zone.zoneFluenceFactor,
    2
  );

  // Cryogen DCD (-18°C epidermal spray) unlocks full epidermal safety headroom;
  // disabling cryogen compresses safe epidermal fluence ceiling to 76%
  const cryogenCeilingFactor = cryogenOn ? 1.0 : 0.76;
  const ceilingWithCryogen = roundTo(
    baseFluenceCeilingJcm2 * fitzpatrickSafetyFactor * wavelengthFitzAtten,
    2
  );
  const safeFluenceCeilingJcm2 = roundTo(ceilingWithCryogen * cryogenCeilingFactor, 2);

  // Cryogen Dynamic Cooling Drop: exact -18°C epidermal surface protection
  const cryogenCoolingDropC = cryogenOn ? CRYOGEN_EPIDERMAL_COOLING_DROP_C : 0;

  // Optical Beer-Lambert + fluence-driven penetration depth (mm)
  const fluenceRatio = safeFluence / wavelength.baseMaxFluenceJcm2;
  const rawPenetrationMm =
    wavelength.basePenetrationMm +
    (wavelength.maxPenetrationMm - wavelength.basePenetrationMm) *
      clamp(fluenceRatio * 0.88, 0, 1.05);
  // Subtle tissue density & melanin attenuation factor
  const melaninScatterLoss = (safeFitz - 1) * 0.018 * wavelength.melaninAffinity;
  const penetrationDepthMm = roundTo(
    clamp(rawPenetrationMm - melaninScatterLoss, 0.35, MAX_SKIN_SLAB_DEPTH_MM - 0.08),
    2
  );
  const targetStratum = resolveSkinStratum(penetrationDepthMm);

  // Closed-form Jacques diffusion penetration depth delta(lambda, F)
  const opticalPoint = computeDiffusionOpticalPoint(wavelengthNm, safeFitz);
  const diffusionDepthMm = opticalPoint.diffusionPenetrationDepthMm;

  // Epidermal thermal rise (°C): governed by melanin density * wavelength affinity * fluence
  const melaninDensity = FITZPATRICK_MELANIN_DENSITY[safeFitz];
  const normalizedEnergy = safeFluence / wavelength.baseMaxFluenceJcm2;
  const epidermalHeatingDeltaC =
    normalizedEnergy * wavelength.melaninAffinity * melaninDensity * 22.8;
  const dryEpidermalTempC = roundTo(
    clamp(BASELINE_EPIDERMAL_TEMP_C + epidermalHeatingDeltaC, 15.5, 86.0),
    1
  );
  const peakEpidermalTempC = roundTo(
    clamp(
      BASELINE_EPIDERMAL_TEMP_C + epidermalHeatingDeltaC + cryogenCoolingDropC,
      15.5,
      86.0
    ),
    1
  );
  const cryogenProtectionMarginC = cryogenOn
    ? roundTo(Math.max(0, dryEpidermalTempC - peakEpidermalTempC), 1)
    : 0;

  // Closed-form Moritz-Henriques Arrhenius thermal damage integral Omega_epi
  const arrhenius = computeArrheniusThermalDamage(peakEpidermalTempC);
  const arrheniusOmegaEpi = arrhenius.omega;
  const arrheniusInterlockBlocked = arrheniusOmegaEpi >= ARRHENIUS_EPIDERMAL_SAFETY_LIMIT;

  // Dermal peak temp (°C): deep optical heating at collagen target; cryogen stays superficial (-2.2°C bleed)
  const dermalBleedC = cryogenOn ? -2.2 : 0;
  const thicknessAbsorptionBoost = 0.88 + (zone.skinThicknessMm / 2.4) * 0.24;
  const dermalHeatingDeltaC =
    normalizedEnergy * wavelength.dermalCoupling * thicknessAbsorptionBoost * 32.5;
  const peakDermalTempC = roundTo(
    clamp(BASELINE_DERMAL_TEMP_C + dermalHeatingDeltaC + dermalBleedC, 36.2, 82.0),
    1
  );

  // Evaluate Thermal Guard Interlock thresholds (including Arrhenius Omega_epi >= 0.53)
  const exceedsFluenceCeiling = safeFluence > safeFluenceCeilingJcm2;
  const exceedsEpidermalThermalLimit =
    peakEpidermalTempC >= 52.0 || arrheniusInterlockBlocked;
  const exceedsDermalThermalLimit = peakDermalTempC >= 72.0;
  const interlockBlocked =
    exceedsFluenceCeiling || exceedsEpidermalThermalLimit || exceedsDermalThermalLimit;

  let erythemaRisk: ErythemaRiskStatus = 'SAFE';
  if (interlockBlocked) {
    erythemaRisk = 'THERMAL GUARD BLOCK';
  } else if (
    safeFluence > safeFluenceCeilingJcm2 * 0.84 ||
    peakEpidermalTempC >= 45.0 ||
    peakDermalTempC >= 65.5
  ) {
    erythemaRisk = 'CAUTION';
  }

  // Check if toggling Cryogen Cooling ON alone would clear an active Thermal Guard Block
  let canUnlockWithCryogenOnly = false;
  if (interlockBlocked && !cryogenOn) {
    const projectedEpidermalTempC = roundTo(
      clamp(
        BASELINE_EPIDERMAL_TEMP_C +
          epidermalHeatingDeltaC +
          CRYOGEN_EPIDERMAL_COOLING_DROP_C,
        15.5,
        86.0
      ),
      1
    );
    const projectedDermalTempC = roundTo(
      clamp(BASELINE_DERMAL_TEMP_C + dermalHeatingDeltaC - 2.2, 36.2, 82.0),
      1
    );
    canUnlockWithCryogenOnly =
      safeFluence <= ceilingWithCryogen &&
      projectedEpidermalTempC < 52.0 &&
      projectedDermalTempC < 72.0;
  }

  // Collagen Remodeling Index (0..100%):
  // Optimal neocollagenesis occurs at dermal temp 54-64°C aligned with zone collagen target depth.
  const tempOptimality =
    peakDermalTempC < 42
      ? clamp((peakDermalTempC - 36.2) / 5.8, 0, 1) * 0.32
      : peakDermalTempC <= 63
      ? 0.32 + 0.68 * clamp((peakDermalTempC - 42) / 18, 0, 1)
      : Math.max(0.28, 1 - (peakDermalTempC - 63) / 18);

  const depthDeltaMm = Math.abs(penetrationDepthMm - zone.collagenTargetDepthMm);
  const depthAlignment = clamp(1 - depthDeltaMm / 1.55, 0.35, 1.0);
  const rawCollagenIndex = Math.round(
    clamp((tempOptimality * 0.68 + depthAlignment * 0.32) * 100, 12, 98)
  );
  // If thermal guard blocks shot, cap effective safe remodeling output until recalibrated
  const collagenRemodelingIndex = interlockBlocked
    ? Math.min(rawCollagenIndex, 42)
    : rawCollagenIndex;

  // Recommended safe auto-calibration fluence (guaranteed SAFE with Cryogen ON)
  const recommendedSafeWavelengthNm: LaserWavelengthNm =
    safeFitz >= 5 && wavelengthNm === 532 ? 1064 : wavelengthNm;

  const recommendedSafeFluenceJcm2 = computeSafeTargetFluence(
    zone,
    safeFitz,
    wavelengthNm
  );

  let interlockReason: LocalizedText | null = null;
  if (interlockBlocked) {
    if (canUnlockWithCryogenOnly) {
      interlockReason = {
        vi: `Nhiệt biểu bì chạm ${peakEpidermalTempC}°C (không làm mát Cryogen). Bật CRYOGEN COOLING (-18°C) hoặc bấm Hiệu Chuẩn An Toàn để mở khóa bắn.`,
        en: `Epidermal peak reaches ${peakEpidermalTempC}°C without DCD cooling. Enable CRYOGEN COOLING (-18°C) or Auto-Calibrate Safe Fluence to unlock.`,
      };
    } else if (safeFitz >= 4) {
      interlockReason = {
        vi: `Vượt trần năng lượng an toàn 0.45× cho Fitzpatrick ${FITZPATRICK_ROMAN_MAP[safeFitz]} (${safeFluence} > ${safeFluenceCeilingJcm2} J/cm²). Khóa nhiệt kích hoạt chống tăng sắc tố PIH.`,
        en: `Exceeds Fitzpatrick ${FITZPATRICK_ROMAN_MAP[safeFitz]} 0.45× thermal ceiling (${safeFluence} > ${safeFluenceCeilingJcm2} J/cm²). Thermal Guard Interlock engaged to prevent PIH.`,
      };
    } else {
      interlockReason = {
        vi: `Mức năng lượng ${safeFluence} J/cm² vượt trần lâm sàng ${safeFluenceCeilingJcm2} J/cm² cho vùng ${zone.shortLabel.vi}. Hãy hiệu chuẩn lại mức năng lượng an toàn.`,
        en: `Fluence ${safeFluence} J/cm² exceeds clinical ceiling ${safeFluenceCeilingJcm2} J/cm² for ${zone.shortLabel.en}. Auto-calibrate safe fluence before firing.`,
      };
    }
  }

  const fitzpatrickRoman = FITZPATRICK_ROMAN_MAP[safeFitz];
  const calibrationCode = `LUM-3D-${zone.code}-F${safeFitz}-${wavelengthNm}NM-${
    cryogenOn ? 'CRYO' : 'DRY'
  }`;

  return {
    zone,
    fitzpatrick: safeFitz,
    fitzpatrickRoman,
    wavelength,
    fluenceJcm2: safeFluence,
    cryogenOn,
    fitzpatrickSafetyFactor,
    baseFluenceCeilingJcm2,
    safeFluenceCeilingJcm2,
    recommendedSafeFluenceJcm2,
    recommendedSafeWavelengthNm,
    penetrationDepthMm,
    diffusionDepthMm,
    targetStratum,
    peakEpidermalTempC,
    peakDermalTempC,
    cryogenCoolingDropC,
    cryogenProtectionMarginC,
    arrheniusOmegaEpi,
    arrheniusInterlockBlocked,
    collagenRemodelingIndex,
    erythemaRisk,
    interlockBlocked,
    canUnlockWithCryogenOnly,
    interlockReason,
    epidermalMelaninHex: FITZPATRICK_EPIDERMIS_HEX[safeFitz],
    calibrationCode,
  };
}

function computeSafeTargetFluence(
  zone: FacialTreatmentZone,
  fitzpatrick: FitzpatrickLevel,
  wavelengthNm: LaserWavelengthNm
): number {
  const wl = LASER_WAVELENGTH_PROFILES[wavelengthNm];
  const fitzFactor = FITZPATRICK_SAFETY_FACTOR[fitzpatrick];
  const atten = getWavelengthFitzpatrickAttenuation(fitzpatrick, wavelengthNm);
  const ceilingWithCryogen = wl.baseMaxFluenceJcm2 * zone.zoneFluenceFactor * fitzFactor * atten;

  // Also ensure epidermal temp with cryogen stays comfortably below 44.5°C (SAFE zone)
  const melaninDensity = FITZPATRICK_MELANIN_DENSITY[fitzpatrick];
  const maxTempRatio =
    (44.2 - BASELINE_EPIDERMAL_TEMP_C - CRYOGEN_EPIDERMAL_COOLING_DROP_C) /
    (wl.melaninAffinity * melaninDensity * 22.8);
  const tempSafeFluence = wl.baseMaxFluenceJcm2 * maxTempRatio;

  const target = Math.min(ceilingWithCryogen * 0.78, tempSafeFluence * 0.92);
  const stepped =
    Math.floor(clamp(target, wl.minSliderFluenceJcm2, wl.maxSliderFluenceJcm2) / wl.sliderStepJcm2) *
    wl.sliderStepJcm2;
  return roundTo(Math.max(wl.minSliderFluenceJcm2, stepped), 2);
}

/**
 * Returns auto-calibrated safe clinical parameters guaranteed to pass
 * Thermal Guard Interlock with SAFE erythema status across all zones and Fitzpatrick I-VI.
 */
export function computeAutoCalibratedParams(
  zoneId: FacialZoneId,
  fitzpatrick: FitzpatrickLevel,
  currentWavelengthNm: LaserWavelengthNm
): {
  wavelengthNm: LaserWavelengthNm;
  fluenceJcm2: number;
  cryogenOn: boolean;
} {
  const zone = getFacialZoneById(zoneId);
  const safeFitz = clamp(Math.round(fitzpatrick), 1, 6) as FitzpatrickLevel;
  // For Fitz V-VI with 532nm high-melanin-risk wavelength, safely migrate to melanin-sparing 1064nm
  const safeWavelength: LaserWavelengthNm =
    safeFitz >= 5 && currentWavelengthNm === 532 ? 1064 : currentWavelengthNm;
  const fluenceJcm2 = computeSafeTargetFluence(zone, safeFitz, safeWavelength);
  return {
    wavelengthNm: safeWavelength,
    fluenceJcm2,
    cryogenOn: true,
  };
}

/**
 * Generates a deterministic 5x5 fractional laser micro-beam thermal column array (25 columns)
 * with Gaussian beam intensity distribution for 3D cutaway slab rendering & clinical telemetry.
 */
export function generateFractionalPulseGrid(
  calibration: LaserCalibrationResult
): FractionalMicroColumn[] {
  const columns: FractionalMicroColumn[] = [];
  const gridSize = 5;
  let index = 0;

  for (let row = 0; row < gridSize; row += 1) {
    for (let col = 0; col < gridSize; col += 1) {
      const u = (col - 2) / 2; // -1, -0.5, 0, 0.5, 1
      const v = (row - 2) / 2;
      const radialNorm = roundTo(Math.min(1, Math.hypot(u, v) / Math.SQRT2), 4);
      // Gaussian optical beam profile: center micro-beams reach 100% calibrated depth, corners ~84%
      const gaussianProfile = Math.exp(-0.22 * (u * u + v * v));
      const depthMm = roundTo(
        clamp(calibration.penetrationDepthMm * gaussianProfile, 0.25, MAX_SKIN_SLAB_DEPTH_MM - 0.08),
        3
      );
      const thermalRadiusMm = roundTo(
        0.045 +
          (calibration.fluenceJcm2 / calibration.wavelength.baseMaxFluenceJcm2) *
            0.055 *
            gaussianProfile,
        4
      );
      const intensity01 = roundTo(
        clamp(
          (calibration.interlockBlocked ? 0.35 : 0.72 + 0.28 * gaussianProfile) *
            (0.65 + (calibration.collagenRemodelingIndex / 100) * 0.35),
          0.15,
          1.0
        ),
        3
      );
      // Deterministic center-outward micro-scan firing wave (0..120ms)
      const phaseDelayMs = Math.round(radialNorm * 115 + ((row * 3 + col * 5) % 4) * 4);

      columns.push({
        index,
        row,
        col,
        u,
        v,
        radialNorm,
        depthMm,
        thermalRadiusMm,
        intensity01,
        phaseDelayMs,
        stratumReached: resolveSkinStratum(depthMm),
      });
      index += 1;
    }
  }

  return columns;
}

/**
 * Generates deterministic cryogen DCD cooling mist particle trajectories
 * using golden-angle spiral dispersion (zero Math.random()).
 */
export function generateCryogenMistParticles(count = 72): CryogenMistParticle[] {
  const safeCount = Math.max(12, Math.min(240, Math.round(count)));
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  const particles: CryogenMistParticle[] = [];

  for (let i = 0; i < safeCount; i += 1) {
    const t = (i + 0.5) / safeCount;
    const angle = i * goldenAngle;
    const coneRadius = Math.sqrt(t) * 0.34;
    const dirX = roundTo(Math.cos(angle) * coneRadius, 4);
    const dirY = roundTo(Math.sin(angle) * coneRadius, 4);
    const dirZ = roundTo(Math.sqrt(Math.max(0.25, 1 - coneRadius * coneRadius)), 4);

    particles.push({
      index: i,
      dirX,
      dirY,
      dirZ,
      speed: roundTo(0.75 + ((i * 7) % 13) * 0.045, 3),
      spreadRadius: roundTo(0.06 + t * 0.22, 4),
      size: roundTo(0.022 + ((i * 11) % 9) * 0.004, 4),
      phaseOffset: roundTo(((i * 19) % safeCount) / safeCount, 4),
    });
  }

  return particles;
}
