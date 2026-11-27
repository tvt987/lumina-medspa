# ADR-002: Fitzpatrick Phototype I–VI Clinical Safety Rules, Mandatory Cooldowns & Exact-VND Financial Reconciliation

- **Status:** Accepted (Implemented symmetrically in TypeScript Frontend Engine & `.NET 10` Backend Domain)
- **Date:** 2026-11-28
- **Author:** Principal Solution Architect (TVT Studio)

---

## 1. Context

Aesthetic dermatology clinics serving international and Southeast Asian clientele treat skin across the full **Fitzpatrick Phototype Scale (Types I–VI)**. Clinical laser and resurfacing devices interact differently with epidermal melanin:

1. **Melanin Chromophore Absorption (`755nm` Alexandrite Picosecond Laser)**: While PicoSure Pro 755nm uses photomechanical pressure waves with far lower thermal diffusion than nanosecond Q-switched lasers, high-fluence 755nm protocols on **Fitzpatrick V–VI** still carry significant risk of epidermal melanosome injury, rebound melasma, and Post-Inflammatory Hyperpigmentation (PIH).
2. **Laser-Over-Peel Epidermal Stacking**: Performing a chemical peel (`ClinicalPeel`) too close to a `755nm` laser session compromises the stratum corneum and dramatically amplifies erythema and dyschromia.
3. **Southeast Asian Type IV Sensitivity**: Fitzpatrick IV skin—the predominant demographic in Vietnam and Singapore—requires longer melanocyte stabilization windows (`+7 days` recovery buffer) between energy sessions than Fitzpatrick I–III.
4. **Financial Precision in High-Value Packages**: Multi-session dermatology packages frequently exceed `50,000,000 – 140,000,000 VND`. Floating-point division (`total / 3` or `total / 12`) introduces rounding drift across bank installment schedules, breaking accounting reconciliation.

---

## 2. Decision

### 2.1 Dual-Layer Deterministic Safety Enforcement
Clinical safety rules are implemented identically as **pure, deterministic engines** in both:
- **Frontend (`src/engines/treatmentRoadmapEngine.ts`)**: Instant zero-latency UX feedback, live SVG recovery curve visualization, and 5-tier payment comparison.
- **Backend (`backend/src/Lumina.Domain/Services/ClinicalProtocolPlanner.cs` + `AppointmentSchedulingService.cs`)**: Authoritative server-side enforcement that rejects unsafe direct bookings even if a malicious or buggy client bypasses the UI.

### 2.2 Fitzpatrick Phototype Safety Matrix

| Fitzpatrick Tier | Melanin Risk | 755nm High-Fluence Policy | Recovery Buffer Delta | Mandatory Action |
| :--- | :--- | :--- | :--- | :--- |
| **Type I – III** | Low | Cleared (`21d` same-device gap, `14d` laser-peel gap) | `+0 days` | Standard clinical fluence & intervals |
| **Type IV** | Elevated (PIH-Prone) | Cleared with barrier pre-conditioning (`28d` same-device, `21d` laser-peel) | `+7 days` | Emit `FITZPATRICK_PIH_GUARD` caution + auto-expand gaps |
| **Type V – VI** | High Melanin | **BLOCKED** (`422 Unprocessable Entity` on direct booking; auto-substituted in 12-week planner) | `+7 days` | Substitute with melanin-blind **Sylfirm X 300µm Dual-Wave RF** + **HydraFacial MD**; downshift `Intensive -> Clinical` on pigment/scar regimens; emit `FITZPATRICK_MELANIN_SAFETY_SWAP` |

### 2.3 Mandatory Cross-Modality Recovery Matrix (`getRequiredRecoveryGapDays`)
- `PicosecondLaser755` <-> `ClinicalPeel`: `14d` (Fitz I–III), `21d` (Fitz IV–VI)
- `PicosecondLaser755` <-> `PicosecondLaser755`: `21d` (Fitz I–III), `28d` (Fitz IV–VI)
- `DualWaveMicroneedleRf` <-> `DualWaveMicroneedleRf`: `21d` (Fitz I–III), `28d` (Fitz IV–VI)
- `MicroUltrasoundSmas` <-> `MonopolarRf`: `21d` (Fitz I–III), `28d` (Fitz IV–VI)
- `VortexHydroLed` <-> energy device: `7d` (Fitz I–III), `10d` (Fitz IV–VI)
- `OpticalDental` procedures (Veneers, Invisalign, EMS Biofilm): exempt from dermal laser cooldowns so patients can safely combine smile & skin visits.

Every generated 12-week roadmap is mechanically verified across all `72` permutations (`4 concerns × 6 Fitzpatrick types × 3 intensities`) in Vitest to satisfy `dayOffset <= 84` (`Week <= 12`) and `validateRoadmapIntervalSafety(sessions, fitzpatrick).safe === true`.

### 2.4 Exact-VND Integer Conservation for 0% Bank Installments
All monetary calculations use **integer VND arithmetic** (`long` in C#, `Math.floor`/`Math.round` in TypeScript):
- **Full Package (`-12%` Bundle)**: `discount = Round(subtotal * 0.12)`, `total = subtotal - discount`.
- **3 / 6 / 12-Month `0% APR` Bank Installment**:
  - `upfrontDeposit = Round(subtotal * 0.10)` (10% VietQR clinic booking deposit)
  - `financed = subtotal - upfrontDeposit`
  - `monthly = floor(financed / months)`
  - `finalMonth = financed - monthly * (months - 1)`
  - **Invariant**: `upfrontDeposit + monthly * (months - 1) + finalMonth === subtotal` holds to the **exact Vietnamese Dong (`0` rounding drift)** for every integer subtotal including primes like `100,000,007 VND`.

---

## 3. Consequences

### Positive
- **Eliminates Client/Server Drift**: Identical clinical math and safety invariants verified across 70 Vitest tests and 31 xUnit tests.
- **Auditability**: Every safety intervention emits a deterministic machine-readable code (`FITZPATRICK_MELANIN_SAFETY_SWAP`, `INTENSITY_DOWNSHIFT_FITZ_V_VI`, `FITZPATRICK_PIH_GUARD`, `LASER_OVER_PEEL_BLOCKED`) suitable for ISO-13485 clinical compliance logs and A4 patient consent sheets.
- **Zero Accounting Discrepancy**: Bank installment schedules reconcile cleanly to the exact Dong.

### Trade-offs
- Direct booking of `picosure-pro` for Fitzpatrick V–VI is strictly rejected (`422`) by default; future v3.1 releases can support an authenticated physician-signed clinical override token (`X-Physician-Override-AuditId`) for specialist-supervised ultra-low-fluence edge cases.
