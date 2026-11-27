using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using Lumina.Domain.Models;
using Lumina.Domain.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Testing;
using Xunit;

namespace Lumina.Api.Tests;

public sealed class LuminaV4EndpointsTests
{
    private static readonly JsonSerializerOptions JsonOpts = new(JsonSerializerDefaults.Web)
    {
        Converters = { new JsonStringEnumConverter() },
    };

    [Fact]
    public async Task UvRegimen_ComputesExactFitzpatrickMedAndDiurnalCurveForStandardExposure()
    {
        await using var factory = new WebApplicationFactory<Program>();
        using var client = factory.CreateClient();

        var request = new UvRegimenRequest(
            Fitzpatrick: FitzpatrickType.IV,
            PeakUvIndex: 10,
            SpfRating: 50,
            PaGrade: "PA++++",
            PostLaserActive: false);

        var response = await client.PostAsJsonAsync("/api/v1/clinical/uv-regimen", request, JsonOpts);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var result = await response.Content.ReadFromJsonAsync<UvRegimenResponse>(JsonOpts);
        Assert.NotNull(result);
        Assert.Equal("LUM-UV-F4-UV10-SPF50-STD", result.ProtocolCode);
        Assert.Equal(1.0m, result.PhotosensitivityMultiplier);
        Assert.Equal(0, result.PostProcedureGuardDays);
        Assert.Equal(450, result.MedThresholdJoulesPerM2);
        Assert.Equal(30, result.UnprotectedMedMinutes);
        Assert.Equal(30, result.EffectiveSafeMedMinutes);
        Assert.Equal(94, result.UvaProtectionPct);
        Assert.Equal(13, result.DiurnalCurve.Count);
        Assert.Equal("06:00", result.DiurnalCurve[0].TimeLabel);
        Assert.Equal("18:00", result.DiurnalCurve[^1].TimeLabel);
        Assert.Equal(4, result.SkincareProtocol.Count);
    }

    [Fact]
    public async Task UvRegimen_Applies045xPostLaserPhotosensitivityMultiplierAnd14DayGuard()
    {
        await using var factory = new WebApplicationFactory<Program>();
        using var client = factory.CreateClient();

        var standardReq = new UvRegimenRequest(FitzpatrickType.IV, 10, 50, "PA++++", false);
        var postLaserReq = new UvRegimenRequest(FitzpatrickType.IV, 10, 50, "PA++++", true, "PicoSure-755");

        var stdRes = await client.PostAsJsonAsync("/api/v1/clinical/uv-regimen", standardReq, JsonOpts);
        var laserRes = await client.PostAsJsonAsync("/api/v1/clinical/uv-regimen", postLaserReq, JsonOpts);

        Assert.Equal(HttpStatusCode.OK, stdRes.StatusCode);
        Assert.Equal(HttpStatusCode.OK, laserRes.StatusCode);

        var std = await stdRes.Content.ReadFromJsonAsync<UvRegimenResponse>(JsonOpts);
        var laser = await laserRes.Content.ReadFromJsonAsync<UvRegimenResponse>(JsonOpts);
        Assert.NotNull(std);
        Assert.NotNull(laser);

        Assert.Equal(0.45m, laser.PhotosensitivityMultiplier);
        Assert.Equal(14, laser.PostProcedureGuardDays);
        Assert.Equal(14, laser.EffectiveSafeMedMinutes); // round(30 * 0.45) = 14
        Assert.True(laser.EffectiveSafeMedMinutes < std.EffectiveSafeMedMinutes);
        Assert.True(laser.ReapplicationIntervalMinutes < std.ReapplicationIntervalMinutes);
        Assert.True(laser.PihRiskScore > std.PihRiskScore);
        Assert.Contains(laser.ClinicalAlerts, a => a.Code == "POST_LASER_045X_SENSITIVITY_ACTIVE");
        Assert.Contains(laser.SkincareProtocol, s => s.ActiveIngredients.Contains("Panthenol"));
    }

    [Fact]
    public async Task UvRegimen_TriggersMandatoryUpgradeAlertWhenPostLaserUsesLowSpfOrPa()
    {
        await using var factory = new WebApplicationFactory<Program>();
        using var client = factory.CreateClient();

        var weakFilterReq = new UvRegimenRequest(FitzpatrickType.V, 11, 15, "PA++", true, "CO2-Fractional");
        var response = await client.PostAsJsonAsync("/api/v1/clinical/uv-regimen", weakFilterReq, JsonOpts);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var result = await response.Content.ReadFromJsonAsync<UvRegimenResponse>(JsonOpts);
        Assert.NotNull(result);
        Assert.Equal(PihRiskGrade.Critical, result.PihRiskGrade);
        Assert.Contains(result.ClinicalAlerts, a => a.Code == "POST_LASER_SPF50_PA4_REQUIRED");
        Assert.Contains(result.ClinicalAlerts, a => a.Code == "EXTREME_TROPICAL_UV_PEAK");
        Assert.Contains(result.ClinicalAlerts, a => a.Code == "ELEVATED_MELANIN_PIH_ALERT");
    }

    [Fact]
    public async Task UvRegimen_ShowsStrictlyMonotonicUnprotectedMedAcrossFitzpatrickIToVI()
    {
        await using var factory = new WebApplicationFactory<Program>();
        using var client = factory.CreateClient();

        var types = new[]
        {
            FitzpatrickType.I,
            FitzpatrickType.II,
            FitzpatrickType.III,
            FitzpatrickType.IV,
            FitzpatrickType.V,
            FitzpatrickType.VI,
        };

        var medList = new List<int>();
        foreach (var fitz in types)
        {
            var res = await client.PostAsJsonAsync(
                "/api/v1/clinical/uv-regimen",
                new UvRegimenRequest(fitz, 9, 50, "PA++++", false),
                JsonOpts);
            Assert.Equal(HttpStatusCode.OK, res.StatusCode);
            var body = await res.Content.ReadFromJsonAsync<UvRegimenResponse>(JsonOpts);
            Assert.NotNull(body);
            medList.Add(body.UnprotectedMedMinutes);
        }

        for (var i = 1; i < medList.Count; i++)
        {
            Assert.True(medList[i] > medList[i - 1], $"Expected Fitz {types[i]} MED ({medList[i]}) > Fitz {types[i - 1]} ({medList[i - 1]})");
        }
    }

    [Fact]
    public async Task UvRegimen_ShowsMonotonicProtectedExposureAcrossSpf15To50()
    {
        await using var factory = new WebApplicationFactory<Program>();
        using var client = factory.CreateClient();

        var caps = new List<int>();
        foreach (var spf in new[] { 15, 30, 50 })
        {
            var res = await client.PostAsJsonAsync(
                "/api/v1/clinical/uv-regimen",
                new UvRegimenRequest(FitzpatrickType.III, 10, spf, "PA+++", true),
                JsonOpts);
            Assert.Equal(HttpStatusCode.OK, res.StatusCode);
            var body = await res.Content.ReadFromJsonAsync<UvRegimenResponse>(JsonOpts);
            Assert.NotNull(body);
            caps.Add(body.ProtectedExposureCapMinutes);
        }

        Assert.True(caps[1] > caps[0]);
        Assert.True(caps[2] > caps[1]);
    }

    [Theory]
    [InlineData(0, 50, "PA++++")]
    [InlineData(13, 50, "PA++++")]
    [InlineData(10, 25, "PA++++")]
    [InlineData(10, 50, "PA+")]
    public async Task UvRegimen_InvalidParametersReturn400ProblemDetails(int peakUv, int spf, string paGrade)
    {
        await using var factory = new WebApplicationFactory<Program>();
        using var client = factory.CreateClient();

        var badRequest = new UvRegimenRequest(FitzpatrickType.IV, peakUv, spf, paGrade, false);
        var response = await client.PostAsJsonAsync("/api/v1/clinical/uv-regimen", badRequest, JsonOpts);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var problem = await response.Content.ReadFromJsonAsync<ProblemDetails>(JsonOpts);
        Assert.NotNull(problem);
        Assert.Equal(400, problem.Status);
    }

    [Fact]
    public async Task ClinicCapacityRoi_ComputesFlagship5Suite2LaserRevenueMarginAndPaybackMonth()
    {
        await using var factory = new WebApplicationFactory<Program>();
        using var client = factory.CreateClient();

        var request = new ClinicCapacityRoiRequest(
            TreatmentSuites: 5,
            LaserDevices: 2,
            OperatingHoursPerDay: 10,
            UtilizationRatePct: 72);

        var response = await client.PostAsJsonAsync("/api/v1/clinic/capacity-roi", request, JsonOpts);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var roi = await response.Content.ReadFromJsonAsync<ClinicCapacityRoiResponse>(JsonOpts);
        Assert.NotNull(roi);
        Assert.Equal(5, roi.TreatmentSuites);
        Assert.Equal(2, roi.LaserDevices);
        Assert.Equal(2, roi.EffectiveLaserSuites);
        Assert.Equal(0, roi.IdleLaserDevices);
        Assert.Equal(1300, roi.MonthlyAvailableSuiteHours);
        Assert.Equal(roi.MonthlyLaserRevenueVnd + roi.MonthlyCareRevenueVnd, roi.MonthlyRevenueVnd);
        Assert.Equal(roi.MonthlyRevenueVnd - roi.MonthlyConsumablesCostVnd, roi.MonthlyGrossProfitVnd);
        Assert.InRange(roi.ConsumableMarginPct, 70m, 80m);
        Assert.Equal(2 * ClinicCapacityService.LaserDeviceCapExVnd, roi.LaserCapExVnd);
        Assert.NotNull(roi.LaserCapExPaybackMonths);
        Assert.NotNull(roi.LaserCapExPaybackMonthNumber);
        Assert.InRange(roi.LaserCapExPaybackMonthNumber.Value, 12, 24);
        Assert.Equal(CapacityHealthStatus.Optimal, roi.HealthStatus);
        Assert.Equal(25, roi.CashFlowTimeline.Count);
    }

    [Fact]
    public async Task ClinicCapacityRoi_HigherUtilizationStrictlyIncreasesRevenueAndCompressesPayback()
    {
        await using var factory = new WebApplicationFactory<Program>();
        using var client = factory.CreateClient();

        var lowRes = await client.PostAsJsonAsync(
            "/api/v1/clinic/capacity-roi",
            new ClinicCapacityRoiRequest(5, 2, 10, 58),
            JsonOpts);
        var highRes = await client.PostAsJsonAsync(
            "/api/v1/clinic/capacity-roi",
            new ClinicCapacityRoiRequest(5, 2, 10, 88),
            JsonOpts);

        Assert.Equal(HttpStatusCode.OK, lowRes.StatusCode);
        Assert.Equal(HttpStatusCode.OK, highRes.StatusCode);

        var low = await lowRes.Content.ReadFromJsonAsync<ClinicCapacityRoiResponse>(JsonOpts);
        var high = await highRes.Content.ReadFromJsonAsync<ClinicCapacityRoiResponse>(JsonOpts);
        Assert.NotNull(low);
        Assert.NotNull(high);

        Assert.True(high.MonthlyRevenueVnd > low.MonthlyRevenueVnd);
        Assert.True(high.MonthlyNetOperatingProfitVnd > low.MonthlyNetOperatingProfitVnd);
        Assert.NotNull(low.LaserCapExPaybackMonths);
        Assert.NotNull(high.LaserCapExPaybackMonths);
        Assert.True(high.LaserCapExPaybackMonths < low.LaserCapExPaybackMonths);
        Assert.Equal(CapacityHealthStatus.HighThroughput, high.HealthStatus);
    }

    [Fact]
    public async Task ClinicCapacityRoi_ScalingTreatmentSuitesAndHoursIncreasesTotalSessionsAndRevenue()
    {
        await using var factory = new WebApplicationFactory<Program>();
        using var client = factory.CreateClient();

        var smallRes = await client.PostAsJsonAsync(
            "/api/v1/clinic/capacity-roi",
            new ClinicCapacityRoiRequest(3, 1, 8, 70),
            JsonOpts);
        var flagshipRes = await client.PostAsJsonAsync(
            "/api/v1/clinic/capacity-roi",
            new ClinicCapacityRoiRequest(8, 3, 12, 70),
            JsonOpts);

        Assert.Equal(HttpStatusCode.OK, smallRes.StatusCode);
        Assert.Equal(HttpStatusCode.OK, flagshipRes.StatusCode);

        var small = await smallRes.Content.ReadFromJsonAsync<ClinicCapacityRoiResponse>(JsonOpts);
        var flagship = await flagshipRes.Content.ReadFromJsonAsync<ClinicCapacityRoiResponse>(JsonOpts);
        Assert.NotNull(small);
        Assert.NotNull(flagship);

        Assert.True(flagship.MonthlyTotalSessions > small.MonthlyTotalSessions);
        Assert.True(flagship.MonthlyRevenueVnd > small.MonthlyRevenueVnd);
    }

    [Fact]
    public async Task ClinicCapacityRoi_DetectsDeviceBottleneckWhenLasersExceedSuites()
    {
        await using var factory = new WebApplicationFactory<Program>();
        using var client = factory.CreateClient();

        var response = await client.PostAsJsonAsync(
            "/api/v1/clinic/capacity-roi",
            new ClinicCapacityRoiRequest(TreatmentSuites: 2, LaserDevices: 4, OperatingHoursPerDay: 10, UtilizationRatePct: 80),
            JsonOpts);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var roi = await response.Content.ReadFromJsonAsync<ClinicCapacityRoiResponse>(JsonOpts);
        Assert.NotNull(roi);
        Assert.Equal(2, roi.EffectiveLaserSuites);
        Assert.Equal(2, roi.IdleLaserDevices);
        Assert.Equal(CapacityHealthStatus.DeviceBottleneck, roi.HealthStatus);
        Assert.Contains("idle", roi.BottleneckAdvisory, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task ClinicCapacityRoi_HandlesSubBreakevenUtilizationWithNullPaybackAndUnderUtilizedStatus()
    {
        await using var factory = new WebApplicationFactory<Program>();
        using var client = factory.CreateClient();

        var response = await client.PostAsJsonAsync(
            "/api/v1/clinic/capacity-roi",
            new ClinicCapacityRoiRequest(TreatmentSuites: 2, LaserDevices: 2, OperatingHoursPerDay: 8, UtilizationRatePct: 45),
            JsonOpts);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var roi = await response.Content.ReadFromJsonAsync<ClinicCapacityRoiResponse>(JsonOpts);
        Assert.NotNull(roi);
        Assert.True(roi.MonthlyLaserNetContributionVnd <= 0);
        Assert.Null(roi.LaserCapExPaybackMonths);
        Assert.Null(roi.LaserCapExPaybackMonthNumber);
        Assert.Equal(CapacityHealthStatus.UnderUtilized, roi.HealthStatus);
    }

    [Theory]
    [InlineData(1, 2, 10, 70)]
    [InlineData(9, 2, 10, 70)]
    [InlineData(5, 0, 10, 70)]
    [InlineData(5, 5, 10, 70)]
    [InlineData(5, 2, 7, 70)]
    [InlineData(5, 2, 13, 70)]
    [InlineData(5, 2, 10, 44)]
    [InlineData(5, 2, 10, 91)]
    public async Task ClinicCapacityRoi_InvalidBoundsReturn400ProblemDetails(
        int suites,
        int lasers,
        int hours,
        int utilPct)
    {
        await using var factory = new WebApplicationFactory<Program>();
        using var client = factory.CreateClient();

        var response = await client.PostAsJsonAsync(
            "/api/v1/clinic/capacity-roi",
            new ClinicCapacityRoiRequest(suites, lasers, hours, utilPct),
            JsonOpts);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var problem = await response.Content.ReadFromJsonAsync<ProblemDetails>(JsonOpts);
        Assert.NotNull(problem);
        Assert.Equal(400, problem.Status);
    }
}
