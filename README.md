# LUMINA MedSpa v4.0 — Swiss Clinical Dermatology, UV Photobiology Lab, Clinic Capacity ROI & `.NET 10` API

Production full-stack aesthetic dermatology & Swiss dental clinic platform combining a code-split **React 19 + TypeScript + Tailwind CSS v4** frontend (signature Pearl White `#FAF8F4` + Champagne/Rose Gold clinical aesthetic) with a locally compiled & tested **`.NET 10` Minimal API** enforcing atomic doctor + laser suite `[start, end)` slot locking, `Idempotency-Key` SHA-256 replay guards, Fitzpatrick I–VI dermatological contraindication rules, **post-laser `0.45x` UV/SPF photobiology modeling**, and **multi-suite laser CapEx payback economics**.

**Live Production Demo:** [https://tvt987.github.io/lumina-medspa/](https://tvt987.github.io/lumina-medspa/)  
**OpenAPI 3.1 Contract:** [`docs/openapi.yaml`](./docs/openapi.yaml)  
**Architecture Decision Records:** [`ADR-001`](./docs/ADR-001-Doctor-Room-TimeSlot-Locking.md) · [`ADR-002`](./docs/ADR-002-Fitzpatrick-Clinical-Protocol-Safety-Rules.md)

---

## System Architecture

```mermaid
flowchart LR
    Client["Browser (Pearl White SPA · VI/EN · VND/USD · Lazy Modules)"]
    Nginx["Nginx 1.27 Edge (Strict CSP + Referrer-Policy + Gzip)"]
    Api[".NET 10 Minimal API (Lumina.Api v4.0)"]
    Planner["ClinicalProtocolPlanner (12-Wk Fitzpatrick I-VI & 0% Installment)"]
    UvEngine["UvProtectionService (MED · 0.45x Post-Laser · PIH & Diurnal Curve)"]
    CapEngine["ClinicCapacityService (2-8 Suites · 1-4 Lasers · CapEx Payback)"]
    LockEngine["AppointmentSchedulingService (System.Threading.Lock + SHA-256 Idempotency)"]
    Pg[("PostgreSQL 16 (GiST Time-Slot Exclusion)")]
    Redis[("Redis 7 (Idempotency & Slot Cache)")]

    Client -->|HTTPS / Static SPA| Nginx
    Nginx -->|/api/v1/* & /health| Api
    Api --> Planner
    Api --> UvEngine
    Api --> CapEngine
    Api --> LockEngine
    LockEngine --> Pg
    LockEngine --> Redis
```

---

## v4.0 Flagship Capabilities

### 1. Interactive Fitzpatrick I–VI UV-Index & Post-Laser SPF Protection Lab (`uvProtectionEngine.ts` + Lazy `UvProtectionLab.tsx`)
- **Dermatological Photobiology Modeling**: Computes ISO/CIE **Minimal Erythema Dose (MED)** time in minutes across Fitzpatrick Phototypes `I–VI` (`200–1000 J/m²`), Ho Chi Minh City / Coastal Tropical UV Index (`1–12`), **SPF `15 / 30 / 50+`** and **PA`++ / +++ / ++++`** UVA protection.
- **Post-Laser / Post-Peel Photosensitivity Guard (`0.45x` · 14 Days)**: One-click clinical toggle simulating acute dermal photosensitivity following **PicoSure Pro 755nm / CO2 Fractional / Clinical Peel**, reducing safe MED thresholds to `45%`, tightening SPF reapplication cadence, flagging mandatory `SPF 50+ PA++++` upgrades, and switching the skincare protocol to acid-free mineral Zinc Oxide + Iron Oxide HEV protection.
- **Interactive SVG 12-Hour Diurnal UV-Exposure & Safe Reapplication Curve (`06:00–18:00`)**: Pure inline SVG plotting ambient solar zenith UV irradiance, inverse safe MED minutes, peak midday zenith zone (`10:00–14:30`), clickable hourly telemetry nodes, exact reapplication timestamps, and live Melanin PIH Risk Badge (`0–100`).

### 2. Multi-Suite Aesthetic Clinic Utilization & Laser Device CapEx Payback Optimizer (`clinicCapacityEngine.ts`)
- **Operator Unit Economics**: Interactive sliders across `2–8` ISO-13485 sterile treatment suites, `1–4` PicoSure/HIFU medical lasers, `8–12h/day` operating hours, and `45%–90%` utilization rate.
- **Live Executive Outputs**: Monthly clinic revenue (VND/USD), laser vs clinical care throughput mix, consumable gross margin (`%`), EBITDA contribution, idle-laser suite bottleneck detection, analytical break-even utilization rate, and exact **Laser Device CapEx Payback Month** plotted on an inline **24-Month Cumulative Cash Flow SVG Trajectory**.

### 3. `.NET 10` Clinical Scheduling, Photobiology & Economics API (`backend/`)
- Built on `net10.0` with `Nullable=enable` and `TreatWarningsAsErrors=true` (`0` warnings, `0` errors).
- **Endpoints** (fully specified in [`docs/openapi.yaml`](./docs/openapi.yaml)):
  - `GET /health` — runtime liveness and v4.0.0 metadata.
  - `GET /api/v1/treatments` — 9-treatment clinical catalog with Fitzpatrick safety ranges, min recovery days, doctors, and rooms (`?category=` filter).
  - `POST /api/v1/protocols/plan` — 12-week Fitzpatrick-safe clinical roadmap, contraindication alerts, 13-point recovery curve, and 5-tier payment comparison.
  - `POST /api/v1/clinical/uv-regimen` — computes Fitzpatrick MED minutes, `0.45x` post-laser safe threshold, melanin PIH risk grade, 13-point diurnal UV curve (`06:00–18:00`), SPF reapplication schedule, and 4-step Swiss skincare protocol.
  - `POST /api/v1/clinic/capacity-roi` — computes multi-suite throughput, monthly revenue, consumable gross margin, idle device bottleneck status, and exact laser CapEx payback month with 24-month cash-flow trajectory.
  - `POST /api/v1/appointments/book` — atomic doctor + laser suite `[start, end)` reservation lock requiring `Idempotency-Key` (`1 × 201 Created + 9 × 409 Conflict` under 10-way parallel slot races; `422` Fitzpatrick contraindication; `409` patient laser-over-peel cooldown breach).
  - `GET /api/v1/appointments/{bookingCode}` — retrieves committed booking confirmation or `404 ProblemDetails`.

### 4. Retained Clinical Suite & Strict Security Hygiene
- **Code-Splitting**: Vite `manualChunks` (`react`, `engines`) + `React.lazy` + `Suspense` keeps the initial entry JS lean at **`42.76 kB`** (`11.13 kB` gzip) — well under `< 65 kB`.
- **Security**: Strict `Content-Security-Policy` + `Referrer-Policy: strict-origin-when-cross-origin`, zero `dangerouslySetInnerHTML`/`innerHTML`/`eval`, zero UI emojis (hairline inline SVGs only), zero custom mouse cursors.
- **Full Clinic Workflow**: 8-service catalog, 12-Week Fitzpatrick Clinical Roadmap & 0% Installment Comparator, pointer-draggable Before/After comparator, 3-step AI Diagnostic quiz, VIP Bundle Estimator (`-10%` / `-15%`) with live Techcombank VietQR deposit generation, persistent Patient Vault (`localStorage`), and formal A4 printable clinical treatment plan (`@media print`).

---

## Local Development & Docker Compose

### Run Full Stack via Docker Compose (`web` + `api` + `postgres:16` + `redis:7`)
```bash
docker compose up --build
```
- Frontend (Nginx Edge): `http://localhost:8080`
- `.NET 10` Clinical API: `http://localhost:5080/health`

### Run Locally Without Docker
```bash
# Frontend
npm ci
npm test
npm run build
npm run preview

# .NET 10 Backend
dotnet test backend/Lumina.sln
dotnet run --project backend/src/Lumina.Api
```

---

## 4-Gate Verification & Benchmark Summary

| Verification Gate | Command / Scope | Verified Result |
| :--- | :--- | :--- |
| **Gate 1 — Frontend Unit Tests** | `npm test` (Vitest) | **92 / 92 passing** (9 suites; `+22` new UV photobiology & clinic capacity ROI tests + security/emoji hygiene checks) |
| **Gate 2 — Code-Split Production Build** | `npm run build` (`tsc -b && vite build`) | **0 errors** · Entry `index-*.js`: **42.76 kB** (`11.13 kB` gzip, `< 65 kB`) · `UvProtectionLab`: `36.29 kB` (lazy) · `TreatmentRoadmapStudio`: `26.26 kB` (lazy) · `engines`: `71.24 kB` · `react`: `223.05 kB` |
| **Gate 3 — `.NET 10` Backend Suite** | `dotnet test backend/Lumina.sln` (xUnit + `WebApplicationFactory`) | **53 / 53 passing**, **0 warnings** (`TreatWarningsAsErrors=true`), `+22` new v4.0 UV regimen & clinic capacity ROI integration tests + 3× 10-way parallel slot lock races |
| **Gate 4 — Headless Playwright E2E** | `vite preview` at `1440×900` & `390×844` | **0** console errors · **0** page errors · **0** failed requests · **0px** horizontal overflow · Pearl White `#FAF8F4`, Strict CSP/Referrer-Policy, live Post-Laser `0.45x` MED + SVG Diurnal Curve, live Suite/CapEx Payback & 12-Wk Fitzpatrick Roadmap verified |

---

Architected & built by [TVT Studio](https://tvt987.github.io/tvt-studio/).
