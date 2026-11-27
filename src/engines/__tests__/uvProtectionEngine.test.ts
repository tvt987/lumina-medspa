import { describe, expect, it } from 'vitest';
import {
  FITZPATRICK_MED_JOULES_PER_M2,
  POST_LASER_PHOTOSENSITIVITY_MULTIPLIER,
  POST_PROCEDURE_GUARD_DAYS,
  UV_CLIMATE_PRESETS,
  calculatePihRisk,
  calculateUnprotectedMedMinutes,
  generateUvProtectionPlan,
} from '../uvProtectionEngine';
import type { FitzpatrickType, PaProtectionGrade, SpfRating } from '../../types/clinical';

describe('uvProtectionEngine', () => {
  it('computes strictly increasing unprotected MED safe minutes across Fitzpatrick I to VI', () => {
    const types: FitzpatrickType[] = ['I', 'II', 'III', 'IV', 'V', 'VI'];
    const mins = types.map((fitz) => calculateUnprotectedMedMinutes(fitz, 10));

    for (let i = 1; i < mins.length; i += 1) {
      expect(mins[i]).toBeGreaterThan(mins[i - 1]);
    }

    // Sanity check WHO standard at UV 10 (15 J/min/m^2)
    expect(mins[0]).toBe(Math.round(FITZPATRICK_MED_JOULES_PER_M2.I / 15));
    expect(mins[3]).toBe(30); // Fitz IV: 450 / 15 = 30 min
  });

  it('applies exact 0.45x post-laser photosensitivity multiplier and 14-day guard when postLaserActive is true', () => {
    const normal = generateUvProtectionPlan({
      fitzpatrick: 'IV',
      peakUvIndex: 10,
      spfRating: 50,
      paGrade: 'PA++++',
      postLaserActive: false,
    });

    const postLaser = generateUvProtectionPlan({
      fitzpatrick: 'IV',
      peakUvIndex: 10,
      spfRating: 50,
      paGrade: 'PA++++',
      postLaserActive: true,
      procedureMode: 'picosure-755',
    });

    expect(normal.photosensitivityMultiplier).toBe(1.0);
    expect(normal.postProcedureGuardDays).toBe(0);
    expect(postLaser.photosensitivityMultiplier).toBe(POST_LASER_PHOTOSENSITIVITY_MULTIPLIER);
    expect(postLaser.postProcedureGuardDays).toBe(POST_PROCEDURE_GUARD_DAYS);

    expect(normal.effectiveSafeMedMinutes).toBe(30);
    expect(postLaser.effectiveSafeMedMinutes).toBe(Math.round(30 * 0.45));
    expect(postLaser.effectiveSafeMedMinutes).toBeLessThan(normal.effectiveSafeMedMinutes);
    expect(postLaser.reapplicationIntervalMinutes).toBeLessThan(normal.reapplicationIntervalMinutes);
  });

  it('escalates melanin PIH risk score when toggling post-laser mode and reduces risk with higher SPF/PA', () => {
    const normal = calculatePihRisk('IV', 11, 50, 'PA++++', false);
    const postLaser = calculatePihRisk('IV', 11, 50, 'PA++++', true);
    const weakFilterPostLaser = calculatePihRisk('IV', 11, 15, 'PA++', true);

    expect(postLaser.score).toBeGreaterThan(normal.score);
    expect(weakFilterPostLaser.score).toBeGreaterThan(postLaser.score);
    expect(weakFilterPostLaser.grade).toBe('critical');
  });

  it('maintains monotonic protected exposure cap across SPF 15 < SPF 30 < SPF 50+', () => {
    const spfs: SpfRating[] = [15, 30, 50];
    const caps = spfs.map(
      (spfRating) =>
        generateUvProtectionPlan({
          fitzpatrick: 'III',
          peakUvIndex: 10,
          spfRating,
          paGrade: 'PA+++',
          postLaserActive: true,
        }).protectedExposureCapMinutes
    );

    expect(caps[1]).toBeGreaterThan(caps[0]);
    expect(caps[2]).toBeGreaterThan(caps[1]);
  });

  it('reflects higher UVA protection percentage across PA++ < PA+++ < PA++++', () => {
    const grades: PaProtectionGrade[] = ['PA++', 'PA+++', 'PA++++'];
    const pcts = grades.map(
      (paGrade) =>
        generateUvProtectionPlan({
          fitzpatrick: 'IV',
          peakUvIndex: 9,
          spfRating: 50,
          paGrade,
          postLaserActive: false,
        }).uvaProtectionPct
    );

    expect(pcts).toEqual([75, 88, 94]);
  });

  it('generates a complete 13-point diurnal UV curve from 06:00 to 18:00 peaking at solar noon', () => {
    const plan = generateUvProtectionPlan({
      fitzpatrick: 'IV',
      peakUvIndex: 11,
      spfRating: 50,
      paGrade: 'PA++++',
      postLaserActive: false,
    });

    expect(plan.diurnalCurve).toHaveLength(13);
    expect(plan.diurnalCurve[0].timeLabel).toBe('06:00');
    expect(plan.diurnalCurve[12].timeLabel).toBe('18:00');

    const noon = plan.diurnalCurve.find((pt) => pt.hour === 12);
    expect(noon).toBeDefined();
    expect(noon!.uvIndex).toBeGreaterThanOrEqual(10.5);
    expect(noon!.uvIndex).toBeGreaterThan(plan.diurnalCurve[0].uvIndex);
    expect(noon!.uvIndex).toBeGreaterThan(plan.diurnalCurve[12].uvIndex);
  });

  it('produces strictly ordered reapplication timestamps within active daylight hours', () => {
    const plan = generateUvProtectionPlan({
      fitzpatrick: 'IV',
      peakUvIndex: 11,
      spfRating: 50,
      paGrade: 'PA++++',
      postLaserActive: true,
    });

    expect(plan.reapplicationSlots.length).toBeGreaterThanOrEqual(5);
    expect(plan.reapplicationSlots[0].timeLabel).toBe('07:30');

    for (let i = 1; i < plan.reapplicationSlots.length; i += 1) {
      expect(plan.reapplicationSlots[i].hourDecimal).toBeGreaterThan(
        plan.reapplicationSlots[i - 1].hourDecimal
      );
    }
  });

  it('triggers critical upgrade alert when post-laser patient uses SPF < 50 or PA < PA++++', () => {
    const plan = generateUvProtectionPlan({
      fitzpatrick: 'IV',
      peakUvIndex: 11,
      spfRating: 30,
      paGrade: 'PA+++',
      postLaserActive: true,
    });

    const codes = plan.alerts.map((a) => a.code);
    expect(codes).toContain('POST_LASER_045X_SENSITIVITY_ACTIVE');
    expect(codes).toContain('POST_LASER_SPF50_PA4_REQUIRED');
    expect(codes).toContain('EXTREME_TROPICAL_UV_PEAK');
  });

  it('does not trigger SPF upgrade warning when post-laser patient uses SPF 50+ PA++++', () => {
    const plan = generateUvProtectionPlan({
      fitzpatrick: 'II',
      peakUvIndex: 6,
      spfRating: 50,
      paGrade: 'PA++++',
      postLaserActive: true,
    });

    const codes = plan.alerts.map((a) => a.code);
    expect(codes).toContain('POST_LASER_045X_SENSITIVITY_ACTIVE');
    expect(codes).not.toContain('POST_LASER_SPF50_PA4_REQUIRED');
  });

  it('switches Swiss skincare regimen to acid-free mineral recovery during post-laser mode', () => {
    const standard = generateUvProtectionPlan({
      fitzpatrick: 'III',
      peakUvIndex: 8,
      spfRating: 50,
      paGrade: 'PA++++',
      postLaserActive: false,
    });

    const postLaser = generateUvProtectionPlan({
      fitzpatrick: 'IV',
      peakUvIndex: 11,
      spfRating: 50,
      paGrade: 'PA++++',
      postLaserActive: true,
    });

    expect(standard.skincareProtocol).toHaveLength(4);
    expect(postLaser.skincareProtocol).toHaveLength(4);
    expect(postLaser.skincareProtocol[0].actives.en).toContain('Panthenol');
    expect(postLaser.skincareProtocol[1].actives.en).toContain('Iron Oxides');
    expect(postLaser.skincareProtocol[3].guidance.en).toContain('14 days');
  });

  it('clamps out-of-range UV indices cleanly and exposes valid climate presets', () => {
    const low = generateUvProtectionPlan({
      fitzpatrick: 'I',
      peakUvIndex: -5,
      spfRating: 50,
      paGrade: 'PA++++',
      postLaserActive: false,
    });
    const high = generateUvProtectionPlan({
      fitzpatrick: 'VI',
      peakUvIndex: 99,
      spfRating: 50,
      paGrade: 'PA++++',
      postLaserActive: false,
    });

    expect(low.peakUvIndex).toBe(1);
    expect(high.peakUvIndex).toBe(12);
    expect(UV_CLIMATE_PRESETS).toHaveLength(4);
    expect(UV_CLIMATE_PRESETS.every((p) => p.uvIndex >= 1 && p.uvIndex <= 12)).toBe(true);
  });

  it('returns deterministic protocol code reflecting phototype, UV index, SPF, and laser mode', () => {
    const plan = generateUvProtectionPlan({
      fitzpatrick: 'V',
      peakUvIndex: 12,
      spfRating: 50,
      paGrade: 'PA++++',
      postLaserActive: true,
    });

    expect(plan.protocolCode).toBe('LUM-UV-F5-UV12-SPF50-POSTLASER');
  });
});
