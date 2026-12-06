# 01. Tổng Quan Dự Án / Project Overview — LUMINA MedSpa v6.0

> **Zürich Architectural Dermatology, 3D Living Dermal OCT Twin & .NET 10 Clinical Platform**
> Nền tảng da liễu thẩm mỹ chuẩn Thụy Sĩ kết hợp bản sao số mô học da 3D (`4.2mm`), mô phỏng quang sinh học Laser Picosecond (`532/755/1064nm`), thế giới sống phòng khám (`BS. Linh`) và hệ thống đặt lịch khóa xung đột nguyên tử `.NET 10`.

---

## 1. Bài Toán Thực Tế Trong Ngành Da Liễu Thẩm Mỹ / Real-World Domain Problem

Các phòng khám da liễu thẩm mỹ công nghệ cao tại Đông Nam Á và châu Âu vận hành đồng thời nhiều thiết bị laser công suất lớp 4 (như **Cynosure PicoSure Pro 755nm**, **1064nm Nd:YAG**, **532nm KTP**, **Sylfirm X Dual-Wave RF**, **Ultherapy Prime**). Trong vận hành thực tế, phòng khám thường gặp 4 nhóm rủi ro chí mạng:

1. **Rủi ro tăng sắc tố sau viêm (PIH) trên tông da châu Á (Fitzpatrick IV–VI)**: Tông da có mật độ melanosome biểu bì cao hấp thụ mạnh bước sóng ngắn (`532nm` / `755nm`). Nếu thiết lập mật độ năng lượng (`Fluence J/cm²`) quá cao hoặc không có làm mát biểu bì chủ động, nhiệt độ đỉnh vượt ngưỡng tổn thương nhiệt **Arrhenius (`Ω_epi >= 0.53`)** sẽ gây bỏng biểu bì và nám bật ngược.
2. **Đứt gãy giao tiếp lâm sàng giữa bác sĩ và khách hàng**: Khách hàng khó hình dung độ sâu tác động quang học của laser (`0.12mm` đến `4.20mm`), vai trò của làm mát **Cryogen `-18°C`**, hay lý do cần giãn cách phiên điều trị `14–28 ngày` theo phác đồ 12 tuần.
3. **Trùng lịch kép (Double-Booking) trên tài nguyên kép Bác sĩ + Phòng Laser**: Một thiết bị laser cố định trong phòng chuyên dụng (`SUITE-409-A/B/C`, `room-laser-01/02`) không thể phục vụ hai bác sĩ cùng lúc; đồng thời một bệnh nhân không được phép bắn laser chồng lên peel hóa học khi chưa đủ thời gian hồi phục biểu bì.
4. **Rủi ro nhạy nắng hậu laser và bài toán hoàn vốn thiết bị (CapEx ROI)**: Dưới chỉ số UV nhiệt đới cực đại (`UV 11–12` tại TP.HCM / Phú Quốc), ngưỡng chịu nắng an toàn (**MED**) sau laser giảm xuống còn **`0.45x`** trong `14 ngày`. Ở góc độ quản trị, mỗi hệ thống laser có vốn đầu tư khoảng **`4.8 tỷ VNĐ`** và mỗi phòng vô trùng ISO-13485 khoảng **`750 triệu VNĐ`**, đòi hỏi tối ưu công suất sử dụng để kiểm soát điểm hòa vốn và thời gian thu hồi vốn.

**English Summary — Real-World Domain Problem:**
High-capital aesthetic dermatology clinics face four intertwined challenges: preventing melanin-driven thermal injury and Post-Inflammatory Hyperpigmentation (PIH) across Fitzpatrick Phototypes I–VI; visualizing subsurface laser photobiology during patient consultations; enforcing atomic dual-resource locks across specialists, Class-4 laser suites, and biological patient recovery cooldowns; and optimizing post-laser UV protection alongside multi-suite laser CapEx payback.

---

## 2. Mục Tiêu Hệ Thống / System Goals

| Mục Tiêu / Goal | Chuẩn Đo Lường Trong Mã Nguồn / Codebase-Verified Target |
| :--- | :--- |
| **An toàn quang sinh học định lượng** | Mô phỏng đóng **Jacques (2013)** cho độ sâu khuếch tán `δ(λ, F)`, tích phân tổn thương nhiệt **Moritz-Henriques Arrhenius** (`Ω_epi < 0.53`), trần năng lượng **`0.45x`** cho Fitzpatrick IV–VI và khóa liên động nhiệt (`THERMAL GUARD BLOCK`). |
| **Thế giới sống 3D trực quan & mượt 60 FPS** | Khối mô học da sống **`4.2mm`** gồm 5 tầng giải phẫu + diễn hoạt 3D **BS. Linh** & Trạm chẩn đoán AI qua 4 pha (`OCT-MAP`, `PICO-TX`, `CRYO-18`, `GLOW-RX`), đạt 60 FPS trên GPU thật và chống giật chủ động trên SwiftShader. |
| **Đồng bộ tuyệt đối Frontend <-> Backend** | Bộ kiểm thử chéo **Golden Vectors** (`tests/golden_vectors.json`) bảo đảm công thức TypeScript (Vitest) và `.NET 10` C# (xUnit) khớp sai số `< 1e-3`, hỗ trợ chế độ `DETERMINISTIC TWIN` không lỗi mạng khi chạy tĩnh và `LIVE API` khi nối Docker. |
| **Chống trùng lịch nguyên tử & Kế toán chính xác đến từng đồng** | Khóa khoảng nửa mở `[StartUtc, EndUtc)` với `System.Threading.Lock`, chống lặp yêu cầu bằng `Idempotency-Key` băm SHA-256, và tính trả góp `0% APR` bằng số nguyên VND với sai số làm tròn bằng **`0 VNĐ`**. |
| **Bảo mật OWASP & Trải nghiệm đa ngôn ngữ** | Strict CSP (`script-src 'self'`, `object-src 'none'`), không `dangerouslySetInnerHTML` / `innerHTML` / `eval`, không emoji UI, hỗ trợ tức thì **VI / EN**, **VNĐ / USD**, và **Nắng Zürich / Tối OCT**. |

---

## 3. Các Năng Lực Chủ Lực / Flagship Capabilities

### 3.1 Bản Sao Số Mô Học Da 3D 4.2mm & Laser Picosecond OCT (`DermalLaser3DStage.tsx`)
- Hiển thị khối mô học da **5 tầng liên tục (`0.00–4.20mm`)**: *Stratum Corneum* (`0.00–0.12mm`), *Epidermis & Melanosomes* (`0.12–0.32mm`, 120 hạt melanosome instanced), *Papillary Capillaries* (`0.32–1.10mm`, 38 vòng vi mao mạch), *Reticular Collagen I/III* (`1.10–3.20mm`, 64 bó sợi xoắn collagen tái cấu trúc theo Tuần 0–12), và *Subcutis* (`3.20–4.20mm`, 42 tiểu thùy mỡ đệm).
- Lát cắt quang học **OCT Cutaway (`0.1–3.5mm`)** cắt động theo trục độ sâu, phối hợp 3 bước sóng thực tế (**532nm KTP**, **755nm Alexandrite**, **1064nm Nd:YAG**), lưới vi tia fractional và tia sương làm mát **Cryogen `-18°C` DCD**.
- Hỗ trợ 5 vùng điều trị khuôn mặt (**Z1 Trán**, **Z2 Quanh Mắt 0.62mm**, **Z3 Gò Má**, **Z4 Rãnh Cười**, **Z5 Viền Hàm 2.35mm**) gắn trực tiếp tới bác sĩ phụ trách và phòng Suite 409 (`SUITE-409-A/B/C`).

### 3.2 Thế Giới Sống Phòng Khám Wave 18 — BS. Linh & Chu Trình 4 Pha (`livingMedspaActors.ts`, `medspaActivityDirector.ts`)
Thay vì một mô hình tĩnh, phòng khám Zürich vận hành liên tục với 3 nhóm thực thể 3D đồng bộ theo máy trạng thái xác định:
1. **BS. Linh (Chief Aesthetic Dermatologist)**: Mô hình 3D ngồi trên ghế yên ngựa công thái học Thụy Sĩ với chuyển động thở, gật đầu, chớp mắt tự nhiên, tay trái điều khiển bút định hướng laser, tay phải giới thiệu số liệu trên màn hình chẩn đoán.
2. **Trạm Chẩn Đoán AI Chiếu Sáng (Illuminated Clinic Diagnostic Stand)**: Màn hình kính viền vàng hồng vẽ `CanvasTexture` thời gian thực gồm vòng radar độ ẩm (`Hydration %`), chỉ số Melanin (`MI`), nhiệt độ bề mặt (`°C`), mức tăng sinh Collagen (`+%`) và dạng sóng quang học theo từng pha.
3. **Hiệu Ứng Chăm Sóc Da Theo 4 Pha**:
   - **Pha 1 — Skin Mapping (`OCT-MAP`, Cyan `#06B6D4`)**: Vòng quét địa hình quang học + lưới quét fractional rà soát bề mặt biểu bì.
   - **Pha 2 — Pico Laser (`PICO-TX`, Vàng hổ phách `#D99B38`)**: Đầu phát laser quét xung picosecond ánh kim, BS. Linh nghiêng người thao tác chuẩn xác.
   - **Pha 3 — Cryo Sooth (`CRYO-18`, Xanh băng `#0EA5E9`)**: 3 vòng sương lạnh đồng tâm hạ nhiệt bề mặt về `18.4°C`, độ ẩm tăng lên `95%`.
   - **Pha 4 — Glow Finish (`GLOW-RX`, Vàng Champagne `#C89B54`)**: Vầng sáng tái tạo collagen cùng `28` hạt photon nâng dần và lưu phác đồ hậu liệu trình (`98%` độ ẩm).

### 3.3 Chuỗi Nghiệp Vụ Lâm Sàng & Kinh Tế Phòng Khám Toàn Diện (`ClinicalBelowFoldSuite.tsx`)
- **Phác đồ 12 Tuần Fitzpatrick I–VI & Trả Góp 0% (`treatmentRoadmapEngine.ts`)**: Tự động hoán đổi thiết bị an toàn cho da Fitzpatrick V–VI (thay 755nm năng lượng cao bằng **Sylfirm X RF** không phụ thuộc sắc tố), giãn cách an toàn `+7 ngày` cho Fitzpatrick IV–VI, và so sánh 5 gói thanh toán chuẩn xác từng VNĐ.
- **Lab Quang Sinh Học UV & Chống Nắng Hậu Laser (`uvProtectionEngine.ts`)**: Tính ngưỡng **MED** (ISO/CIE `200–1000 J/m²`), hệ số nhạy nắng **`0.45x`** trong 14 ngày sau laser, điểm nguy cơ PIH (`0–100`), đường cong UV theo giờ `06:00–18:00` cho 4 vùng khí hậu (TP.HCM UV 11, Phú Quốc UV 12, Hà Nội UV 6, Zürich UV 8) và phác đồ 4 bước sáng/trưa/tối.
- **Bộ Tối Ưu Công Suất Phòng & Hoàn Vốn CapEx Laser (`clinicCapacityEngine.ts`)**: Mô phỏng `2–8` phòng vô trùng, `1–4` máy laser, `8–12 giờ/ngày`, công suất `45%–90%`, tính doanh thu tháng, biên lợi nhuận vật tư tiêu hao (`%`), cảnh báo máy laser nhàn rỗi do thiếu phòng, điểm hòa vốn giải tích và đường cong hoàn vốn **24 tháng**.
- **Quy trình Đặt Lịch Suite 409, VietQR, Patient Vault & Bản In A4**: Dự toán gói VIP (ưu đãi combo), mã **Techcombank VietQR** đặt cọc `10%`, khóa lịch `.NET 10`, lưu hồ sơ bệnh nhân (`Patient Vault`), xuất JSON chuẩn `lumina-clinical-plan-v6` và xuất phác đồ in **A4 (`@media print`)**.

---

## 4. Giá Trị Kinh Doanh & Hiệu Quả Kỹ Thuật / Business & Engineering ROI

| Hạng Mục / Dimension | Giá Trị Thực Tế / Measured Impact |
| :--- | :--- |
| **Giảm thiểu sai sót lâm sàng & PIH** | Khóa liên động **Arrhenius (`Ω_epi >= 0.53`)** + quy tắc Fitzpatrick I–VI chặn 100% cấu hình quá nhiệt ở cả Frontend lẫn Backend (`HTTP 422`). |
| **Tối đa hóa hiệu suất phòng Laser** | Đại số khoảng nửa mở `[start, end)` cho phép đặt lịch nối tiếp sát nút (`09:45` nối `09:00–09:45`) nhưng triệt tiêu 100% trùng lịch (`1 × 201 + 9 × 409` dưới 10 luồng đồng thời). |
| **Rút ngắn chu kỳ chốt liệu trình VIP** | Minh họa 3D trực quan theo 12 tuần + minh bạch tài chính trả góp `0%` + VietQR giúp bệnh nhân ra quyết định nhanh ngay tại phòng tư vấn. |
| **Tối ưu đầu tư CapEx phòng khám** | Phát hiện sớm nghẽn cổ chai thiếu phòng (`idleLaserDevices > 0`) và mô phỏng chính xác tháng hòa vốn cho khoản đầu tư `4.8 tỷ VNĐ / máy laser`. |
| **Sẵn sàng vận hành Production** | Triển khai 1 lệnh qua Docker Compose (`Nginx + .NET 10 API + PostgreSQL 16 + Redis 7`) hoặc chạy static zero-backend trên GitHub Pages với 100% tính năng hoạt động. |
