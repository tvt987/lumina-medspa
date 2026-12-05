using Lumina.Domain.Models;

namespace Lumina.Domain.Services;

/// <summary>
/// Closed-form dermatological photobiology &amp; Arrhenius thermal safety service.
/// Maintains exact numerical parity with TypeScript photobiologyPhysics.ts and
/// shared tests/golden_vectors.json across .NET 10 and browser runtimes.
/// </summary>
public sealed class DermalPhotobiologyService
{
    public const double ArrheniusFrequencyFactorA = 3.1e98;
    public const double ArrheniusActivationEnergyEa = 6.28e5;
    public const double UniversalGasConstantR = 8.314462618;
    public const double ArrheniusThermalDwellSec = 1.0;
    public const double ArrheniusEpidermalSafetyLimit = 0.53;
    public const double CryogenEpidermalCoolingDropC = -18.0;
    public const double CryogenMinProtectionMarginC = 12.0;
    public const double BaselineEpidermalTempC = 33.5;

    private static readonly IReadOnlyDictionary<int, double> MelaninVolumeFraction = new Dictionary<int, double>
    {
        [1] = 0.014,
        [2] = 0.024,
        [3] = 0.042,
        [4] = 0.078,
        [5] = 0.125,
        [6] = 0.185,
    };

    private static readonly IReadOnlyDictionary<int, double> FitzpatrickSafetyFactor = new Dictionary<int, double>
    {
        [1] = 1.0,
        [2] = 0.9,
        [3] = 0.75,
        [4] = 0.45,
        [5] = 0.45,
        [6] = 0.45,
    };

    private static readonly IReadOnlyDictionary<int, double> FitzpatrickMelaninDensity = new Dictionary<int, double>
    {
        [1] = 0.48,
        [2] = 0.68,
        [3] = 0.94,
        [4] = 1.42,
        [5] = 1.78,
        [6] = 2.15,
    };

    private static readonly IReadOnlyDictionary<string, double> ZoneFluenceFactor = new Dictionary<string, double>(StringComparer.OrdinalIgnoreCase)
    {
        ["z1-forehead"] = 0.96,
        ["z2-periorbital"] = 0.72,
        ["z3-malar-cheek"] = 0.98,
        ["z4-nasolabial"] = 1.00,
        ["z5-jawline-contour"] = 1.06,
    };

    private sealed record WavelengthParams(double BaseMaxFluence, double MelaninAffinity, double MinFluence, double MaxFluence);

    private static readonly IReadOnlyDictionary<int, WavelengthParams> WavelengthTable = new Dictionary<int, WavelengthParams>
    {
        [532] = new(4.0, 1.85, 0.6, 4.5),
        [755] = new(6.8, 1.28, 1.0, 7.6),
        [1064] = new(14.0, 0.42, 2.0, 15.5),
    };

    public static bool TryValidate(LaserCalibrationRequest request, out string errorDetail)
    {
        if (request.Fitzpatrick < 1 || request.Fitzpatrick > 6)
        {
            errorDetail = "Fitzpatrick phototype must be an integer between 1 and 6.";
            return false;
        }

        if (!WavelengthTable.ContainsKey(request.WavelengthNm))
        {
            errorDetail = "WavelengthNm must be one of 532, 755, or 1064.";
            return false;
        }

        if (!double.IsFinite(request.FluenceJcm2) || request.FluenceJcm2 <= 0)
        {
            errorDetail = "FluenceJcm2 must be a positive finite number.";
            return false;
        }

        errorDetail = string.Empty;
        return true;
    }

    public double ComputeMelaninAbsorptionMmInv(double wavelengthNm)
    {
        var wl = Math.Clamp(wavelengthNm, 400.0, 1200.0);
        return 6.6e10 * Math.Pow(wl, -3.33);
    }

    public double ComputeOxyhemoglobinAbsorptionMmInv(double wavelengthNm)
    {
        var wl = Math.Clamp(wavelengthNm, 400.0, 1200.0);
        var soret = 18.0 * Math.Exp(-Math.Pow((wl - 418.0) / 16.0, 2.0));
        var qBeta = 4.8 * Math.Exp(-Math.Pow((wl - 542.0) / 18.0, 2.0));
        var qAlpha = 5.2 * Math.Exp(-Math.Pow((wl - 577.0) / 14.0, 2.0));
        var nirBand = 0.24 * Math.Exp(-Math.Pow((wl - 920.0) / 140.0, 2.0));
        return soret + qBeta + qAlpha + nirBand + 0.04;
    }

    public double ComputeWaterAbsorptionMmInv(double wavelengthNm)
    {
        var wl = Math.Clamp(wavelengthNm, 400.0, 1200.0);
        var peak975 = 0.045 * Math.Exp(-Math.Pow((wl - 975.0) / 55.0, 2.0));
        var peak1190 = 0.12 * Math.Exp(-Math.Pow((wl - 1190.0) / 45.0, 2.0));
        var nirSlope = 0.008 * Math.Pow(Math.Max(0.0, (wl - 700.0) / 500.0), 2.0);
        return 0.0005 + peak975 + peak1190 + nirSlope;
    }

    public double ComputeReducedScatteringMmInv(double wavelengthNm)
    {
        var wl = Math.Clamp(wavelengthNm, 400.0, 1200.0);
        var ratio = wl / 500.0;
        return 1.75 * Math.Pow(ratio, -4.0) + 2.85 * Math.Pow(ratio, -1.25);
    }

    public SpectralChromophorePoint ComputeDiffusionOpticalPoint(double wavelengthNm, int fitzpatrick)
    {
        var safeFitz = Math.Clamp(fitzpatrick, 1, 6);
        var wl = Math.Clamp(wavelengthNm, 400.0, 1200.0);

        var muMel = ComputeMelaninAbsorptionMmInv(wl);
        var muHbo2 = ComputeOxyhemoglobinAbsorptionMmInv(wl);
        var muWater = ComputeWaterAbsorptionMmInv(wl);
        var muSPrime = ComputeReducedScatteringMmInv(wl);

        var fMel = MelaninVolumeFraction[safeFitz];
        const double fBlood = 0.022;
        const double fWater = 0.68;
        const double muBase = 0.025;
        const double epiWeight = 0.14;

        var muA = muBase + epiWeight * fMel * muMel + fBlood * muHbo2 + fWater * muWater;
        var deltaMm = 1.0 / Math.Sqrt(3.0 * muA * (muA + muSPrime));

        return new SpectralChromophorePoint(
            WavelengthNm: Math.Round(wl, 1, MidpointRounding.AwayFromZero),
            MelaninAbsorptionMmInv: Math.Round(muMel, 5, MidpointRounding.AwayFromZero),
            OxyhemoglobinAbsorptionMmInv: Math.Round(muHbo2, 5, MidpointRounding.AwayFromZero),
            WaterAbsorptionMmInv: Math.Round(muWater, 5, MidpointRounding.AwayFromZero),
            ReducedScatteringMmInv: Math.Round(muSPrime, 5, MidpointRounding.AwayFromZero),
            CompositeAbsorptionMmInv: Math.Round(muA, 5, MidpointRounding.AwayFromZero),
            DiffusionPenetrationDepthMm: Math.Round(deltaMm, 4, MidpointRounding.AwayFromZero));
    }

    public ChromophoreSpectrumResponse GenerateChromophoreSpectrum(int fitzpatrick)
    {
        var safeFitz = Math.Clamp(fitzpatrick, 1, 6);
        var list = new List<SpectralChromophorePoint>(41);
        for (var wl = 400; wl <= 1200; wl += 20)
        {
            list.Add(ComputeDiffusionOpticalPoint(wl, safeFitz));
        }

        return new ChromophoreSpectrumResponse(safeFitz, list);
    }

    public ArrheniusResult ComputeArrheniusThermalDamage(double temperatureC, double dwellSeconds = ArrheniusThermalDwellSec)
    {
        var safeTempC = Math.Clamp(temperatureC, 10.0, 110.0);
        var safeTau = Math.Max(1e-6, dwellSeconds);
        var tempK = safeTempC + 273.15;
        var exponent = -ArrheniusActivationEnergyEa / (UniversalGasConstantR * tempK);
        var omega = ArrheniusFrequencyFactorA * safeTau * Math.Exp(exponent);

        return new ArrheniusResult(
            TemperatureC: Math.Round(safeTempC, 2, MidpointRounding.AwayFromZero),
            TemperatureK: Math.Round(tempK, 2, MidpointRounding.AwayFromZero),
            DwellSeconds: safeTau,
            Omega: omega,
            ExceedsSafetyLimit: omega >= ArrheniusEpidermalSafetyLimit);
    }

    public LaserCalibrationResponse ComputeCalibration(LaserCalibrationRequest request)
    {
        var safeFitz = Math.Clamp(request.Fitzpatrick, 1, 6);
        var wlKey = WavelengthTable.ContainsKey(request.WavelengthNm) ? request.WavelengthNm : 755;
        var wl = WavelengthTable[wlKey];
        var zoneFactor = ZoneFluenceFactor.TryGetValue(request.ZoneId, out var zf) ? zf : 0.98;
        var safeFluence = Math.Round(Math.Clamp(request.FluenceJcm2, wl.MinFluence, wl.MaxFluence), 2, MidpointRounding.AwayFromZero);

        var fitzFactor = FitzpatrickSafetyFactor[safeFitz];
        var wlFitzAtten = GetWavelengthFitzpatrickAttenuation(safeFitz, wlKey);
        var baseCeiling = Math.Round(wl.BaseMaxFluence * zoneFactor, 2, MidpointRounding.AwayFromZero);
        var cryoCeilingFactor = request.CryogenOn ? 1.0 : 0.76;
        var ceilingWithCryo = Math.Round(baseCeiling * fitzFactor * wlFitzAtten, 2, MidpointRounding.AwayFromZero);
        var safeCeiling = Math.Round(ceilingWithCryo * cryoCeilingFactor, 2, MidpointRounding.AwayFromZero);

        var optical = ComputeDiffusionOpticalPoint(wlKey, safeFitz);
        var normalizedEnergy = safeFluence / wl.BaseMaxFluence;
        var epiHeatDelta = normalizedEnergy * wl.MelaninAffinity * FitzpatrickMelaninDensity[safeFitz] * 22.8;
        var cryoDrop = request.CryogenOn ? CryogenEpidermalCoolingDropC : 0.0;

        var dryTempC = Math.Round(Math.Clamp(BaselineEpidermalTempC + epiHeatDelta, 15.5, 86.0), 1, MidpointRounding.AwayFromZero);
        var peakTempC = Math.Round(Math.Clamp(BaselineEpidermalTempC + epiHeatDelta + cryoDrop, 15.5, 86.0), 1, MidpointRounding.AwayFromZero);
        var cryoMargin = request.CryogenOn ? Math.Round(Math.Max(0.0, dryTempC - peakTempC), 1, MidpointRounding.AwayFromZero) : 0.0;

        var arrhenius = ComputeArrheniusThermalDamage(peakTempC);
        var interlockBlocked = safeFluence > safeCeiling || peakTempC >= 52.0 || arrhenius.ExceedsSafetyLimit;
        var erythemaRisk = interlockBlocked
            ? "THERMAL GUARD BLOCK"
            : (safeFluence > safeCeiling * 0.84 || peakTempC >= 45.0) ? "CAUTION" : "SAFE";

        return new LaserCalibrationResponse(
            ZoneId: request.ZoneId,
            Fitzpatrick: safeFitz,
            WavelengthNm: wlKey,
            FluenceJcm2: safeFluence,
            CryogenOn: request.CryogenOn,
            FitzpatrickSafetyFactor: fitzFactor,
            SafeFluenceCeilingJcm2: safeCeiling,
            DiffusionPenetrationDepthMm: optical.DiffusionPenetrationDepthMm,
            DryEpidermalTempC: dryTempC,
            PeakEpidermalTempC: peakTempC,
            CryogenProtectionMarginC: cryoMargin,
            ArrheniusOmegaEpi: arrhenius.Omega,
            ArrheniusInterlockBlocked: arrhenius.ExceedsSafetyLimit,
            InterlockBlocked: interlockBlocked,
            ErythemaRisk: erythemaRisk);
    }

    private static double GetWavelengthFitzpatrickAttenuation(int fitzpatrick, int wavelengthNm)
    {
        if (fitzpatrick <= 3) return 1.0;
        if (wavelengthNm == 532)
        {
            return fitzpatrick == 4 ? 0.82 : fitzpatrick == 5 ? 0.66 : 0.54;
        }
        if (wavelengthNm == 755)
        {
            return fitzpatrick == 4 ? 0.92 : fitzpatrick == 5 ? 0.78 : 0.68;
        }
        return 1.0;
    }
}
