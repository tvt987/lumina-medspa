# 02. Hướng Dẫn Sử Dụng / Interactive User Guide — LUMINA MedSpa v6.0

> Hướng dẫn từng bước thao tác với sân khấu 3D mô học da `4.2mm`, **Thanh Điều Khiển Phòng Khám Sống BS. Linh**, bảng hiệu chuẩn quang sinh học, khóa phòng **Suite 409** và chuỗi phòng lab lâm sàng bên dưới.

---

## 1. Thanh Tiêu Đề & Điều Hướng Toàn Cục / Global Header Controls

Thanh tiêu đề cố định (`sticky top-0`) cung cấp điều hướng nhanh và chuyển đổi ngữ cảnh tức thì:

- **Điều hướng phân khu**: `Mô Học 3D (3D OCT Twin)` -> `Liệu Trình (Treatments)` -> `Phác Đồ 12T (12-Wk Plan)` -> `Lab UV & ROI (UV & ROI)` -> `Đặt Lịch (Suite 409)` -> `Vault` (hiển thị bộ đếm lịch hẹn đang hoạt động).
- **Nhãn chế độ API (`DETERMINISTIC TWIN` / `LIVE API`)**: Tự động chạy bản sao toán học xác định trên bản tĩnh để tránh lỗi mạng, hoặc chuyển sang `.NET 10 API` khi chạy qua Docker Compose / tham số `?api=live`.
- **Chuyển ngôn ngữ (`VI / EN`)**: Đổi toàn bộ giao diện, nhãn 3D và phác đồ giữa Tiếng Việt và Tiếng Anh (phím tắt `L`).
- **Chuyển tiền tệ (`VNĐ / USD`)**: Quy đổi tức thì báo giá liệu trình, gói combo, trả góp và mô hình ROI phòng khám.
- **Chế độ ánh sáng (`Tối OCT / Sáng` — `Darkroom / Daylight`)**: Đổi đồng bộ giao diện UI và môi trường ánh sáng 3D PMREM giữa **Nắng Zürich (`AtelierSoftboxPMREM`)** và **Phòng Tối OCT (`ObsidianLabPMREM`)**.
- **Tài Liệu (`Docs / Tài Liệu`)**: Mở trình đọc tài liệu kỹ thuật tích hợp 4 phần (tự động tạm dừng WebGL nền qua `tvt:pause-bg-webgl` để tiết kiệm 100% GPU khi đọc).
- **Phím tắt (`?`) & Khóa nhanh (`Suite 409`)**: Mở bảng phím tắt Studio hoặc cuộn thẳng xuống khu vực đặt lịch.

---

## 2. Tương Tác Sân Khấu 3D OCT & Thanh Quang Học Dưới Đáy / 3D Stage & Optical Control Dock

### 2.1 Thao tác trực tiếp trên mô hình 3D
1. **Xoay góc nhìn (Orbit)**: Nhấn giữ chuột trái và kéo trên khung 3D để quan sát khối mô học da `4.2mm`, cánh tay kính hiển vi Leica/Zeiss C-Arm, BS. Linh và trạm chẩn đoán AI.
2. **Thu phóng (Zoom)**: Lăn con lăn chuột để phóng cận cảnh vào vòng vi mao mạch trung bì nhú hoặc lưới sợi collagen trung bì sâu.
3. **Soi và chọn tầng mô học (Hover & Click Raycast)**: Di chuột vào từng tầng trên khối da 3D để hiện thẻ chú thích nổi (`Hover Callout Pin`); nhấp chuột vào một tầng (`Stratum Corneum`, `Epidermis`, `Papillary Capillaries`, `Reticular Collagen I/III`, `Subcutis`) để tự động hiệu chuẩn bước sóng laser tối ưu cho tầng đó.

### 2.2 Thanh Điều Khiển Quang Học (Bottom Optical Control Dock)
- **4 góc máy cài sẵn (Camera Presets)**:
  - `Suite 3D` (`Suite Hero`): Toàn cảnh phòng khám Zürich gồm khối mô học da, kính OCT, BS. Linh và trạm chẩn đoán.
  - `OCT Macro`: Cận cảnh lát cắt mô học 5 tầng để soi melanosome và mạch máu.
  - `X-Ray Sợi` (`Collagen X-Ray`): Kích hoạt chế độ bán trong suốt X-Ray chiếu xuyên vào mạng sợi xoắn Collagen I/III.
  - `Đầu Laser` (`Handpiece`): Góc nhìn ngang tập trung vào đầu phát laser Picosecond, khớp cổ tay và nón sương lạnh Cryogen.
- **Lát cắt quang học OCT (`Cắt OCT` / `OCT Slice 0.1mm–3.5mm`)**: Nhấn nút bật cắt lát hoặc kéo thanh trượt `0.1mm` đến `3.5mm` để cắt phẳng theo độ sâu thực; tất cả hạt melanosome, mao mạch và sợi collagen phía trên mặt cắt được cắt ẩn đồng bộ không còn vật thể lơ lửng.
- **Thu gọn bảng (`Thu Gọn` / `Hide Rail`)**: Ẩn hoặc mở lại thanh hiệu chuẩn bên phải để mở rộng tối đa góc quan sát 3D.

---

## 3. Thanh Phòng Khám Sống BS. Linh / Dr. Linh Living Clinic Bar

Nằm ở góc dưới bên phải sân khấu 3D (`DR. LINH LIVE / BS. LINH LIVE`), thanh điều khiển này cho phép bạn quan sát hoặc chuyển tay giữa **4 pha quy trình điều trị chuẩn Zürich**:

| Pha / Phase | Mã Pha | Nút Bấm (VI / EN) | Diễn Hoạt 3D & Thông Số Trạm Chẩn Đoán AI |
| :--- | :--- | :--- | :--- |
| **Pha 1** | `OCT-MAP` | **Soi Da 3D AI** / **Skin Mapping** | BS. Linh nhìn và chỉ sang màn hình AI; vòng quét Cyan (`#06B6D4`) và lưới fractional quét địa hình da (`33.4°C`, độ ẩm `82%`). |
| **Pha 2** | `PICO-TX` | **Bắn Laser Pico** / **Pico Laser** | BS. Linh nghiêng người, tay trái điều hướng bút laser theo nhịp đầu phát Picosecond ánh kim (`#D99B38`, `39.2°C`, collagen `+26%`). |
| **Pha 3** | `CRYO-18` | **Làm Dịu Cryo** / **Cryo Sooth** | 3 vòng sương lạnh aqua (`#0EA5E9`) lan tỏa liên tục trên bề mặt da, hạ nhiệt tức thì xuống `18.4°C`, độ ẩm đạt `95%`. |
| **Pha 4** | `GLOW-RX` | **Hoàn Tất Phác Đồ** / **Glow Finish** | Vầng sáng champagne (`#C89B54`) và `28` hạt photon nâng dần biểu trưng tái tạo collagen (`+38%`, độ ẩm `98%`), BS. Linh chốt phác đồ hậu liệu trình. |

- **Chế độ Tự Động (`Tự Động` / `Auto`)**: Mặc định bật, tự chuyển pha mỗi **`8.0 giây`**. Khi bạn bấm trực tiếp vào bất kỳ pha nào (`Skin Mapping`, `Pico Laser`, `Cryo Sooth`, `Glow Finish`), hệ thống khóa vào pha đó để bạn quan sát kỹ; bấm lại `Tự Động` (`Auto`) để tiếp tục chu trình tuần hoàn.

---

## 4. Bảng Hiệu Chuẩn Quang Sinh Học & Khóa Phòng Suite 409 / Clinical Inspector Rail

Thanh công cụ bên phải (`332px`) chia thành 4 thẻ chức năng chính:

### 4.1 Thẻ `Laser` — Hiệu Chuẩn An Toàn, Fitzpatrick I–VI, Cryogen & Suite 409 Hold
1. **Chọn Vùng Khuôn Mặt (`Z1–Z5`)**: Bấm trực tiếp trên sơ đồ khuôn mặt SVG (`Z1 Trán`, `Z2 Quanh Mắt 0.62mm`, `Z3 Gò Má`, `Z4 Rãnh Cười`, `Z5 Viền Hàm 2.35mm`). Hệ thống tự cập nhật độ dày trung bì và bước sóng khuyến nghị.
2. **Chọn Bước Sóng Laser Picosecond**:
   - `532nm KTP`: Sắc tố nông, tàn nhang, vi mao mạch (`0.6–4.5 J/cm²`).
   - `755nm Alexandrite`: Nám chân sâu Melasma & glass-skin (`1.0–7.6 J/cm²`).
   - `1064nm Nd:YAG`: Tái tạo collagen sâu, an toàn vượt trội cho da sẫm màu (`2.0–15.5 J/cm²`).
3. **Chọn Tông Da `Fitzpatrick I–VI`**: Nhấn các nút `I` đến `VI`. Từ **Fitzpatrick IV đến VI**, hệ thống tự siết **Trần an toàn `0.45x`** (và suy giảm thêm ở `532/755nm`) để chống quá nhiệt melanosome.
4. **Chỉnh `Fluence (J/cm²)` & Bật/Tắt `CRYOGEN -18°C`**:
   - Kéo thanh trượt Fluence và quan sát 4 thẻ thông số thời gian thực: **Khuếch Tán `δ` (mm)**, **Nhiệt Bì / Biểu (°C)**, **Arrhenius `Ω`**, và **Collagen (%)**.
   - Bấm **`CRYOGEN -18°C ON`** để bật/tắt làm mát biểu bì chủ động (tạo biên bảo vệ nhiệt `ΔT >= 12°C`; tắt Cryogen sẽ nén trần Fluence an toàn xuống `76%`).
5. **Khóa Liên Động Nhiệt (`THERMAL GUARD BLOCK`) & Hiệu Chuẩn An Toàn**:
   - Nếu kéo Fluence quá cao hoặc tắt Cryogen trên Fitzpatrick IV–VI khiến `Ω_epi >= 0.53` hoặc nhiệt biểu bì `>= 52°C`, nút bắn xung bị khóa và chuyển thành nút màu hổ phách **`Hiệu Chuẩn An Toàn` (`Auto-Calibrate`)**. Bấm 1 lần để đưa bước sóng, Fluence và Cryogen về miền an toàn.
6. **Bắn Xung & Giữ Chỗ Suite 409 (`Suite 409 Hold`)**:
   - Bấm **`Bắn Xung Laser` (`Fire Pulse`)** để kích hoạt chớp xung quang học 3D, phản lực đầu phát và tăng bộ đếm xung.
   - Bấm nút **`409`** ở góc dưới bên phải để thực hiện **Suite 409 Hold**: tự động ghim liệu trình + bác sĩ tương ứng của vùng khuôn mặt (`SUITE-409-A/B/C`), hiện dấu xác nhận `HTTP 201` và cuộn thẳng xuống biểu mẫu đặt lịch.

### 4.2 Thẻ `Phổ` (`Spectrum`), `12 Tuần` (`12-Wk`) & `So Sánh` (`Compare`)
- **Phổ (`Spectrum`)**: Đồ thị hấp thụ sắc tố `400–1200nm` (Melanin, Oxyhemoglobin `HbO2`, Nước `H2O`) giải thích vì sao `1064nm` xuyên sâu hơn `755nm` và `532nm`.
- **12 Tuần (`12-Wk`)**: Kéo thanh trượt tiến trình **Tuần 0 -> Tuần 12** để thấy trực tiếp mạng sợi Collagen I/III trong khối 3D dày và sáng dần theo chu kỳ tăng sinh sinh học.
- **So Sánh (`Compare`)**: Đặt 3 phác đồ (`LUM-532-KTP`, `LUM-755-PICO`, `LUM-1064-YAG`) cạnh nhau về số buổi, ngày hồi phục, % collagen, % giảm melanin, yêu cầu SPF, giá gói và biên lợi nhuận; hỗ trợ nút **Xuất JSON** (`lumina-clinical-plan-v6`) và **In Phác Đồ A4**.

---

## 5. Quy Trình Các Phân Khu Lâm Sàng Bên Dưới / Below-the-Fold Clinical Workflows

1. **Danh Mục Liệu Trình (`#treatments`)**: Lọc dịch vụ da liễu & nha khoa Thụy Sĩ, bật/tắt dịch vụ vào gói combo hoặc chọn đặt lịch trực tiếp.
2. **Phác Đồ 12 Tuần Fitzpatrick (`#roadmap`)**: Chọn vấn đề da, tông Fitzpatrick I–VI và cường độ điều trị để sinh lịch trình từng tuần an toàn sinh học kèm so sánh 5 gói thanh toán (gồm trả góp `0%` kỳ hạn `3 / 6 / 12 tháng`).
3. **Lab UV & ROI Phòng Khám (`#uv-protection-lab`)**:
   - *Chế độ Lab UV*: Chọn tông da I–VI, khí hậu (`TP.HCM UV 11`, `Phú Quốc UV 12`, `Hà Nội UV 6`, `Zürich UV 8`), mức **SPF (`15 / 30 / 50+`)**, **PA (`++ / +++ / ++++`)** và bật công tắc **Nhạy Nắng Sau Laser (`0.45x` · 14 Ngày)** để xem đường cong UV `06:00–18:00`, giờ dặm lại kem chống nắng và cảnh báo nâng cấp `SPF 50+ PA++++`.
   - *Chế độ ROI Phòng Khám*: Điều chỉnh số phòng vô trùng (`2–8`), số máy laser (`1–4`), giờ mở cửa (`8–12h`), công suất (`45–90%`) để kiểm tra điểm hòa vốn, cảnh báo máy nhàn rỗi và tháng hoàn vốn CapEx trên biểu đồ 24 tháng.
4. **Trắc Nghiệm AI, So Sánh Trước/Sau & Dự Toán Combo VietQR**: Kéo thanh so sánh trước/sau, làm bài chẩn đoán 3 bước, tùy chỉnh số buổi để nhận ưu đãi combo và sinh mã **VietQR đặt cọc 10%**.
5. **Đặt Lịch Suite 409 (`#booking`) & Patient Vault (`#vault`)**: Chọn chi nhánh, bác sĩ, ngày giờ không trùng lịch, nhận mã **VIP Pass**, quản lý đổi lịch/hủy lịch trong Vault (lưu cục bộ trên `localStorage`) và in phác đồ **A4**.

---

## 6. Phím Tắt Studio / Studio Keyboard Shortcuts

| Phím / Key | Chức Năng / Action |
| :--- | :--- |
| `1` – `5` | Nhảy nhanh tới: `1` Mô học 3D · `2` Liệu trình · `3` Phác đồ 12T · `4` Lab UV & ROI · `5` Đặt lịch |
| `Space` | Tạm dừng / tiếp tục mô phỏng 3D thời gian thực (tự vô hiệu khi đang gõ form hoặc mở Tài Liệu) |
| `R` | Đưa góc máy 3D về góc nhìn chuẩn `Suite Hero (Clinical Orbit)` |
| `L` | Chuyển nhanh ngôn ngữ Tiếng Việt (`VI`) <-> Tiếng Anh (`EN`) |
| `?` | Mở / đóng bảng nhắc phím tắt Studio |
| `Esc` | Đóng nhanh cửa sổ Tài Liệu Dự Án hoặc bảng phím tắt |
