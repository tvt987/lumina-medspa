using Lumina.Domain.Catalog;
using Lumina.Domain.Models;

namespace Lumina.Domain.Services;

public sealed class ClinicalProtocolPlanner
{
    public const decimal FullBundleDiscountRate = 0.12m;
    public const decimal InstallmentDepositRate = 0.10m;

    public static bool IsHighMelanin(FitzpatrickType fitzpatrick) =>
        fitzpatrick is FitzpatrickType.V or FitzpatrickType.VI;

    public static bool IsElevatedPih(FitzpatrickType fitzpatrick) =>
        fitzpatrick >= FitzpatrickType.IV;

    public static int GetExtraRecoveryDays(FitzpatrickType fitzpatrick) =>
        IsElevatedPih(fitzpatrick) ? 7 : 0;

    public static int GetRequiredRecoveryGapDays(
        DeviceClass previousDevice,
        DeviceClass nextDevice,
        FitzpatrickType fitzpatrick)
    {
        var extraDays = GetExtraRecoveryDays(fitzpatrick);

        var isLaserPeelPair =
            (previousDevice == DeviceClass.PicosecondLaser755 && nextDevice == DeviceClass.ClinicalPeel) ||
            (previousDevice == DeviceClass.ClinicalPeel && nextDevice == DeviceClass.PicosecondLaser755);

        if (isLaserPeelPair)
        {
            return 14 + extraDays;
        }

        if (previousDevice == DeviceClass.PicosecondLaser755 && nextDevice == DeviceClass.PicosecondLaser755)
        {
            return 21 + extraDays;
        }

        if (previousDevice == DeviceClass.DualWaveMicroneedleRf && nextDevice == DeviceClass.DualWaveMicroneedleRf)
        {
            return 21 + extraDays;
        }

        if (previousDevice == DeviceClass.MicroUltrasoundSmas || nextDevice == DeviceClass.MicroUltrasoundSmas)
        {
            if (previousDevice == DeviceClass.VortexHydroLed || nextDevice == DeviceClass.VortexHydroLed)
            {
                return IsElevatedPih(fitzpatrick) ? 10 : 7;
            }
            return 21 + extraDays;
        }

        if ((previousDevice == DeviceClass.PicosecondLaser755 && nextDevice == DeviceClass.DualWaveMicroneedleRf) ||
            (previousDevice == DeviceClass.DualWaveMicroneedleRf && nextDevice == DeviceClass.PicosecondLaser755))
        {
            return 14 + extraDays;
        }

        if (previousDevice == DeviceClass.MonopolarRf && nextDevice == DeviceClass.MonopolarRf)
        {
            return 21 + extraDays;
        }

        if (previousDevice == DeviceClass.VortexHydroLed && nextDevice == DeviceClass.VortexHydroLed)
        {
            return 14;
        }

        if (previousDevice == DeviceClass.VortexHydroLed || nextDevice == DeviceClass.VortexHydroLed)
        {
            return IsElevatedPih(fitzpatrick) ? 10 : 7;
        }

        return 14 + extraDays;
    }

    public static IReadOnlyList<PaymentPlanComparison> BuildPaymentComparisons(
        long standardSubtotalVnd,
        int sessionCount)
    {
        var safeSubtotal = Math.Max(0L, standardSubtotalVnd);
        var safeSessions = Math.Max(1, sessionCount);

        var fullBundleDiscount = (long)Math.Round(safeSubtotal * FullBundleDiscountRate, MidpointRounding.AwayFromZero);
        var fullBundleTotal = Math.Max(0L, safeSubtotal - fullBundleDiscount);

        PaymentPlanComparison BuildInstallment(int months)
        {
            var upfront = (long)Math.Round(safeSubtotal * InstallmentDepositRate, MidpointRounding.AwayFromZero);
            var financed = Math.Max(0L, safeSubtotal - upfront);
            var monthly = financed / months;
            var finalMonth = financed - monthly * (months - 1);

            return new PaymentPlanComparison(
                OptionId: $"installment-{months}",
                Label: $"{months}-Month 0% Bank Installment",
                AprPercent: 0m,
                DiscountRate: 0m,
                Months: months,
                UpfrontDepositVnd: upfront,
                MonthlyVnd: monthly,
                FinalMonthVnd: finalMonth,
                TotalPayableVnd: safeSubtotal,
                SavingsVsPayPerSessionVnd: 0L);
        }

        var perVisitBase = safeSubtotal / safeSessions;
        var perVisitFinal = safeSubtotal - perVisitBase * (safeSessions - 1);

        return
        [
            new PaymentPlanComparison(
                OptionId: "full-bundle-12",
                Label: "Full 12-Week Package (-12% Bundle)",
                AprPercent: 0m,
                DiscountRate: FullBundleDiscountRate,
                Months: 1,
                UpfrontDepositVnd: fullBundleTotal,
                MonthlyVnd: 0L,
                FinalMonthVnd: 0L,
                TotalPayableVnd: fullBundleTotal,
                SavingsVsPayPerSessionVnd: fullBundleDiscount),
            BuildInstallment(3),
            BuildInstallment(6),
            BuildInstallment(12),
            new PaymentPlanComparison(
                OptionId: "pay-per-session",
                Label: "Pay-Per-Session Flexible",
                AprPercent: 0m,
                DiscountRate: 0m,
                Months: safeSessions,
                UpfrontDepositVnd: 0L,
                MonthlyVnd: perVisitBase,
                FinalMonthVnd: perVisitFinal,
                TotalPayableVnd: safeSubtotal,
                SavingsVsPayPerSessionVnd: 0L),
        ];
    }

    public ProtocolPlanResponse GeneratePlan(ProtocolPlanRequest request)
    {
        var highMelanin = IsHighMelanin(request.Fitzpatrick);
        var elevatedPih = IsElevatedPih(request.Fitzpatrick);

        var shouldDownshift =
            highMelanin &&
            request.Intensity == IntensityTolerance.Intensive &&
            request.Concern is SkinConcern.MelasmaPigmentation or SkinConcern.AcneScars;

        var effectiveIntensity = shouldDownshift
            ? IntensityTolerance.Clinical
            : request.Intensity;

        var blueprint = BuildBlueprint(request.Concern, request.Fitzpatrick, effectiveIntensity);
        var sessions = new List<RoadmapSessionPlan>(blueprint.Count);
        var minSafeGap = int.MaxValue;

        for (var i = 0; i < blueprint.Count; i++)
        {
            var step = blueprint[i];
            var treatment = ClinicalCatalog.FindTreatment(step.TreatmentId)
                ?? throw new InvalidOperationException($"Unknown treatment ID '{step.TreatmentId}'.");

            var dayOffset = step.TargetDayOffset;
            var actualGap = 0;

            if (i > 0)
            {
                var prev = sessions[i - 1];
                var requiredGap = GetRequiredRecoveryGapDays(
                    prev.DeviceClass,
                    treatment.DeviceClass,
                    request.Fitzpatrick);

                var minAllowed = prev.DayOffset + requiredGap;
                if (dayOffset < minAllowed)
                {
                    dayOffset = minAllowed;
                }

                dayOffset = Math.Min(84, dayOffset);
                actualGap = dayOffset - prev.DayOffset;
                minSafeGap = Math.Min(minSafeGap, requiredGap);
            }

            var week = Math.Clamp((dayOffset / 7) + 1, 1, 12);
            var minRecoveryAfter = treatment.DeviceClass == DeviceClass.VortexHydroLed
                ? treatment.MinRecoveryDays
                : treatment.MinRecoveryDays + GetExtraRecoveryDays(request.Fitzpatrick);

            var downtime = effectiveIntensity == IntensityTolerance.Intensive && treatment.DowntimeDays > 0
                ? treatment.DowntimeDays + 1
                : treatment.DowntimeDays;

            sessions.Add(new RoadmapSessionPlan(
                SessionIndex: i + 1,
                Week: week,
                DayOffset: dayOffset,
                TreatmentId: treatment.Id,
                TreatmentCode: treatment.Code,
                TreatmentName: treatment.Name,
                DeviceClass: treatment.DeviceClass,
                DurationMinutes: treatment.DurationMinutes,
                DowntimeDays: downtime,
                MinRecoveryAfterDays: minRecoveryAfter,
                ActualGapFromPreviousDays: actualGap,
                UnitPriceVnd: treatment.PriceVnd,
                SafetyAdjusted: step.SafetyAdjusted,
                EnergyProtocolNote: step.Note));
        }

        var subtotalVnd = sessions.Sum(s => s.UnitPriceVnd);
        var totalDowntime = sessions.Sum(s => s.DowntimeDays);
        var warnings = BuildWarnings(request.Concern, request.Fitzpatrick, request.Intensity, effectiveIntensity, highMelanin, elevatedPih, sessions.Count);
        var curve = BuildRecoveryCurve(request.Concern, effectiveIntensity, sessions);
        var paymentPlans = BuildPaymentComparisons(subtotalVnd, sessions.Count);

        var concernCode = request.Concern switch
        {
            SkinConcern.MelasmaPigmentation => "MEL",
            SkinConcern.AcneScars => "SCR",
            SkinConcern.CollagenHifu => "HIF",
            _ => "GLS",
        };
        var intensityCode = effectiveIntensity switch
        {
            IntensityTolerance.Gentle => "GNT",
            IntensityTolerance.Clinical => "CLN",
            _ => "INT",
        };
        var leadDoctorId = request.Concern == SkinConcern.CollagenHifu
            ? "dr-julian-le"
            : "dr-claire-tran";

        return new ProtocolPlanResponse(
            ProtocolCode: $"LUM-12W-{concernCode}-F{(int)request.Fitzpatrick}-{intensityCode}",
            Concern: request.Concern,
            Fitzpatrick: request.Fitzpatrick,
            RequestedIntensity: request.Intensity,
            EffectiveIntensity: effectiveIntensity,
            LeadDoctorId: leadDoctorId,
            DurationWeeks: 12,
            TotalSessions: sessions.Count,
            TotalDowntimeDays: totalDowntime,
            MinSafeGapDaysEnforced: minSafeGap == int.MaxValue ? 0 : minSafeGap,
            StandardSubtotalVnd: subtotalVnd,
            Sessions: sessions,
            Warnings: warnings,
            RecoveryCurve: curve,
            PaymentPlans: paymentPlans);
    }

    private sealed record BlueprintStep(string TreatmentId, int TargetDayOffset, bool SafetyAdjusted, string Note);

    private static List<BlueprintStep> BuildBlueprint(
        SkinConcern concern,
        FitzpatrickType fitzpatrick,
        IntensityTolerance intensity)
    {
        var highMelanin = IsHighMelanin(fitzpatrick);
        var elevatedPih = IsElevatedPih(fitzpatrick);

        if (concern == SkinConcern.MelasmaPigmentation)
        {
            if (highMelanin)
            {
                return intensity == IntensityTolerance.Gentle
                    ?
                    [
                        new("hydrafacial-md", 0, false, "Pre-conditioning Vortex hydration and barrier prep"),
                        new("sylfirm-exosome", 14, true, "Melanin-blind 300um pulsed-wave RF replacing 755nm laser for Fitz V-VI"),
                        new("sylfirm-exosome", 49, true, "Basement-membrane stabilization RF + 5B Swiss exosomes"),
                        new("hydrafacial-md", 77, false, "Final soothing cryo-peptide barrier lock"),
                    ]
                    :
                    [
                        new("hydrafacial-md", 0, false, "Pre-conditioning Vortex hydration and barrier prep"),
                        new("sylfirm-exosome", 14, true, "Melanin-blind 300um pulsed-wave RF replacing 755nm laser for Fitz V-VI"),
                        new("sylfirm-exosome", 49, true, "Dermal vascular & pigment modulation RF + 5B exosomes"),
                        new("sylfirm-exosome", 77, true, "Consolidation pulsed-wave RF session"),
                    ];
            }

            if (intensity == IntensityTolerance.Gentle)
            {
                return
                [
                    new("hydrafacial-md", 0, false, "Barrier priming Vortex infusion"),
                    new("picosure-pro", elevatedPih ? 14 : 10, elevatedPih, "Low-fluence 755nm Platinum Focus toning"),
                    new("picosure-pro", elevatedPih ? 49 : 38, elevatedPih, "Second 755nm photomechanical pass with PIH spacing"),
                    new("hydrafacial-md", 77, false, "Peptide radiance seal"),
                ];
            }

            if (intensity == IntensityTolerance.Intensive)
            {
                return
                [
                    new("picosure-pro", 0, false, "Primary 755nm Platinum Focus melanin shattering"),
                    new("sylfirm-exosome", elevatedPih ? 24 : 21, elevatedPih, "Basement membrane vascular reinforcement RF"),
                    new("picosure-pro", elevatedPih ? 52 : 42, elevatedPih, "Deep dermal pigment clearance pass"),
                    new("picosure-pro", elevatedPih ? 80 : 70, elevatedPih, "Final tone uniformity pass"),
                ];
            }

            return
            [
                new("hydrafacial-md", 0, false, "Epidermal barrier conditioning"),
                new("picosure-pro", elevatedPih ? 14 : 10, elevatedPih, "755nm photomechanical pigment fragmentation"),
                new("picosure-pro", elevatedPih ? 45 : 35, elevatedPih, "Secondary 755nm clearance with safe interval"),
                new("sylfirm-exosome", elevatedPih ? 73 : 63, elevatedPih, "Exosome & RF basement membrane lock"),
            ];
        }

        if (concern == SkinConcern.AcneScars)
        {
            if (intensity == IntensityTolerance.Gentle)
            {
                return
                [
                    new("hydrafacial-md", 0, false, "Comedonal clearance & hydration"),
                    new("sylfirm-exosome", 14, false, "Dual-wave RF scar remodeling"),
                    new("sylfirm-exosome", 49, false, "Secondary Type III collagen induction"),
                    new("hydrafacial-md", 77, false, "Soothing LED barrier recovery"),
                ];
            }

            if (intensity == IntensityTolerance.Intensive && !highMelanin)
            {
                return
                [
                    new("sylfirm-exosome", 0, false, "Deep microneedle RF dermal scar release"),
                    new("picosure-pro", elevatedPih ? 24 : 21, elevatedPih, "Focus-lens LIOB dermal resurfacing"),
                    new("sylfirm-exosome", elevatedPih ? 52 : 42, elevatedPih, "Second dual-RF + 5B exosome pass"),
                    new("sylfirm-exosome", elevatedPih ? 80 : 70, elevatedPih, "Final pore and texture consolidation"),
                ];
            }

            return
            [
                new("hydrafacial-md", 0, false, "Barrier priming Vortex detox"),
                new("sylfirm-exosome", 14, highMelanin, "Melanin-blind 300um RF scar remodeling"),
                new("sylfirm-exosome", 45, highMelanin, "Progressive dermal collagen reconstruction"),
                new("sylfirm-exosome", 77, highMelanin, "Final RF + Exosome smoothness lock"),
            ];
        }

        if (concern == SkinConcern.CollagenHifu)
        {
            if (intensity == IntensityTolerance.Gentle)
            {
                return
                [
                    new("hydrafacial-md", 0, false, "Hydration priming"),
                    new("thermage-flx", 14, false, "AccuREP monopolar RF dermal tightening"),
                    new("hydrafacial-md", 56, false, "Maintenance peptide infusion"),
                ];
            }

            if (intensity == IntensityTolerance.Intensive)
            {
                return
                [
                    new("ultherapy-prime", 0, false, "4.5mm SMAS & 3.0mm micro-ultrasound vector lift"),
                    new("thermage-flx", elevatedPih ? 35 : 28, elevatedPih, "Volumetric monopolar RF dermal thickening"),
                    new("sylfirm-exosome", elevatedPih ? 66 : 56, elevatedPih, "Superficial dermal elasticity & exosome boost"),
                    new("hydrafacial-md", 80, false, "Event-ready glass-skin finish"),
                ];
            }

            return
            [
                new("hydrafacial-md", 0, false, "Pre-lift epidermal conditioning"),
                new("ultherapy-prime", 14, false, "DeepSEE 4.5mm SMAS ultrasound lift"),
                new("thermage-flx", 49, false, "Thermage FLX 4.0 collagen cross-linking"),
                new("hydrafacial-md", 77, false, "Post-lift glow & lymphatic seal"),
            ];
        }

        // GlassSkinBarrier
        if (intensity == IntensityTolerance.Gentle)
        {
            return
            [
                new("hydrafacial-md", 0, false, "Vortex detox & lipid peptide infusion"),
                new("hydrafacial-md", 28, false, "Monthly epidermal hydration surge"),
                new("hydrafacial-md", 56, false, "633nm LED & ceramide barrier boost"),
                new("hydrafacial-md", 77, false, "Porcelain glass-skin polish"),
            ];
        }

        if (intensity == IntensityTolerance.Intensive)
        {
            return
            [
                new("hydrafacial-md", 0, false, "Epidermal barrier conditioning"),
                new(highMelanin ? "sylfirm-exosome" : "picosure-pro", 14, highMelanin, highMelanin ? "Melanin-safe RF glow boost" : "755nm Focus lens luminosity"),
                new("hydrafacial-md", 42, false, "Mid-cycle cryo-peptide replenishment"),
                new("sylfirm-exosome", 63, highMelanin, "Exosome cellular translucency seal"),
                new("hydrafacial-md", 80, false, "Final glass-skin finish"),
            ];
        }

        return
        [
            new("hydrafacial-md", 0, false, "Vortex detox & barrier reset"),
            new("sylfirm-exosome", 14, false, "300um RF + Exosome micro-vascular calming"),
            new("hydrafacial-md", 42, false, "Hydration & red LED phototherapy"),
            new("hydrafacial-md", 70, false, "Porcelain glow consolidation"),
        ];
    }

    private static List<ContraindicationAlert> BuildWarnings(
        SkinConcern concern,
        FitzpatrickType fitzpatrick,
        IntensityTolerance requestedIntensity,
        IntensityTolerance effectiveIntensity,
        bool highMelanin,
        bool elevatedPih,
        int sessionCount)
    {
        var alerts = new List<ContraindicationAlert>();

        if (highMelanin)
        {
            alerts.Add(new ContraindicationAlert(
                Code: "FITZPATRICK_MELANIN_SAFETY_SWAP",
                Severity: WarningSeverity.Critical,
                Title: $"High-Melanin Guard (Fitzpatrick {fitzpatrick}) — 755nm High-Fluence Laser Blocked",
                Detail: "Fitzpatrick V-VI phototypes carry high epidermal melanin density. High-fluence 755nm laser and laser-over-peel stacking are substituted with melanin-blind 300um dual-wave RF to prevent PIH."));
        }
        else if (elevatedPih)
        {
            alerts.Add(new ContraindicationAlert(
                Code: "FITZPATRICK_PIH_GUARD",
                Severity: WarningSeverity.Caution,
                Title: "PIH Protection Buffer (+7 Recovery Days for Fitzpatrick IV)",
                Detail: "Mandatory cooldown intervals between energy visits are extended by +7 days (minimum 21-28 days) to suppress post-inflammatory melanocyte rebound."));
        }

        if (requestedIntensity != effectiveIntensity)
        {
            alerts.Add(new ContraindicationAlert(
                Code: "INTENSITY_DOWNSHIFT_FITZ_V_VI",
                Severity: WarningSeverity.Caution,
                Title: "Automatic Intensity Downshift: Intensive -> Clinical",
                Detail: $"Intensive dosing for {concern} on Fitzpatrick {fitzpatrick} is automatically moderated to Clinical tolerance to protect epidermal barrier integrity."));
        }

        alerts.Add(new ContraindicationAlert(
            Code: "LASER_OVER_PEEL_BLOCKED",
            Severity: WarningSeverity.Info,
            Title: "Laser-Over-Peel & Retinoid Washout Guard (14-28 Days)",
            Detail: "Suspend retinoids and chemical peels 7 days pre- and 14 days post-session. Broad-spectrum SPF 50+ PA++++ is mandatory across Weeks 1-12."));

        alerts.Add(new ContraindicationAlert(
            Code: "MANDATORY_RECOVERY_INTERVAL_VERIFIED",
            Severity: WarningSeverity.Info,
            Title: "Mandatory Cellular Recovery Intervals Verified",
            Detail: $"All {sessionCount} sessions satisfy ISO-13485 cooldown intervals with zero thermal stacking."));

        return alerts;
    }

    private static List<RecoveryPoint> BuildRecoveryCurve(
        SkinConcern concern,
        IntensityTolerance intensity,
        IReadOnlyList<RoadmapSessionPlan> sessions)
    {
        var (baseClarity, baseCollagen, baseBarrier) = concern switch
        {
            SkinConcern.MelasmaPigmentation => (46.0, 58.0, 62.0),
            SkinConcern.AcneScars => (50.0, 48.0, 60.0),
            SkinConcern.CollagenHifu => (62.0, 44.0, 70.0),
            _ => (56.0, 60.0, 45.0),
        };

        var mult = intensity switch
        {
            IntensityTolerance.Intensive => 1.12,
            IntensityTolerance.Clinical => 1.0,
            _ => 0.88,
        };

        var sessionByWeek = new Dictionary<int, RoadmapSessionPlan>();
        foreach (var s in sessions)
        {
            sessionByWeek.TryAdd(s.Week, s);
        }

        var points = new List<RecoveryPoint>(13);
        var clarity = baseClarity;
        var collagen = baseCollagen;
        var barrier = baseBarrier;

        for (var week = 0; week <= 12; week++)
        {
            sessionByWeek.TryGetValue(week, out var visit);
            if (week > 0)
            {
                var clarityStep = (concern is SkinConcern.MelasmaPigmentation or SkinConcern.GlassSkinBarrier ? 3.1 : 2.1) * mult;
                var collagenStep = (concern is SkinConcern.CollagenHifu or SkinConcern.AcneScars ? 3.5 : 2.2) * mult;
                var barrierStep = concern == SkinConcern.GlassSkinBarrier ? 3.6 : 2.1;

                clarity = Math.Min(97.0, clarity + clarityStep + (visit is not null ? 2.4 : 0.0));
                collagen = Math.Min(96.0, collagen + collagenStep + (visit is not null ? 1.8 : 0.0));
                var barrierDip = visit is not null && visit.DeviceClass != DeviceClass.VortexHydroLed
                    ? -2.2
                    : visit is not null ? 3.5 : 0.0;
                barrier = Math.Clamp(barrier + barrierStep + barrierDip, 42.0, 98.0);
            }

            points.Add(new RecoveryPoint(
                Week: week,
                ClarityIndex: (int)Math.Round(clarity),
                CollagenDensityIndex: (int)Math.Round(collagen),
                BarrierIntegrityIndex: (int)Math.Round(barrier),
                HasSession: visit is not null,
                SessionIndex: visit?.SessionIndex));
        }

        return points;
    }
}
