using Lumina.Domain.Models;

namespace Lumina.Domain.Services;

public sealed class ClinicCapacityService
{
    public const long LaserDeviceCapExVnd = 4_800_000_000L;
    public const long SuiteBuildoutCapExVnd = 750_000_000L;

    public const decimal LaserSessionHours = 1.5m;
    public const decimal CareSessionHours = 1.25m;

    public const long AvgLaserTicketVnd = 8_500_000L;
    public const long AvgCareTicketVnd = 3_200_000L;

    public const decimal LaserConsumablesCogsRate = 0.28m;
    public const decimal CareConsumablesCogsRate = 0.22m;

    public const long BaseClinicFixedOverheadVnd = 420_000_000L;
    public const long PerSuiteStaffRentVnd = 160_000_000L;
    public const long PerLaserMaintenanceVnd = 65_000_000L;
    public const decimal ClinicianCommissionAndCacRate = 0.18m;

    public static bool TryValidate(ClinicCapacityRoiRequest request, out string errorDetail)
    {
        if (request.TreatmentSuites is < 2 or > 8)
        {
            errorDetail = "TreatmentSuites must be between 2 and 8.";
            return false;
        }

        if (request.LaserDevices is < 1 or > 4)
        {
            errorDetail = "LaserDevices must be between 1 and 4.";
            return false;
        }

        if (request.OperatingHoursPerDay is < 8 or > 12)
        {
            errorDetail = "OperatingHoursPerDay must be between 8 and 12.";
            return false;
        }

        if (request.UtilizationRatePct is < 45 or > 90)
        {
            errorDetail = "UtilizationRatePct must be between 45 and 90.";
            return false;
        }

        if (request.OperatingDaysPerMonth is < 20 or > 30)
        {
            errorDetail = "OperatingDaysPerMonth must be between 20 and 30.";
            return false;
        }

        errorDetail = string.Empty;
        return true;
    }

    public ClinicCapacityRoiResponse CalculateRoi(ClinicCapacityRoiRequest request)
    {
        var suites = request.TreatmentSuites;
        var lasers = request.LaserDevices;
        var hoursPerDay = request.OperatingHoursPerDay;
        var utilPct = request.UtilizationRatePct;
        var daysPerMonth = request.OperatingDaysPerMonth;

        var effectiveLaserSuites = Math.Min(lasers, suites);
        var idleLaserDevices = Math.Max(0, lasers - effectiveLaserSuites);

        var availableSuiteHours = suites * hoursPerDay * daysPerMonth;
        var utilRatio = utilPct / 100m;
        var activeSuiteHours = Math.Round(availableSuiteHours * utilRatio, 1, MidpointRounding.AwayFromZero);

        var laserShare = (decimal)effectiveLaserSuites / suites;
        var laserHours = activeSuiteHours * laserShare;
        var careHours = activeSuiteHours * (1m - laserShare);

        var monthlyLaserSessions = (int)Math.Round(laserHours / LaserSessionHours, MidpointRounding.AwayFromZero);
        var monthlyCareSessions = (int)Math.Round(careHours / CareSessionHours, MidpointRounding.AwayFromZero);
        var monthlyTotalSessions = monthlyLaserSessions + monthlyCareSessions;

        var monthlyLaserRevenue = monthlyLaserSessions * AvgLaserTicketVnd;
        var monthlyCareRevenue = monthlyCareSessions * AvgCareTicketVnd;
        var monthlyRevenue = monthlyLaserRevenue + monthlyCareRevenue;

        var monthlyConsumables = (long)Math.Round(
            monthlyLaserRevenue * LaserConsumablesCogsRate +
            monthlyCareRevenue * CareConsumablesCogsRate,
            MidpointRounding.AwayFromZero);

        var monthlyGrossProfit = monthlyRevenue - monthlyConsumables;
        var consumableMarginPct = monthlyRevenue > 0
            ? Math.Round((decimal)monthlyGrossProfit / monthlyRevenue * 100m, 1, MidpointRounding.AwayFromZero)
            : 0m;

        var monthlyFixedOpEx =
            BaseClinicFixedOverheadVnd +
            suites * PerSuiteStaffRentVnd +
            lasers * PerLaserMaintenanceVnd;

        var monthlyCommissionAndCac = (long)Math.Round(
            monthlyRevenue * ClinicianCommissionAndCacRate,
            MidpointRounding.AwayFromZero);

        var monthlyTotalOpEx = monthlyFixedOpEx + monthlyCommissionAndCac;
        var monthlyNetOperatingProfit = monthlyGrossProfit - monthlyTotalOpEx;
        var operatingMarginPct = monthlyRevenue > 0
            ? Math.Round((decimal)monthlyNetOperatingProfit / monthlyRevenue * 100m, 1, MidpointRounding.AwayFromZero)
            : 0m;

        var laserGrossProfit = (long)Math.Round(
            monthlyLaserRevenue * (1m - LaserConsumablesCogsRate),
            MidpointRounding.AwayFromZero);

        var laserDirectOpEx =
            lasers * PerLaserMaintenanceVnd +
            effectiveLaserSuites * PerSuiteStaffRentVnd +
            (long)Math.Round(monthlyLaserRevenue * ClinicianCommissionAndCacRate, MidpointRounding.AwayFromZero) +
            (long)Math.Round(BaseClinicFixedOverheadVnd * laserShare, MidpointRounding.AwayFromZero);

        var monthlyLaserNetContribution = laserGrossProfit - laserDirectOpEx;

        var laserCapEx = lasers * LaserDeviceCapExVnd;
        var suiteBuildoutCapEx = suites * SuiteBuildoutCapExVnd;
        var totalCapEx = laserCapEx + suiteBuildoutCapEx;

        decimal? laserPaybackMonths = monthlyLaserNetContribution > 0
            ? Math.Round((decimal)laserCapEx / monthlyLaserNetContribution, 1, MidpointRounding.AwayFromZero)
            : null;

        int? laserPaybackMonthNumber = laserPaybackMonths.HasValue
            ? (int)Math.Ceiling(laserPaybackMonths.Value)
            : null;

        decimal? fullClinicPaybackMonths = monthlyNetOperatingProfit > 0
            ? Math.Round((decimal)totalCapEx / monthlyNetOperatingProfit, 1, MidpointRounding.AwayFromZero)
            : null;

        var contributionAt100Pct =
            (availableSuiteHours * laserShare / LaserSessionHours) *
                AvgLaserTicketVnd *
                (1m - LaserConsumablesCogsRate - ClinicianCommissionAndCacRate) +
            (availableSuiteHours * (1m - laserShare) / CareSessionHours) *
                AvgCareTicketVnd *
                (1m - CareConsumablesCogsRate - ClinicianCommissionAndCacRate);

        var breakEvenUtilPct = contributionAt100Pct > 0
            ? Math.Min(100m, Math.Round(monthlyFixedOpEx / contributionAt100Pct * 100m, 1, MidpointRounding.AwayFromZero))
            : 100m;

        CapacityHealthStatus status;
        string advisory;
        if (idleLaserDevices > 0)
        {
            status = CapacityHealthStatus.DeviceBottleneck;
            advisory = $"{idleLaserDevices} laser device(s) sit idle due to suite constraint ({suites} suites < {lasers} devices). Expand treatment suites to at least {lasers} to unlock trapped CapEx.";
        }
        else if (monthlyLaserNetContribution <= 0 || monthlyNetOperatingProfit <= 0)
        {
            status = CapacityHealthStatus.UnderUtilized;
            advisory = $"Current {utilPct}% utilization sits below clinic break-even ({breakEvenUtilPct}%). Lift schedule fill rate or extend operating hours to turn CapEx payback positive.";
        }
        else if (utilPct >= 82 && laserPaybackMonths is <= 14m)
        {
            status = CapacityHealthStatus.HighThroughput;
            advisory = $"Peak throughput ({utilPct}%) compresses laser payback to Month {laserPaybackMonthNumber}. Plan incremental suite or laser expansion to avoid VIP slot congestion.";
        }
        else
        {
            status = CapacityHealthStatus.Optimal;
            advisory = "Treatment suite-to-laser ratio is well balanced — CapEx amortization tracks Swiss flagship clinic benchmarks.";
        }

        var timeline = new List<CapExPaybackPoint>(25);
        for (var month = 0; month <= 24; month++)
        {
            var cumulative = monthlyLaserNetContribution * month;
            var remaining = Math.Max(0L, laserCapEx - cumulative);
            timeline.Add(new CapExPaybackPoint(
                Month: month,
                CumulativeLaserNetVnd: cumulative,
                RemainingLaserCapExVnd: remaining,
                IsPaidBack: cumulative >= laserCapEx));
        }

        return new ClinicCapacityRoiResponse(
            TreatmentSuites: suites,
            LaserDevices: lasers,
            EffectiveLaserSuites: effectiveLaserSuites,
            IdleLaserDevices: idleLaserDevices,
            OperatingHoursPerDay: hoursPerDay,
            UtilizationRatePct: utilPct,
            OperatingDaysPerMonth: daysPerMonth,
            MonthlyAvailableSuiteHours: availableSuiteHours,
            MonthlyActiveSuiteHours: activeSuiteHours,
            MonthlyLaserSessions: monthlyLaserSessions,
            MonthlyClinicalCareSessions: monthlyCareSessions,
            MonthlyTotalSessions: monthlyTotalSessions,
            MonthlyLaserRevenueVnd: monthlyLaserRevenue,
            MonthlyCareRevenueVnd: monthlyCareRevenue,
            MonthlyRevenueVnd: monthlyRevenue,
            MonthlyConsumablesCostVnd: monthlyConsumables,
            MonthlyGrossProfitVnd: monthlyGrossProfit,
            ConsumableMarginPct: consumableMarginPct,
            MonthlyFixedOpExVnd: monthlyFixedOpEx,
            MonthlyCommissionAndCacVnd: monthlyCommissionAndCac,
            MonthlyTotalOpExVnd: monthlyTotalOpEx,
            MonthlyNetOperatingProfitVnd: monthlyNetOperatingProfit,
            OperatingMarginPct: operatingMarginPct,
            MonthlyLaserNetContributionVnd: monthlyLaserNetContribution,
            LaserCapExVnd: laserCapEx,
            SuiteBuildoutCapExVnd: suiteBuildoutCapEx,
            TotalCapExVnd: totalCapEx,
            LaserCapExPaybackMonths: laserPaybackMonths,
            LaserCapExPaybackMonthNumber: laserPaybackMonthNumber,
            FullClinicPaybackMonths: fullClinicPaybackMonths,
            BreakEvenUtilizationPct: breakEvenUtilPct,
            HealthStatus: status,
            BottleneckAdvisory: advisory,
            CashFlowTimeline: timeline);
    }
}
