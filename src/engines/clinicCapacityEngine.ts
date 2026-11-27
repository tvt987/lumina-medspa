import type {
  CapExPaybackPoint,
  CapacityHealthStatus,
  ClinicCapacityInput,
  ClinicCapacityRoiResult,
  LocalizedText,
} from '../types/clinical';

/**
 * Tier-1 Swiss / Ho Chi Minh City Aesthetic Clinic Unit Economics Constants (VND).
 * Mirrored deterministically in .NET 10 ClinicCapacityService.
 */
export const LASER_DEVICE_CAPEX_VND = 4_800_000_000; // PicoSure Pro / Ultherapy Prime HIFU blended unit CapEx
export const SUITE_BUILDOUT_CAPEX_VND = 750_000_000; // ISO-13485 sterile suite buildout CapEx

export const LASER_SESSION_HOURS = 1.5; // 90 min incl. topical anesthetic + sterile turnover
export const CARE_SESSION_HOURS = 1.25; // 75 min incl. intake + sterile turnover

export const AVG_LASER_TICKET_VND = 8_500_000;
export const AVG_CARE_TICKET_VND = 3_200_000;

export const LASER_CONSUMABLES_COGS_RATE = 0.28; // 72% consumable gross margin
export const CARE_CONSUMABLES_COGS_RATE = 0.22; // 78% consumable gross margin

export const BASE_CLINIC_FIXED_OVERHEAD_VND = 420_000_000;
export const PER_SUITE_STAFF_RENT_VND = 160_000_000;
export const PER_LASER_MAINTENANCE_VND = 65_000_000;
export const CLINICIAN_COMMISSION_AND_CAC_RATE = 0.18;

export const DEFAULT_OPERATING_DAYS_PER_MONTH = 26;

function clampInt(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value)) {
    return fallback;
  }
  return Math.max(min, Math.min(max, Math.round(value)));
}

export function calculateClinicCapacityRoi(
  input: ClinicCapacityInput
): ClinicCapacityRoiResult {
  const treatmentSuites = clampInt(input.treatmentSuites, 2, 8, 5);
  const laserDevices = clampInt(input.laserDevices, 1, 4, 2);
  const operatingHoursPerDay = clampInt(input.operatingHoursPerDay, 8, 12, 10);
  const utilizationRatePct = clampInt(input.utilizationRatePct, 45, 90, 72);
  const operatingDaysPerMonth = clampInt(
    input.operatingDaysPerMonth ?? DEFAULT_OPERATING_DAYS_PER_MONTH,
    20,
    30,
    DEFAULT_OPERATING_DAYS_PER_MONTH
  );

  // A clinic cannot operate more simultaneous laser units than available treatment suites
  const effectiveLaserSuites = Math.min(laserDevices, treatmentSuites);
  const idleLaserDevices = Math.max(0, laserDevices - effectiveLaserSuites);

  const monthlyAvailableSuiteHours =
    treatmentSuites * operatingHoursPerDay * operatingDaysPerMonth;
  const utilizationRatio = utilizationRatePct / 100;
  const monthlyActiveSuiteHours = Number((monthlyAvailableSuiteHours * utilizationRatio).toFixed(1));

  const laserShareOfSuites = effectiveLaserSuites / treatmentSuites;
  const monthlyLaserHours = monthlyActiveSuiteHours * laserShareOfSuites;
  const monthlyCareHours = monthlyActiveSuiteHours * (1 - laserShareOfSuites);

  const monthlyLaserSessions = Math.round(monthlyLaserHours / LASER_SESSION_HOURS);
  const monthlyClinicalCareSessions = Math.round(monthlyCareHours / CARE_SESSION_HOURS);
  const monthlyTotalSessions = monthlyLaserSessions + monthlyClinicalCareSessions;

  const monthlyLaserRevenueVnd = monthlyLaserSessions * AVG_LASER_TICKET_VND;
  const monthlyCareRevenueVnd = monthlyClinicalCareSessions * AVG_CARE_TICKET_VND;
  const monthlyRevenueVnd = monthlyLaserRevenueVnd + monthlyCareRevenueVnd;

  const monthlyConsumablesCostVnd = Math.round(
    monthlyLaserRevenueVnd * LASER_CONSUMABLES_COGS_RATE +
      monthlyCareRevenueVnd * CARE_CONSUMABLES_COGS_RATE
  );
  const monthlyGrossProfitVnd = monthlyRevenueVnd - monthlyConsumablesCostVnd;
  const consumableMarginPct =
    monthlyRevenueVnd > 0
      ? Number(((monthlyGrossProfitVnd / monthlyRevenueVnd) * 100).toFixed(1))
      : 0;

  const monthlyFixedOpExVnd =
    BASE_CLINIC_FIXED_OVERHEAD_VND +
    treatmentSuites * PER_SUITE_STAFF_RENT_VND +
    laserDevices * PER_LASER_MAINTENANCE_VND;
  const monthlyCommissionAndCacVnd = Math.round(
    monthlyRevenueVnd * CLINICIAN_COMMISSION_AND_CAC_RATE
  );
  const monthlyTotalOpExVnd = monthlyFixedOpExVnd + monthlyCommissionAndCacVnd;

  const monthlyNetOperatingProfitVnd = monthlyGrossProfitVnd - monthlyTotalOpExVnd;
  const operatingMarginPct =
    monthlyRevenueVnd > 0
      ? Number(((monthlyNetOperatingProfitVnd / monthlyRevenueVnd) * 100).toFixed(1))
      : 0;

  // Laser-attributed net contribution (direct laser gross profit minus maintenance, suite staffing, commission, and proportional clinic overhead)
  const laserGrossProfitVnd = Math.round(
    monthlyLaserRevenueVnd * (1 - LASER_CONSUMABLES_COGS_RATE)
  );
  const laserDirectOpExVnd =
    laserDevices * PER_LASER_MAINTENANCE_VND +
    effectiveLaserSuites * PER_SUITE_STAFF_RENT_VND +
    Math.round(monthlyLaserRevenueVnd * CLINICIAN_COMMISSION_AND_CAC_RATE) +
    Math.round(BASE_CLINIC_FIXED_OVERHEAD_VND * laserShareOfSuites);

  const monthlyLaserNetContributionVnd = laserGrossProfitVnd - laserDirectOpExVnd;

  const laserCapExVnd = laserDevices * LASER_DEVICE_CAPEX_VND;
  const suiteBuildoutCapExVnd = treatmentSuites * SUITE_BUILDOUT_CAPEX_VND;
  const totalCapExVnd = laserCapExVnd + suiteBuildoutCapExVnd;

  const laserCapExPaybackMonths =
    monthlyLaserNetContributionVnd > 0
      ? Number((laserCapExVnd / monthlyLaserNetContributionVnd).toFixed(1))
      : null;

  const laserCapExPaybackMonthNumber =
    laserCapExPaybackMonths !== null ? Math.ceil(laserCapExPaybackMonths) : null;

  const fullClinicPaybackMonths =
    monthlyNetOperatingProfitVnd > 0
      ? Number((totalCapExVnd / monthlyNetOperatingProfitVnd).toFixed(1))
      : null;

  // Exact analytical break-even utilization rate for overall clinic operating profit
  const contributionAt100Pct =
    ((monthlyAvailableSuiteHours * laserShareOfSuites) / LASER_SESSION_HOURS) *
      AVG_LASER_TICKET_VND *
      (1 - LASER_CONSUMABLES_COGS_RATE - CLINICIAN_COMMISSION_AND_CAC_RATE) +
    ((monthlyAvailableSuiteHours * (1 - laserShareOfSuites)) / CARE_SESSION_HOURS) *
      AVG_CARE_TICKET_VND *
      (1 - CARE_CONSUMABLES_COGS_RATE - CLINICIAN_COMMISSION_AND_CAC_RATE);

  const breakEvenUtilizationPct =
    contributionAt100Pct > 0
      ? Math.min(100, Number(((monthlyFixedOpExVnd / contributionAt100Pct) * 100).toFixed(1)))
      : 100;

  let healthStatus: CapacityHealthStatus = 'optimal';
  let bottleneckAdvisory: LocalizedText = {
    vi: 'Tỷ lệ phòng điều trị và thiết bị laser cân bằng tốt — dòng tiền hoàn vốn CapEx đạt chuẩn vận hành Thụy Sĩ.',
    en: 'Treatment suite-to-laser ratio is well balanced — CapEx amortization tracks Swiss flagship clinic benchmarks.',
  };

  if (idleLaserDevices > 0) {
    healthStatus = 'device-bottleneck';
    bottleneckAdvisory = {
      vi: `Phát hiện ${idleLaserDevices} máy laser nhàn rỗi do thiếu phòng điều trị (${treatmentSuites} phòng < ${laserDevices} máy). Hãy nâng số phòng lên tối thiểu ${laserDevices} phòng để giải phóng CapEx.`,
      en: `${idleLaserDevices} laser device(s) sit idle due to suite constraint (${treatmentSuites} suites < ${laserDevices} devices). Expand treatment suites to at least ${laserDevices} to unlock trapped CapEx.`,
    };
  } else if (monthlyLaserNetContributionVnd <= 0 || monthlyNetOperatingProfitVnd <= 0) {
    healthStatus = 'under-utilized';
    bottleneckAdvisory = {
      vi: `Công suất ${utilizationRatePct}% đang thấp hơn điểm hòa vốn (${breakEvenUtilizationPct}%). Cần tăng lấp đầy lịch hoặc kéo dài khung giờ hoạt động để đạt hoàn vốn dương.`,
      en: `Current ${utilizationRatePct}% utilization sits below clinic break-even (${breakEvenUtilizationPct}%). Lift schedule fill rate or extend operating hours to turn CapEx payback positive.`,
    };
  } else if (utilizationRatePct >= 82 && laserCapExPaybackMonths !== null && laserCapExPaybackMonths <= 14) {
    healthStatus = 'high-throughput';
    bottleneckAdvisory = {
      vi: `Hiệu suất đỉnh (${utilizationRatePct}%) rút ngắn hoàn vốn laser xuống tháng thứ ${laserCapExPaybackMonthNumber}. Nên mở thêm phòng hoặc máy bổ sung để tránh quá tải lịch VIP.`,
      en: `Peak throughput (${utilizationRatePct}%) compresses laser payback to Month ${laserCapExPaybackMonthNumber}. Plan incremental suite or laser expansion to avoid VIP slot congestion.`,
    };
  }

  // 24-month cumulative laser cash-flow payback trajectory
  const cashFlowTimeline: CapExPaybackPoint[] = [];
  for (let month = 0; month <= 24; month += 1) {
    const cumulativeLaserNetVnd = monthlyLaserNetContributionVnd * month;
    const remainingLaserCapExVnd = Math.max(0, laserCapExVnd - cumulativeLaserNetVnd);
    cashFlowTimeline.push({
      month,
      cumulativeLaserNetVnd,
      remainingLaserCapExVnd,
      isPaidBack: cumulativeLaserNetVnd >= laserCapExVnd,
    });
  }

  return {
    treatmentSuites,
    laserDevices,
    effectiveLaserSuites,
    idleLaserDevices,
    operatingHoursPerDay,
    utilizationRatePct,
    operatingDaysPerMonth,
    monthlyAvailableSuiteHours,
    monthlyActiveSuiteHours,
    monthlyLaserSessions,
    monthlyClinicalCareSessions,
    monthlyTotalSessions,
    monthlyLaserRevenueVnd,
    monthlyCareRevenueVnd,
    monthlyRevenueVnd,
    monthlyConsumablesCostVnd,
    monthlyGrossProfitVnd,
    consumableMarginPct,
    monthlyFixedOpExVnd,
    monthlyCommissionAndCacVnd,
    monthlyTotalOpExVnd,
    monthlyNetOperatingProfitVnd,
    operatingMarginPct,
    monthlyLaserNetContributionVnd,
    laserCapExVnd,
    suiteBuildoutCapExVnd,
    totalCapExVnd,
    laserCapExPaybackMonths,
    laserCapExPaybackMonthNumber,
    fullClinicPaybackMonths,
    breakEvenUtilizationPct,
    healthStatus,
    bottleneckAdvisory,
    cashFlowTimeline,
  };
}
