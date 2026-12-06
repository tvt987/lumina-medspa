# 03. Công Nghệ Bên Trong / Tech Stack & System Architecture

> Hồ sơ kiến trúc kỹ thuật xác thực 100% từ mã nguồn `lumina-medspa` (`package.json`, `vite.config.ts`, `src/graphics/`, `src/engines/`, `backend/src/`, `nginx.conf`, `docker-compose.yml`).

---

## 1. Bảng Công Nghệ Cốt Lõi / Verified Tech Stack

| Tầng Hệ Thống / Layer | Công Nghệ & Phiên Bản Thực Tế / Exact Version | Vai Trò Kiến Trúc / Architectural Responsibility |
| :--- | :--- | :--- |
| **UI Framework** | `React 19.0.0`, `React DOM 19.0.0` | Giao diện phản ứng tức thì, `React.lazy` + `Suspense` code-splitting |
| **Ngôn Ngữ & Kiểu Tĩnh** | `TypeScript ~5.7.2` (`strict`, `noUnusedLocals`, `noUnusedParameters`) | An toàn kiểu tuyệt đối cho toàn bộ mô hình toán học và UI |
| **3D / WebGL Engine** | `Three.js ^0.187.0` (`@types/three ^0.187.0`) | Sân khấu mô học 4.2mm, 5 custom GLSL shaders, 7 PBR stacks, Living World |
| **Styling & Design System** | `Tailwind CSS ^4.0.9` (`@tailwindcss/vite ^4.0.9`) | Design tokens Pearl White `#FAF8F4` / Darkroom OCT `#11100F`, in A4 `@media print` |
| **Build & Bundler** | `Vite ^6.2.0` (`target: es2022`, `sourcemap: false`) | Tách 5 chunk chiến lược (`react`, `three`, `graphics-aaa`, `workbench-deep`, `engines`) |
| **Frontend Testing** | `Vitest ^3.0.7` (`v3.2.7` runtime) | Unit tests toán học, parity Golden Vectors, kiểm tra bảo mật XSS & zero-emoji |
| **Backend API** | `.NET 10` (`net10.0`, `Nullable=enable`, `TreatWarningsAsErrors=true`) | Minimal API (`Lumina.Api`) + Domain Engine (`Lumina.Domain`), RFC 9457 `ProblemDetails` |
| **Backend Testing** | `xUnit` + `Microsoft.AspNetCore.Mvc.Testing` (`WebApplicationFactory`) | Integration tests, kiểm thử đua 10 luồng song song `Task.WhenAll` & parity C#/TS |
| **Edge Proxy & Infra** | `Nginx 1.27`, `PostgreSQL 16-alpine`, `Redis 7-alpine`, `Docker Compose` | Strict CSP, reverse proxy `/api/v1/*`, GiST exclusion slots & cache idempotency |

---

## 2. Kiến Trúc Tổng Thể & Chế Độ Song Sinh Xác Định / Modular Architecture & Dual-Mode Twin

```text
Browser SPA (React 19 + TS 5.7 + Three.js r187)
  |-- Above-the-Fold Entry Shell (Header + HeroSection + Lazy 3D Stage + Lazy Docs Reader)
  |-- Deferred Below-the-Fold Chunk (ClinicalBelowFoldSuite -> Catalog, Roadmap, UV Lab, ROI, Booking, Vault)
  |-- Pure TypeScript Deterministic Engines (src/engines/*)
  |     |-- apiClient.ts: resolveApiMode() -> 'deterministic-twin' (Static) | 'live' (Docker/Nginx)
  v
Nginx 1.27 Edge (Strict CSP + Gzip + Cache-Control immutable)
  |-- /api/v1/* & /health  --->  .NET 10 Minimal API (Lumina.Api)
                                   |-- ClinicalProtocolPlanner (12-Wk Fitzpatrick I-VI & Exact-VND 0%)
                                   |-- DermalPhotobiologyService (Jacques Diffusion + Arrhenius Omega)
                                   |-- UvProtectionService (ISO/CIE MED + 0.45x Post-Laser + PIH)
                                   |-- ClinicCapacityService (Multi-Suite Throughput + 24-Mo CapEx)
                                   |-- AppointmentSchedulingService (System.Threading.Lock + SHA-256)
                                   +--> PostgreSQL 16 (btree_gist tstzrange) & Redis 7 (Idempotency)
```

### 2.1 Phân Tách Bundle Thông Minh (`vite.config.ts`)
- `manualChunks` tách riêng các vùng ổn định để trình duyệt cache dài hạn và giữ entry JS gọn nhẹ:
  - `react`: `react`, `react-dom`, `scheduler`
  - `three`: `node_modules/three/`
  - `graphics-aaa`: toàn bộ shader, PBR foundry, PMREM và `livingMedspaActors.ts`
  - `engines`: toàn bộ lõi tính toán quang sinh học, định giá, đặt lịch, UV và ROI
  - `workbench-deep`: cụm `ClinicalBelowFoldSuite` nạp trễ sau khi sân khấu 3D hero dựng xong (`240ms` stagger)
  - `ProjectDocsDrawer`: nạp lười (`React.lazy`) cùng 4 file tài liệu `.md?raw`, tốn `0 byte` khi chưa mở hộp thoại Tài Liệu.

### 2.2 Chế Độ Song Sinh Xác Định (`apiClient.ts`) & Hợp Đồng REST `.NET 10` (`Program.cs`)
- Hàm `resolveApiMode()` chủ động ngăn bắn `fetch('http://localhost:...')` mù khi chạy trên bản tĩnh GitHub Pages (tránh hoàn toàn `ERR_CONNECTION_REFUSED` và vi phạm CSP `connect-src`).
- Khi vận hành cùng backend `.NET 10`, 9 endpoint chuẩn OpenAPI 3.1 (`docs/openapi.yaml`) phục vụ đồng bộ:
  - `GET /health` · `GET /api/v1/treatments`
  - `POST /api/v1/protocols/plan` · `POST /api/v1/clinical/uv-regimen` · `POST /api/v1/clinic/capacity-roi`
  - `POST /api/v1/clinical/laser-calibrate` · `GET /api/v1/clinical/chromophore-spectrum`
  - `POST /api/v1/appointments/book` · `GET /api/v1/appointments/{bookingCode}`

---

## 3. Lõi Toán Học Quang Sinh Học & Khóa Đồng Thời / Physics & Concurrency Engines

### 3.1 Quang Sinh Học Đóng (Đồng Bộ Chéo TS <-> `.NET 10` Qua `golden_vectors.json`)
- **Độ sâu khuếch tán quang học Jacques (2013)** (`photobiologyPhysics.ts`):

```text
delta(lambda, F) = 1 / sqrt(3 * mu_a(lambda, F) * (mu_a(lambda, F) + mu_s'(lambda)))
mu_a = mu_base + 0.14 * f_mel(F) * mu_mel(lambda) + 0.022 * mu_HbO2(lambda) + 0.68 * mu_H2O(lambda)
```

  Trong đó `mu_a` tổng hợp hấp thụ Melanin (`6.6e10 * lambda^-3.33`), Oxyhemoglobin `HbO2` (đỉnh Soret `418nm`, Q-bands `542/577nm`) và Nước `H2O`, bảo toàn đơn điệu nghiêm ngặt `delta(532nm) < delta(755nm) < delta(1064nm)` trên cả 6 tông Fitzpatrick I–VI.
- **Tích phân tổn thương nhiệt Moritz-Henriques (1947)**:

```text
Omega_epi = A * tau * exp(-E_a / (R * T_K))
A = 3.1e98 s^-1 | E_a = 6.28e5 J/mol | R = 8.314462618 J/(mol*K) | tau = 1.0 s
```

  Khóa liên động `THERMAL GUARD BLOCK` kích hoạt ngay khi `Omega_epi >= 0.53`, nhiệt biểu bì `>= 52.0°C`, nhiệt trung bì `>= 72.0°C`, hoặc vượt trần `0.45x` cho Fitzpatrick IV–VI.
- **Làm mát Cryogen `-18°C` DCD**: Giảm trực tiếp nhiệt đỉnh biểu bì `-18°C` (biên bảo vệ `ΔT >= 12°C`), chỉ thất thoát `-2.2°C` xuống trung bì sâu để bảo toàn hiệu quả kích thích collagen.

### 3.2 Khóa Phòng Nguyên Tử Suite 409 (`AppointmentSchedulingService.cs`)
- **Đại số khoảng nửa mở `[StartUtc, EndUtc)`**: Hai lịch hẹn xung đột khi và chỉ khi `startUtc < existing.EndUtc && existing.StartUtc < endUtc`. Lịch nối tiếp liền kề (`09:45` nối `09:00–09:45`) được chấp nhận sạch.
- **Critical Section `.NET 10` `System.Threading.Lock`**: Bao trọn kiểm tra `Idempotency-Key` (so sánh băm SHA-256 hằng thời gian `CryptographicOperations.FixedTimeEquals`), chặn chống chỉ định Fitzpatrick (`HTTP 422`), kiểm tra trùng bác sĩ / trùng phòng laser / chưa hết thời gian hồi phục bệnh nhân (`HTTP 409`) và ghi nhận lịch mới (`HTTP 201`).
- **Mở rộng đa node**: Ánh xạ 1:1 xuống `PostgreSQL 16` `EXCLUDE USING gist (room_id WITH =, tstzrange(start_utc, end_utc, '[)') WITH &&)` và `Redis 7`.

---

## 4. Kiến Trúc Đồ Họa 3D & Chiến Lược 60 FPS / Anti-Lag SwiftShader

### 4.1 Đường Ống Kết Xuất & Tài Nguyên Thủ Tục (`src/graphics/`)
- **5 Custom GLSL Shaders**:
  1. `SubsurfaceDermalTissueGLSL`: Burley wrap-diffuse, phản xạ lỗ chân lông GGX, FBM 2-octave, sóng mào biểu bì DEJ và cắt lát OCT bằng `discard`.
  2. `SectionCutawayGLSL`: Khung giữ mẫu chữ U mở mặt trước kèm mặt cắt poché và viền vàng champagne.
  3. `LaserBeamVolumetricGLSL`: Tia laser khối đa bước sóng phản ứng theo xung bắn và trạng thái khóa nhiệt.
  4. `CryogenMistGLSL`: Nón phun sương lạnh `-18°C` động.
  5. `ArchCoveBackdropGLSL`: Hốc vòm chiếu sáng gallery đáp ứng mượt chế độ Sáng/Tối.
- **7 Bộ Vật Liệu PBR Thủ Tục (`proceduralPbrFoundry.ts`)**: Italian Travertine, Champagne Gold, Brushed Titanium, Anodized Obsidian, Walnut Slat, Optical Breadboard, Dermal Micro-Relief — tạo hoàn toàn bằng toán học (không tải file texture ngoài), **0 `clearcoat`** để tránh chi phí shader kép.
- **Chiếu Sáng Chuẩn 0 PointLights + Dual PMREM**: Chỉ dùng đúng **1 Key `DirectionalLight`** + **1 `HemisphereLight`** kết hợp bản đồ phản xạ môi trường tiền nướng `AtelierSoftboxPMREM` / `ObsidianLabPMREM`, **tuyệt đối `0` `PointLight`**.
- **GPU Instancing Giảm Draw Calls**: 120 Melanosomes, 38 Mao Mạch, 64 Bó Sợi Collagen Xoắn, 42 Tiểu Thùy Mỡ, 24 Cột Rãnh Đá, 14 Lam Gỗ Óc Chó, 28 Hạt Photon Glow và cụm chân ghế 5 chấu của BS. Linh đều gom vào `THREE.InstancedMesh`.

### 4.2 Chiến Lược 60 FPS GPU Thật & Chống Giật SwiftShader (`StudioStageRuntime.ts`)

| Cơ Chế Tối Ưu / Optimization | Triển Khai Thực Tế Trong `StudioStageRuntime` & `DermalLaser3DStage` |
| :--- | :--- |
| **Phân tầng phần cứng tự động (`detectRenderTier`)** | Nhận diện `high-gpu` (DPR thông minh `1.25` cho iGPU / `1.5` cho dGPU, shadow `2048px`, `PCFSoftShadowMap`, 60 FPS) so với `balanced-swiftshader` (DPR `0.85`, shadow `512px`, `PCFShadowMap`, texture PBR `256px`). |
| **Điều tiết nhịp khung & Shadow theo yêu cầu** | Trên SwiftShader, đặt nhịp `swiftshaderMinFrameIntervalMs = 320ms`, tắt `shadowMap.autoUpdate` và chỉ nướng lại bóng qua `invalidateShadows()` khi lát cắt OCT hoặc thông số thay đổi. |
| **Chống nghẽn hàng đợi GPU thật (`WebGL2 fenceSync`)** | Dùng `gl.fenceSync(SYNC_GPU_COMMANDS_COMPLETE)` + `clientWaitSync` không chặn để hàng đợi lệnh GPU không bao giờ dồn ứ; tự động giảm chất lượng (`stepDownHardwareQuality`) nếu khung chậm kéo dài. |
| **Nhường băng thông khi cuộn & Zero-Alloc rAF** | Tạm nhường GPU `120ms` trong đợt cuộn chuột; dùng `StageScratchPool` cấp phát trước mọi `Vector3/Matrix4/Quaternion` bên ngoài vòng lặp rAF; kẹp `dt <= 0.05s` và dùng `dampValue(speed, dt)` độc lập tần số quét `60/120Hz`. |
| **Tiết kiệm 0% GPU khi ẩn hoặc mở Tài Liệu** | Tự động ngắt vòng lặp rAF qua `IntersectionObserver({ threshold: 0.05 })`, `document.visibilitychange`, và lắng nghe sự kiện `tvt:pause-bg-webgl` khi người dùng mở `ProjectDocsDrawer`. |
| **Dọn dẹp VRAM triệt để (`DisposableRegistry`)** | Mọi geometry, material, `CanvasTexture`, `DataTexture` và PMREM đều đăng ký vào `DisposableRegistry` và giải phóng sạch 100% khi unmount. |

---

## 5. An Toàn Bảo Mật OWASP & Kiểm Soát Vệ Sinh Mã Nguồn / Security Architecture

- **Strict Content-Security-Policy (`index.html` & `nginx.conf`)**:
  - `default-src 'self'; script-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'`
  - Chỉ mở ngoại lệ tường minh cho `https://fonts.googleapis.com`, `https://fonts.gstatic.com`, và `https://img.vietqr.io`.
  - Lớp Nginx bổ sung header `frame-ancestors 'none'`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`.
- **Chống XSS Tuyệt Đối (Zero-Sink)**: Ngay cả trình đọc Markdown tích hợp (`ProjectDocsDrawer.tsx`) cũng phân tích cú pháp hoàn toàn thành cây **React JSX thuần**, không dùng `dangerouslySetInnerHTML`, `.innerHTML`, `.outerHTML`, `eval()`, hay `new Function()` — được kiểm chứng tự động mỗi lần chạy `npm test` qua `securityHygiene.test.ts`.
