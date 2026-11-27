using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using Lumina.Domain.Catalog;
using Lumina.Domain.Models;

namespace Lumina.Domain.Services;

/// <summary>
/// Thread-safe clinical appointment slot locking engine enforcing:
/// 1. Idempotency-Key replay (200 OK) & payload mismatch rejection (409 Conflict).
/// 2. Atomic doctor + laser/treatment room [start, end) overlap exclusion.
/// 3. Fitzpatrick phototype treatment contraindication blocking (422).
/// 4. Mandatory inter-session laser/peel/RF cooldown enforcement per patient (409).
/// </summary>
public sealed partial class AppointmentSchedulingService
{
    private readonly Lock _syncRoot = new();
    private readonly Dictionary<string, AppointmentConfirmation> _appointmentsByCode = new(StringComparer.OrdinalIgnoreCase);
    private readonly List<AppointmentConfirmation> _activeAppointments = [];
    private readonly Dictionary<string, IdempotencyEntry> _idempotencyStore = new(StringComparer.Ordinal);
    private long _sequenceCounter;

    private sealed record IdempotencyEntry(string PayloadHash, AppointmentConfirmation Confirmation);

    [GeneratedRegex(@"^\d{9,13}$")]
    private static partial Regex PhoneDigitsRegex();

    public AppointmentConfirmation? GetByBookingCode(string bookingCode)
    {
        if (string.IsNullOrWhiteSpace(bookingCode))
        {
            return null;
        }

        using (_syncRoot.EnterScope())
        {
            return _appointmentsByCode.GetValueOrDefault(bookingCode.Trim());
        }
    }

    public BookingOutcome BookAppointment(BookAppointmentRequest request, string? idempotencyKey)
    {
        if (string.IsNullOrWhiteSpace(idempotencyKey))
        {
            return new BookingOutcome(
                BookingOutcomeKind.ValidationFailed,
                ErrorCode: "IDEMPOTENCY_KEY_REQUIRED",
                ErrorTitle: "Idempotency-Key header is required",
                ErrorDetail: "Provide a unique Idempotency-Key header (4-128 characters) to safely lock clinical slots.");
        }

        var normalizedKey = idempotencyKey.Trim();
        if (normalizedKey.Length is < 4 or > 128)
        {
            return new BookingOutcome(
                BookingOutcomeKind.ValidationFailed,
                ErrorCode: "IDEMPOTENCY_KEY_INVALID",
                ErrorTitle: "Invalid Idempotency-Key length",
                ErrorDetail: "Idempotency-Key must be between 4 and 128 characters.");
        }

        var validationError = ValidateRequest(request);
        if (validationError is not null)
        {
            return validationError;
        }

        var treatment = ClinicalCatalog.FindTreatment(request.TreatmentId)!;
        var doctor = ClinicalCatalog.FindDoctor(request.DoctorId)!;
        var room = ClinicalCatalog.FindRoom(request.RoomId)!;
        var fitzpatrick = request.Fitzpatrick ?? FitzpatrickType.III;

        var startUtc = request.StartUtc.ToUniversalTime();
        var endUtc = startUtc.AddMinutes(treatment.DurationMinutes);
        var payloadHash = ComputePayloadHash(request, fitzpatrick, startUtc);

        using (_syncRoot.EnterScope())
        {
            // 1. Atomic Idempotency Check
            if (_idempotencyStore.TryGetValue(normalizedKey, out var existingEntry))
            {
                if (CryptographicOperations.FixedTimeEquals(
                    Encoding.UTF8.GetBytes(existingEntry.PayloadHash),
                    Encoding.UTF8.GetBytes(payloadHash)))
                {
                    return new BookingOutcome(BookingOutcomeKind.Replayed, Appointment: existingEntry.Confirmation);
                }

                return new BookingOutcome(
                    BookingOutcomeKind.Conflict,
                    ErrorCode: "IDEMPOTENCY_KEY_MISMATCH",
                    ErrorTitle: "Idempotency key reused with different booking payload",
                    ErrorDetail: $"Idempotency-Key '{normalizedKey}' was already committed for a different clinical reservation.");
            }

            // 2. Fitzpatrick Contraindication Guard
            if (fitzpatrick < treatment.FitzpatrickMin || fitzpatrick > treatment.FitzpatrickMax)
            {
                return new BookingOutcome(
                    BookingOutcomeKind.Contraindicated,
                    ErrorCode: "FITZPATRICK_CONTRAINDICATION",
                    ErrorTitle: $"Treatment contraindicated for Fitzpatrick Type {fitzpatrick}",
                    ErrorDetail: $"{treatment.Name} ({treatment.Code}) is cleared for Fitzpatrick {treatment.FitzpatrickMin}-{treatment.FitzpatrickMax}. For Fitzpatrick {fitzpatrick}, schedule melanin-blind Sylfirm X RF (sylfirm-exosome) or HydraFacial MD (hydrafacial-md).");
            }

            // 3. Doctor + Room [start, end) Half-Open Overlap Lock
            foreach (var existing in _activeAppointments)
            {
                var overlaps = startUtc < existing.EndUtc && existing.StartUtc < endUtc;
                if (!overlaps)
                {
                    continue;
                }

                if (string.Equals(existing.DoctorId, doctor.Id, StringComparison.OrdinalIgnoreCase))
                {
                    return new BookingOutcome(
                        BookingOutcomeKind.Conflict,
                        ErrorCode: "DOCTOR_SLOT_CONFLICT",
                        ErrorTitle: "Doctor time window already locked",
                        ErrorDetail: $"Specialist {doctor.Name} is already reserved from {existing.StartUtc:O} to {existing.EndUtc:O} ({existing.BookingCode}).");
                }

                if (string.Equals(existing.RoomId, room.Id, StringComparison.OrdinalIgnoreCase))
                {
                    return new BookingOutcome(
                        BookingOutcomeKind.Conflict,
                        ErrorCode: "ROOM_SLOT_CONFLICT",
                        ErrorTitle: "Clinical suite / laser room already locked",
                        ErrorDetail: $"Room {room.Name} ({room.Id}) is already reserved from {existing.StartUtc:O} to {existing.EndUtc:O} ({existing.BookingCode}).");
                }
            }

            // 4. Mandatory Patient Recovery Cooldown Enforcement (Laser / Peel / RF)
            var normalizedPatientId = request.PatientId.Trim();
            foreach (var existing in _activeAppointments)
            {
                if (!string.Equals(existing.PatientId, normalizedPatientId, StringComparison.OrdinalIgnoreCase))
                {
                    continue;
                }

                if (!RequiresClinicalCooldown(existing.DeviceClass, treatment.DeviceClass))
                {
                    continue;
                }

                var requiredGapDays = ClinicalProtocolPlanner.GetRequiredRecoveryGapDays(
                    existing.DeviceClass,
                    treatment.DeviceClass,
                    fitzpatrick);

                var elapsedDays = Math.Abs((startUtc - existing.StartUtc).TotalDays);
                if (elapsedDays < requiredGapDays)
                {
                    var earliestSafeUtc = existing.StartUtc.AddDays(requiredGapDays);
                    return new BookingOutcome(
                        BookingOutcomeKind.Conflict,
                        ErrorCode: "PATIENT_RECOVERY_COOLDOWN_CONFLICT",
                        ErrorTitle: "Mandatory dermal recovery cooldown violation",
                        ErrorDetail: $"Patient '{normalizedPatientId}' has an existing {existing.DeviceClass} session ({existing.BookingCode}) on {existing.StartUtc:yyyy-MM-dd}. Scheduling {treatment.DeviceClass} requires at least {requiredGapDays} recovery days for Fitzpatrick {fitzpatrick} (earliest safe date: {earliestSafeUtc:yyyy-MM-dd}).");
                }
            }

            // 5. Commit Atomic Slot Reservation
            _sequenceCounter++;
            var bookingCode = GenerateBookingCode(_sequenceCounter, normalizedKey, startUtc);
            var depositVnd = (long)Math.Round(treatment.PriceVnd * 0.10m, MidpointRounding.AwayFromZero);
            var effectiveRecoveryDays = treatment.DeviceClass == DeviceClass.VortexHydroLed || treatment.DeviceClass == DeviceClass.OpticalDental
                ? treatment.MinRecoveryDays
                : treatment.MinRecoveryDays + ClinicalProtocolPlanner.GetExtraRecoveryDays(fitzpatrick);

            var confirmation = new AppointmentConfirmation(
                BookingCode: bookingCode,
                Status: "CONFIRMED",
                BranchId: room.BranchId,
                DoctorId: doctor.Id,
                RoomId: room.Id,
                PatientId: normalizedPatientId,
                PatientName: request.PatientName.Trim(),
                PatientPhone: request.PatientPhone.Trim(),
                TreatmentId: treatment.Id,
                TreatmentCode: treatment.Code,
                TreatmentName: treatment.Name,
                DeviceClass: treatment.DeviceClass,
                Fitzpatrick: fitzpatrick,
                StartUtc: startUtc,
                EndUtc: endUtc,
                DurationMinutes: treatment.DurationMinutes,
                PriceVnd: treatment.PriceVnd,
                DepositVnd: depositVnd,
                MinRecoveryDays: effectiveRecoveryDays,
                CooldownUntilUtc: startUtc.AddDays(effectiveRecoveryDays),
                CreatedAtUtc: DateTimeOffset.UtcNow,
                IdempotencyKey: normalizedKey);

            _activeAppointments.Add(confirmation);
            _appointmentsByCode[bookingCode] = confirmation;
            _idempotencyStore[normalizedKey] = new IdempotencyEntry(payloadHash, confirmation);

            return new BookingOutcome(BookingOutcomeKind.Created, Appointment: confirmation);
        }
    }

    private static bool RequiresClinicalCooldown(DeviceClass existingDevice, DeviceClass nextDevice)
    {
        if (existingDevice == DeviceClass.OpticalDental || nextDevice == DeviceClass.OpticalDental)
        {
            return false;
        }

        if (existingDevice == DeviceClass.VortexHydroLed && nextDevice == DeviceClass.VortexHydroLed)
        {
            return false;
        }

        return true;
    }

    private static BookingOutcome? ValidateRequest(BookAppointmentRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.PatientId) || request.PatientId.Trim().Length < 2)
        {
            return new BookingOutcome(
                BookingOutcomeKind.ValidationFailed,
                ErrorCode: "PATIENT_ID_REQUIRED",
                ErrorTitle: "PatientId is required",
                ErrorDetail: "Provide a non-empty PatientId to evaluate clinical cooldown history.");
        }

        if (string.IsNullOrWhiteSpace(request.PatientName) || request.PatientName.Trim().Length < 2)
        {
            return new BookingOutcome(
                BookingOutcomeKind.ValidationFailed,
                ErrorCode: "PATIENT_NAME_REQUIRED",
                ErrorTitle: "PatientName is required",
                ErrorDetail: "PatientName must contain at least 2 characters.");
        }

        var normalizedPhone = new string((request.PatientPhone ?? string.Empty).Where(char.IsDigit).ToArray());
        if (!PhoneDigitsRegex().IsMatch(normalizedPhone))
        {
            return new BookingOutcome(
                BookingOutcomeKind.ValidationFailed,
                ErrorCode: "PATIENT_PHONE_INVALID",
                ErrorTitle: "Invalid patient phone number",
                ErrorDetail: "PatientPhone must contain 9 to 13 numeric digits.");
        }

        var treatment = ClinicalCatalog.FindTreatment(request.TreatmentId ?? string.Empty);
        if (treatment is null)
        {
            return new BookingOutcome(
                BookingOutcomeKind.ValidationFailed,
                ErrorCode: "TREATMENT_NOT_FOUND",
                ErrorTitle: "Unknown treatment ID",
                ErrorDetail: $"Treatment '{request.TreatmentId}' does not exist in the clinical catalog.");
        }

        var doctor = ClinicalCatalog.FindDoctor(request.DoctorId ?? string.Empty);
        if (doctor is null)
        {
            return new BookingOutcome(
                BookingOutcomeKind.ValidationFailed,
                ErrorCode: "DOCTOR_NOT_FOUND",
                ErrorTitle: "Unknown doctor ID",
                ErrorDetail: $"Doctor '{request.DoctorId}' is not registered.");
        }

        var room = ClinicalCatalog.FindRoom(request.RoomId ?? string.Empty);
        if (room is null)
        {
            return new BookingOutcome(
                BookingOutcomeKind.ValidationFailed,
                ErrorCode: "ROOM_NOT_FOUND",
                ErrorTitle: "Unknown room ID",
                ErrorDetail: $"Clinical room '{request.RoomId}' is not registered.");
        }

        if (!string.IsNullOrWhiteSpace(request.BranchId) &&
            !string.Equals(room.BranchId, request.BranchId.Trim(), StringComparison.OrdinalIgnoreCase))
        {
            return new BookingOutcome(
                BookingOutcomeKind.ValidationFailed,
                ErrorCode: "ROOM_BRANCH_MISMATCH",
                ErrorTitle: "Room does not belong to requested branch",
                ErrorDetail: $"Room '{room.Id}' belongs to branch '{room.BranchId}', not '{request.BranchId}'.");
        }

        if (request.StartUtc == default)
        {
            return new BookingOutcome(
                BookingOutcomeKind.ValidationFailed,
                ErrorCode: "START_TIME_REQUIRED",
                ErrorTitle: "StartUtc is required",
                ErrorDetail: "Provide a valid ISO-8601 UTC timestamp for StartUtc.");
        }

        return null;
    }

    private static string ComputePayloadHash(
        BookAppointmentRequest request,
        FitzpatrickType fitzpatrick,
        DateTimeOffset startUtc)
    {
        var canonical = string.Join('|',
            request.BranchId.Trim().ToLowerInvariant(),
            request.DoctorId.Trim().ToLowerInvariant(),
            request.RoomId.Trim().ToLowerInvariant(),
            request.PatientId.Trim().ToLowerInvariant(),
            request.PatientName.Trim(),
            request.PatientPhone.Trim(),
            request.TreatmentId.Trim().ToLowerInvariant(),
            startUtc.ToString("O"),
            fitzpatrick.ToString());

        var bytes = SHA256.HashData(Encoding.UTF8.GetBytes(canonical));
        return Convert.ToHexString(bytes);
    }

    private static string GenerateBookingCode(long seq, string key, DateTimeOffset startUtc)
    {
        var hash = SHA256.HashData(Encoding.UTF8.GetBytes($"{seq}:{key}:{startUtc:O}"));
        const string alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
        Span<char> suffix = stackalloc char[6];
        for (var i = 0; i < suffix.Length; i++)
        {
            suffix[i] = alphabet[hash[i] % alphabet.Length];
        }

        return $"LUM-2026-{new string(suffix)}";
    }
}
