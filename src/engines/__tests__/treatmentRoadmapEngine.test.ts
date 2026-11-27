import { describe, expect, it } from 'vitest';
import {
  FULL_BUNDLE_DISCOUNT_RATE,
  buildRoadmapPaymentComparisons,
  generateClinicalRoadmap,
  getRequiredRecoveryGapDays,
  isElevatedPihFitzpatrick,
  isHighMelaninFitzpatrick,
  resolveInstallmentMonthsFromPaymentOption,
  validateRoadmapIntervalSafety,
} from '../treatmentRoadmapEngine';
import type {
  FitzpatrickType,
  IntensityTolerance,
  RoadmapSession,
  SkinConcern,
} from '../../types/clinical';

const ALL_CONCERNS: SkinConcern[] = [
  'melasma-pigmentation',
  'acne-scars',
  'collagen-hifu',
  'glass-skin-barrier',
];

const ALL_FITZPATRICK: FitzpatrickType[] = ['I', 'II', 'III', 'IV', 'V', 'VI'];
const ALL_INTENSITIES: IntensityTolerance[] = ['gentle', 'clinical', 'intensive'];

function makeSyntheticSession(
  overrides: Partial<RoadmapSession> & Pick<RoadmapSession, 'sessionIndex' | 'dayOffset' | 'deviceClass'>
): RoadmapSession {
  return {
    week: Math.floor(overrides.dayOffset / 7) + 1,
    treatmentId: 'picosure-pro',
    treatmentCode: 'DER-01',
    treatmentName: { vi: 'Test', en: 'Test' },
    modalityLabel: { vi: 'Test', en: 'Test' },
    durationMinutes: 45,
    downtimeDays: 1,
    minRecoveryAfterDays: 21,
    actualGapFromPreviousDays: 0,
    unitPriceVnd: 18_500_000,
    safetyAdjusted: false,
    energyProtocolNote: { vi: 'Note', en: 'Note' },
    ...overrides,
  };
}

describe('treatmentRoadmapEngine — Fitzpatrick safety, recovery intervals & payment comparator', () => {
  it('generates 100% safety-compliant 12-week roadmaps across all 72 concern × Fitzpatrick × intensity permutations', () => {
    let checked = 0;
    for (const concern of ALL_CONCERNS) {
      for (const fitzpatrick of ALL_FITZPATRICK) {
        for (const intensity of ALL_INTENSITIES) {
          const plan = generateClinicalRoadmap({ concern, fitzpatrick, intensity });
          const audit = validateRoadmapIntervalSafety(plan.sessions, fitzpatrick);
          expect(
            audit.safe,
            `Failed safety audit for ${concern}/${fitzpatrick}/${intensity}: ${audit.violations.join(', ')}`
          ).toBe(true);
          expect(plan.durationWeeks).toBe(12);
          expect(plan.totalSessions).toBeGreaterThanOrEqual(3);
          expect(plan.sessions[plan.sessions.length - 1].dayOffset).toBeLessThanOrEqual(84);
          checked++;
        }
      }
    }
    expect(checked).toBe(72);
  });

  it('classifies Fitzpatrick IV–VI as elevated PIH risk and V–VI as high melanin', () => {
    expect(isElevatedPihFitzpatrick('I')).toBe(false);
    expect(isElevatedPihFitzpatrick('III')).toBe(false);
    expect(isElevatedPihFitzpatrick('IV')).toBe(true);
    expect(isElevatedPihFitzpatrick('V')).toBe(true);
    expect(isHighMelaninFitzpatrick('IV')).toBe(false);
    expect(isHighMelaninFitzpatrick('V')).toBe(true);
    expect(isHighMelaninFitzpatrick('VI')).toBe(true);
  });

  it('blocks high-fluence 755nm picosecond laser across all concerns for Fitzpatrick V and VI', () => {
    for (const fitz of ['V', 'VI'] as const) {
      for (const concern of ALL_CONCERNS) {
        for (const intensity of ALL_INTENSITIES) {
          const plan = generateClinicalRoadmap({ concern, fitzpatrick: fitz, intensity });
          const has755Laser = plan.sessions.some((s) => s.deviceClass === 'picosecond-755');
          expect(has755Laser).toBe(false);
          expect(plan.warnings.some((w) => w.code === 'FITZPATRICK_MELANIN_SAFETY_SWAP')).toBe(true);
        }
      }
    }
  });

  it('downshifts intensive melasma & acne-scar dosing to clinical for Fitzpatrick V–VI with explicit warning', () => {
    const melasmaV = generateClinicalRoadmap({
      concern: 'melasma-pigmentation',
      fitzpatrick: 'V',
      intensity: 'intensive',
    });
    expect(melasmaV.requestedIntensity).toBe('intensive');
    expect(melasmaV.effectiveIntensity).toBe('clinical');
    expect(melasmaV.warnings.some((w) => w.code === 'INTENSITY_DOWNSHIFT_FITZ_V_VI')).toBe(true);

    const scarsVI = generateClinicalRoadmap({
      concern: 'acne-scars',
      fitzpatrick: 'VI',
      intensity: 'intensive',
    });
    expect(scarsVI.effectiveIntensity).toBe('clinical');
    expect(scarsVI.warnings.some((w) => w.code === 'INTENSITY_DOWNSHIFT_FITZ_V_VI')).toBe(true);
  });

  it('preserves intensive tolerance for Fitzpatrick II melasma and includes 755nm PicoSure Pro', () => {
    const plan = generateClinicalRoadmap({
      concern: 'melasma-pigmentation',
      fitzpatrick: 'II',
      intensity: 'intensive',
    });
    expect(plan.effectiveIntensity).toBe('intensive');
    expect(plan.sessions.some((s) => s.deviceClass === 'picosecond-755')).toBe(true);
    expect(plan.warnings.some((w) => w.code === 'INTENSITY_DOWNSHIFT_FITZ_V_VI')).toBe(false);
  });

  it('adds +7 mandatory recovery buffer days for Fitzpatrick IV compared to Fitzpatrick II', () => {
    const gapFitz2 = getRequiredRecoveryGapDays('picosecond-755', 'picosecond-755', 'II');
    const gapFitz4 = getRequiredRecoveryGapDays('picosecond-755', 'picosecond-755', 'IV');
    expect(gapFitz2).toBe(21);
    expect(gapFitz4).toBe(28);

    const planFitz4 = generateClinicalRoadmap({
      concern: 'melasma-pigmentation',
      fitzpatrick: 'IV',
      intensity: 'clinical',
    });
    expect(planFitz4.warnings.some((w) => w.code === 'FITZPATRICK_PIH_GUARD')).toBe(true);
    expect(planFitz4.sessions.some((s) => s.safetyAdjusted)).toBe(true);
  });

  it('enforces laser-over-peel cooldown gaps scaling with Fitzpatrick phototype', () => {
    expect(getRequiredRecoveryGapDays('picosecond-755', 'clinical-peel', 'I')).toBe(14);
    expect(getRequiredRecoveryGapDays('clinical-peel', 'picosecond-755', 'III')).toBe(14);
    expect(getRequiredRecoveryGapDays('picosecond-755', 'clinical-peel', 'IV')).toBe(21);
    expect(getRequiredRecoveryGapDays('clinical-peel', 'picosecond-755', 'V')).toBe(21);
  });

  it('detects LASER_OVER_PEEL_CONFLICT when chemical peel is scheduled too close to 755nm laser', () => {
    const unsafeSessions: RoadmapSession[] = [
      makeSyntheticSession({ sessionIndex: 1, dayOffset: 0, deviceClass: 'picosecond-755' }),
      makeSyntheticSession({ sessionIndex: 2, dayOffset: 10, deviceClass: 'clinical-peel' }),
    ];
    const audit = validateRoadmapIntervalSafety(unsafeSessions, 'II');
    expect(audit.safe).toBe(false);
    expect(audit.violations.some((v) => v.startsWith('LASER_OVER_PEEL_CONFLICT'))).toBe(true);
  });

  it('detects LASER_OVER_PEEL_CONFLICT at 16-day gap for Fitzpatrick IV (requires >= 21d) while passing for Fitzpatrick II', () => {
    const sessions: RoadmapSession[] = [
      makeSyntheticSession({ sessionIndex: 1, dayOffset: 0, deviceClass: 'clinical-peel' }),
      makeSyntheticSession({ sessionIndex: 2, dayOffset: 16, deviceClass: 'picosecond-755' }),
    ];
    expect(validateRoadmapIntervalSafety(sessions, 'II').safe).toBe(true);
    const auditIv = validateRoadmapIntervalSafety(sessions, 'IV');
    expect(auditIv.safe).toBe(false);
    expect(auditIv.violations.some((v) => v.startsWith('LASER_OVER_PEEL_CONFLICT'))).toBe(true);
  });

  it('detects INSUFFICIENT_RECOVERY_GAP when consecutive 755nm sessions are under 21 days apart', () => {
    const sessions: RoadmapSession[] = [
      makeSyntheticSession({ sessionIndex: 1, dayOffset: 0, deviceClass: 'picosecond-755' }),
      makeSyntheticSession({ sessionIndex: 2, dayOffset: 14, deviceClass: 'picosecond-755' }),
    ];
    const audit = validateRoadmapIntervalSafety(sessions, 'III');
    expect(audit.safe).toBe(false);
    expect(audit.violations.some((v) => v.startsWith('INSUFFICIENT_RECOVERY_GAP'))).toBe(true);
  });

  it('rejects any manually injected 755nm laser session for Fitzpatrick V or VI during safety audit', () => {
    const sessions: RoadmapSession[] = [
      makeSyntheticSession({ sessionIndex: 1, dayOffset: 0, deviceClass: 'picosecond-755' }),
    ];
    const auditV = validateRoadmapIntervalSafety(sessions, 'V');
    const auditVI = validateRoadmapIntervalSafety(sessions, 'VI');
    expect(auditV.safe).toBe(false);
    expect(auditV.violations[0]).toContain('FITZPATRICK_V_VI_755NM_CONTRAINDICATED');
    expect(auditVI.safe).toBe(false);
  });

  it('rejects sessions exceeding the 12-week (84-day) horizon and empty protocols', () => {
    const emptyAudit = validateRoadmapIntervalSafety([], 'III');
    expect(emptyAudit.safe).toBe(false);
    expect(emptyAudit.violations).toContain('EMPTY_PROTOCOL');

    const overflowSessions: RoadmapSession[] = [
      makeSyntheticSession({ sessionIndex: 1, dayOffset: 91, week: 14, deviceClass: 'vortex-hydro-led' }),
    ];
    const overflowAudit = validateRoadmapIntervalSafety(overflowSessions, 'III');
    expect(overflowAudit.safe).toBe(false);
    expect(overflowAudit.violations[0]).toContain('OUT_OF_12_WEEK_HORIZON');
  });

  it('always emits LASER_OVER_PEEL_BLOCKED patient guidance warning', () => {
    const plan = generateClinicalRoadmap({
      concern: 'glass-skin-barrier',
      fitzpatrick: 'III',
      intensity: 'gentle',
    });
    expect(plan.warnings.some((w) => w.code === 'LASER_OVER_PEEL_BLOCKED')).toBe(true);
  });

  it('computes exact -12% full-package bundle discount and savings vs pay-per-session', () => {
    const subtotal = 100_000_000;
    const plans = buildRoadmapPaymentComparisons(subtotal, 4);
    const fullBundle = plans.find((p) => p.id === 'full-bundle-12')!;
    const payPerSession = plans.find((p) => p.id === 'pay-per-session')!;

    expect(fullBundle.discountRate).toBe(FULL_BUNDLE_DISCOUNT_RATE);
    expect(fullBundle.totalPayableVnd).toBe(88_000_000);
    expect(fullBundle.upfrontVnd).toBe(88_000_000);
    expect(fullBundle.savingsVsPayPerSessionVnd).toBe(12_000_000);
    expect(payPerSession.totalPayableVnd).toBe(subtotal);
    expect(payPerSession.savingsVsPayPerSessionVnd).toBe(0);
  });

  it('reconciles 3, 6, and 12-month 0% bank installments to the exact Vietnamese Dong', () => {
    const oddSubtotals = [69_500_000, 100_000_007, 33_333_335, 139_000_000];
    for (const subtotal of oddSubtotals) {
      const plans = buildRoadmapPaymentComparisons(subtotal, 4);
      for (const optionId of ['installment-3', 'installment-6', 'installment-12'] as const) {
        const option = plans.find((p) => p.id === optionId)!;
        expect(option.apr).toBe(0);
        const reconstructedTotal =
          option.upfrontVnd + option.monthlyVnd * (option.months - 1) + option.finalMonthVnd;
        expect(reconstructedTotal).toBe(subtotal);
        expect(option.totalPayableVnd).toBe(subtotal);
        expect(option.finalMonthVnd).toBeGreaterThanOrEqual(option.monthlyVnd);
      }
    }
  });

  it('reconciles pay-per-session exact subtotal across odd session counts', () => {
    const plans = buildRoadmapPaymentComparisons(50_000_001, 3);
    const pps = plans.find((p) => p.id === 'pay-per-session')!;
    expect(pps.monthlyVnd * 2 + pps.finalMonthVnd).toBe(50_000_001);
    expect(pps.upfrontVnd).toBe(0);
  });

  it('handles zero or negative subtotal gracefully in payment comparator', () => {
    const plans = buildRoadmapPaymentComparisons(-5000, 4);
    for (const option of plans) {
      expect(option.totalPayableVnd).toBe(0);
      expect(option.upfrontVnd).toBe(0);
      expect(option.monthlyVnd).toBe(0);
      expect(option.finalMonthVnd).toBe(0);
    }
  });

  it('maps payment comparator option IDs to valid 3 / 6 / 12 installment months', () => {
    expect(resolveInstallmentMonthsFromPaymentOption('installment-3')).toBe(3);
    expect(resolveInstallmentMonthsFromPaymentOption('installment-6')).toBe(6);
    expect(resolveInstallmentMonthsFromPaymentOption('installment-12')).toBe(12);
    expect(resolveInstallmentMonthsFromPaymentOption('full-bundle-12')).toBe(6);
    expect(resolveInstallmentMonthsFromPaymentOption('pay-per-session')).toBe(6);
  });

  it('generates a 13-point Week 0..12 recovery curve with net clinical improvement by Week 12', () => {
    for (const concern of ALL_CONCERNS) {
      const plan = generateClinicalRoadmap({
        concern,
        fitzpatrick: 'III',
        intensity: 'clinical',
      });
      expect(plan.recoveryCurve).toHaveLength(13);
      expect(plan.recoveryCurve[0].week).toBe(0);
      expect(plan.recoveryCurve[12].week).toBe(12);

      const start = plan.recoveryCurve[0];
      const end = plan.recoveryCurve[12];
      expect(end.clarityIndex).toBeGreaterThan(start.clarityIndex);
      expect(end.collagenDensityIndex).toBeGreaterThan(start.collagenDensityIndex);
      expect(end.barrierIntegrityIndex).toBeGreaterThan(start.barrierIntegrityIndex);

      for (const pt of plan.recoveryCurve) {
        expect(pt.clarityIndex).toBeGreaterThanOrEqual(0);
        expect(pt.clarityIndex).toBeLessThanOrEqual(100);
        expect(pt.collagenDensityIndex).toBeGreaterThanOrEqual(0);
        expect(pt.collagenDensityIndex).toBeLessThanOrEqual(100);
        expect(pt.barrierIntegrityIndex).toBeGreaterThanOrEqual(0);
        expect(pt.barrierIntegrityIndex).toBeLessThanOrEqual(100);
      }
    }
  });

  it('aligns recovery curve session markers accurately with scheduled session weeks', () => {
    const plan = generateClinicalRoadmap({
      concern: 'collagen-hifu',
      fitzpatrick: 'III',
      intensity: 'clinical',
    });
    const markedWeeks = plan.recoveryCurve.filter((pt) => pt.hasSession).map((pt) => pt.week);
    const sessionWeeks = Array.from(new Set(plan.sessions.map((s) => s.week))).sort((a, b) => a - b);
    expect(markedWeeks).toEqual(sessionWeeks);
  });

  it('assigns Dr. Julian Le to Collagen HIFU and Dr. Claire Tran to dermatology concerns', () => {
    const hifu = generateClinicalRoadmap({
      concern: 'collagen-hifu',
      fitzpatrick: 'III',
      intensity: 'clinical',
    });
    const melasma = generateClinicalRoadmap({
      concern: 'melasma-pigmentation',
      fitzpatrick: 'III',
      intensity: 'clinical',
    });
    expect(hifu.leadDoctorId).toBe('dr-julian-le');
    expect(melasma.leadDoctorId).toBe('dr-claire-tran');
  });

  it('produces deterministic protocol codes and consistent standard subtotal summing session unit prices', () => {
    const planA = generateClinicalRoadmap({
      concern: 'acne-scars',
      fitzpatrick: 'IV',
      intensity: 'clinical',
    });
    const planB = generateClinicalRoadmap({
      concern: 'acne-scars',
      fitzpatrick: 'IV',
      intensity: 'clinical',
    });
    expect(planA.protocolCode).toBe('LUM-12W-SCR-F4-CLN');
    expect(planA).toEqual(planB);
    const sumOfSessions = planA.sessions.reduce((acc, s) => acc + s.unitPriceVnd, 0);
    expect(planA.standardSubtotalVnd).toBe(sumOfSessions);
  });

  it('produces unique recommendedTreatmentIds with session counts clamped between 1 and 3 for booking integration', () => {
    const plan = generateClinicalRoadmap({
      concern: 'glass-skin-barrier',
      fitzpatrick: 'II',
      intensity: 'gentle',
    });
    expect(plan.recommendedTreatmentIds).toEqual(['hydrafacial-md']);
    expect(plan.recommendedSessionMap['hydrafacial-md']).toBe(3);

    const intensiveHifu = generateClinicalRoadmap({
      concern: 'collagen-hifu',
      fitzpatrick: 'II',
      intensity: 'intensive',
    });
    expect(intensiveHifu.recommendedTreatmentIds.length).toBeGreaterThanOrEqual(3);
    for (const id of intensiveHifu.recommendedTreatmentIds) {
      expect(intensiveHifu.recommendedSessionMap[id]).toBeGreaterThanOrEqual(1);
      expect(intensiveHifu.recommendedSessionMap[id]).toBeLessThanOrEqual(3);
    }
  });

  it('increases total downtime for intensive energy regimens compared to gentle zero-downtime glass-skin regimens', () => {
    const gentleGlass = generateClinicalRoadmap({
      concern: 'glass-skin-barrier',
      fitzpatrick: 'III',
      intensity: 'gentle',
    });
    const intensiveScars = generateClinicalRoadmap({
      concern: 'acne-scars',
      fitzpatrick: 'III',
      intensity: 'intensive',
    });
    expect(gentleGlass.totalDowntimeDays).toBe(0);
    expect(intensiveScars.totalDowntimeDays).toBeGreaterThan(0);
  });
});
