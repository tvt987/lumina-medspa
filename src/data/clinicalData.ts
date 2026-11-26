import type {
  BeforeAfterCase,
  Branch,
  Doctor,
  PatientReview,
  Treatment,
} from '../types/clinical';

export const CLINIC_CONTACT = {
  hotlineDisplay: '0931 467 024',
  hotlineHref: 'tel:+84931467024',
  zaloUrl: 'https://zalo.me/0931467024',
  email: 'concierge@lumina-medspa.ch',
  studioUrl: 'https://tvt987.github.io/tvt-studio/',
};

export const BRANCHES: Branch[] = [
  {
    id: 'q1-thaodien',
    code: 'SGN-01',
    name: {
      vi: 'Quận 1 · Thảo Điền Flagship',
      en: 'District 1 · Thao Dien Flagship',
    },
    city: { vi: 'TP. Hồ Chí Minh', en: 'Ho Chi Minh City' },
    address: {
      vi: '18 Xuân Thủy, Thảo Điền, TP. Thủ Đức / Q.1 Axis',
      en: '18 Xuan Thuy, Thao Dien, District 1 Axis, HCMC',
    },
    hours: '08:30 – 20:00 (T2 – CN)',
    hotline: '0931 467 024',
    suiteCount: 9,
  },
  {
    id: 'q3-pasteur',
    code: 'SGN-02',
    name: {
      vi: 'Quận 3 · Pasteur Heritage',
      en: 'District 3 · Pasteur Heritage',
    },
    city: { vi: 'TP. Hồ Chí Minh', en: 'Ho Chi Minh City' },
    address: {
      vi: '214 Pasteur, Phường Võ Thị Sáu, Quận 3',
      en: '214 Pasteur Street, Vo Thi Sau Ward, District 3',
    },
    hours: '08:30 – 19:30 (T2 – CN)',
    hotline: '0931 467 024',
    suiteCount: 7,
  },
  {
    id: 'hn-hoankiem',
    code: 'HAN-01',
    name: {
      vi: 'Hà Nội · Hoàn Kiếm Atelier',
      en: 'Hanoi · Hoan Kiem Atelier',
    },
    city: { vi: 'Hà Nội', en: 'Hanoi' },
    address: {
      vi: '36 Lý Thường Kiệt, Quận Hoàn Kiếm, Hà Nội',
      en: '36 Ly Thuong Kiet, Hoan Kiem District, Hanoi',
    },
    hours: '09:00 – 19:30 (T2 – CN)',
    hotline: '0931 467 024',
    suiteCount: 6,
  },
];

export const DOCTORS: Doctor[] = [
  {
    id: 'dr-elena-vu',
    monogram: 'EV',
    name: 'BS. CKII Elena Vũ Minh Anh',
    title: {
      vi: 'Giám Đốc Chuyên Môn Nha Khoa Thẩm Mỹ',
      en: 'Clinical Director · Aesthetic Dentistry',
    },
    specialty: 'dental',
    specialtyLabel: { vi: 'Veneer & Thiết Kế Nụ Cười DSD', en: 'Veneer & DSD Smile Design' },
    credentials: {
      vi: 'Thạc sĩ Đại học Zürich · Thành viên AACD Hoa Kỳ',
      en: 'M.Sc. University of Zürich · AACD Accredited Member',
    },
    experienceYears: 14,
    casesCompleted: 4280,
    branchIds: ['q1-thaodien', 'q3-pasteur'],
    languages: ['VI', 'EN', 'DE'],
  },
  {
    id: 'dr-marc-nguyen',
    monogram: 'MN',
    name: 'BS. ThS. Marc Nguyễn Hoàng Quân',
    title: {
      vi: 'Trưởng Khoa Chỉnh Nha Kỹ Thuật Số 3D',
      en: 'Head of 3D Digital Orthodontics',
    },
    specialty: 'dental',
    specialtyLabel: { vi: 'Invisalign Diamond Apex & iTero 5D', en: 'Invisalign Diamond Apex & iTero 5D' },
    credentials: {
      vi: 'Invisalign Diamond Provider 2024–2026 · ĐH Y Dược TP.HCM',
      en: 'Invisalign Diamond Provider 2024–2026 · UMP HCMC',
    },
    experienceYears: 12,
    casesCompleted: 3650,
    branchIds: ['q1-thaodien', 'q3-pasteur', 'hn-hoankiem'],
    languages: ['VI', 'EN', 'FR'],
  },
  {
    id: 'dr-claire-tran',
    monogram: 'CT',
    name: 'BS. CKI Claire Trần Ngọc Diệp',
    title: {
      vi: 'Trưởng Khoa Da Liễu Laser & Sắc Tố',
      en: 'Head of Laser Dermatology & Pigment',
    },
    specialty: 'dermatology',
    specialtyLabel: { vi: 'PicoSure Pro 755nm & Phục Hồi Exosome', en: 'PicoSure Pro 755nm & Exosome Therapy' },
    credentials: {
      vi: 'Tu nghiệp Da liễu Thẩm mỹ Seoul & Geneva · Chứng nhận Cynosure',
      en: 'Fellowship in Seoul & Geneva · Cynosure Certified Lead',
    },
    experienceYears: 11,
    casesCompleted: 2940,
    branchIds: ['q1-thaodien', 'hn-hoankiem'],
    languages: ['VI', 'EN', 'KR'],
  },
  {
    id: 'dr-julian-le',
    monogram: 'JL',
    name: 'BS. CKII Julian Lê Quốc Bảo',
    title: {
      vi: 'Chuyên Gia Trẻ Hóa Nâng Cơ Không Xâm Lấn',
      en: 'Lead Specialist · Non-Invasive Lifting',
    },
    specialty: 'rejuvenation',
    specialtyLabel: { vi: 'Ultherapy Prime & Thermage FLX 4.0', en: 'Ultherapy Prime & Thermage FLX 4.0' },
    credentials: {
      vi: 'Chứng nhận Merz Aesthetics & Solta Medical Master Trainer',
      en: 'Merz Aesthetics & Solta Medical Certified Master Trainer',
    },
    experienceYears: 15,
    casesCompleted: 3120,
    branchIds: ['q1-thaodien', 'q3-pasteur', 'hn-hoankiem'],
    languages: ['VI', 'EN'],
  },
];

export const TREATMENTS: Treatment[] = [
  {
    id: 'veneer-emax',
    code: 'DEN-01',
    category: 'dental',
    name: {
      vi: 'Porcelain Veneer E.max 16 Răng',
      en: 'Swiss E.max Porcelain Veneer (16 Units)',
    },
    subtitle: {
      vi: 'Sứ thủy tinh Ivoclar Thụy Sĩ siêu mỏng 0.2mm',
      en: 'Ultra-thin 0.2mm Ivoclar Swiss lithium disilicate',
    },
    description: {
      vi: 'Bảo tồn đến 95% men răng thật kết hợp thiết kế nụ cười kỹ thuật số DSD & quét 3D iTero Element 5D Plus.',
      en: 'Preserves up to 95% natural enamel via Digital Smile Design and iTero Element 5D Plus optical scanning.',
    },
    priceVnd: 128000000,
    durationMinutes: 90,
    sessions: { vi: '2 buổi · 5 ngày', en: '2 sessions · 5 days' },
    downtime: { vi: '0 ngày nghỉ dưỡng', en: 'Zero downtime' },
    downtimeLevel: 'none',
    leadDoctorId: 'dr-elena-vu',
    image: './media/smile-editorial.webp',
    imageObjectPosition: '50% 35%',
    highlights: [
      { vi: 'Bảo hành toàn cầu 15 năm', en: '15-year global warranty' },
      { vi: 'Màu trắng ngọc trai tự nhiên BL2', en: 'Natural pearlescent BL2 translucency' },
    ],
    featured: true,
  },
  {
    id: 'invisalign-diamond',
    code: 'DEN-02',
    category: 'dental',
    name: {
      vi: 'Invisalign Diamond 3D Aligner',
      en: 'Invisalign Diamond 3D Comprehensive',
    },
    subtitle: {
      vi: 'Chỉnh nha khay trong suốt mô phỏng ClinCheck AI',
      en: 'Clear aligner orthodontics with ClinCheck 3D AI',
    },
    description: {
      vi: 'Khay SmartTrack chế tác riêng theo dấu hàm 3D giúp nhìn trước nụ cười hoàn chỉnh ngay buổi thăm khám đầu tiên.',
      en: 'Bespoke SmartTrack aligners calibrated from 3D intraoral scans, previewing your final arch on day one.',
    },
    priceVnd: 98000000,
    durationMinutes: 60,
    sessions: { vi: '12 – 18 tháng', en: '12 – 18 months' },
    downtime: { vi: '0 ngày · Tháo lắp linh hoạt', en: 'Zero downtime · Removable' },
    downtimeLevel: 'none',
    leadDoctorId: 'dr-marc-nguyen',
    image: './media/dental-tech.webp',
    imageObjectPosition: '50% 50%',
    highlights: [
      { vi: 'Tặng kèm 3D iTero Scan 0đ', en: 'Complimentary 3D iTero 5D Scan' },
      { vi: 'Tái khám linh hoạt từ xa', en: 'Hybrid remote progress check-ins' },
    ],
    featured: true,
  },
  {
    id: 'swiss-gbt-whitening',
    code: 'DEN-03',
    category: 'dental',
    name: {
      vi: 'Swiss EMS Biofilm & Zoom WhiteSpeed',
      en: 'Swiss EMS Biofilm & Zoom WhiteSpeed',
    },
    subtitle: {
      vi: 'Làm sạch sinh học Thụy Sĩ & bật 4–6 tông răng không ê buốt',
      en: 'Swiss warm-water prophylaxis & 4–6 shade LED brightening',
    },
    description: {
      vi: 'Liệu trình chuẩn EMS Thụy Sĩ loại bỏ 100% mảng bám vi sinh êm ái kết hợp ánh sáng lạnh LED bảo vệ men răng.',
      en: 'Warm erythritol Guided Biofilm Therapy paired with cold LED desensitizing whitening for immediate radiance.',
    },
    priceVnd: 12800000,
    durationMinutes: 60,
    sessions: { vi: '1 buổi duy nhất', en: 'Single 60-min visit' },
    downtime: { vi: '0 ngày · Không ê buốt', en: 'Zero downtime · Sensitivity-free' },
    downtimeLevel: 'none',
    leadDoctorId: 'dr-elena-vu',
    image: './media/dental-tech.webp',
    imageObjectPosition: '60% 45%',
    highlights: [
      { vi: 'Hiệu quả ngay sau 60 phút', en: 'Instant luminance in 60 minutes' },
      { vi: 'Khoáng tái tạo men ACP', en: 'ACP enamel remineralization gel' },
    ],
  },
  {
    id: 'picosure-pro',
    code: 'DER-01',
    category: 'dermatology',
    name: {
      vi: 'PicoSure Pro 755nm Glass Skin',
      en: 'PicoSure Pro 755nm Glass Skin',
    },
    subtitle: {
      vi: 'Laser xung pico giây FDA xóa nám, thu nhỏ lỗ chân lông',
      en: 'FDA-cleared 755nm picosecond laser for pigment & radiance',
    },
    description: {
      vi: 'Thấu kính Platinum Focus phân giải sắc tố melanin thành hạt vi mô mà không gây tổn thương nhiệt bề mặt da.',
      en: 'Platinum Focus lens shatters deep melanin photo-mechanically without thermal injury for porcelain-clear skin.',
    },
    priceVnd: 18500000,
    durationMinutes: 45,
    sessions: { vi: '3 buổi · Cách 21 ngày', en: '3 sessions · 21-day interval' },
    downtime: { vi: '0 – 3 giờ ửng hồng nhẹ', en: '0–3h mild flush' },
    downtimeLevel: 'minimal',
    leadDoctorId: 'dr-claire-tran',
    image: './media/skin-suite.webp',
    imageObjectPosition: '50% 45%',
    highlights: [
      { vi: 'Chuẩn FDA trị nám & bớt sắc tố', en: 'FDA-cleared melasma & pigment protocol' },
      { vi: 'Kèm mặt nạ điện di lạnh Thụy Sĩ', en: 'Includes Swiss cryo-electroporation' },
    ],
    featured: true,
  },
  {
    id: 'sylfirm-exosome',
    code: 'DER-02',
    category: 'dermatology',
    name: {
      vi: 'Sylfirm X RF + Swiss ASCE Exosome',
      en: 'Sylfirm X Dual-RF + Swiss Exosome',
    },
    subtitle: {
      vi: 'Tái thiết màng đáy hạ bì & phục hồi nền da nhạy cảm',
      en: 'Dual-wave microneedle RF with 5B lyophilized exosomes',
    },
    description: {
      vi: 'Sóng RF xung kép 300µm kết hợp 5 tỷ tinh thể Exosome tinh khiết phục hồi mao mạch, se khít lỗ chân lông và mờ sẹo.',
      en: '300µm pulsed-wave RF paired with pure regenerative exosomes repairs basement membrane and refines skin texture.',
    },
    priceVnd: 24000000,
    durationMinutes: 75,
    sessions: { vi: '3 buổi chuyên sâu', en: '3 intensive sessions' },
    downtime: { vi: '24 giờ hồng nhẹ', en: '24h gentle erythema' },
    downtimeLevel: 'mild',
    leadDoctorId: 'dr-claire-tran',
    image: './media/skin-suite.webp',
    imageObjectPosition: '42% 55%',
    highlights: [
      { vi: 'Tăng sinh collagen loại III', en: 'Boosts Type III regenerative collagen' },
      { vi: 'An toàn cho da mỏng yếu', en: 'Safe for vascular & reactive skin' },
    ],
  },
  {
    id: 'hydrafacial-md',
    code: 'DER-03',
    category: 'dermatology',
    name: {
      vi: 'HydraFacial Syndeo MD Platinum',
      en: 'HydraFacial Syndeo MD Platinum',
    },
    subtitle: {
      vi: 'Thanh lọc sâu công nghệ Vortex & dẫn lưu bạch huyết',
      en: 'Vortex-Fusion detox, lymphatic drainage & peptide infusion',
    },
    description: {
      vi: 'Liệu trình cấp ẩm tức thì trước sự kiện với đầu tip y khoa dùng một lần, tinh chất peptide Thụy Sĩ & ánh sáng LED đỏ.',
      en: 'Event-ready medical hydro-dermabrasion with single-use tips, Swiss peptide boosters, and red LED phototherapy.',
    },
    priceVnd: 8500000,
    durationMinutes: 60,
    sessions: { vi: '1 buổi · Định kỳ hàng tháng', en: 'Single visit · Monthly care' },
    downtime: { vi: '0 ngày · Trang điểm ngay', en: 'Zero downtime · Event-ready' },
    downtimeLevel: 'none',
    leadDoctorId: 'dr-claire-tran',
    image: './media/hero-suite.webp',
    imageObjectPosition: '62% 55%',
    highlights: [
      { vi: 'Bật độ ẩm biểu bì +180%', en: '+180% immediate epidermal hydration' },
      { vi: 'Phòng trị liệu riêng tư tuyệt đối', en: 'Private acoustic-insulated suite' },
    ],
  },
  {
    id: 'ultherapy-prime',
    code: 'REJ-01',
    category: 'rejuvenation',
    name: {
      vi: 'Ultherapy Prime Micro-Ultrasound',
      en: 'Ultherapy Prime Micro-Ultrasound',
    },
    subtitle: {
      vi: 'Nâng cơ tầng SMAS 4.5mm dẫn đường siêu âm trực tiếp',
      en: 'Real-time DeepSEE ultrasound SMAS lifting at 4.5mm',
    },
    description: {
      vi: 'Thế hệ Ultherapy Prime 2026 hiển thị cấu trúc mô sắc nét gấp đôi, kiến tạo đường viền hàm V-line săn chắc tự nhiên.',
      en: 'Next-gen 2026 Ultherapy Prime delivers real-time tissue visualization for sculpted jawline and brow elevation.',
    },
    priceVnd: 68000000,
    durationMinutes: 90,
    sessions: { vi: '1 buổi · Hiệu quả 18 tháng', en: '1 session · 18-month lift' },
    downtime: { vi: '0 ngày nghỉ dưỡng', en: 'Zero downtime' },
    downtimeLevel: 'none',
    leadDoctorId: 'dr-julian-le',
    image: './media/smile-editorial.webp',
    imageObjectPosition: '50% 24%',
    highlights: [
      { vi: 'Xác thực đầu tip chính hãng Merz', en: 'QR-verified authentic Merz transducer' },
      { vi: 'Không xâm lấn · Không sưng bầm', en: 'Non-invasive · Zero bruising' },
    ],
    featured: true,
  },
  {
    id: 'thermage-flx',
    code: 'REJ-02',
    category: 'rejuvenation',
    name: {
      vi: 'Thermage FLX 4.0 Gold Tip 900',
      en: 'Thermage FLX 4.0 Gold Tip (900 Rep)',
    },
    subtitle: {
      vi: 'Sóng RF đơn cực xóa nhăn & tái cấu trúc collagen đa tầng',
      en: 'Monopolar capacitive RF for dermal tightening & elasticity',
    },
    description: {
      vi: 'Công nghệ AccuREP tự hiệu chỉnh năng lượng theo từng điểm da, làm đầy rãnh cười và nâng độ đàn hồi mượt mà.',
      en: 'AccuREP algorithm auto-tunes every pulse to smooth nasolabial folds and restore youthful dermal density.',
    },
    priceVnd: 54000000,
    durationMinutes: 75,
    sessions: { vi: '1 buổi · Duy trì 12–16 tháng', en: '1 session · 12–16 mo results' },
    downtime: { vi: '0 ngày nghỉ dưỡng', en: 'Zero downtime' },
    downtimeLevel: 'none',
    leadDoctorId: 'dr-julian-le',
    image: './media/hero-suite.webp',
    imageObjectPosition: '45% 48%',
    highlights: [
      { vi: 'Đầu tip niêm phong mở tại phòng', en: 'Unsealed fresh Gold Tip in suite' },
      { vi: 'Hệ thống làm mát đa xung êm ái', en: 'Comfort Pulse multi-cooling system' },
    ],
  },
];

export const BEFORE_AFTER_CASES: BeforeAfterCase[] = [
  {
    id: 'case-veneer',
    code: 'CLINICAL CASE · 01',
    treatmentId: 'veneer-emax',
    title: {
      vi: 'Porcelain Veneer E.max 16 Răng',
      en: 'Porcelain Veneer E.max · 16 Units',
    },
    categoryLabel: {
      vi: 'Nha Khoa Thẩm Mỹ · DSD Thụy Sĩ',
      en: 'Aesthetic Dentistry · Swiss DSD',
    },
    image: './media/smile-editorial.webp',
    imageObjectPosition: '50% 42%',
    beforeFilter: 'sepia(0.28) saturate(0.78) brightness(0.88) contrast(0.92)',
    afterFilter: 'brightness(1.05) contrast(1.04) saturate(1.03)',
    beforeOverlayGradient:
      'linear-gradient(135deg, rgba(122, 95, 58, 0.24) 0%, rgba(74, 58, 42, 0.16) 100%)',
    sessions: { vi: '2 Buổi / 5 Ngày', en: '2 Visits / 5 Days' },
    improvementLabel: { vi: 'Cải Thiện Tông Màu', en: 'Shade Elevation' },
    improvementMetric: { vi: 'B1 -> BL2 (+5 Tông)', en: 'B1 -> BL2 (+5 Shades)' },
    recovery: { vi: '0 Ngày · Bảo tồn 95% men', en: '0 Days · 95% Enamel Preserved' },
    clinicalNote: {
      vi: 'Sứ thủy tinh Ivoclar E.max siêu mỏng 0.2mm chế tác CAD/CAM giúp rìa cắn có độ trong mờ sinh học như men răng tự nhiên.',
      en: 'CAD/CAM milled 0.2mm Ivoclar E.max veneers replicate natural incisal opalescence without aggressive tooth reduction.',
    },
  },
  {
    id: 'case-picosure',
    code: 'CLINICAL CASE · 02',
    treatmentId: 'picosure-pro',
    title: {
      vi: 'PicoSure Pro Glass Skin Protocol',
      en: 'PicoSure Pro Glass Skin Protocol',
    },
    categoryLabel: {
      vi: 'Da Liễu Công Nghệ Cao · 755nm',
      en: 'High-Tech Dermatology · 755nm',
    },
    image: './media/smile-editorial.webp',
    imageObjectPosition: '48% 28%',
    beforeFilter: 'sepia(0.2) saturate(0.82) brightness(0.86) contrast(1.08)',
    afterFilter: 'brightness(1.07) contrast(1.02) saturate(1.04)',
    beforeOverlayGradient:
      'radial-gradient(circle at 52% 45%, rgba(138, 92, 66, 0.22) 0%, rgba(92, 68, 52, 0.18) 100%)',
    sessions: { vi: '3 Buổi / 6 Tuần', en: '3 Sessions / 6 Weeks' },
    improvementLabel: { vi: 'Chỉ Số Melanin', en: 'Melanin Index' },
    improvementMetric: { vi: '-78% Sắc Tố Nám', en: '-78% Pigment Density' },
    recovery: { vi: '2 Giờ Ửng Hồng Nhẹ', en: '2h Mild Flush' },
    clinicalNote: {
      vi: 'Phác đồ kết hợp PicoSure Pro 755nm + điện di lạnh Exosome làm sáng đều nền da, se khít lỗ chân lông và phục hồi hàng rào lipid.',
      en: '755nm picosecond pulse paired with cryo-exosome infusion clears mottled pigment while fortifying epidermal barrier glow.',
    },
  },
  {
    id: 'case-invisalign',
    code: 'CLINICAL CASE · 03',
    treatmentId: 'invisalign-diamond',
    title: {
      vi: 'Invisalign Diamond 3D Digital Arch',
      en: 'Invisalign Diamond 3D Digital Arch',
    },
    categoryLabel: {
      vi: 'Chỉnh Nha Kỹ Thuật Số · iTero 5D',
      en: 'Digital Orthodontics · iTero 5D',
    },
    image: './media/dental-tech.webp',
    imageObjectPosition: '52% 52%',
    beforeFilter: 'grayscale(0.45) sepia(0.18) brightness(0.84) contrast(0.95)',
    afterFilter: 'brightness(1.06) contrast(1.05) saturate(1.05)',
    beforeOverlayGradient:
      'linear-gradient(125deg, rgba(64, 58, 50, 0.28) 0%, rgba(112, 92, 64, 0.16) 100%)',
    sessions: { vi: '28 Khay / 11 Tháng', en: '28 Aligners / 11 Months' },
    improvementLabel: { vi: 'Độ Khớp Cung Hàm', en: 'Occlusal Symmetry' },
    improvementMetric: { vi: 'Độ Lệch 4.2mm -> 0.1mm', en: '4.2mm -> 0.1mm Precision' },
    recovery: { vi: '0 Ngày · Không Mắc Cài', en: '0 Days · Bracket-Free' },
    clinicalNote: {
      vi: 'Dữ liệu quét quang học iTero Element 5D kết hợp trí tuệ nhân tạo ClinCheck tinh chỉnh từng chuyển động răng chuẩn xác đến 0.1mm.',
      en: 'Optical iTero Element 5D capture and ClinCheck AI staging orchestrate micron-accurate tooth movement with zero metal brackets.',
    },
  },
];

export const PATIENT_REVIEWS: PatientReview[] = [
  {
    id: 'rev-1',
    caseCode: 'VERIFIED · LUM-9842',
    patientName: 'Nguyễn Minh Thư',
    patientMeta: { vi: 'Giám Đốc Sáng Tạo · Quận 1', en: 'Creative Director · District 1' },
    treatmentName: { vi: 'Porcelain Veneer E.max 16 Răng', en: 'Swiss E.max Veneer (16 Units)' },
    rating: '5.0',
    verifiedDate: '10/2026',
    quote: {
      vi: 'Không gian hoàn toàn như một resort kiến trúc tại Zürich chứ không hề có cảm giác căng thẳng của phòng khám. Bác sĩ Elena thiết kế dáng răng tự nhiên đến mức đồng nghiệp chỉ khen thần thái sáng hẳn lên.',
      en: 'It feels like an architectural sanctuary in Zürich rather than a clinic. Dr. Elena crafted such natural incisal translucency that colleagues simply noticed my brighter presence.',
    },
  },
  {
    id: 'rev-2',
    caseCode: 'VERIFIED · LUM-9715',
    patientName: 'David Lindholm',
    patientMeta: { vi: 'Managing Partner · Singapore / HCMC', en: 'Managing Partner · Singapore / HCMC' },
    treatmentName: { vi: 'Invisalign Diamond + EMS Biofilm', en: 'Invisalign Diamond + EMS Biofilm' },
    rating: '5.0',
    verifiedDate: '09/2026',
    quote: {
      vi: 'Quy trình quét 3D iTero, xuất lịch hẹn và thanh toán minh bạch tuyệt đối. Tôi di chuyển liên tục giữa Singapore và Sài Gòn nhưng bác sĩ Marc theo dõi khay chỉnh nha cực kỳ sát sao.',
      en: 'Transparent pricing, instantaneous 3D iTero visualization, and Swiss-level punctuality. Dr. Marc managed my aligner checkpoints seamlessly across my Singapore-Saigon travel schedule.',
    },
  },
  {
    id: 'rev-3',
    caseCode: 'VERIFIED · LUM-9630',
    patientName: 'Trần Hoàng Mai Anh',
    patientMeta: { vi: 'Founder · Hà Nội Hoàn Kiếm', en: 'Founder · Hanoi Hoan Kiem' },
    treatmentName: { vi: 'PicoSure Pro + Ultherapy Prime', en: 'PicoSure Pro + Ultherapy Prime' },
    rating: '5.0',
    verifiedDate: '11/2026',
    quote: {
      vi: 'Phác đồ kết hợp PicoSure Pro và Ultherapy Prime giảm 15% cho hội viên cực kỳ xứng đáng. Sau buổi đầu da đã mịn trong và đường viền hàm nét rõ mà không cần nghỉ dưỡng ngày nào.',
      en: 'The AI diagnostic combo pairing PicoSure Pro with Ultherapy Prime was spot on. Luminous texture and sharper jawline definition with zero downtime before my press event.',
    },
  },
];

export const SWISS_TECH_SPECS = [
  {
    code: 'SYS-01',
    name: 'iTero Element 5D Plus',
    metric: '20 µm',
    metricLabel: { vi: 'Độ Chính Xác Quang Học', en: 'Optical Precision' },
    desc: {
      vi: 'Quét 3D toàn hàm không bức xạ, phát hiện sâu kẽ sớm bằng công nghệ cận hồng ngoại NIRI.',
      en: 'Radiation-free 3D intraoral scanning with NIRI interproximal diagnostics included at 0 VND.',
    },
  },
  {
    code: 'SYS-02',
    name: 'Swiss EMS AIRFLOW Prophylaxis',
    metric: '40 °C',
    metricLabel: { vi: 'Nước Ấm Sinh Học', en: 'Warm Biofilm Flow' },
    desc: {
      vi: 'Bột Erythritol hạt siêu mịn 14 µm làm sạch mảng bám êm ái, an toàn tuyệt đối cho sứ Veneer.',
      en: '14 µm erythritol powder cleans gently without scratching natural enamel or E.max veneers.',
    },
  },
  {
    code: 'SYS-03',
    name: 'PicoSure Pro 755nm FDA',
    metric: '750 ps',
    metricLabel: { vi: 'Độ Rộng Xung Pico', en: 'Picosecond Pulse' },
    desc: {
      vi: 'Sóng quang cơ thuần khiết đánh tan sắc tố melanin sâu mà không đốt nóng mô lành xung quanh.',
      en: 'Pure photomechanical wave clears dermal pigment with virtually zero thermal recovery.',
    },
  },
  {
    code: 'SYS-04',
    name: 'ISO-13485 Sterilization Vault',
    metric: '134 °C',
    metricLabel: { vi: 'Vô Trùng Class-B', en: 'Class-B Autoclave' },
    desc: {
      vi: 'Chu trình hấp tiệt trùng chân không 6 bước chuẩn Thụy Sĩ, truy xuất mã vạch từng bộ dụng cụ.',
      en: '6-stage Swiss vacuum sterilization cycle with barcode traceability for every surgical kit.',
    },
  },
];
