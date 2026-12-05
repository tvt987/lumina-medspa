using System.Text.Json.Serialization;
using Lumina.Domain.Catalog;
using Lumina.Domain.Models;
using Lumina.Domain.Services;
using Microsoft.AspNetCore.Http.Json;

var builder = WebApplication.CreateBuilder(args);

builder.Services.Configure<JsonOptions>(options =>
{
    options.SerializerOptions.Converters.Add(new JsonStringEnumConverter());
});

builder.Services.AddProblemDetails();
builder.Services.AddSingleton<ClinicalProtocolPlanner>();
builder.Services.AddSingleton<AppointmentSchedulingService>();
builder.Services.AddSingleton<UvProtectionService>();
builder.Services.AddSingleton<ClinicCapacityService>();
builder.Services.AddSingleton<DermalPhotobiologyService>();

builder.Services.AddCors(options =>
{
    options.AddPolicy("LuminaFrontend", policy =>
    {
        var origins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>()
            ?? ["http://localhost:5173", "http://localhost:4342", "http://localhost:8080"];
        policy.WithOrigins(origins)
            .AllowAnyHeader()
            .AllowAnyMethod();
    });
});

var app = builder.Build();

app.UseExceptionHandler();
app.UseCors("LuminaFrontend");

app.MapGet("/health", () => Results.Ok(new
{
    status = "healthy",
    service = "lumina-clinical-api",
    version = "4.0.0",
    runtime = ".NET 10",
    timestampUtc = DateTimeOffset.UtcNow,
}))
.WithName("GetHealth");

var v1 = app.MapGroup("/api/v1");

v1.MapGet("/treatments", (TreatmentCategory? category) =>
{
    var treatments = category.HasValue
        ? ClinicalCatalog.Treatments.Where(t => t.Category == category.Value).ToArray()
        : ClinicalCatalog.Treatments;

    return Results.Ok(new TreatmentCatalogResponse(
        Treatments: treatments,
        Doctors: ClinicalCatalog.Doctors,
        Rooms: ClinicalCatalog.Rooms));
})
.WithName("GetTreatments");

v1.MapPost("/protocols/plan", (ProtocolPlanRequest request, ClinicalProtocolPlanner planner) =>
{
    if (!Enum.IsDefined(request.Concern) ||
        !Enum.IsDefined(request.Fitzpatrick) ||
        !Enum.IsDefined(request.Intensity))
    {
        return Results.Problem(
            title: "Invalid clinical protocol parameters",
            detail: "Concern, Fitzpatrick (I-VI), and Intensity must be valid enum values.",
            statusCode: StatusCodes.Status400BadRequest,
            type: "https://lumina-medspa.ch/errors/invalid-protocol-input");
    }

    var plan = planner.GeneratePlan(request);
    return Results.Ok(plan);
})
.WithName("CreateProtocolPlan");

v1.MapPost("/appointments/book", (
    BookAppointmentRequest request,
    HttpContext httpContext,
    AppointmentSchedulingService scheduler) =>
{
    var idempotencyKey = httpContext.Request.Headers["Idempotency-Key"].FirstOrDefault();
    var outcome = scheduler.BookAppointment(request, idempotencyKey);

    return outcome.Kind switch
    {
        BookingOutcomeKind.Created => Results.Created(
            $"/api/v1/appointments/{outcome.Appointment!.BookingCode}",
            outcome.Appointment),

        BookingOutcomeKind.Replayed => ExecuteReplayedOk(httpContext, outcome.Appointment!),

        BookingOutcomeKind.ValidationFailed => Results.Problem(
            title: outcome.ErrorTitle,
            detail: outcome.ErrorDetail,
            statusCode: StatusCodes.Status400BadRequest,
            type: $"https://lumina-medspa.ch/errors/{outcome.ErrorCode?.ToLowerInvariant()}",
            extensions: new Dictionary<string, object?> { ["errorCode"] = outcome.ErrorCode }),

        BookingOutcomeKind.Contraindicated => Results.Problem(
            title: outcome.ErrorTitle,
            detail: outcome.ErrorDetail,
            statusCode: StatusCodes.Status422UnprocessableEntity,
            type: $"https://lumina-medspa.ch/errors/{outcome.ErrorCode?.ToLowerInvariant()}",
            extensions: new Dictionary<string, object?> { ["errorCode"] = outcome.ErrorCode }),

        BookingOutcomeKind.Conflict => Results.Problem(
            title: outcome.ErrorTitle,
            detail: outcome.ErrorDetail,
            statusCode: StatusCodes.Status409Conflict,
            type: $"https://lumina-medspa.ch/errors/{outcome.ErrorCode?.ToLowerInvariant()}",
            extensions: new Dictionary<string, object?> { ["errorCode"] = outcome.ErrorCode }),

        _ => Results.Problem(
            title: "Unexpected scheduling state",
            statusCode: StatusCodes.Status500InternalServerError),
    };
})
.WithName("BookAppointment");

v1.MapGet("/appointments/{bookingCode}", (string bookingCode, AppointmentSchedulingService scheduler) =>
{
    var appt = scheduler.GetByBookingCode(bookingCode);
    if (appt is null)
    {
        return Results.Problem(
            title: "Appointment not found",
            detail: $"No appointment exists with booking code '{bookingCode}'.",
            statusCode: StatusCodes.Status404NotFound,
            type: "https://lumina-medspa.ch/errors/appointment-not-found");
    }

    return Results.Ok(appt);
})
.WithName("GetAppointmentByCode");

v1.MapPost("/clinical/uv-regimen", (UvRegimenRequest request, UvProtectionService uvService) =>
{
    if (!UvProtectionService.TryValidate(request, out var errorDetail))
    {
        return Results.Problem(
            title: "Invalid UV photobiology parameters",
            detail: errorDetail,
            statusCode: StatusCodes.Status400BadRequest,
            type: "https://lumina-medspa.ch/errors/invalid-uv-regimen-input");
    }

    var regimen = uvService.ComputeRegimen(request);
    return Results.Ok(regimen);
})
.WithName("ComputeUvRegimen");

v1.MapPost("/clinic/capacity-roi", (ClinicCapacityRoiRequest request, ClinicCapacityService capacityService) =>
{
    if (!ClinicCapacityService.TryValidate(request, out var errorDetail))
    {
        return Results.Problem(
            title: "Invalid clinic capacity parameters",
            detail: errorDetail,
            statusCode: StatusCodes.Status400BadRequest,
            type: "https://lumina-medspa.ch/errors/invalid-capacity-roi-input");
    }

    var roi = capacityService.CalculateRoi(request);
    return Results.Ok(roi);
})
.WithName("CalculateClinicCapacityRoi");

v1.MapPost("/clinical/laser-calibrate", (LaserCalibrationRequest request, DermalPhotobiologyService photoService) =>
{
    if (!DermalPhotobiologyService.TryValidate(request, out var errorDetail))
    {
        return Results.Problem(
            title: "Invalid laser calibration parameters",
            detail: errorDetail,
            statusCode: StatusCodes.Status400BadRequest,
            type: "https://lumina-medspa.ch/errors/invalid-laser-calibration-input");
    }

    var result = photoService.ComputeCalibration(request);
    return Results.Ok(result);
})
.WithName("CalibrateDermalLaser");

v1.MapGet("/clinical/chromophore-spectrum", (int? fitzpatrick, DermalPhotobiologyService photoService) =>
{
    var fitz = fitzpatrick ?? 3;
    if (fitz < 1 || fitz > 6)
    {
        return Results.Problem(
            title: "Invalid Fitzpatrick phototype",
            detail: "Fitzpatrick must be between 1 and 6.",
            statusCode: StatusCodes.Status400BadRequest,
            type: "https://lumina-medspa.ch/errors/invalid-fitzpatrick");
    }

    return Results.Ok(photoService.GenerateChromophoreSpectrum(fitz));
})
.WithName("GetChromophoreSpectrum");

app.Run();

static IResult ExecuteReplayedOk(HttpContext httpContext, AppointmentConfirmation confirmation)
{
    httpContext.Response.Headers["X-Idempotency-Replayed"] = "true";
    return Results.Ok(confirmation);
}

public partial class Program;
