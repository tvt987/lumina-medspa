using Lumina.Domain.Models;

namespace Lumina.Domain.Services;

public sealed class UvProtectionService
{
    public const decimal ErythemalJoulesPerMinPerUvi = 1.5m;
    public const decimal PostLaserPhotosensitivityMultiplier = 0.45m;
    public const int PostProcedureGuardDays = 14;

    private static readonly HashSet<int> AllowedSpf = [15, 30, 50];
    private static readonly HashSet<string> AllowedPa = ["PA++", "PA+++", "PA++++"];

    public static bool TryValidate(UvRegimenRequest request, out string errorDetail)
    {
        if (!Enum.IsDefined(request.Fitzpatrick))
        {
            errorDetail = "Fitzpatrick phototype must be one of I, II, III, IV, V, or VI.";
            return false;
        }

        if (request.PeakUvIndex is < 1 or > 12)
        {
            errorDetail = "PeakUvIndex must be an integer between 1 and 12.";
            return false;
        }

        if (!AllowedSpf.Contains(request.SpfRating))
        {
            errorDetail = "SpfRating must be 15, 30, or 50.";
            return false;
        }

        var normalizedPa = request.PaGrade?.Trim().ToUpperInvariant() ?? string.Empty;
        if (!AllowedPa.Contains(normalizedPa))
        {
            errorDetail = "PaGrade must be PA++, PA+++, or PA++++.";
            return false;
        }

        errorDetail = string.Empty;
        return true;
    }

    public static int GetMedJoulesPerM2(FitzpatrickType fitzpatrick) => fitzpatrick switch
    {
        FitzpatrickType.I => 200,
        FitzpatrickType.II => 250,
        FitzpatrickType.III => 350,
        FitzpatrickType.IV => 450,
        FitzpatrickType.V => 600,
        _ => 1000,
    };

    public static int GetPihBaseline(FitzpatrickType fitzpatrick) => fitzpatrick switch
    {
        FitzpatrickType.I => 10,
        FitzpatrickType.II => 18,
        FitzpatrickType.III => 28,
        FitzpatrickType.IV => 46,
        FitzpatrickType.V => 58,
        _ => 64,
    };

    public static double ComputeSolarElevationFactor(double hourDecimal)
    {
        var normalized = ((hourDecimal - 5.5) / 13.0) * Math.PI;
        var sine = Math.Sin(normalized);
        if (sine <= 0.0)
        {
            return 0.08;
        }
        return Math.Max(0.08, Math.Pow(sine, 1.35));
    }

    public UvRegimenResponse ComputeRegimen(UvRegimenRequest request)
    {
        var paGrade = request.PaGrade.Trim().ToUpperInvariant();
        var multiplier = request.PostLaserActive ? PostLaserPhotosensitivityMultiplier : 1.0m;
        var guardDays = request.PostLaserActive ? PostProcedureGuardDays : 0;
        var procedureType = request.PostLaserActive
            ? (string.IsNullOrWhiteSpace(request.ProcedureType) || request.ProcedureType.Equals("None", StringComparison.OrdinalIgnoreCase)
                ? "PicoSure-755"
                : request.ProcedureType.Trim())
            : "None";

        var medJ = GetMedJoulesPerM2(request.Fitzpatrick);
        var unprotectedMed = Math.Max(
            3,
            (int)Math.Round(medJ / (request.PeakUvIndex * ErythemalJoulesPerMinPerUvi), MidpointRounding.AwayFromZero));

        var effectiveSafeMed = Math.Max(
            3,
            (int)Math.Round(unprotectedMed * multiplier, MidpointRounding.AwayFromZero));

        var spfMultiplier = request.SpfRating switch
        {
            50 => 13.5m,
            30 => 9.0m,
            _ => 5.5m,
        };

        var uvaPct = paGrade switch
        {
            "PA++++" => 94,
            "PA+++" => 88,
            _ => 75,
        };

        var protectedCap = Math.Min(
            480,
            Math.Max(effectiveSafeMed, (int)Math.Round(effectiveSafeMed * spfMultiplier, MidpointRounding.AwayFromZero)));

        var baseReapply = request.SpfRating switch
        {
            50 => 120,
            30 => 105,
            _ => 75,
        };
        var uvPenalty = request.PeakUvIndex >= 10 ? 15 : request.PeakUvIndex >= 8 ? 10 : 0;
        var rawInterval = (baseReapply - uvPenalty) * (request.PostLaserActive ? 0.75m : 1.0m);
        var rounded5 = (int)Math.Round(rawInterval / 5m, MidpointRounding.AwayFromZero) * 5;
        var reapplyInterval = Math.Min(Math.Clamp(rounded5, 45, 120), Math.Max(45, protectedCap));

        // Build reapplication schedule (07:30 -> 16:30)
        var schedule = new List<ReapplicationSlot>();
        const int startMin = 7 * 60 + 30;
        const int endMin = 16 * 60 + 30;
        for (var t = startMin; t <= endMin; t += reapplyInterval)
        {
            var hourDec = Math.Round((decimal)t / 60m, 2);
            var uvAtSlot = Math.Round((decimal)(request.PeakUvIndex * ComputeSolarElevationFactor((double)hourDec)), 1);
            if (t == startMin || uvAtSlot >= 1.5m)
            {
                schedule.Add(new ReapplicationSlot(
                    TimeLabel: $"{t / 60:D2}:{t % 60:D2}",
                    HourDecimal: hourDec,
                    UvAtSlot: uvAtSlot));
            }
        }

        var reapplyRoundedHours = schedule
            .Select(s => (int)Math.Round(s.HourDecimal, MidpointRounding.AwayFromZero))
            .ToHashSet();

        // Build 13-point diurnal UV curve (06:00 - 18:00)
        var diurnalCurve = new List<DiurnalUvPoint>(13);
        for (var hour = 6; hour <= 18; hour++)
        {
            var uvAtHour = Math.Round((decimal)(request.PeakUvIndex * ComputeSolarElevationFactor(hour)), 1);
            var safeUv = Math.Max(0.5m, uvAtHour);
            var rawHourMed = medJ / (safeUv * ErythemalJoulesPerMinPerUvi);
            var safeMedAtHour = Math.Clamp(
                (int)Math.Round(rawHourMed * multiplier, MidpointRounding.AwayFromZero),
                3,
                240);
            var protectedAtHour = Math.Min(
                480,
                (int)Math.Round(safeMedAtHour * spfMultiplier, MidpointRounding.AwayFromZero));

            diurnalCurve.Add(new DiurnalUvPoint(
                Hour: hour,
                TimeLabel: $"{hour:D2}:00",
                UvIndex: uvAtHour,
                SafeMedMinutes: safeMedAtHour,
                ProtectedSafeMinutes: protectedAtHour,
                ReapplyMarker: reapplyRoundedHours.Contains(hour)));
        }

        // Melanin PIH Risk
        var spfCredit = request.SpfRating switch { 50 => 16, 30 => 9, _ => 3 };
        var paCredit = paGrade switch { "PA++++" => 14, "PA+++" => 8, _ => 2 };
        var rawPih = (int)Math.Round(
            GetPihBaseline(request.Fitzpatrick) +
            request.PeakUvIndex * 2.4m +
            (request.PostLaserActive ? 28m : 0m) -
            spfCredit -
            paCredit,
            MidpointRounding.AwayFromZero);
        var pihScore = Math.Clamp(rawPih, 5, 99);
        var pihGrade = pihScore switch
        {
            >= 75 => PihRiskGrade.Critical,
            >= 55 => PihRiskGrade.High,
            >= 30 => PihRiskGrade.Moderate,
            _ => PihRiskGrade.Low,
        };

        var protocol = BuildSkincareProtocol(request.Fitzpatrick, request.PeakUvIndex, request.SpfRating, paGrade, request.PostLaserActive, reapplyInterval, uvaPct);
        var alerts = BuildClinicalAlerts(request.Fitzpatrick, request.PeakUvIndex, request.SpfRating, paGrade, request.PostLaserActive, pihGrade);

        var modeTag = request.PostLaserActive ? "POSTLASER" : "STD";
        var protocolCode = $"LUM-UV-F{(int)request.Fitzpatrick}-UV{request.PeakUvIndex}-SPF{request.SpfRating}-{modeTag}";

        return new UvRegimenResponse(
            ProtocolCode: protocolCode,
            Fitzpatrick: request.Fitzpatrick,
            PeakUvIndex: request.PeakUvIndex,
            SpfRating: request.SpfRating,
            PaGrade: paGrade,
            PostLaserActive: request.PostLaserActive,
            ProcedureType: procedureType,
            PhotosensitivityMultiplier: multiplier,
            PostProcedureGuardDays: guardDays,
            MedThresholdJoulesPerM2: medJ,
            UnprotectedMedMinutes: unprotectedMed,
            EffectiveSafeMedMinutes: effectiveSafeMed,
            ProtectedExposureCapMinutes: protectedCap,
            UvaProtectionPct: uvaPct,
            ReapplicationIntervalMinutes: reapplyInterval,
            ReapplicationSchedule: schedule,
            PihRiskScore: pihScore,
            PihRiskGrade: pihGrade,
            DiurnalCurve: diurnalCurve,
            SkincareProtocol: protocol,
            ClinicalAlerts: alerts);
    }

    private static List<SkincareRegimenStep> BuildSkincareProtocol(
        FitzpatrickType fitzpatrick,
        int peakUvIndex,
        int spfRating,
        string paGrade,
        bool postLaserActive,
        int reapplyInterval,
        int uvaPct)
    {
        var elevatedMelanin = fitzpatrick >= FitzpatrickType.IV;
        var spfLabel = spfRating == 50 ? "50+" : spfRating.ToString();

        if (postLaserActive)
        {
            return
            [
                new("AM", "Acid-Free Barrier Seal & Tyrosinase Calm", "5% Panthenol B5 · Madecassoside · 3% Tranexamic Acid",
                    "Suspend low-pH L-Ascorbic Acid for 14 days post-PicoSure/CO2 to prevent barrier stinging and cytokine-induced melanocyte rebound."),
                new("SHIELD", "Pure Mineral Zinc + Iron Oxide HEV Shield",
                    elevatedMelanin
                        ? "20% Non-Nano Zinc Oxide · Iron Oxides (HEV Block) · SPF 50+ PA++++"
                        : "18% Non-Nano Zinc Oxide · 1% Ectoin · SPF 50+ PA++++",
                    $"Apply 2 finger-lengths (~1.2g) across face & neck. Active selection SPF {spfLabel} {paGrade} — mineral-only shield mandatory for 14 days."),
                new("MIDDAY", $"Reapply Every {reapplyInterval} Min & Thermal Cooling",
                    "Swiss Isotonic Thermal Mist · Mineral SPF 50+ Fluid",
                    peakUvIndex >= 9
                        ? "Avoid direct noon solar zenith (10:00-15:00); pair with UPF 50+ hat and UV400 eyewear outdoors."
                        : "Blot sebum gently before reapplication; minimize mechanical friction over freshly treated laser zones."),
                new("PM", "Nocturnal Cellular Repair & 14-Day Retinoid Washout",
                    "Swiss Exosome Peptide Balm · Ceramide NP 3:1:1 · Squalane",
                    "Sulfate-free pH 5.5 cleanse. Strictly suspend Retinol, Tretinoin, and AHA/BHA exfoliants for at least 14 days."),
            ];
        }

        return
        [
            new("AM", "Photoprotective Antioxidant & ROS Neutralization",
                elevatedMelanin
                    ? "5% Niacinamide · 2% Tranexamic · 10% THD Vitamin C"
                    : "15% L-Ascorbic Acid · 0.5% Ferulic · 1% Tocopherol",
                "Enhances endogenous UVA free-radical scavenging up to 4x when layered underneath broad-spectrum SPF."),
            new("SHIELD", "Hybrid Broad-Spectrum UVA1 + UVB Photoprotection",
                $"Tinosorb S/M · Uvinul A Plus · SPF {spfLabel} {paGrade}",
                $"Blocks ~{uvaPct}% of long-wave UVA irradiance. Apply 15 minutes pre-exposure at 2 mg/cm^2."),
            new("MIDDAY", $"Photostable Reapplication Every {reapplyInterval} Min",
                "Luminous Fluid SPF 50+ · Urban Anti-Pollution Ectoin",
                peakUvIndex >= 9
                    ? "Extreme tropical irradiance detected: adhere strictly to midday reapplication timestamps across 10:30-14:30."
                    : "Refresh UV film prior to afternoon transit to offset sebum breakdown and photodegradation."),
            new("PM", "Evening Barrier Repair & Pigment Stabilization",
                elevatedMelanin
                    ? "10% Azelaic Acid · 4% Niacinamide · Ceramide Complex"
                    : "0.05% Encapsulated Retinaldehyde · Repair Peptides",
                "Double-cleanse UV filters thoroughly before locking moisture with Swiss biomimetic lipids."),
        ];
    }

    private static List<ContraindicationAlert> BuildClinicalAlerts(
        FitzpatrickType fitzpatrick,
        int peakUvIndex,
        int spfRating,
        string paGrade,
        bool postLaserActive,
        PihRiskGrade pihGrade)
    {
        var alerts = new List<ContraindicationAlert>();

        if (postLaserActive)
        {
            alerts.Add(new ContraindicationAlert(
                Code: "POST_LASER_045X_SENSITIVITY_ACTIVE",
                Severity: WarningSeverity.Critical,
                Title: "Post-Laser / Post-Peel Photosensitivity Guard (0.45x Threshold · 14 Days)",
                Detail: "Minimal Erythema Dose (MED) safe exposure threshold is reduced to 45% for 14 days post-PicoSure/CO2/Peel to prevent rebound hyperpigmentation."));

            if (spfRating < 50 || paGrade != "PA++++")
            {
                alerts.Add(new ContraindicationAlert(
                    Code: "POST_LASER_SPF50_PA4_REQUIRED",
                    Severity: WarningSeverity.Critical,
                    Title: "Mandatory Upgrade Required: Switch to SPF 50+ PA++++",
                    Detail: $"Current filter selection (SPF {spfRating} {paGrade}) falls below Swiss post-procedure UVA1 protection standards."));
            }
        }

        if (peakUvIndex >= 10)
        {
            alerts.Add(new ContraindicationAlert(
                Code: "EXTREME_TROPICAL_UV_PEAK",
                Severity: WarningSeverity.Caution,
                Title: $"Extreme Tropical UV Irradiance (UV {peakUvIndex}) · 10:30-14:30 Window",
                Detail: "Equatorial noon UVA1/UVB reaches extreme biological load. Minimize direct sun exposure and follow shortened reapplication cadence."));
        }

        if (pihGrade is PihRiskGrade.High or PihRiskGrade.Critical)
        {
            alerts.Add(new ContraindicationAlert(
                Code: "ELEVATED_MELANIN_PIH_ALERT",
                Severity: pihGrade == PihRiskGrade.Critical ? WarningSeverity.Critical : WarningSeverity.Caution,
                Title: $"{pihGrade.ToString().ToUpperInvariant()} Melanin PIH Risk (Fitzpatrick {fitzpatrick})",
                Detail: "Combine broad-spectrum UV filters with Iron Oxide tinted mineral shield to suppress HEV visible-light melanogenesis."));
        }

        if (alerts.Count == 0)
        {
            alerts.Add(new ContraindicationAlert(
                Code: "CLINICAL_PHOTOPROTECTION_OPTIMAL",
                Severity: WarningSeverity.Info,
                Title: "Photoprotection Profile Verified to Swiss Clinical Standard",
                Detail: "UVA/UVB protection aligns well with Fitzpatrick phototype and ambient UV index."));
        }

        return alerts;
    }
}
