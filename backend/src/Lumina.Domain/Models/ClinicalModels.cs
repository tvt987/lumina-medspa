namespace Lumina.Domain.Models;

public enum TreatmentCategory
{
    Dental,
    Dermatology,
    Rejuvenation,
}

public enum DeviceClass
{
    OpticalDental,
    PicosecondLaser755,
    DualWaveMicroneedleRf,
    MicroUltrasoundSmas,
    MonopolarRf,
    VortexHydroLed,
    ClinicalPeel,
}

public enum SkinConcern
{
    MelasmaPigmentation,
    AcneScars,
    CollagenHifu,
    GlassSkinBarrier,
}

public enum FitzpatrickType
{
    I = 1,
    II = 2,
    III = 3,
    IV = 4,
    V = 5,
    VI = 6,
}

public enum IntensityTolerance
{
    Gentle,
    Clinical,
    Intensive,
}

public enum WarningSeverity
{
    Info,
    Caution,
    Critical,
}

public enum RoomType
{
    DentalSuite,
    LaserSuite,
    RejuvenationSuite,
    HydraSuite,
}

public sealed record TreatmentCatalogItem(
    string Id,
    string Code,
    string Name,
    TreatmentCategory Category,
    long PriceVnd,
    int DurationMinutes,
    DeviceClass DeviceClass,
    FitzpatrickType FitzpatrickMin,
    FitzpatrickType FitzpatrickMax,
    int MinRecoveryDays,
    int DowntimeDays,
    string LeadDoctorId,
    RoomType RequiredRoomType);

public sealed record DoctorProfile(
    string Id,
    string Name,
    TreatmentCategory Specialty,
    IReadOnlyList<string> BranchIds);

public sealed record ClinicalRoom(
    string Id,
    string BranchId,
    string Name,
    RoomType RoomType);

public sealed record TreatmentCatalogResponse(
    IReadOnlyList<TreatmentCatalogItem> Treatments,
    IReadOnlyList<DoctorProfile> Doctors,
    IReadOnlyList<ClinicalRoom> Rooms);

public sealed record ProtocolPlanRequest(
    SkinConcern Concern,
    FitzpatrickType Fitzpatrick,
    IntensityTolerance Intensity);

public sealed record RoadmapSessionPlan(
    int SessionIndex,
    int Week,
    int DayOffset,
    string TreatmentId,
    string TreatmentCode,
    string TreatmentName,
    DeviceClass DeviceClass,
    int DurationMinutes,
    int DowntimeDays,
    int MinRecoveryAfterDays,
    int ActualGapFromPreviousDays,
    long UnitPriceVnd,
    bool SafetyAdjusted,
    string EnergyProtocolNote);

public sealed record ContraindicationAlert(
    string Code,
    WarningSeverity Severity,
    string Title,
    string Detail);

public sealed record RecoveryPoint(
    int Week,
    int ClarityIndex,
    int CollagenDensityIndex,
    int BarrierIntegrityIndex,
    bool HasSession,
    int? SessionIndex);

public sealed record PaymentPlanComparison(
    string OptionId,
    string Label,
    decimal AprPercent,
    decimal DiscountRate,
    int Months,
    long UpfrontDepositVnd,
    long MonthlyVnd,
    long FinalMonthVnd,
    long TotalPayableVnd,
    long SavingsVsPayPerSessionVnd);

public sealed record ProtocolPlanResponse(
    string ProtocolCode,
    SkinConcern Concern,
    FitzpatrickType Fitzpatrick,
    IntensityTolerance RequestedIntensity,
    IntensityTolerance EffectiveIntensity,
    string LeadDoctorId,
    int DurationWeeks,
    int TotalSessions,
    int TotalDowntimeDays,
    int MinSafeGapDaysEnforced,
    long StandardSubtotalVnd,
    IReadOnlyList<RoadmapSessionPlan> Sessions,
    IReadOnlyList<ContraindicationAlert> Warnings,
    IReadOnlyList<RecoveryPoint> RecoveryCurve,
    IReadOnlyList<PaymentPlanComparison> PaymentPlans);

public sealed record BookAppointmentRequest(
    string BranchId,
    string DoctorId,
    string RoomId,
    string PatientId,
    string PatientName,
    string PatientPhone,
    string TreatmentId,
    DateTimeOffset StartUtc,
    FitzpatrickType? Fitzpatrick = null,
    string? Notes = null);

public sealed record AppointmentConfirmation(
    string BookingCode,
    string Status,
    string BranchId,
    string DoctorId,
    string RoomId,
    string PatientId,
    string PatientName,
    string PatientPhone,
    string TreatmentId,
    string TreatmentCode,
    string TreatmentName,
    DeviceClass DeviceClass,
    FitzpatrickType Fitzpatrick,
    DateTimeOffset StartUtc,
    DateTimeOffset EndUtc,
    int DurationMinutes,
    long PriceVnd,
    long DepositVnd,
    int MinRecoveryDays,
    DateTimeOffset CooldownUntilUtc,
    DateTimeOffset CreatedAtUtc,
    string IdempotencyKey);

public enum BookingOutcomeKind
{
    Created,
    Replayed,
    ValidationFailed,
    Contraindicated,
    Conflict,
}

public sealed record BookingOutcome(
    BookingOutcomeKind Kind,
    AppointmentConfirmation? Appointment = null,
    string? ErrorCode = null,
    string? ErrorTitle = null,
    string? ErrorDetail = null);

public enum PihRiskGrade
{
    Low,
    Moderate,
    High,
    Critical,
}

public enum CapacityHealthStatus
{
    Optimal,
    HighThroughput,
    UnderUtilized,
    DeviceBottleneck,
}

public sealed record UvRegimenRequest(
    FitzpatrickType Fitzpatrick,
    int PeakUvIndex,
    int SpfRating,
    string PaGrade,
    bool PostLaserActive,
    string? ProcedureType = null);

public sealed record DiurnalUvPoint(
    int Hour,
    string TimeLabel,
    decimal UvIndex,
    int SafeMedMinutes,
    int ProtectedSafeMinutes,
    bool ReapplyMarker);

public sealed record ReapplicationSlot(
    string TimeLabel,
    decimal HourDecimal,
    decimal UvAtSlot);

public sealed record SkincareRegimenStep(
    string Phase,
    string Title,
    string ActiveIngredients,
    string ClinicalGuidance);

public sealed record UvRegimenResponse(
    string ProtocolCode,
    FitzpatrickType Fitzpatrick,
    int PeakUvIndex,
    int SpfRating,
    string PaGrade,
    bool PostLaserActive,
    string ProcedureType,
    decimal PhotosensitivityMultiplier,
    int PostProcedureGuardDays,
    int MedThresholdJoulesPerM2,
    int UnprotectedMedMinutes,
    int EffectiveSafeMedMinutes,
    int ProtectedExposureCapMinutes,
    int UvaProtectionPct,
    int ReapplicationIntervalMinutes,
    IReadOnlyList<ReapplicationSlot> ReapplicationSchedule,
    int PihRiskScore,
    PihRiskGrade PihRiskGrade,
    IReadOnlyList<DiurnalUvPoint> DiurnalCurve,
    IReadOnlyList<SkincareRegimenStep> SkincareProtocol,
    IReadOnlyList<ContraindicationAlert> ClinicalAlerts);

public sealed record ClinicCapacityRoiRequest(
    int TreatmentSuites,
    int LaserDevices,
    int OperatingHoursPerDay,
    int UtilizationRatePct,
    int OperatingDaysPerMonth = 26);

public sealed record CapExPaybackPoint(
    int Month,
    long CumulativeLaserNetVnd,
    long RemainingLaserCapExVnd,
    bool IsPaidBack);

public sealed record ClinicCapacityRoiResponse(
    int TreatmentSuites,
    int LaserDevices,
    int EffectiveLaserSuites,
    int IdleLaserDevices,
    int OperatingHoursPerDay,
    int UtilizationRatePct,
    int OperatingDaysPerMonth,
    int MonthlyAvailableSuiteHours,
    decimal MonthlyActiveSuiteHours,
    int MonthlyLaserSessions,
    int MonthlyClinicalCareSessions,
    int MonthlyTotalSessions,
    long MonthlyLaserRevenueVnd,
    long MonthlyCareRevenueVnd,
    long MonthlyRevenueVnd,
    long MonthlyConsumablesCostVnd,
    long MonthlyGrossProfitVnd,
    decimal ConsumableMarginPct,
    long MonthlyFixedOpExVnd,
    long MonthlyCommissionAndCacVnd,
    long MonthlyTotalOpExVnd,
    long MonthlyNetOperatingProfitVnd,
    decimal OperatingMarginPct,
    long MonthlyLaserNetContributionVnd,
    long LaserCapExVnd,
    long SuiteBuildoutCapExVnd,
    long TotalCapExVnd,
    decimal? LaserCapExPaybackMonths,
    int? LaserCapExPaybackMonthNumber,
    decimal? FullClinicPaybackMonths,
    decimal BreakEvenUtilizationPct,
    CapacityHealthStatus HealthStatus,
    string BottleneckAdvisory,
    IReadOnlyList<CapExPaybackPoint> CashFlowTimeline);

public sealed record SpectralChromophorePoint(
    double WavelengthNm,
    double MelaninAbsorptionMmInv,
    double OxyhemoglobinAbsorptionMmInv,
    double WaterAbsorptionMmInv,
    double ReducedScatteringMmInv,
    double CompositeAbsorptionMmInv,
    double DiffusionPenetrationDepthMm);

public sealed record ArrheniusResult(
    double TemperatureC,
    double TemperatureK,
    double DwellSeconds,
    double Omega,
    bool ExceedsSafetyLimit);

public sealed record LaserCalibrationRequest(
    string ZoneId,
    int Fitzpatrick,
    int WavelengthNm,
    double FluenceJcm2,
    bool CryogenOn);

public sealed record LaserCalibrationResponse(
    string ZoneId,
    int Fitzpatrick,
    int WavelengthNm,
    double FluenceJcm2,
    bool CryogenOn,
    double FitzpatrickSafetyFactor,
    double SafeFluenceCeilingJcm2,
    double DiffusionPenetrationDepthMm,
    double DryEpidermalTempC,
    double PeakEpidermalTempC,
    double CryogenProtectionMarginC,
    double ArrheniusOmegaEpi,
    bool ArrheniusInterlockBlocked,
    bool InterlockBlocked,
    string ErythemaRisk);

public sealed record ChromophoreSpectrumResponse(
    int Fitzpatrick,
    IReadOnlyList<SpectralChromophorePoint> Points);
