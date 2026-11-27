# ADR-001: Atomic Doctor + Clinical Room Time-Slot Locking & Idempotent Reservation Semantics

- **Status:** Accepted (Implemented in `.NET 10` — `Lumina.Domain` / `Lumina.Api`)
- **Date:** 2026-11-28
- **Author:** Principal Solution Architect (TVT Studio)

---

## 1. Context

Luxury aesthetic dermatology & dental clinics (such as Lumina MedSpa operating high-capital devices like Cynosure PicoSure Pro 755nm, Sylfirm X Dual-RF, and Ultherapy Prime) face a **dual-resource scheduling constraint**:

1. **Specialist Contention (`doctorId`)**: A board-certified dermatologist or prosthodontist can attend only one patient at any instant.
2. **Capital Equipment Suite Contention (`roomId`)**: High-value medical lasers are bolted to dedicated Class-4 laser suites (`room-laser-01`, `room-laser-02`). Two different doctors cannot book the same laser room concurrently.
3. **Patient Dermal Recovery Cooldown (`patientId`)**: Even if a doctor and room are both free, the same patient must NEVER be double-booked into an incompatible laser/peel/RF procedure before their biological epidermal recovery window (`14–28 days`, scaled by Fitzpatrick phototype) expires.
4. **Network Retries & Mobile Flakiness**: Clinic reception tablets and mobile browsers retry `POST /api/v1/appointments/book` during flaky cellular transitions. Retries must NEVER create duplicate bookings or return spurious `409 Conflict` errors for the caller's own committed request.

Naive "check-then-insert" ORM code (`SELECT ... WHERE overlaps` followed by `INSERT`) fails catastrophically under concurrent peak booking bursts (e.g., VIP promotional openings), producing double-booked laser suites and patient safety breaches.

---

## 2. Decision

### 2.1 Half-Open Interval Algebra `[StartUtc, EndUtc)`
Every clinical reservation defines a half-open UTC interval `[StartUtc, EndUtc)` where `EndUtc = StartUtc.AddMinutes(treatment.DurationMinutes)`. Two intervals `A` and `B` overlap if and only if:

```text
A.StartUtc < B.EndUtc  AND  B.StartUtc < A.EndUtc
```

This guarantees:
- **Partial overlaps** (`[09:00, 09:45)` vs `[09:30, 10:15)` or `[08:30, 09:15)`) are deterministically rejected (`409 Conflict`).
- **Back-to-back contiguous slots** (`[09:00, 09:45)` followed immediately by `[09:45, 10:30)`) yield `09:45 < 09:45 == false` and are cleanly **accepted (`201 Created`)**, maximizing clinic suite utilization.

### 2.2 Atomic Single-Process Critical Section via `.NET 10` `System.Threading.Lock`
Inside `AppointmentSchedulingService`, all state checks and mutations—idempotency lookup, Fitzpatrick contraindication check, doctor/room interval scan, patient cooldown scan, and booking commit—execute inside a single critical section guarded by `.NET 10`'s dedicated `System.Threading.Lock` (`using (_syncRoot.EnterScope())`).

- Zero thread starvation and minimal lock hold time (`O(N)` in-memory scan completes in microseconds).
- Verified under 3 distinct **10-way concurrent `Task.WhenAll` race tests** in `LuminaApiIntegrationTests`:
  - 10-way race on same doctor + same laser room -> strictly **`1 × 201 Created` + `9 × 409 Conflict`**.
  - 10-way race on same laser room with 4 different doctors -> strictly **`1 × 201 Created` + `9 × 409 Conflict`**.
  - 10-way race on same doctor across 4 different rooms -> strictly **`1 × 201 Created` + `9 × 409 Conflict`**.

### 2.3 Strict `Idempotency-Key` SHA-256 Fingerprinting
- `Idempotency-Key` header is **mandatory** (4–128 characters); absence returns `400 Bad Request` (`RFC 9457 ProblemDetails`).
- On commit, the service persists a SHA-256 canonical payload hash (`branchId|doctorId|roomId|patientId|patientName|patientPhone|treatmentId|startUtc|fitzpatrick`) mapped to the `AppointmentConfirmation`.
- **Exact replay** (same key + constant-time equal hash) returns **`200 OK`** with header `X-Idempotency-Replayed: true` and the original `BookingCode`.
- **Key reuse with mutated payload** returns **`409 Conflict`** (`errorCode: IDEMPOTENCY_KEY_MISMATCH`), preventing silent booking corruption.

### 2.4 Multi-Node Production Scale-Out Architecture (PostgreSQL 16 + Redis 7)
When scaling `Lumina.Api` horizontally across multiple Kubernetes pods (as provisioned in `docker-compose.yml` with `postgres:16-alpine` and `redis:7-alpine`), the exact same domain invariant maps 1:1 to database-enforced exclusion constraints + Redis idempotency cache:

```sql
CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE appointments
  ADD CONSTRAINT excl_doctor_timeslot
  EXCLUDE USING gist (doctor_id WITH =, tstzrange(start_utc, end_utc, '[)') WITH &&)
  WHERE (status <> 'CANCELLED');

ALTER TABLE appointments
  ADD CONSTRAINT excl_room_timeslot
  EXCLUDE USING gist (room_id WITH =, tstzrange(start_utc, end_utc, '[)') WITH &&)
  WHERE (status <> 'CANCELLED');
```

PostgreSQL `tstzrange(start_utc, end_utc, '[)')` natively mirrors our `[StartUtc, EndUtc)` half-open interval algebra, while Redis (`SET idempotency:{key} ... NX EX 86400`) acts as a fast-path idempotency cache backed by a unique DB constraint on `idempotency_key`.

---

## 3. Consequences

### Positive
- **Zero Double-Bookings**: Mathematical impossibility of overlapping doctor or laser-suite reservations under concurrent bursts.
- **Zero Duplicate Bookings on Retry**: Safe client retries with deterministic `200 OK` replay.
- **Standardized Error Contracts**: Every failure emits RFC 9457 `application/problem+json` with machine-readable `errorCode` (`DOCTOR_SLOT_CONFLICT`, `ROOM_SLOT_CONFLICT`, `PATIENT_RECOVERY_COOLDOWN_CONFLICT`, `IDEMPOTENCY_KEY_MISMATCH`, `FITZPATRICK_CONTRAINDICATION`).

### Trade-offs
- In-memory storage resets on process restart in standalone test/demo mode; connecting `Lumina.Api` to the provisioned PostgreSQL 16 + Redis 7 services in `docker-compose.yml` provides durable persistence across restarts and multi-replica scale-out.
