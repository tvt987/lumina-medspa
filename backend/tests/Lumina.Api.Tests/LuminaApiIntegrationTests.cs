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

public sealed class LuminaApiIntegrationTests
{
    private static readonly JsonSerializerOptions JsonOpts = new(JsonSerializerDefaults.Web)
    {
        Converters = { new JsonStringEnumConverter() },
    };

    private static HttpRequestMessage CreateBookRequest(
        BookAppointmentRequest payload,
        string? idempotencyKey)
    {
        var req = new HttpRequestMessage(HttpMethod.Post, "/api/v1/appointments/book")
        {
            Content = JsonContent.Create(payload, options: JsonOpts),
        };
        if (idempotencyKey is not null)
        {
            req.Headers.Add("Idempotency-Key", idempotencyKey);
        }
        return req;
    }

    private static BookAppointmentRequest SampleLaserBooking(
        string patientId = "pat-001",
        string doctorId = "dr-claire-tran",
        string roomId = "room-laser-01",
        string treatmentId = "picosure-pro",
        DateTimeOffset? startUtc = null,
        FitzpatrickType fitzpatrick = FitzpatrickType.III) =>
        new(
            BranchId: "q1-thaodien",
            DoctorId: doctorId,
            RoomId: roomId,
            PatientId: patientId,
            PatientName: "Nguyen Minh Thu",
            PatientPhone: "0931467024",
            TreatmentId: treatmentId,
            StartUtc: startUtc ?? new DateTimeOffset(2026, 12, 10, 2, 0, 0, TimeSpan.Zero),
            Fitzpatrick: fitzpatrick,
            Notes: "Clinical slot test");

    [Fact]
    public async Task HealthEndpoint_ReturnsHealthyNet10Metadata()
    {
        await using var factory = new WebApplicationFactory<Program>();
        using var client = factory.CreateClient();

        var response = await client.GetAsync("/health");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        using var doc = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.Equal("healthy", doc.RootElement.GetProperty("status").GetString());
        Assert.Equal("3.0.0", doc.RootElement.GetProperty("version").GetString());
        Assert.Equal(".NET 10", doc.RootElement.GetProperty("runtime").GetString());
    }

    [Fact]
    public async Task GetTreatments_ReturnsFullCatalogWithFitzpatrickAndRecoveryMetadata()
    {
        await using var factory = new WebApplicationFactory<Program>();
        using var client = factory.CreateClient();

        var response = await client.GetAsync("/api/v1/treatments");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var catalog = await response.Content.ReadFromJsonAsync<TreatmentCatalogResponse>(JsonOpts);
        Assert.NotNull(catalog);
        Assert.Equal(9, catalog.Treatments.Count);
        Assert.Equal(4, catalog.Doctors.Count);
        Assert.True(catalog.Rooms.Count >= 5);

        var pico = catalog.Treatments.Single(t => t.Id == "picosure-pro");
        Assert.Equal(45, pico.DurationMinutes);
        Assert.Equal(FitzpatrickType.I, pico.FitzpatrickMin);
        Assert.Equal(FitzpatrickType.IV, pico.FitzpatrickMax);
        Assert.Equal(21, pico.MinRecoveryDays);
    }

    [Fact]
    public async Task GetTreatments_FiltersByCategoryQueryParameter()
    {
        await using var factory = new WebApplicationFactory<Program>();
        using var client = factory.CreateClient();

        var response = await client.GetAsync("/api/v1/treatments?category=Dermatology");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var catalog = await response.Content.ReadFromJsonAsync<TreatmentCatalogResponse>(JsonOpts);
        Assert.NotNull(catalog);
        Assert.NotEmpty(catalog.Treatments);
        Assert.All(catalog.Treatments, t => Assert.Equal(TreatmentCategory.Dermatology, t.Category));
    }

    [Fact]
    public async Task ProtocolPlan_GeneratesSafe12WeekMelasmaPlanForFitzpatrickII()
    {
        await using var factory = new WebApplicationFactory<Program>();
        using var client = factory.CreateClient();

        var request = new ProtocolPlanRequest(
            SkinConcern.MelasmaPigmentation,
            FitzpatrickType.II,
            IntensityTolerance.Clinical);

        var response = await client.PostAsJsonAsync("/api/v1/protocols/plan", request, JsonOpts);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var plan = await response.Content.ReadFromJsonAsync<ProtocolPlanResponse>(JsonOpts);
        Assert.NotNull(plan);
        Assert.Equal("LUM-12W-MEL-F2-CLN", plan.ProtocolCode);
        Assert.Equal(12, plan.DurationWeeks);
        Assert.Equal(13, plan.RecoveryCurve.Count);
        Assert.Contains(plan.Sessions, s => s.DeviceClass == DeviceClass.PicosecondLaser755);
        Assert.Equal(5, plan.PaymentPlans.Count);
    }

    [Fact]
    public async Task ProtocolPlan_Blocks755nmLaserAndDownshiftsIntensityForFitzpatrickVI()
    {
        await using var factory = new WebApplicationFactory<Program>();
        using var client = factory.CreateClient();

        var request = new ProtocolPlanRequest(
            SkinConcern.MelasmaPigmentation,
            FitzpatrickType.VI,
            IntensityTolerance.Intensive);

        var response = await client.PostAsJsonAsync("/api/v1/protocols/plan", request, JsonOpts);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var plan = await response.Content.ReadFromJsonAsync<ProtocolPlanResponse>(JsonOpts);
        Assert.NotNull(plan);
        Assert.Equal(IntensityTolerance.Intensive, plan.RequestedIntensity);
        Assert.Equal(IntensityTolerance.Clinical, plan.EffectiveIntensity);
        Assert.DoesNotContain(plan.Sessions, s => s.DeviceClass == DeviceClass.PicosecondLaser755);
        Assert.Contains(plan.Warnings, w => w.Code == "FITZPATRICK_MELANIN_SAFETY_SWAP");
        Assert.Contains(plan.Warnings, w => w.Code == "INTENSITY_DOWNSHIFT_FITZ_V_VI");
    }

    [Fact]
    public async Task ProtocolPlan_ExtendsRecoveryBufferForFitzpatrickIV()
    {
        await using var factory = new WebApplicationFactory<Program>();
        using var client = factory.CreateClient();

        var response = await client.PostAsJsonAsync(
            "/api/v1/protocols/plan",
            new ProtocolPlanRequest(SkinConcern.MelasmaPigmentation, FitzpatrickType.IV, IntensityTolerance.Clinical),
            JsonOpts);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var plan = await response.Content.ReadFromJsonAsync<ProtocolPlanResponse>(JsonOpts);
        Assert.NotNull(plan);
        Assert.Contains(plan.Warnings, w => w.Code == "FITZPATRICK_PIH_GUARD");
        Assert.Contains(plan.Sessions, s => s.SafetyAdjusted);
    }

    [Theory]
    [InlineData(SkinConcern.MelasmaPigmentation)]
    [InlineData(SkinConcern.AcneScars)]
    [InlineData(SkinConcern.CollagenHifu)]
    [InlineData(SkinConcern.GlassSkinBarrier)]
    public async Task ProtocolPlan_NeverSchedules755nmLaserForFitzpatrickVAcrossAllConcerns(SkinConcern concern)
    {
        await using var factory = new WebApplicationFactory<Program>();
        using var client = factory.CreateClient();

        var response = await client.PostAsJsonAsync(
            "/api/v1/protocols/plan",
            new ProtocolPlanRequest(concern, FitzpatrickType.V, IntensityTolerance.Intensive),
            JsonOpts);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var plan = await response.Content.ReadFromJsonAsync<ProtocolPlanResponse>(JsonOpts);
        Assert.NotNull(plan);
        Assert.DoesNotContain(plan.Sessions, s => s.DeviceClass == DeviceClass.PicosecondLaser755);
        Assert.All(plan.Sessions, s => Assert.InRange(s.DayOffset, 0, 84));
    }

    [Fact]
    public async Task ProtocolPlan_PaymentComparisonsReconcileExactVndWith12PercentBundleSavings()
    {
        await using var factory = new WebApplicationFactory<Program>();
        using var client = factory.CreateClient();

        var response = await client.PostAsJsonAsync(
            "/api/v1/protocols/plan",
            new ProtocolPlanRequest(SkinConcern.CollagenHifu, FitzpatrickType.III, IntensityTolerance.Clinical),
            JsonOpts);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var plan = await response.Content.ReadFromJsonAsync<ProtocolPlanResponse>(JsonOpts);
        Assert.NotNull(plan);

        var bundle = plan.PaymentPlans.Single(p => p.OptionId == "full-bundle-12");
        Assert.Equal(0.12m, bundle.DiscountRate);
        Assert.Equal(plan.StandardSubtotalVnd - bundle.SavingsVsPayPerSessionVnd, bundle.TotalPayableVnd);

        foreach (var optId in new[] { "installment-3", "installment-6", "installment-12" })
        {
            var inst = plan.PaymentPlans.Single(p => p.OptionId == optId);
            Assert.Equal(0m, inst.AprPercent);
            var reconstructed = inst.UpfrontDepositVnd + inst.MonthlyVnd * (inst.Months - 1) + inst.FinalMonthVnd;
            Assert.Equal(plan.StandardSubtotalVnd, reconstructed);
        }
    }

    [Theory]
    [InlineData(100_000_007, 4)]
    [InlineData(33_333_335, 3)]
    [InlineData(1, 3)]
    [InlineData(0, 4)]
    public void BuildPaymentComparisons_ExactIntegerRoundingWithoutLostDong(long subtotal, int sessions)
    {
        var comparisons = ClinicalProtocolPlanner.BuildPaymentComparisons(subtotal, sessions);

        foreach (var optId in new[] { "installment-3", "installment-6", "installment-12" })
        {
            var inst = comparisons.Single(c => c.OptionId == optId);
            var total = inst.UpfrontDepositVnd + inst.MonthlyVnd * (inst.Months - 1) + inst.FinalMonthVnd;
            Assert.Equal(subtotal, total);
        }

        var pps = comparisons.Single(c => c.OptionId == "pay-per-session");
        Assert.Equal(subtotal, pps.MonthlyVnd * (pps.Months - 1) + pps.FinalMonthVnd);
    }

    [Fact]
    public async Task BookAppointment_CreatesConfirmedReservationAndRetrievesByCode()
    {
        await using var factory = new WebApplicationFactory<Program>();
        using var client = factory.CreateClient();

        var start = new DateTimeOffset(2026, 12, 12, 3, 0, 0, TimeSpan.Zero);
        var booking = SampleLaserBooking(startUtc: start);

        using var createResponse = await client.SendAsync(CreateBookRequest(booking, "idem-create-0001"));
        Assert.Equal(HttpStatusCode.Created, createResponse.StatusCode);
        Assert.NotNull(createResponse.Headers.Location);

        var created = await createResponse.Content.ReadFromJsonAsync<AppointmentConfirmation>(JsonOpts);
        Assert.NotNull(created);
        Assert.StartsWith("LUM-2026-", created.BookingCode);
        Assert.Equal(start, created.StartUtc);
        Assert.Equal(start.AddMinutes(45), created.EndUtc);
        Assert.Equal(1_850_000, created.DepositVnd);

        var fetchedResponse = await client.GetAsync($"/api/v1/appointments/{created.BookingCode}");
        Assert.Equal(HttpStatusCode.OK, fetchedResponse.StatusCode);
        var fetched = await fetchedResponse.Content.ReadFromJsonAsync<AppointmentConfirmation>(JsonOpts);
        Assert.Equal(created, fetched);
    }

    [Fact]
    public async Task GetAppointmentByCode_UnknownCodeReturns404ProblemDetails()
    {
        await using var factory = new WebApplicationFactory<Program>();
        using var client = factory.CreateClient();

        var response = await client.GetAsync("/api/v1/appointments/LUM-2026-NONE99");
        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);

        var problem = await response.Content.ReadFromJsonAsync<ProblemDetails>(JsonOpts);
        Assert.NotNull(problem);
        Assert.Equal(404, problem.Status);
    }

    [Fact]
    public async Task BookAppointment_MissingIdempotencyKeyReturns400ProblemDetails()
    {
        await using var factory = new WebApplicationFactory<Program>();
        using var client = factory.CreateClient();

        using var response = await client.SendAsync(CreateBookRequest(SampleLaserBooking(), idempotencyKey: null));
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);

        var problem = await response.Content.ReadFromJsonAsync<ProblemDetails>(JsonOpts);
        Assert.NotNull(problem);
        Assert.Equal(400, problem.Status);
    }

    [Fact]
    public async Task BookAppointment_IdenticalIdempotencyKeyReplays200OkWithExactBookingCode()
    {
        await using var factory = new WebApplicationFactory<Program>();
        using var client = factory.CreateClient();

        var payload = SampleLaserBooking(patientId: "pat-replay-01");
        using var first = await client.SendAsync(CreateBookRequest(payload, "idem-replay-key-01"));
        Assert.Equal(HttpStatusCode.Created, first.StatusCode);
        var created = await first.Content.ReadFromJsonAsync<AppointmentConfirmation>(JsonOpts);
        Assert.NotNull(created);

        using var second = await client.SendAsync(CreateBookRequest(payload, "idem-replay-key-01"));
        Assert.Equal(HttpStatusCode.OK, second.StatusCode);
        Assert.True(second.Headers.TryGetValues("X-Idempotency-Replayed", out var headerVals));
        Assert.Equal("true", headerVals.Single());

        var replayed = await second.Content.ReadFromJsonAsync<AppointmentConfirmation>(JsonOpts);
        Assert.NotNull(replayed);
        Assert.Equal(created.BookingCode, replayed.BookingCode);
        Assert.Equal(created.StartUtc, replayed.StartUtc);
    }

    [Fact]
    public async Task BookAppointment_SameIdempotencyKeyWithMutatedPayloadReturns409Conflict()
    {
        await using var factory = new WebApplicationFactory<Program>();
        using var client = factory.CreateClient();

        var firstPayload = SampleLaserBooking(
            patientId: "pat-mismatch-01",
            startUtc: new DateTimeOffset(2026, 12, 14, 2, 0, 0, TimeSpan.Zero));
        var secondPayload = SampleLaserBooking(
            patientId: "pat-mismatch-01",
            startUtc: new DateTimeOffset(2026, 12, 14, 4, 0, 0, TimeSpan.Zero));

        using var first = await client.SendAsync(CreateBookRequest(firstPayload, "idem-mismatch-99"));
        Assert.Equal(HttpStatusCode.Created, first.StatusCode);

        using var second = await client.SendAsync(CreateBookRequest(secondPayload, "idem-mismatch-99"));
        Assert.Equal(HttpStatusCode.Conflict, second.StatusCode);

        var body = await second.Content.ReadAsStringAsync();
        Assert.Contains("IDEMPOTENCY_KEY_MISMATCH", body);
    }

    [Fact]
    public async Task BookAppointment_TenWayConcurrentRaceOnSameDoctorAndRoom_ReturnsStrictlyOne201AndNine409()
    {
        await using var factory = new WebApplicationFactory<Program>();
        using var client = factory.CreateClient();

        var contestedSlot = new DateTimeOffset(2026, 12, 15, 3, 30, 0, TimeSpan.Zero);
        var barrier = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);

        var tasks = Enumerable.Range(1, 10).Select(async i =>
        {
            var payload = SampleLaserBooking(
                patientId: $"pat-race-{i:D2}",
                doctorId: "dr-claire-tran",
                roomId: "room-laser-01",
                treatmentId: "picosure-pro",
                startUtc: contestedSlot);

            await barrier.Task;
            using var response = await client.SendAsync(CreateBookRequest(payload, $"race-key-{i:D2}"));
            var raw = await response.Content.ReadAsStringAsync();
            return (response.StatusCode, raw);
        }).ToArray();

        barrier.SetResult();
        var results = await Task.WhenAll(tasks);

        var createdCount = results.Count(r => r.StatusCode == HttpStatusCode.Created);
        var conflictCount = results.Count(r => r.StatusCode == HttpStatusCode.Conflict);

        Assert.Equal(1, createdCount);
        Assert.Equal(9, conflictCount);
        Assert.All(
            results.Where(r => r.StatusCode == HttpStatusCode.Conflict),
            r => Assert.Contains("CONFLICT", r.raw));
    }

    [Fact]
    public async Task BookAppointment_TenWayConcurrentRaceOnSameLaserRoomDifferentDoctors_ReturnsStrictlyOne201AndNine409()
    {
        await using var factory = new WebApplicationFactory<Program>();
        using var client = factory.CreateClient();

        var contestedSlot = new DateTimeOffset(2026, 12, 16, 4, 0, 0, TimeSpan.Zero);
        var doctors = new[] { "dr-claire-tran", "dr-julian-le", "dr-elena-vu", "dr-marc-nguyen" };
        var barrier = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);

        var tasks = Enumerable.Range(1, 10).Select(async i =>
        {
            var payload = SampleLaserBooking(
                patientId: $"pat-room-race-{i:D2}",
                doctorId: doctors[i % doctors.Length],
                roomId: "room-laser-02",
                treatmentId: "sylfirm-exosome",
                startUtc: contestedSlot);

            await barrier.Task;
            using var response = await client.SendAsync(CreateBookRequest(payload, $"room-race-{i:D2}"));
            return response.StatusCode;
        }).ToArray();

        barrier.SetResult();
        var statuses = await Task.WhenAll(tasks);

        Assert.Equal(1, statuses.Count(s => s == HttpStatusCode.Created));
        Assert.Equal(9, statuses.Count(s => s == HttpStatusCode.Conflict));
    }

    [Fact]
    public async Task BookAppointment_TenWayConcurrentRaceOnSameDoctorDifferentRooms_ReturnsStrictlyOne201AndNine409()
    {
        await using var factory = new WebApplicationFactory<Program>();
        using var client = factory.CreateClient();

        var contestedSlot = new DateTimeOffset(2026, 12, 17, 5, 0, 0, TimeSpan.Zero);
        var rooms = new[] { "room-laser-01", "room-laser-02", "room-hydra-01", "room-rejuv-01" };
        var barrier = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);

        var tasks = Enumerable.Range(1, 10).Select(async i =>
        {
            var payload = SampleLaserBooking(
                patientId: $"pat-doc-race-{i:D2}",
                doctorId: "dr-claire-tran",
                roomId: rooms[i % rooms.Length],
                treatmentId: "picosure-pro",
                startUtc: contestedSlot);

            await barrier.Task;
            using var response = await client.SendAsync(CreateBookRequest(payload, $"doc-race-{i:D2}"));
            return response.StatusCode;
        }).ToArray();

        barrier.SetResult();
        var statuses = await Task.WhenAll(tasks);

        Assert.Equal(1, statuses.Count(s => s == HttpStatusCode.Created));
        Assert.Equal(9, statuses.Count(s => s == HttpStatusCode.Conflict));
    }

    [Fact]
    public async Task BookAppointment_RejectsPartialTimeWindowOverlap()
    {
        await using var factory = new WebApplicationFactory<Program>();
        using var client = factory.CreateClient();

        // PicoSure Pro is 45 minutes: [09:00, 09:45)
        var baseStart = new DateTimeOffset(2026, 12, 18, 9, 0, 0, TimeSpan.Zero);
        using var first = await client.SendAsync(
            CreateBookRequest(SampleLaserBooking(patientId: "pat-ov-1", startUtc: baseStart), "ov-key-01"));
        Assert.Equal(HttpStatusCode.Created, first.StatusCode);

        // Overlaps tail: [09:30, 10:15)
        using var tailOverlap = await client.SendAsync(
            CreateBookRequest(SampleLaserBooking(patientId: "pat-ov-2", startUtc: baseStart.AddMinutes(30)), "ov-key-02"));
        Assert.Equal(HttpStatusCode.Conflict, tailOverlap.StatusCode);

        // Overlaps head: [08:30, 09:15)
        using var headOverlap = await client.SendAsync(
            CreateBookRequest(SampleLaserBooking(patientId: "pat-ov-3", startUtc: baseStart.AddMinutes(-30)), "ov-key-03"));
        Assert.Equal(HttpStatusCode.Conflict, headOverlap.StatusCode);
    }

    [Fact]
    public async Task BookAppointment_AcceptsBackToBackNonOverlappingSlotsOnSameDoctorAndRoom()
    {
        await using var factory = new WebApplicationFactory<Program>();
        using var client = factory.CreateClient();

        // Slot 1: [09:00, 09:45)
        var slot1 = new DateTimeOffset(2026, 12, 19, 9, 0, 0, TimeSpan.Zero);
        // Slot 2: [09:45, 10:30) — starts at exact EndUtc of Slot 1
        var slot2 = slot1.AddMinutes(45);

        using var r1 = await client.SendAsync(
            CreateBookRequest(SampleLaserBooking(patientId: "pat-b2b-1", startUtc: slot1), "b2b-key-01"));
        using var r2 = await client.SendAsync(
            CreateBookRequest(SampleLaserBooking(patientId: "pat-b2b-2", startUtc: slot2), "b2b-key-02"));

        Assert.Equal(HttpStatusCode.Created, r1.StatusCode);
        Assert.Equal(HttpStatusCode.Created, r2.StatusCode);
    }

    [Fact]
    public async Task BookAppointment_RejectsFitzpatrickVIFor755nmLaserWith422Contraindication()
    {
        await using var factory = new WebApplicationFactory<Program>();
        using var client = factory.CreateClient();

        var unsafePayload = SampleLaserBooking(
            patientId: "pat-fitz6-01",
            treatmentId: "picosure-pro",
            fitzpatrick: FitzpatrickType.VI);

        using var response = await client.SendAsync(CreateBookRequest(unsafePayload, "fitz6-block-01"));
        Assert.Equal(HttpStatusCode.UnprocessableEntity, response.StatusCode);

        var body = await response.Content.ReadAsStringAsync();
        Assert.Contains("FITZPATRICK_CONTRAINDICATION", body);
    }

    [Fact]
    public async Task BookAppointment_AcceptsMelaninBlindSylfirmRfForFitzpatrickVI()
    {
        await using var factory = new WebApplicationFactory<Program>();
        using var client = factory.CreateClient();

        var safePayload = SampleLaserBooking(
            patientId: "pat-fitz6-02",
            roomId: "room-laser-02",
            treatmentId: "sylfirm-exosome",
            fitzpatrick: FitzpatrickType.VI);

        using var response = await client.SendAsync(CreateBookRequest(safePayload, "fitz6-safe-01"));
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
    }

    [Fact]
    public async Task BookAppointment_EnforcesLaserOverPeelMandatoryCooldownForSamePatient()
    {
        await using var factory = new WebApplicationFactory<Program>();
        using var client = factory.CreateClient();

        var day0 = new DateTimeOffset(2026, 12, 1, 3, 0, 0, TimeSpan.Zero);
        using var laserRes = await client.SendAsync(
            CreateBookRequest(
                SampleLaserBooking(
                    patientId: "pat-cooldown-01",
                    treatmentId: "picosure-pro",
                    startUtc: day0,
                    fitzpatrick: FitzpatrickType.II),
                "cd-laser-01"));
        Assert.Equal(HttpStatusCode.Created, laserRes.StatusCode);

        // Day 10 peel violates 14-day laser-over-peel cooldown for Fitz II
        using var unsafePeelRes = await client.SendAsync(
            CreateBookRequest(
                SampleLaserBooking(
                    patientId: "pat-cooldown-01",
                    treatmentId: "swiss-clinical-peel",
                    startUtc: day0.AddDays(10),
                    fitzpatrick: FitzpatrickType.II),
                "cd-peel-unsafe-01"));
        Assert.Equal(HttpStatusCode.Conflict, unsafePeelRes.StatusCode);
        Assert.Contains("PATIENT_RECOVERY_COOLDOWN_CONFLICT", await unsafePeelRes.Content.ReadAsStringAsync());

        // Day 15 peel satisfies >= 14-day cooldown -> accepted!
        using var safePeelRes = await client.SendAsync(
            CreateBookRequest(
                SampleLaserBooking(
                    patientId: "pat-cooldown-01",
                    treatmentId: "swiss-clinical-peel",
                    startUtc: day0.AddDays(15),
                    fitzpatrick: FitzpatrickType.II),
                "cd-peel-safe-01"));
        Assert.Equal(HttpStatusCode.Created, safePeelRes.StatusCode);
    }

    [Fact]
    public async Task BookAppointment_EnforcesExtended21DayLaserOverPeelCooldownForFitzpatrickIV()
    {
        await using var factory = new WebApplicationFactory<Program>();
        using var client = factory.CreateClient();

        var day0 = new DateTimeOffset(2026, 12, 1, 4, 0, 0, TimeSpan.Zero);
        using var laserRes = await client.SendAsync(
            CreateBookRequest(
                SampleLaserBooking(
                    patientId: "pat-cooldown-f4",
                    treatmentId: "picosure-pro",
                    startUtc: day0,
                    fitzpatrick: FitzpatrickType.IV),
                "cd-f4-laser-01"));
        Assert.Equal(HttpStatusCode.Created, laserRes.StatusCode);

        // Day 18 passes Fitz II (14d) but MUST fail Fitz IV (21d)
        using var day18Res = await client.SendAsync(
            CreateBookRequest(
                SampleLaserBooking(
                    patientId: "pat-cooldown-f4",
                    treatmentId: "swiss-clinical-peel",
                    startUtc: day0.AddDays(18),
                    fitzpatrick: FitzpatrickType.IV),
                "cd-f4-peel-18"));
        Assert.Equal(HttpStatusCode.Conflict, day18Res.StatusCode);

        // Day 22 passes Fitz IV (>= 21d)
        using var day22Res = await client.SendAsync(
            CreateBookRequest(
                SampleLaserBooking(
                    patientId: "pat-cooldown-f4",
                    treatmentId: "swiss-clinical-peel",
                    startUtc: day0.AddDays(22),
                    fitzpatrick: FitzpatrickType.IV),
                "cd-f4-peel-22"));
        Assert.Equal(HttpStatusCode.Created, day22Res.StatusCode);
    }

    [Fact]
    public async Task BookAppointment_AllowsDentalBookingWithinLaserCooldownWindow()
    {
        await using var factory = new WebApplicationFactory<Program>();
        using var client = factory.CreateClient();

        var day0 = new DateTimeOffset(2026, 12, 2, 3, 0, 0, TimeSpan.Zero);
        using var laserRes = await client.SendAsync(
            CreateBookRequest(
                SampleLaserBooking(patientId: "pat-dental-combo", treatmentId: "picosure-pro", startUtc: day0),
                "combo-laser-01"));
        Assert.Equal(HttpStatusCode.Created, laserRes.StatusCode);

        using var dentalRes = await client.SendAsync(
            CreateBookRequest(
                SampleLaserBooking(
                    patientId: "pat-dental-combo",
                    doctorId: "dr-elena-vu",
                    roomId: "room-dental-01",
                    treatmentId: "veneer-emax",
                    startUtc: day0.AddDays(2)),
                "combo-dental-01"));
        Assert.Equal(HttpStatusCode.Created, dentalRes.StatusCode);
    }

    [Fact]
    public async Task BookAppointment_ValidatesPhoneTreatmentAndRoomBranchMismatch()
    {
        await using var factory = new WebApplicationFactory<Program>();
        using var client = factory.CreateClient();

        var badPhone = SampleLaserBooking() with { PatientPhone = "123" };
        using var phoneRes = await client.SendAsync(CreateBookRequest(badPhone, "val-phone-01"));
        Assert.Equal(HttpStatusCode.BadRequest, phoneRes.StatusCode);

        var unknownTreatment = SampleLaserBooking() with { TreatmentId = "non-existent" };
        using var trRes = await client.SendAsync(CreateBookRequest(unknownTreatment, "val-tr-01"));
        Assert.Equal(HttpStatusCode.BadRequest, trRes.StatusCode);

        var wrongBranch = SampleLaserBooking() with { BranchId = "hn-hoankiem", RoomId = "room-laser-01" };
        using var branchRes = await client.SendAsync(CreateBookRequest(wrongBranch, "val-branch-01"));
        Assert.Equal(HttpStatusCode.BadRequest, branchRes.StatusCode);
    }
}
