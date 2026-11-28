import { describe, expect, it } from 'vitest';
import {
  BASELINE_DERMAL_TEMP_C,
  CRYOGEN_EPIDERMAL_COOLING_DROP_C,
  DARK_PHOTOTYPE_SAFETY_CEILING,
  FACIAL_TREATMENT_ZONES,
  FITZPATRICK_EPIDERMIS_HEX,
  FITZPATRICK_SAFETY_FACTOR,
  LASER_WAVELENGTH_LIST,
  LASER_WAVELENGTH_PROFILES,
  MAX_SKIN_SLAB_DEPTH_MM,
  SKIN_STRATA,
  computeAutoCalibratedParams,
  computeLaserCalibration,
  evaluateAlabasterBustPosition,
  generateCryogenMistParticles,
  generateFractionalPulseGrid,
  getFacialZoneById,
  resolveSkinStratum,
  sampleAlabasterBustSurface,
  type FacialZoneId,
  type FitzpatrickLevel,
  type LaserWavelengthNm,
} from '../dermalLaser3dEngine';

describe('Lumina v5.0 — 3D Dermal Laser & Photobiology Calibration Engine', () => {
  it('defines exactly 5 distinct clickable facial zones with valid coordinates and unit normals', () => {
    expect(FACIAL_TREATMENT_ZONES).toHaveLength(5);
    const ids = new Set(FACIAL_TREATMENT_ZONES.map((z) => z.id));
    expect(ids.size).toBe(5);

    for (const z of FACIAL_TREATMENT_ZONES) {
      expect(z.skinThicknessMm).toBeGreaterThan(0.5);
      expect(z.collagenTargetDepthMm).toBeLessThanOrEqual(z.skinThicknessMm);
      const nLen = Math.hypot(z.surfaceNormal[0], z.surfaceNormal[1], z.surfaceNormal[2]);
      expect(nLen).toBeCloseTo(1.0, 2);
      expect(z.suiteCode).toMatch(/^SUITE-409-[A-C]$/);
    }
  });

  it('orders skin thickness realistically: periorbital is thinnest and jawline is thickest', () => {
    const peri = getFacialZoneById('z2-periorbital');
    const jaw = getFacialZoneById('z5-jawline-contour');
    expect(peri.skinThicknessMm).toBeLessThan(0.8);
    expect(jaw.skinThicknessMm).toBeGreaterThan(2.0);
    expect(peri.skinThicknessMm).toBeLessThan(jaw.skinThicknessMm);
  });

  it('defines 3 continuous skin strata spanning 0.00mm to 2.60mm cleanly', () => {
    expect(SKIN_STRATA).toHaveLength(3);
    expect(SKIN_STRATA[0].minDepthMm).toBe(0);
    expect(SKIN_STRATA[0].maxDepthMm).toBe(SKIN_STRATA[1].minDepthMm);
    expect(SKIN_STRATA[1].maxDepthMm).toBe(SKIN_STRATA[2].minDepthMm);
    expect(SKIN_STRATA[2].maxDepthMm).toBe(MAX_SKIN_SLAB_DEPTH_MM);
  });

  it('resolves skin strata accurately across depth boundaries', () => {
    expect(resolveSkinStratum(0.1)).toBe('epidermis');
    expect(resolveSkinStratum(0.18)).toBe('epidermis');
    expect(resolveSkinStratum(0.5)).toBe('papillary-dermis');
    expect(resolveSkinStratum(0.85)).toBe('papillary-dermis');
    expect(resolveSkinStratum(1.4)).toBe('reticular-collagen');
  });

  it('evaluates smooth, finite alabaster bust coordinates from base to crown', () => {
    const base = evaluateAlabasterBustPosition(0, 0.01);
    const nose = evaluateAlabasterBustPosition(0, 0.52);
    const crown = evaluateAlabasterBustPosition(0, 0.99);
    expect(base[1]).toBeLessThan(nose[1]);
    expect(nose[1]).toBeLessThan(crown[1]);
    expect(nose[2]).toBeGreaterThan(0.55); // forward nasal projection
    expect(Number.isFinite(crown[0])).toBe(true);
  });

  it('computes symmetric X coordinates on left vs right cheek of the alabaster bust', () => {
    const right = evaluateAlabasterBustPosition(0.58, 0.555);
    const left = evaluateAlabasterBustPosition(-0.58, 0.555);
    expect(right[0]).toBeCloseTo(-left[0], 4);
    expect(right[1]).toBeCloseTo(left[1], 4);
    expect(right[2]).toBeCloseTo(left[2], 4);
  });

  it('returns outward-facing unit normals from sampleAlabasterBustSurface', () => {
    const front = sampleAlabasterBustSurface(0, 0.72);
    const side = sampleAlabasterBustSurface(1.2, 0.55);
    expect(front.normal[2]).toBeGreaterThan(0.6);
    expect(side.normal[0]).toBeGreaterThan(0.5);
    expect(Math.hypot(...front.normal)).toBeCloseTo(1, 3);
    expect(Math.hypot(...side.normal)).toBeCloseTo(1, 3);
  });

  it('enforces exact 0.45x safety ceiling factor for Fitzpatrick IV, V, and VI', () => {
    expect(FITZPATRICK_SAFETY_FACTOR[1]).toBe(1.0);
    expect(FITZPATRICK_SAFETY_FACTOR[2]).toBe(0.9);
    expect(FITZPATRICK_SAFETY_FACTOR[3]).toBe(0.75);
    expect(FITZPATRICK_SAFETY_FACTOR[4]).toBe(DARK_PHOTOTYPE_SAFETY_CEILING);
    expect(FITZPATRICK_SAFETY_FACTOR[5]).toBe(DARK_PHOTOTYPE_SAFETY_CEILING);
    expect(FITZPATRICK_SAFETY_FACTOR[6]).toBe(DARK_PHOTOTYPE_SAFETY_CEILING);
  });

  it('provides 3 distinct medical laser wavelengths with monotonically deeper penetration', () => {
    expect(LASER_WAVELENGTH_LIST).toHaveLength(3);
    expect(LASER_WAVELENGTH_PROFILES[532].basePenetrationMm).toBeLessThan(
      LASER_WAVELENGTH_PROFILES[755].basePenetrationMm
    );
    expect(LASER_WAVELENGTH_PROFILES[755].basePenetrationMm).toBeLessThan(
      LASER_WAVELENGTH_PROFILES[1064].basePenetrationMm
    );
  });

  it('orders melanin affinity inversely with wavelength (532nm > 755nm > 1064nm)', () => {
    expect(LASER_WAVELENGTH_PROFILES[532].melaninAffinity).toBeGreaterThan(
      LASER_WAVELENGTH_PROFILES[755].melaninAffinity
    );
    expect(LASER_WAVELENGTH_PROFILES[755].melaninAffinity).toBeGreaterThan(
      LASER_WAVELENGTH_PROFILES[1064].melaninAffinity
    );
  });

  it('triggers THERMAL GUARD BLOCK when fluence exceeds Fitzpatrick IV 0.45x ceiling', () => {
    const res = computeLaserCalibration('z3-malar-cheek', 4, 755, 6.4, true);
    expect(res.interlockBlocked).toBe(true);
    expect(res.erythemaRisk).toBe('THERMAL GUARD BLOCK');
    expect(res.interlockReason).not.toBeNull();
    expect(res.fitzpatrickSafetyFactor).toBe(0.45);
  });

  it('applies exact -18°C cryogen epidermal cooling drop when Cryogen DCD is enabled', () => {
    const dry = computeLaserCalibration('z3-malar-cheek', 3, 755, 3.6, false);
    const cryo = computeLaserCalibration('z3-malar-cheek', 3, 755, 3.6, true);
    expect(dry.cryogenCoolingDropC).toBe(0);
    expect(cryo.cryogenCoolingDropC).toBe(CRYOGEN_EPIDERMAL_COOLING_DROP_C);
    expect(cryo.peakEpidermalTempC).toBeLessThan(dry.peakEpidermalTempC);
    expect(cryo.safeFluenceCeilingJcm2).toBeGreaterThan(dry.safeFluenceCeilingJcm2);
  });

  it('unlocks borderline shots when cryogen cooling is turned ON', () => {
    const dry = computeLaserCalibration('z3-malar-cheek', 3, 755, 4.4, false);
    const cryo = computeLaserCalibration('z3-malar-cheek', 3, 755, 4.4, true);
    expect(dry.interlockBlocked).toBe(true);
    expect(dry.canUnlockWithCryogenOnly).toBe(true);
    expect(cryo.interlockBlocked).toBe(false);
  });

  it('produces deeper penetration with 1064nm Nd:YAG into reticular collagen than 532nm KTP', () => {
    const ktp = computeLaserCalibration('z5-jawline-contour', 2, 532, 2.0, true);
    const yag = computeLaserCalibration('z5-jawline-contour', 2, 1064, 8.6, true);
    expect(ktp.targetStratum).toBe('papillary-dermis');
    expect(yag.targetStratum).toBe('reticular-collagen');
    expect(yag.penetrationDepthMm).toBeGreaterThan(ktp.penetrationDepthMm + 0.8);
  });

  it('guarantees SAFE unlocked calibration from computeAutoCalibratedParams across all 5 zones × 6 phototypes × 3 wavelengths', () => {
    const zones: FacialZoneId[] = FACIAL_TREATMENT_ZONES.map((z) => z.id);
    const fitzes: FitzpatrickLevel[] = [1, 2, 3, 4, 5, 6];
    const wls: LaserWavelengthNm[] = [532, 755, 1064];

    for (const z of zones) {
      for (const f of fitzes) {
        for (const w of wls) {
          const safe = computeAutoCalibratedParams(z, f, w);
          expect(safe.cryogenOn).toBe(true);
          const check = computeLaserCalibration(z, f, safe.wavelengthNm, safe.fluenceJcm2, safe.cryogenOn);
          expect(check.interlockBlocked).toBe(false);
          expect(check.erythemaRisk).toBe('SAFE');
        }
      }
    }
  });

  it('auto-migrates Fitzpatrick V-VI from high-melanin 532nm to melanin-sparing 1064nm', () => {
    const safeV = computeAutoCalibratedParams('z3-malar-cheek', 5, 532);
    const safeVI = computeAutoCalibratedParams('z1-forehead', 6, 532);
    expect(safeV.wavelengthNm).toBe(1064);
    expect(safeVI.wavelengthNm).toBe(1064);
  });

  it('raises peak epidermal temperature monotonically with Fitzpatrick phototype for identical 755nm energy', () => {
    const f1 = computeLaserCalibration('z3-malar-cheek', 1, 755, 2.5, false);
    const f3 = computeLaserCalibration('z3-malar-cheek', 3, 755, 2.5, false);
    const f6 = computeLaserCalibration('z3-malar-cheek', 6, 755, 2.5, false);
    expect(f1.peakEpidermalTempC).toBeLessThan(f3.peakEpidermalTempC);
    expect(f3.peakEpidermalTempC).toBeLessThan(f6.peakEpidermalTempC);
  });

  it('caps collagen remodeling output at <= 42% whenever Thermal Guard Interlock blocks a shot', () => {
    const blocked = computeLaserCalibration('z2-periorbital', 6, 532, 4.2, false);
    expect(blocked.interlockBlocked).toBe(true);
    expect(blocked.collagenRemodelingIndex).toBeLessThanOrEqual(42);
  });

  it('clamps out-of-range fluence and phototype values deterministically without NaN', () => {
    const low = computeLaserCalibration('z1-forehead', 0 as FitzpatrickLevel, 1064, -50, true);
    const high = computeLaserCalibration('z1-forehead', 9 as FitzpatrickLevel, 1064, 999, false);
    expect(low.fitzpatrick).toBe(1);
    expect(low.fluenceJcm2).toBe(LASER_WAVELENGTH_PROFILES[1064].minSliderFluenceJcm2);
    expect(high.fitzpatrick).toBe(6);
    expect(high.fluenceJcm2).toBe(LASER_WAVELENGTH_PROFILES[1064].maxSliderFluenceJcm2);
    expect(Number.isFinite(low.peakDermalTempC)).toBe(true);
    expect(Number.isFinite(high.peakDermalTempC)).toBe(true);
  });

  it('keeps peak dermal temperature above baseline 36.2°C for all valid laser energy inputs', () => {
    const res = computeLaserCalibration('z4-nasolabial', 2, 1064, 6.0, true);
    expect(res.peakDermalTempC).toBeGreaterThan(BASELINE_DERMAL_TEMP_C);
  });

  it('generates deterministic calibration codes reflecting zone, Fitzpatrick, wavelength, and cryogen state', () => {
    const a = computeLaserCalibration('z3-malar-cheek', 3, 755, 3.4, true);
    const b = computeLaserCalibration('z5-jawline-contour', 5, 1064, 5.0, false);
    expect(a.calibrationCode).toBe('LUM-3D-Z3-F3-755NM-CRYO');
    expect(b.calibrationCode).toBe('LUM-3D-Z5-F5-1064NM-DRY');
  });

  it('maps unique valid hex skin tints for all 6 Fitzpatrick phototypes', () => {
    const hexes = Object.values(FITZPATRICK_EPIDERMIS_HEX);
    expect(hexes).toHaveLength(6);
    expect(new Set(hexes).size).toBe(6);
    for (const hex of hexes) {
      expect(hex).toMatch(/^#[0-9A-F]{6}$/i);
    }
  });

  it('generates exactly 25 (5x5) fractional micro-columns with Gaussian center-peak depth profile', () => {
    const cal = computeLaserCalibration('z3-malar-cheek', 2, 1064, 8.6, true);
    const grid = generateFractionalPulseGrid(cal);
    expect(grid).toHaveLength(25);
    const center = grid.find((c) => c.row === 2 && c.col === 2)!;
    const corner = grid.find((c) => c.row === 0 && c.col === 0)!;
    expect(center.u).toBe(0);
    expect(center.v).toBe(0);
    expect(center.depthMm).toBeGreaterThan(corner.depthMm);
    expect(center.phaseDelayMs).toBeLessThan(corner.phaseDelayMs);
  });

  it('attenuates fractional micro-column intensity when interlock is blocked', () => {
    const safeCal = computeLaserCalibration('z3-malar-cheek', 2, 755, 3.6, true);
    const blockedCal = computeLaserCalibration('z3-malar-cheek', 5, 532, 4.2, false);
    const safeCenter = generateFractionalPulseGrid(safeCal)[12];
    const blockedCenter = generateFractionalPulseGrid(blockedCal)[12];
    expect(blockedCenter.intensity01).toBeLessThan(safeCenter.intensity01);
  });

  it('generates deterministic golden-angle cryogen mist particles with zero randomness', () => {
    const a = generateCryogenMistParticles(72);
    const b = generateCryogenMistParticles(72);
    expect(a).toHaveLength(72);
    expect(a).toEqual(b);
    for (const p of a) {
      expect(p.dirZ).toBeGreaterThan(0);
      expect(p.speed).toBeGreaterThan(0.5);
      expect(p.phaseOffset).toBeGreaterThanOrEqual(0);
      expect(p.phaseOffset).toBeLessThan(1);
    }
  });

  it('clamps cryogen mist particle count safely inside [12, 240]', () => {
    expect(generateCryogenMistParticles(2)).toHaveLength(12);
    expect(generateCryogenMistParticles(999)).toHaveLength(240);
  });

  it('provides bilingual VI/EN labels for all zones, wavelengths, strata, and block warnings', () => {
    for (const z of FACIAL_TREATMENT_ZONES) {
      expect(z.label.vi.length).toBeGreaterThan(3);
      expect(z.label.en.length).toBeGreaterThan(3);
    }
    const blocked = computeLaserCalibration('z3-malar-cheek', 5, 755, 6.8, true);
    expect(blocked.interlockReason?.vi).toContain('0.45');
    expect(blocked.interlockReason?.en).toContain('0.45');
  });

  it('enforces stricter base fluence ceiling on thin periorbital zone than thick jawline zone', () => {
    const peri = computeLaserCalibration('z2-periorbital', 2, 1064, 5.0, true);
    const jaw = computeLaserCalibration('z5-jawline-contour', 2, 1064, 5.0, true);
    expect(peri.safeFluenceCeilingJcm2).toBeLessThan(jaw.safeFluenceCeilingJcm2);
  });

  it('increases penetration depth smoothly as fluence rises for a fixed wavelength', () => {
    const low = computeLaserCalibration('z1-forehead', 2, 1064, 3.0, true);
    const mid = computeLaserCalibration('z1-forehead', 2, 1064, 8.0, true);
    const high = computeLaserCalibration('z1-forehead', 2, 1064, 12.0, true);
    expect(low.penetrationDepthMm).toBeLessThan(mid.penetrationDepthMm);
    expect(mid.penetrationDepthMm).toBeLessThan(high.penetrationDepthMm);
  });

  it('falls back cleanly to default malar cheek zone if getFacialZoneById receives an unknown ID', () => {
    const fallback = getFacialZoneById('unknown-zone' as FacialZoneId);
    expect(fallback.id).toBe('z3-malar-cheek');
  });
});
