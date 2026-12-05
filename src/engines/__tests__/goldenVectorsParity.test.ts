import { describe, expect, it } from 'vitest';
import goldenVectors from '../../../tests/golden_vectors.json';
import {
  HISTOLOGICAL_STRATA_42MM,
  computeLaserCalibration,
  type FacialZoneId,
  type FitzpatrickLevel,
  type LaserWavelengthNm,
} from '../dermalLaser3dEngine';
import {
  ARRHENIUS_EPIDERMAL_SAFETY_LIMIT,
  CRYOGEN_MIN_PROTECTION_MARGIN_C,
  HISTOLOGY_BLOCK_DEPTH_MM,
  buildProtocolComparator,
  computeArrheniusThermalDamage,
  computeDiffusionOpticalPoint,
  computeMelaninAbsorptionMmInv,
  computeWaterAbsorptionMmInv,
  generateChromophoreSpectrum,
} from '../photobiologyPhysics';
import { requestLaserCalibration, resolveApiMode } from '../apiClient';

describe('Wave 11 Cross-Language Golden Vectors Parity (FE Vitest <-> .NET 10 xUnit)', () => {
  it('enforces diffusion optical penetration monotonicity delta(532) < delta(755) < delta(1064) across golden vectors', () => {
    for (const vec of goldenVectors.diffusionDepthVectors) {
      const fitz = vec.fitzpatrick as FitzpatrickLevel;
      const p532 = computeDiffusionOpticalPoint(532, fitz);
      const p755 = computeDiffusionOpticalPoint(755, fitz);
      const p1064 = computeDiffusionOpticalPoint(1064, fitz);

      expect(p532.diffusionPenetrationDepthMm).toBeCloseTo(vec.wavelength532.deltaMm, 3);
      expect(p755.diffusionPenetrationDepthMm).toBeCloseTo(vec.wavelength755.deltaMm, 3);
      expect(p1064.diffusionPenetrationDepthMm).toBeCloseTo(vec.wavelength1064.deltaMm, 3);

      expect(p532.compositeAbsorptionMmInv).toBeCloseTo(vec.wavelength532.muA, 3);
      expect(p755.compositeAbsorptionMmInv).toBeCloseTo(vec.wavelength755.muA, 3);
      expect(p1064.compositeAbsorptionMmInv).toBeCloseTo(vec.wavelength1064.muA, 3);

      expect(p532.diffusionPenetrationDepthMm).toBeLessThan(p755.diffusionPenetrationDepthMm);
      expect(p755.diffusionPenetrationDepthMm).toBeLessThan(p1064.diffusionPenetrationDepthMm);
    }
  });

  it('enforces diffusion monotonicity across all 6 Fitzpatrick phototypes I..VI', () => {
    const levels: FitzpatrickLevel[] = [1, 2, 3, 4, 5, 6];
    for (const fitz of levels) {
      const d532 = computeDiffusionOpticalPoint(532, fitz).diffusionPenetrationDepthMm;
      const d755 = computeDiffusionOpticalPoint(755, fitz).diffusionPenetrationDepthMm;
      const d1064 = computeDiffusionOpticalPoint(1064, fitz).diffusionPenetrationDepthMm;
      expect(d532).toBeLessThan(d755);
      expect(d755).toBeLessThan(d1064);
    }
  });

  it('matches exact Moritz-Henriques Arrhenius thermal damage Omega and 0.53 epidermal interlock threshold', () => {
    for (const vec of goldenVectors.arrheniusVectors) {
      const res = computeArrheniusThermalDamage(vec.temperatureC, vec.dwellSec);
      const relErr = Math.abs(res.omega - vec.expectedOmega) / Math.max(vec.expectedOmega, 1e-12);
      expect(relErr).toBeLessThan(1e-3);
      expect(res.exceedsSafetyLimit).toBe(vec.expectedBlocked);
      if (vec.expectedBlocked) {
        expect(res.omega).toBeGreaterThanOrEqual(ARRHENIUS_EPIDERMAL_SAFETY_LIMIT);
      } else {
        expect(res.omega).toBeLessThan(ARRHENIUS_EPIDERMAL_SAFETY_LIMIT);
      }
    }
  });

  it('verifies Cryogen DCD -18C epidermal protection margin (>= 12C) and Fitzpatrick IV-VI interlock blocks', () => {
    for (const vec of goldenVectors.calibrationInterlockVectors) {
      const cal = computeLaserCalibration(
        vec.zoneId as FacialZoneId,
        vec.fitzpatrick as FitzpatrickLevel,
        vec.wavelengthNm as LaserWavelengthNm,
        vec.fluenceJcm2,
        vec.cryogenOn,
      );

      expect(cal.peakEpidermalTempC).toBeCloseTo(vec.expectedEpidermalTempC, 1);
      expect(cal.cryogenProtectionMarginC).toBeCloseTo(vec.expectedCryogenMarginC, 1);
      expect(cal.interlockBlocked).toBe(vec.expectedInterlockBlocked);
      expect(cal.arrheniusInterlockBlocked).toBe(vec.expectedArrheniusBlocked);

      if (vec.cryogenOn) {
        expect(cal.cryogenProtectionMarginC).toBeGreaterThanOrEqual(CRYOGEN_MIN_PROTECTION_MARGIN_C);
      }
      if (vec.expectedArrheniusBlocked) {
        expect(cal.arrheniusOmegaEpi).toBeGreaterThanOrEqual(ARRHENIUS_EPIDERMAL_SAFETY_LIMIT);
      } else {
        expect(cal.arrheniusOmegaEpi).toBeLessThan(ARRHENIUS_EPIDERMAL_SAFETY_LIMIT);
      }
    }
  });

  it('produces valid 400..1200nm chromophore absorption curves with melanin decay and NIR water rise', () => {
    const spectrum = generateChromophoreSpectrum(3);
    expect(spectrum).toHaveLength(41);
    expect(spectrum[0].wavelengthNm).toBe(400);
    expect(spectrum[spectrum.length - 1].wavelengthNm).toBe(1200);
    expect(computeMelaninAbsorptionMmInv(532)).toBeGreaterThan(computeMelaninAbsorptionMmInv(755));
    expect(computeMelaninAbsorptionMmInv(755)).toBeGreaterThan(computeMelaninAbsorptionMmInv(1064));
    expect(computeWaterAbsorptionMmInv(1064)).toBeGreaterThan(computeWaterAbsorptionMmInv(755));
  });

  it('defines 5 continuous histological dermal strata spanning 0.00mm to 4.20mm', () => {
    expect(HISTOLOGICAL_STRATA_42MM).toHaveLength(5);
    expect(HISTOLOGICAL_STRATA_42MM[0].minDepthMm).toBe(0);
    expect(HISTOLOGICAL_STRATA_42MM[HISTOLOGICAL_STRATA_42MM.length - 1].maxDepthMm).toBe(
      HISTOLOGY_BLOCK_DEPTH_MM,
    );
    for (let i = 1; i < HISTOLOGICAL_STRATA_42MM.length; i += 1) {
      expect(HISTOLOGICAL_STRATA_42MM[i].minDepthMm).toBe(
        HISTOLOGICAL_STRATA_42MM[i - 1].maxDepthMm,
      );
    }
  });

  it('builds 3 side-by-side clinical protocols showing collagen growth from Week 0 to Week 12', () => {
    const w0 = buildProtocolComparator(4, 0);
    const w12 = buildProtocolComparator(4, 12);
    expect(w0).toHaveLength(3);
    expect(w12).toHaveLength(3);
    for (let i = 0; i < 3; i += 1) {
      expect(w12[i].collagenGainPct).toBeGreaterThan(w0[i].collagenGainPct);
      expect(w12[i].melaninClearancePct).toBeGreaterThan(w0[i].melaninClearancePct);
    }
  });

  it('defaults apiClient cleanly to deterministic-twin with zero failed localhost network fetches', async () => {
    expect(resolveApiMode()).toBe('deterministic-twin');
    const env = await requestLaserCalibration('z3-malar-cheek', 3, 755, 3.8, true);
    expect(env.mode).toBe('deterministic-twin');
    expect(env.calibration.interlockBlocked).toBe(false);
    expect(env.spectrum).toHaveLength(41);
  });
});
