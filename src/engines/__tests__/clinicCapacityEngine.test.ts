import { describe, expect, it } from 'vitest';
import {
  LASER_DEVICE_CAPEX_VND,
  SUITE_BUILDOUT_CAPEX_VND,
  calculateClinicCapacityRoi,
} from '../clinicCapacityEngine';

describe('clinicCapacityEngine', () => {
  it('computes accurate flagship 5-suite / 2-laser baseline economics and positive laser CapEx payback', () => {
    const res = calculateClinicCapacityRoi({
      treatmentSuites: 5,
      laserDevices: 2,
      operatingHoursPerDay: 10,
      utilizationRatePct: 72,
    });

    expect(res.treatmentSuites).toBe(5);
    expect(res.laserDevices).toBe(2);
    expect(res.effectiveLaserSuites).toBe(2);
    expect(res.idleLaserDevices).toBe(0);
    expect(res.monthlyAvailableSuiteHours).toBe(1300);
    expect(res.monthlyLaserSessions).toBeGreaterThan(200);
    expect(res.monthlyTotalSessions).toBe(
      res.monthlyLaserSessions + res.monthlyClinicalCareSessions
    );
    expect(res.monthlyRevenueVnd).toBe(res.monthlyLaserRevenueVnd + res.monthlyCareRevenueVnd);
    expect(res.monthlyGrossProfitVnd).toBe(res.monthlyRevenueVnd - res.monthlyConsumablesCostVnd);
    expect(res.consumableMarginPct).toBeGreaterThan(70);
    expect(res.consumableMarginPct).toBeLessThan(80);
    expect(res.laserCapExVnd).toBe(2 * LASER_DEVICE_CAPEX_VND);
    expect(res.suiteBuildoutCapExVnd).toBe(5 * SUITE_BUILDOUT_CAPEX_VND);
    expect(res.laserCapExPaybackMonths).not.toBeNull();
    expect(res.laserCapExPaybackMonthNumber).toBeGreaterThanOrEqual(12);
    expect(res.laserCapExPaybackMonthNumber).toBeLessThanOrEqual(24);
    expect(res.healthStatus).toBe('optimal');
  });

  it('monotonically increases revenue and reduces laser CapEx payback months as utilization increases', () => {
    const util55 = calculateClinicCapacityRoi({
      treatmentSuites: 5,
      laserDevices: 2,
      operatingHoursPerDay: 10,
      utilizationRatePct: 55,
    });
    const util75 = calculateClinicCapacityRoi({
      treatmentSuites: 5,
      laserDevices: 2,
      operatingHoursPerDay: 10,
      utilizationRatePct: 75,
    });
    const util88 = calculateClinicCapacityRoi({
      treatmentSuites: 5,
      laserDevices: 2,
      operatingHoursPerDay: 10,
      utilizationRatePct: 88,
    });

    expect(util75.monthlyRevenueVnd).toBeGreaterThan(util55.monthlyRevenueVnd);
    expect(util88.monthlyRevenueVnd).toBeGreaterThan(util75.monthlyRevenueVnd);
    expect(util75.laserCapExPaybackMonths!).toBeLessThan(util55.laserCapExPaybackMonths!);
    expect(util88.laserCapExPaybackMonths!).toBeLessThan(util75.laserCapExPaybackMonths!);
    expect(util88.healthStatus).toBe('high-throughput');
  });

  it('monotonically increases monthly clinic revenue as treatment suites scale from 2 to 8', () => {
    const revenues: number[] = [];
    for (let suites = 2; suites <= 8; suites += 1) {
      const res = calculateClinicCapacityRoi({
        treatmentSuites: suites,
        laserDevices: 2,
        operatingHoursPerDay: 10,
        utilizationRatePct: 75,
      });
      revenues.push(res.monthlyRevenueVnd);
    }

    for (let i = 1; i < revenues.length; i += 1) {
      expect(revenues[i]).toBeGreaterThan(revenues[i - 1]);
    }
  });

  it('monotonically increases throughput and accelerates payback across 8h to 12h operating schedules', () => {
    const h8 = calculateClinicCapacityRoi({
      treatmentSuites: 6,
      laserDevices: 2,
      operatingHoursPerDay: 8,
      utilizationRatePct: 75,
    });
    const h12 = calculateClinicCapacityRoi({
      treatmentSuites: 6,
      laserDevices: 2,
      operatingHoursPerDay: 12,
      utilizationRatePct: 75,
    });

    expect(h12.monthlyTotalSessions).toBeGreaterThan(h8.monthlyTotalSessions);
    expect(h12.monthlyRevenueVnd).toBeGreaterThan(h8.monthlyRevenueVnd);
    expect(h12.laserCapExPaybackMonths!).toBeLessThan(h8.laserCapExPaybackMonths!);
  });

  it('detects idle laser device bottleneck when laserDevices exceed treatmentSuites', () => {
    const res = calculateClinicCapacityRoi({
      treatmentSuites: 2,
      laserDevices: 4,
      operatingHoursPerDay: 10,
      utilizationRatePct: 80,
    });

    expect(res.effectiveLaserSuites).toBe(2);
    expect(res.idleLaserDevices).toBe(2);
    expect(res.healthStatus).toBe('device-bottleneck');
    expect(res.bottleneckAdvisory.en).toContain('idle');
    expect(res.laserCapExVnd).toBe(4 * LASER_DEVICE_CAPEX_VND);
  });

  it('handles low-utilization sub-breakeven clinics cleanly with null payback and under-utilized status', () => {
    const res = calculateClinicCapacityRoi({
      treatmentSuites: 2,
      laserDevices: 2,
      operatingHoursPerDay: 8,
      utilizationRatePct: 45,
    });

    expect(res.monthlyLaserNetContributionVnd).toBeLessThanOrEqual(0);
    expect(res.laserCapExPaybackMonths).toBeNull();
    expect(res.laserCapExPaybackMonthNumber).toBeNull();
    expect(res.healthStatus).toBe('under-utilized');
    expect(res.breakEvenUtilizationPct).toBeGreaterThan(45);
  });

  it('clamps out-of-range numeric inputs safely into supported clinical operator bounds', () => {
    const low = calculateClinicCapacityRoi({
      treatmentSuites: 0,
      laserDevices: -2,
      operatingHoursPerDay: 2,
      utilizationRatePct: 10,
      operatingDaysPerMonth: 5,
    });
    const high = calculateClinicCapacityRoi({
      treatmentSuites: 25,
      laserDevices: 9,
      operatingHoursPerDay: 24,
      utilizationRatePct: 150,
      operatingDaysPerMonth: 40,
    });

    expect(low.treatmentSuites).toBe(2);
    expect(low.laserDevices).toBe(1);
    expect(low.operatingHoursPerDay).toBe(8);
    expect(low.utilizationRatePct).toBe(45);
    expect(low.operatingDaysPerMonth).toBe(20);

    expect(high.treatmentSuites).toBe(8);
    expect(high.laserDevices).toBe(4);
    expect(high.operatingHoursPerDay).toBe(12);
    expect(high.utilizationRatePct).toBe(90);
    expect(high.operatingDaysPerMonth).toBe(30);
  });

  it('emits an exact 25-point cash flow timeline (Months 0..24) tracking payback threshold accurately', () => {
    const res = calculateClinicCapacityRoi({
      treatmentSuites: 6,
      laserDevices: 2,
      operatingHoursPerDay: 11,
      utilizationRatePct: 80,
    });

    expect(res.cashFlowTimeline).toHaveLength(25);
    expect(res.cashFlowTimeline[0].month).toBe(0);
    expect(res.cashFlowTimeline[0].cumulativeLaserNetVnd).toBe(0);
    expect(res.cashFlowTimeline[0].remainingLaserCapExVnd).toBe(res.laserCapExVnd);
    expect(res.cashFlowTimeline[0].isPaidBack).toBe(false);

    const paybackMonth = res.laserCapExPaybackMonthNumber!;
    expect(paybackMonth).toBeLessThanOrEqual(24);
    expect(res.cashFlowTimeline[paybackMonth].isPaidBack).toBe(true);
    expect(res.cashFlowTimeline[paybackMonth - 1].isPaidBack).toBe(false);
  });

  it('keeps total CapEx equal to laser CapEx plus sterile suite buildout CapEx across combinations', () => {
    const res = calculateClinicCapacityRoi({
      treatmentSuites: 7,
      laserDevices: 3,
      operatingHoursPerDay: 10,
      utilizationRatePct: 70,
    });

    expect(res.totalCapExVnd).toBe(res.laserCapExVnd + res.suiteBuildoutCapExVnd);
    expect(res.monthlyTotalOpExVnd).toBe(res.monthlyFixedOpExVnd + res.monthlyCommissionAndCacVnd);
    expect(res.monthlyNetOperatingProfitVnd).toBe(
      res.monthlyGrossProfitVnd - res.monthlyTotalOpExVnd
    );
  });

  it('shows adding more laser devices increases revenue share of laser treatments while raising CapEx', () => {
    const oneLaser = calculateClinicCapacityRoi({
      treatmentSuites: 6,
      laserDevices: 1,
      operatingHoursPerDay: 10,
      utilizationRatePct: 75,
    });
    const threeLasers = calculateClinicCapacityRoi({
      treatmentSuites: 6,
      laserDevices: 3,
      operatingHoursPerDay: 10,
      utilizationRatePct: 75,
    });

    expect(threeLasers.monthlyLaserRevenueVnd).toBeGreaterThan(oneLaser.monthlyLaserRevenueVnd);
    expect(threeLasers.monthlyRevenueVnd).toBeGreaterThan(oneLaser.monthlyRevenueVnd);
    expect(threeLasers.laserCapExVnd).toBe(3 * oneLaser.laserCapExVnd);
  });
});
