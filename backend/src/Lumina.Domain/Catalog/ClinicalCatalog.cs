using Lumina.Domain.Models;

namespace Lumina.Domain.Catalog;

public static class ClinicalCatalog
{
    public static IReadOnlyList<TreatmentCatalogItem> Treatments { get; } =
    [
        new(
            Id: "veneer-emax",
            Code: "DEN-01",
            Name: "Swiss E.max Porcelain Veneer (16 Units)",
            Category: TreatmentCategory.Dental,
            PriceVnd: 128_000_000,
            DurationMinutes: 90,
            DeviceClass: DeviceClass.OpticalDental,
            FitzpatrickMin: FitzpatrickType.I,
            FitzpatrickMax: FitzpatrickType.VI,
            MinRecoveryDays: 0,
            DowntimeDays: 0,
            LeadDoctorId: "dr-elena-vu",
            RequiredRoomType: RoomType.DentalSuite),
        new(
            Id: "invisalign-diamond",
            Code: "DEN-02",
            Name: "Invisalign Diamond 3D Comprehensive",
            Category: TreatmentCategory.Dental,
            PriceVnd: 98_000_000,
            DurationMinutes: 60,
            DeviceClass: DeviceClass.OpticalDental,
            FitzpatrickMin: FitzpatrickType.I,
            FitzpatrickMax: FitzpatrickType.VI,
            MinRecoveryDays: 0,
            DowntimeDays: 0,
            LeadDoctorId: "dr-marc-nguyen",
            RequiredRoomType: RoomType.DentalSuite),
        new(
            Id: "swiss-gbt-whitening",
            Code: "DEN-03",
            Name: "Swiss EMS Biofilm & Zoom WhiteSpeed",
            Category: TreatmentCategory.Dental,
            PriceVnd: 12_800_000,
            DurationMinutes: 60,
            DeviceClass: DeviceClass.OpticalDental,
            FitzpatrickMin: FitzpatrickType.I,
            FitzpatrickMax: FitzpatrickType.VI,
            MinRecoveryDays: 0,
            DowntimeDays: 0,
            LeadDoctorId: "dr-elena-vu",
            RequiredRoomType: RoomType.DentalSuite),
        new(
            Id: "picosure-pro",
            Code: "DER-01",
            Name: "PicoSure Pro 755nm Glass Skin",
            Category: TreatmentCategory.Dermatology,
            PriceVnd: 18_500_000,
            DurationMinutes: 45,
            DeviceClass: DeviceClass.PicosecondLaser755,
            FitzpatrickMin: FitzpatrickType.I,
            FitzpatrickMax: FitzpatrickType.IV,
            MinRecoveryDays: 21,
            DowntimeDays: 1,
            LeadDoctorId: "dr-claire-tran",
            RequiredRoomType: RoomType.LaserSuite),
        new(
            Id: "sylfirm-exosome",
            Code: "DER-02",
            Name: "Sylfirm X Dual-RF + Swiss Exosome",
            Category: TreatmentCategory.Dermatology,
            PriceVnd: 24_000_000,
            DurationMinutes: 75,
            DeviceClass: DeviceClass.DualWaveMicroneedleRf,
            FitzpatrickMin: FitzpatrickType.I,
            FitzpatrickMax: FitzpatrickType.VI,
            MinRecoveryDays: 21,
            DowntimeDays: 1,
            LeadDoctorId: "dr-claire-tran",
            RequiredRoomType: RoomType.LaserSuite),
        new(
            Id: "hydrafacial-md",
            Code: "DER-03",
            Name: "HydraFacial Syndeo MD Platinum",
            Category: TreatmentCategory.Dermatology,
            PriceVnd: 8_500_000,
            DurationMinutes: 60,
            DeviceClass: DeviceClass.VortexHydroLed,
            FitzpatrickMin: FitzpatrickType.I,
            FitzpatrickMax: FitzpatrickType.VI,
            MinRecoveryDays: 3,
            DowntimeDays: 0,
            LeadDoctorId: "dr-claire-tran",
            RequiredRoomType: RoomType.HydraSuite),
        new(
            Id: "swiss-clinical-peel",
            Code: "DER-04",
            Name: "Swiss TCA/Mandelic Barrier Clinical Peel",
            Category: TreatmentCategory.Dermatology,
            PriceVnd: 6_500_000,
            DurationMinutes: 45,
            DeviceClass: DeviceClass.ClinicalPeel,
            FitzpatrickMin: FitzpatrickType.I,
            FitzpatrickMax: FitzpatrickType.IV,
            MinRecoveryDays: 14,
            DowntimeDays: 2,
            LeadDoctorId: "dr-claire-tran",
            RequiredRoomType: RoomType.LaserSuite),
        new(
            Id: "ultherapy-prime",
            Code: "REJ-01",
            Name: "Ultherapy Prime Micro-Ultrasound",
            Category: TreatmentCategory.Rejuvenation,
            PriceVnd: 68_000_000,
            DurationMinutes: 90,
            DeviceClass: DeviceClass.MicroUltrasoundSmas,
            FitzpatrickMin: FitzpatrickType.I,
            FitzpatrickMax: FitzpatrickType.VI,
            MinRecoveryDays: 28,
            DowntimeDays: 0,
            LeadDoctorId: "dr-julian-le",
            RequiredRoomType: RoomType.RejuvenationSuite),
        new(
            Id: "thermage-flx",
            Code: "REJ-02",
            Name: "Thermage FLX 4.0 Gold Tip (900 Rep)",
            Category: TreatmentCategory.Rejuvenation,
            PriceVnd: 54_000_000,
            DurationMinutes: 75,
            DeviceClass: DeviceClass.MonopolarRf,
            FitzpatrickMin: FitzpatrickType.I,
            FitzpatrickMax: FitzpatrickType.VI,
            MinRecoveryDays: 21,
            DowntimeDays: 0,
            LeadDoctorId: "dr-julian-le",
            RequiredRoomType: RoomType.RejuvenationSuite),
    ];

    public static IReadOnlyList<DoctorProfile> Doctors { get; } =
    [
        new("dr-elena-vu", "BS. CKII Elena Vu Minh Anh", TreatmentCategory.Dental, ["q1-thaodien", "q3-pasteur"]),
        new("dr-marc-nguyen", "BS. ThS. Marc Nguyen Hoang Quan", TreatmentCategory.Dental, ["q1-thaodien", "q3-pasteur", "hn-hoankiem"]),
        new("dr-claire-tran", "BS. CKI Claire Tran Ngoc Diep", TreatmentCategory.Dermatology, ["q1-thaodien", "hn-hoankiem"]),
        new("dr-julian-le", "BS. CKII Julian Le Quoc Bao", TreatmentCategory.Rejuvenation, ["q1-thaodien", "q3-pasteur", "hn-hoankiem"]),
    ];

    public static IReadOnlyList<ClinicalRoom> Rooms { get; } =
    [
        new("room-laser-01", "q1-thaodien", "Suite L1 · Cynosure PicoSure Pro", RoomType.LaserSuite),
        new("room-laser-02", "q1-thaodien", "Suite L2 · Sylfirm X Dual-RF", RoomType.LaserSuite),
        new("room-hydra-01", "q1-thaodien", "Suite H1 · HydraFacial Syndeo MD", RoomType.HydraSuite),
        new("room-rejuv-01", "q1-thaodien", "Suite R1 · Ultherapy Prime & Thermage FLX", RoomType.RejuvenationSuite),
        new("room-dental-01", "q1-thaodien", "Suite D1 · Swiss DSD & iTero 5D", RoomType.DentalSuite),
        new("room-laser-q3", "q3-pasteur", "Pasteur Suite L1 · Laser & RF", RoomType.LaserSuite),
        new("room-laser-hn", "hn-hoankiem", "Hoan Kiem Suite L1 · Laser & RF", RoomType.LaserSuite),
    ];

    private static readonly Dictionary<string, TreatmentCatalogItem> TreatmentIndex =
        Treatments.ToDictionary(t => t.Id, StringComparer.OrdinalIgnoreCase);

    private static readonly Dictionary<string, DoctorProfile> DoctorIndex =
        Doctors.ToDictionary(d => d.Id, StringComparer.OrdinalIgnoreCase);

    private static readonly Dictionary<string, ClinicalRoom> RoomIndex =
        Rooms.ToDictionary(r => r.Id, StringComparer.OrdinalIgnoreCase);

    public static TreatmentCatalogItem? FindTreatment(string id) =>
        TreatmentIndex.GetValueOrDefault(id);

    public static DoctorProfile? FindDoctor(string id) =>
        DoctorIndex.GetValueOrDefault(id);

    public static ClinicalRoom? FindRoom(string id) =>
        RoomIndex.GetValueOrDefault(id);
}
