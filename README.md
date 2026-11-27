# LUMINA MedSpa v3.0 — Full-Stack `.NET 10` Clinical Scheduling, Fitzpatrick Safety Roadmap & 0% Installment Monorepo

Production full-stack aesthetic dermatology & Swiss dental clinic platform combining a code-split **React 19 + TypeScript + Tailwind CSS v4** frontend with a locally compiled & tested **`.NET 10` Minimal API** enforcing atomic doctor + laser room `[start, end)` slot locking, `Idempotency-Key` SHA-256 replay guards, Fitzpatrick I–VI dermatological contraindication rules, and mandatory inter-session dermal cooldowns.

**Live Production Demo:** [https://tvt987.github.io/lumina-medspa/](https://tvt987.github.io/lumina-medspa/)  
**OpenAPI 3.1 Contract:** [`docs/openapi.yaml`](./docs/openapi.yaml)  
**Architecture Decision Records:** [`ADR-001`](./docs/ADR-001-Doctor-Room-TimeSlot-Locking.md) · [`ADR-002`](./docs/ADR-002-Fitzpatrick-Clinical-Protocol-Safety-Rules.md)

---

## System Architecture

```mermaid
flowchart LR
    Client["Browser (Pearl White SPA · VI/EN · VND/USD)"]
    Nginx["Nginx 1.27 Edge (CSP + Referrer-Policy + Gzip + Lazy Assets)"]
    Api[".NET 10 Minimal API (Lumina.Api)"]
    Planner["ClinicalProtocolPlanner (Fitzpatrick I-VI + 0% Installment)"]
    LockEngine["AppointmentSchedulingService (System.Threading.Lock + SHA-256 Idempotency)"]
    Pg[("PostgreSQL 16 (GiST Time-Slot Exclusion)")]
    Redis[("Redis 7 (Idempotency & Slot Cache)")]

    Client -->|HTTPS / Static SPA| Nginx
    Nginx -->|/api/v1/* & /health| Api
    Api --> Planner
    Api --> LockEngine
    LockEngine --> Pg
    LockEngine --> Redis
```

---

## v3.0 Flagship Capabilities

### 1. Multi-Session 12-Week Clinical Treatment Roadmap & 0% Installment Comparator (`TreatmentRoadmapStudio`)
- **Dermatology Journey Planner**: Configure primary concern (*Melasma & Pigmentation*, *Acne Scars & Resurfacing*, *Collagen Lifting & HIFU*, *Glass-Skin Barrier Recovery*), **Fitzpatrick Skin Phototype (`I–VI`)**, and intensity tolerance (*Gentle / Clinical / Intensive*).
- **Deterministic Fitzpatrick Safety Guardrails**:
  - Automatically blocks high-fluence `755nm` laser and laser-over-peel stacking for **Fitzpatrick V–VI**, substituting melanin-blind **Sylfirm X 300µm Dual-Wave RF + Swiss Exosomes** and downshifting `Intensive -> Clinical` on pigment/scar regimens.
  - Extends mandatory recovery gaps by `+7 days` (`21–28 days`) for PIH-prone **Fitzpatrick IV** skin.
- **Interactive SVG 12-Week Clinical Recovery Curve**: Pure inline SVG plotting Clarity Index and Collagen Density across Weeks 0–12 with clickable session milestone nodes displaying fluence notes, downtime days, and mandatory recovery gaps.
- **Live 5-Tier Payment Plan Comparator**: Side-by-side comparison of **Full Package (`-12%` Bundle Discount)** vs **3 / 6 / 12-Month `0% APR` Bank Installment** (exact-VND final-month reconciliation) vs **Pay-Per-Session**, with 1-click **"Apply Protocol to Booking / Quote"** synchronization into Booking & VietQR Estimator.

### 2. `.NET 10` Clinical Scheduling & Contraindication API (`backend/`)
- Built on `net10.0` with `Nullable=enable` and `TreatWarningsAsErrors=true` (`0` warnings, `0` errors).
- **Endpoints** (documented in [`docs/openapi.yaml`](./docs/openapi.yaml)):
  - `GET /health` — runtime liveness and version metadata.
  - `GET /api/v1/treatments` — 9-treatment clinical catalog (prices, durations, device classes, Fitzpatrick safety ranges, min recovery days, doctors, rooms) with `?category=` filter.
  - `POST /api/v1/protocols/plan` — generates a 12-week Fitzpatrick-safe clinical roadmap, contraindication alerts, 13-point recovery curve, and 5-tier payment comparison.
  - `POST /api/v1/appointments/book` — atomic doctor + laser suite `[start, end)` reservation lock requiring `Idempotency-Key`. Identical key+payload replays `200 OK` (`X-Idempotency-Replayed: true`); mutated payload returns `409 Conflict`; 10-way concurrent slot races resolve strictly to **`1 × 201 Created` + `9 × 409 Conflict` (`ProblemDetails`)**; Fitzpatrick contraindications return `422 Unprocessable Entity`; patient laser-over-peel cooldown breaches return `409 Conflict`.
  - `GET /api/v1/appointments/{bookingCode}` — retrieves committed booking confirmation or `404 ProblemDetails`.

### 3. Retained VIP Clinical Suite & Strict Security Hygiene
- **Code-Splitting**: Vite `manualChunks` (`react`, `engines`) + `React.lazy` + `Suspense` across below-the-fold sections reduces the initial entry bundle from `404.47 kB` to **`41.85 kB`** (`10.95 kB` gzip).
- **Security**: Strict `Content-Security-Policy` + `Referrer-Policy: strict-origin-when-cross-origin`, zero `dangerouslySetInnerHTML`/`innerHTML`/`eval`, zero UI emojis (hairline inline SVGs only), zero custom cursors.
- **Full Clinic Workflow**: 8-service catalog, pointer-draggable Before/After comparator, 3-step AI Diagnostic quiz, VIP Bundle Estimator (`-10%` / `-15%`) with live Techcombank VietQR deposit generation, persistent Patient Vault (`localStorage`), and formal A4 printable clinical treatment plan (`@media print`).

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
| **Gate 1 — Frontend Unit Tests** | `npm test` (Vitest) | **70 / 70 passing** (7 suites; +25 new Fitzpatrick, recovery gap, payment math & hygiene tests) |
| **Gate 2 — Code-Split Production Build** | `npm run build` (`tsc -b && vite build`) | **0 errors** · Entry `index-*.js`: **41.85 kB** (`10.95 kB` gzip) · `engines`: `56.00 kB` · `TreatmentRoadmapStudio`: `26.26 kB` (lazy) · `react`: `223.05 kB` |
| **Gate 3 — `.NET 10` Backend Suite** | `dotnet test backend/Lumina.sln` (xUnit + `WebApplicationFactory`) | **31 / 31 passing**, **0 warnings** (`TreatWarningsAsErrors=true`), including 3× 10-way parallel slot lock races (`1× 201 + 9× 409`) |
| **Gate 4 — Headless Playwright E2E** | `vite preview` at `1440×900` & `390×844` | **0** console errors · **0** page errors · **0** failed requests · **0px** horizontal overflow · Pearl White `#FAF8F4` & Strict CSP/Referrer-Policy verified |

---

Architected & built by [TVT Studio](https://tvt987.github.io/tvt-studio/).
