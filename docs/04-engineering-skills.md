# 04. Kỹ Năng Kỹ Thuật Đã Dùng / Engineering Skills Matrix

> Bản đồ năng lực kỹ thuật cấp **Solution Architect & Senior/Master Full-Stack / Graphics Engineer** được chứng minh trực tiếp qua từng module, thuật toán và bài kiểm thử trong kho mã nguồn `lumina-medspa`.

---

## 1. Kiến Trúc Hệ Thống & Thiết Kế Chịu Tải / Systems Architecture & Concurrency

| Nhóm Kỹ Năng / Skill Area | Minh Chứng Thực Tế Trong Dự Án / Codebase Proof | Mức Độ / Depth |
| :--- | :--- | :--- |
| **Kiến Trúc Song Sinh Xác Định (Deterministic Twin)** | Thiết kế `apiClient.ts` tự phân nhánh sạch giữa Static SPA (`deterministic-twin`) và `.NET 10` live proxy (`live`), triệt tiêu 100% lỗi mạng trên static deployment trong khi giữ kết quả tính toán đồng nhất bit-exact. | Solution Architect |
| **Khóa Đồng Thời & Đại Số Khoảng Thời Gian** | Xây dựng `AppointmentSchedulingService.cs` trên `.NET 10` dùng `System.Threading.Lock`, khoảng nửa mở `[StartUtc, EndUtc)`, và thiết kế ánh xạ 1:1 xuống `PostgreSQL 16` `EXCLUDE USING gist (tstzrange)` (tài liệu hóa tại `ADR-001`). | Master Backend |
| **Idempotency & Mật Mã Hằng Thời Gian** | Thiết kế cơ chế khóa `Idempotency-Key` bắt buộc, băm SHA-256 payload chuẩn hóa và so sánh bằng `CryptographicOperations.FixedTimeEquals` chống tấn công thời gian và chống lệch dữ liệu khi retry (`409 IDEMPOTENCY_KEY_MISMATCH`). | Master Backend |
| **Hợp Đồng API Chuẩn Hóa (OpenAPI 3.1 & RFC 9457)** | Đặc tả đầy đủ 9 endpoint tại `docs/openapi.yaml`, chuẩn hóa toàn bộ mã lỗi nghiệp vụ (`400/404/409/422`) theo định dạng `application/problem+json` kèm `errorCode` máy đọc được. | Solution Architect |
| **Tài Liệu Hóa Quyết Định Kiến Trúc (ADR)** | Viết `ADR-001` (Locking & Concurrency) và `ADR-002` (Fitzpatrick Safety & Exact-VND Accounting) phân tích rõ bối cảnh, quyết định, bất biến toán học và đánh đổi vận hành. | Solution Architect |

---

## 2. Toán Học Ứng Dụng & Miền Nghiệp Vụ Lâm Sàng / Applied Math & Clinical Domain Modeling

- **Mô hình quang sinh học mô da (`photobiologyPhysics.ts`, `dermalLaser3dEngine.ts`)**:
  - Hiện thực hóa định luật lũy thừa hấp thụ melanin của **Jacques (2013)** (`mu_a,mel = 6.6e10 * lambda^-3.33`), phổ hấp thụ `HbO2` (Soret + Q-bands), phổ nước cận hồng ngoại và tán xạ Rayleigh/Mie (`mu_s'`).
  - Tích hợp phương trình **Moritz-Henriques Arrhenius** (`Omega_epi = A * tau * exp(-E_a / (R * T_K))`) cho hệ thống khóa liên động an toàn nhiệt biểu bì ở ngưỡng `Omega_epi < 0.53`.
  - Xây dựng mô hình tham số bề mặt tượng bán thân giải phẫu `evaluateAlabasterBustPosition(theta, v)` và tính pháp tuyến bề mặt bằng sai phân hữu hạn trung tâm (`sampleAlabasterBustSurface`).
- **Quang sinh học UV & Đường cong bức xạ theo giờ (`uvProtectionEngine.ts`)**:
  - Tính liều ban đỏ tối thiểu **ISO/CIE MED** (`200–1000 J/m²`), hàm độ cao mặt trời vùng xích đạo `computeSolarElevationFactor`, hệ số nhạy nắng hậu laser `0.45x` và thuật toán xếp lịch dặm lại kem chống nắng `07:30–16:30`.
- **Kế toán số nguyên chính xác & Kinh tế đơn vị (`treatmentRoadmapEngine.ts`, `clinicCapacityEngine.ts`)**:
  - Bảo toàn tổng số tiền trả góp `0% APR` bằng số nguyên VND (`upfront + monthly*(n-1) + final === subtotal`, sai số `0 VNĐ` ngay cả với số nguyên tố).
  - Mô hình hóa công suất đa phòng, biên lợi nhuận vật tư tiêu hao, điểm hòa vốn giải tích và dòng tiền hoàn vốn CapEx thiết bị laser 24 tháng.

---

## 3. Đồ Họa 3D Thời Gian Thực, GLSL & Kỹ Thuật Hiệu Năng / Real-Time 3D, GLSL & Performance

- **Lập trình Shader WebGL / GLSL (`dermalShaders.ts`, `glslShaderLibrary.ts`)**: Viết trực tiếp 5 custom shader chuyên dụng (mô da tán xạ dưới bề mặt Burley + GGX + cắt lát OCT, mặt cắt poché, tia laser khối, sương Cryogen và hốc vòm kiến trúc).
- **Tổng hợp vật liệu PBR thủ tục (`proceduralPbrFoundry.ts` & `proceduralPmrem.ts`)**: Tạo 7 bộ map `albedo / normal / roughness / metalness` bằng nhiễu tuần hoàn có hạt giống (seeded tileable fBM, Worley, Sobel) và môi trường phản xạ PMREM không cần tải tài sản ảnh nặng từ CDN.
- **Hoạt ảnh nhân vật 3D thủ tục & Máy trạng thái (`livingMedspaActors.ts`, `medspaActivityDirector.ts`)**:
  - Dựng mô hình **BS. Linh** phân cấp khớp xương (torso, head, blinking eyes, ponytail, left/right shoulder & elbow) chuyển động mượt độc lập tốc độ khung hình bằng lọc hàm mũ `dampValue(speed, dt)`.
  - Tách hoàn toàn logic chuyển pha (`medspaActivityDirector.ts`) thành pure state machine kiểm thử được bằng unit test, tách bạch khỏi vòng lặp render Three.js để tránh churn trạng thái React ở `60Hz`.
- **Kỹ thuật chống giật WebGL cấp hệ thống (`studioStageRuntime.ts`)**:
  - Triển khai `WebGL2 fenceSync`, phân tầng `high-gpu` vs `balanced-swiftshader`, `StageScratchPool` không cấp phát bộ nhớ trong `rAF`, `InstancedMesh` gộp draw calls, và cơ chế đóng băng GPU nền `tvt:pause-bg-webgl` khi mở hộp thoại.
- **Tối ưu tải trang & Đóng gói (`vite.config.ts`, `index.html`, `index.css`)**:
  - Code-splitting thủ công 5 chunk + lazy-loading theo mốc nhìn thấy, CSS `content-visibility: auto` cho các phân khu bên dưới và tối ưu bộ đếm FPS làm mượt 500ms (`createFpsTelemetryTracker`).

---

## 4. Kỹ Thuật Frontend, UI/UX & Bảo Mật Ứng Dụng / Frontend Craft, UX & AppSec

- **Thiết kế giao diện lâm sàng chuẩn Thụy Sĩ (Swiss Editorial Workbench)**: Cân bằng bố cục khung làm việc chuyên nghiệp (`72%+` chiều rộng sân khấu 3D + thanh công cụ 52px + inspector 332px thu gọn được), đạt `0px` tràn ngang trên cả desktop `1440×900` và di động `390×844`.
- **Trình đọc Markdown React JSX thuần không thư viện ngoài (`ProjectDocsDrawer.tsx`)**: Phân tích cú pháp heading, bảng GFM, code block, danh sách, liên kết an toàn `http/https` và mục lục nhảy nhanh mà không đụng bất kỳ sink HTML nguy hiểm nào.
- **Khả năng tiếp cận & Đa ngữ cảnh (Accessibility, i18n, Print Media)**:
  - Hỗ trợ `prefers-reduced-motion`, khóa bảo vệ phím tắt khi đang nhập liệu (`shouldIgnoreKeyboardEvent`), thuộc tính ARIA (`role="dialog"`, `role="tablist"`, `aria-selected`, `aria-pressed`), song ngữ **VI/EN**, song tiền tệ **VNĐ/USD**, và stylesheet in hồ sơ y khoa **A4 (`@media print`)**.
- **An toàn OWASP chủ động**: Áp dụng Strict CSP, Nginx security headers và bộ kiểm thử tĩnh tự động quét toàn bộ mã nguồn chống XSS, chống ẩn con trỏ chuột và chống emoji lạc tông.

---

## 5. Kiểm Thử Tự Động, Parity Đa Ngôn Ngữ & DevOps / Testing Rigor & CI/CD

| Tầng Kiểm Chứng / Verification Layer | Công Cụ & Phạm Vi / Tooling & Scope | Giá Trị Đảm Bảo / Quality Guarantee |
| :--- | :--- | :--- |
| **Cross-Language Golden Vectors** | `tests/golden_vectors.json` chạy chung trên **Vitest (TS)** & **xUnit (C#)** | Triệt tiêu lệch công thức giữa frontend và backend qua mọi lần chỉnh sửa. |
| **Kiểm thử tổ hợp toàn miền (Exhaustive Combinatorics)** | Quét đủ `72` tổ hợp phác đồ (`4 concerns × 6 Fitzpatrick × 3 intensities`) | Chứng minh toán học mọi lịch 12 tuần đều kết thúc `<= 84 ngày` và an toàn giãn cách. |
| **Kiểm thử đua đồng thời (Concurrency Race Tests)** | 3 kịch bản `Task.WhenAll` 10 luồng song song trên `WebApplicationFactory` | Xác nhận nghiêm ngặt `1 × 201 Created` + `9 × 409 Conflict` trong mọi tình huống tranh chấp. |
| **Kiểm thử vệ sinh bảo mật & tài liệu** | `securityHygiene.test.ts` + `projectDocs.test.ts` | Tự động chặn `dangerouslySetInnerHTML`/`innerHTML`/`eval`, emoji UI và lỗi cấu trúc tài liệu. |
| **Containerization & Visual QA E2E** | Multi-stage `Dockerfile`, `docker-compose.yml` (4 dịch vụ có `healthcheck`) + Playwright `1440×900` & `390×844` | Đóng gói triển khai tái lập 100%, xác minh trực quan 0 lỗi console và 0px overflow. |
