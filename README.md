# LUMINA — Swiss Dental & Aesthetic MedSpa (v2.0 VIP PRO)

Ultra-luxury Swiss-grade dental clinic & aesthetic medspa web platform featuring transparent bilingual pricing (`VI / EN`, `VNĐ / USD`), an interactive Before/After clinical comparator, a deterministic 3-step AI Smile & Skin Diagnostic recommender, a VIP Treatment Bundle Estimator with tiered multi-session discounts (`-10%` for 2+, `-15%` for 3+) & 0% APR medical installment simulator (`3 / 6 / 12 months`), live Techcombank VietQR deposit generation, a persistent localStorage Patient Vault, and formal A4 printable clinical treatment plans & VIP passes (`@media print`).

**Live Production Demo:** [https://tvt987.github.io/lumina-medspa/](https://tvt987.github.io/lumina-medspa/)

## v2.0 VIP PRO Capabilities

- **Persistent Patient Vault & My Appointments History (`localStorage`)**: Saves every booking with live status tracking (`Confirmed`, `Deposit Paid`, `Completed`, `Cancelled`), inline reschedule/cancel with automatic real-time slot release, and instant re-opening of any Digital VIP Appointment Pass.
- **VIP Treatment Bundle Estimator & 0% APR Installment Simulator**: Combine 2–3 clinical treatments or multi-session plans (`1x–3x`) for automatic tiered discounts (`-10%` for 2+, `-15%` for 3+), simulate `3 / 6 / 12`-month 0% medical installments, and generate dynamic **Techcombank VietQR** (`BIN 970407` · `19077742964012` · `TRUONG VAN TINH`) deposit QR codes with EMVCo NAPAS 247 CRC-16 encoding.
- **Formal Printable A4 Clinical Treatment Plan & VIP Pass (`@media print`)**: Museum-grade Swiss A4 clinical dossier with patient/specialist metadata, treatment protocol table, 0% installment breakdown, dual QR verification (Reception Check-In QR + Techcombank VietQR), and physician/patient consent signature lines.
- **Editorial Swiss Architectural UI**: Warm Alabaster (`#FAF8F4`) light theme + Deep Nocturne Espresso (`#11100F`) dark theme, Cormorant Garamond + Plus Jakarta Sans + JetBrains Mono typography, hairline inline SVGs (zero emojis), strict meta CSP, and zero XSS sinks.
- **Core Clinical Suite**: 8-service clinical menu, pointer-draggable Before/After comparator (`0%–100%`), 3-step AI Diagnostic protocol engine, and real-time 3-branch / 4-specialist booking engine with `.ics`, `.txt`, and `.json` exports.

## Development & Verification

```bash
npm ci
npm test
npm run build
npm run preview
```

Built & architected by [TVT Studio](https://tvt987.github.io/tvt-studio/).
