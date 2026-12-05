using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using Lumina.Domain.Models;
using Lumina.Domain.Services;
using Microsoft.AspNetCore.Mvc.Testing;
using Xunit;

namespace Lumina.Api.Tests;

public sealed class GoldenVectorsParityTests
{
    private static readonly JsonSerializerOptions JsonOpts = new(JsonSerializerDefaults.Web)
    {
        Converters = { new JsonStringEnumConverter() },
    };

    private static JsonDocument LoadGoldenVectors()
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (dir is not null)
        {
            var candidate = Path.Combine(dir.FullName, "tests", "golden_vectors.json");
            if (File.Exists(candidate))
            {
                return JsonDocument.Parse(File.ReadAllText(candidate));
            }
            dir = dir.Parent;
        }

        throw new FileNotFoundException("Could not locate shared tests/golden_vectors.json from test output directory.");
    }

    [Fact]
    public void DiffusionPenetrationDepth_MatchesGoldenVectorsAndStrictMonotonicity()
    {
        using var doc = LoadGoldenVectors();
        var svc = new DermalPhotobiologyService();
        var vectors = doc.RootElement.GetProperty("diffusionDepthVectors");

        foreach (var vec in vectors.EnumerateArray())
        {
            var fitz = vec.GetProperty("fitzpatrick").GetInt32();
            var p532 = svc.ComputeDiffusionOpticalPoint(532, fitz);
            var p755 = svc.ComputeDiffusionOpticalPoint(755, fitz);
            var p1064 = svc.ComputeDiffusionOpticalPoint(1064, fitz);

            Assert.Equal(vec.GetProperty("wavelength532").GetProperty("deltaMm").GetDouble(), p532.DiffusionPenetrationDepthMm, 3);
            Assert.Equal(vec.GetProperty("wavelength755").GetProperty("deltaMm").GetDouble(), p755.DiffusionPenetrationDepthMm, 3);
            Assert.Equal(vec.GetProperty("wavelength1064").GetProperty("deltaMm").GetDouble(), p1064.DiffusionPenetrationDepthMm, 3);

            Assert.True(p532.DiffusionPenetrationDepthMm < p755.DiffusionPenetrationDepthMm);
            Assert.True(p755.DiffusionPenetrationDepthMm < p1064.DiffusionPenetrationDepthMm);
        }
    }

    [Fact]
    public void ArrheniusThermalDamageIntegral_MatchesGoldenVectorsAnd053SafetyLimit()
    {
        using var doc = LoadGoldenVectors();
        var svc = new DermalPhotobiologyService();
        var vectors = doc.RootElement.GetProperty("arrheniusVectors");

        foreach (var vec in vectors.EnumerateArray())
        {
            var tempC = vec.GetProperty("temperatureC").GetDouble();
            var dwell = vec.GetProperty("dwellSec").GetDouble();
            var expectedOmega = vec.GetProperty("expectedOmega").GetDouble();
            var expectedBlocked = vec.GetProperty("expectedBlocked").GetBoolean();

            var actual = svc.ComputeArrheniusThermalDamage(tempC, dwell);
            var relErr = Math.Abs(actual.Omega - expectedOmega) / Math.Max(expectedOmega, 1e-12);
            Assert.True(relErr < 1e-3, $"Arrhenius mismatch at {tempC}C: expected {expectedOmega}, actual {actual.Omega}");
            Assert.Equal(expectedBlocked, actual.ExceedsSafetyLimit);
            if (expectedBlocked)
            {
                Assert.True(actual.Omega >= DermalPhotobiologyService.ArrheniusEpidermalSafetyLimit);
            }
            else
            {
                Assert.True(actual.Omega < DermalPhotobiologyService.ArrheniusEpidermalSafetyLimit);
            }
        }
    }

    [Fact]
    public async Task LaserCalibrateApi_MatchesAllGoldenInterlockAndCryogenMarginVectors()
    {
        using var doc = LoadGoldenVectors();
        var vectors = doc.RootElement.GetProperty("calibrationInterlockVectors");

        await using var factory = new WebApplicationFactory<Program>();
        using var client = factory.CreateClient();

        foreach (var vec in vectors.EnumerateArray())
        {
            var req = new LaserCalibrationRequest(
                ZoneId: vec.GetProperty("zoneId").GetString()!,
                Fitzpatrick: vec.GetProperty("fitzpatrick").GetInt32(),
                WavelengthNm: vec.GetProperty("wavelengthNm").GetInt32(),
                FluenceJcm2: vec.GetProperty("fluenceJcm2").GetDouble(),
                CryogenOn: vec.GetProperty("cryogenOn").GetBoolean());

            var resp = await client.PostAsJsonAsync("/api/v1/clinical/laser-calibrate", req, JsonOpts);
            Assert.Equal(HttpStatusCode.OK, resp.StatusCode);

            var body = await resp.Content.ReadFromJsonAsync<LaserCalibrationResponse>(JsonOpts);
            Assert.NotNull(body);
            Assert.Equal(vec.GetProperty("expectedEpidermalTempC").GetDouble(), body.PeakEpidermalTempC, 1);
            Assert.Equal(vec.GetProperty("expectedCryogenMarginC").GetDouble(), body.CryogenProtectionMarginC, 1);
            Assert.Equal(vec.GetProperty("expectedInterlockBlocked").GetBoolean(), body.InterlockBlocked);
            Assert.Equal(vec.GetProperty("expectedArrheniusBlocked").GetBoolean(), body.ArrheniusInterlockBlocked);

            if (req.CryogenOn)
            {
                Assert.True(body.CryogenProtectionMarginC >= DermalPhotobiologyService.CryogenMinProtectionMarginC);
            }
        }
    }

    [Fact]
    public async Task ChromophoreSpectrumApi_Returns41Points400To1200NmWithMonotonicMelaninDecay()
    {
        await using var factory = new WebApplicationFactory<Program>();
        using var client = factory.CreateClient();

        var resp = await client.GetAsync("/api/v1/clinical/chromophore-spectrum?fitzpatrick=3");
        Assert.Equal(HttpStatusCode.OK, resp.StatusCode);

        var body = await resp.Content.ReadFromJsonAsync<ChromophoreSpectrumResponse>(JsonOpts);
        Assert.NotNull(body);
        Assert.Equal(3, body.Fitzpatrick);
        Assert.Equal(41, body.Points.Count);
        Assert.Equal(400, body.Points[0].WavelengthNm);
        Assert.Equal(1200, body.Points[^1].WavelengthNm);
        Assert.True(body.Points[0].MelaninAbsorptionMmInv > body.Points[^1].MelaninAbsorptionMmInv);
    }

    [Theory]
    [InlineData(0, 755, 3.8)]
    [InlineData(7, 755, 3.8)]
    [InlineData(3, 633, 3.8)]
    [InlineData(3, 755, -1.0)]
    public async Task LaserCalibrateApi_InvalidInputsReturn400ProblemDetails(int fitz, int wl, double fluence)
    {
        await using var factory = new WebApplicationFactory<Program>();
        using var client = factory.CreateClient();

        var resp = await client.PostAsJsonAsync(
            "/api/v1/clinical/laser-calibrate",
            new LaserCalibrationRequest("z3-malar-cheek", fitz, wl, fluence, true),
            JsonOpts);

        Assert.Equal(HttpStatusCode.BadRequest, resp.StatusCode);
    }
}
