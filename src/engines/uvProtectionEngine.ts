import type {
  DiurnalUvPoint,
  FitzpatrickType,
  LocalizedText,
  PaProtectionGrade,
  PihRiskGrade,
  PostProcedureMode,
  ReapplicationSlot,
  SkincareRegimenStep,
  SpfRating,
  UvClimatePresetId,
  UvClinicalAlert,
  UvProtectionInput,
  UvProtectionPlan,
} from '../types/clinical';

/**
 * ISO/CIE & WHO standard Minimal Erythema Dose (MED) averages in J/m^2 across Fitzpatrick Phototypes I-VI.
 * 1 UV Index = 0.025 W/m^2 = 1.5 J/(min * m^2) erythemally weighted irradiance.
 */
export const FITZPATRICK_MED_JOULES_PER_M2: Record<FitzpatrickType, number> = {
  I: 200,
  II: 250,
  III: 350,
  IV: 450,
  V: 600,
  VI: 1000,
};

export const FITZPATRICK_PIH_BASELINE: Record<FitzpatrickType, number> = {
  I: 10,
  II: 18,
  III: 28,
  IV: 46,
  V: 58,
  VI: 64,
};

export const ERYTHEMAL_JOULES_PER_MIN_PER_UVI = 1.5;
export const POST_LASER_PHOTOSENSITIVITY_MULTIPLIER = 0.45;
export const POST_PROCEDURE_GUARD_DAYS = 14;

/**
 * Real-world clinical SPF effective multiplier (accounting for average 1.2-1.5 mg/cm^2
 * patient application thickness vs 2.0 mg/cm^2 ISO 24444 laboratory coating).
 */
export const REAL_WORLD_SPF_MULTIPLIER: Record<SpfRating, number> = {
  15: 5.5,
  30: 9.0,
  50: 13.5,
};

export const PA_UVA_PROTECTION_PCT: Record<PaProtectionGrade, number> = {
  'PA++': 75,
  'PA+++': 88,
  'PA++++': 94,
};

export interface UvClimatePreset {
  id: UvClimatePresetId;
  uvIndex: number;
  label: LocalizedText;
  location: LocalizedText;
}

export const UV_CLIMATE_PRESETS: readonly UvClimatePreset[] = [
  {
    id: 'hcmc-dry',
    uvIndex: 11,
    label: { vi: 'TP.HCM Mùa Khô · UV 11', en: 'HCMC Dry Peak · UV 11' },
    location: { vi: 'Quận 1 / Thảo Điền (10.8°N)', en: 'District 1 / Thao Dien (10.8°N)' },
  },
  {
    id: 'coastal-phuquoc',
    uvIndex: 12,
    label: { vi: 'Biển Phú Quốc / Đà Nẵng · UV 12', en: 'Coastal Phu Quoc · UV 12' },
    location: { vi: 'Phản xạ cát & mặt biển +25%', en: 'Sand & sea UV albedo +25%' },
  },
  {
    id: 'hanoi-cloud',
    uvIndex: 6,
    label: { vi: 'Hà Nội Giao Mùa · UV 6', en: 'Hanoi Overcast · UV 6' },
    location: { vi: 'Hoàn Kiếm · UVA xuyên mây 80%', en: 'Hoan Kiem · 80% cloud UVA transmittance' },
  },
  {
    id: 'zurich-alpine',
    uvIndex: 8,
    label: { vi: 'Zürich Alpine · UV 8', en: 'Zürich Alpine · UV 8' },
    location: { vi: 'Độ cao +10% UV / 1000m', en: 'Altitude +10% UV / 1000m' },
  },
] as const;

export function clampUvIndex(uvIndex: number): number {
  if (!Number.isFinite(uvIndex)) {
    return 8;
  }
  return Math.max(1, Math.min(12, Math.round(uvIndex)));
}

export function computeSolarElevationFactor(hourDecimal: number): number {
  // Tropical equatorial diurnal bell curve spanning 06:00 -> 18:00 peaking at 12:00
  const normalized = ((hourDecimal - 5.5) / 13) * Math.PI;
  const sine = Math.sin(normalized);
  if (sine <= 0) {
    return 0.08;
  }
  return Math.max(0.08, Math.pow(sine, 1.35));
}

export function formatMinutesAsClock(totalMinutesFromMidnight: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.round(totalMinutesFromMidnight)));
  const hh = Math.floor(clamped / 60);
  const mm = clamped % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export function calculateUnprotectedMedMinutes(
  fitzpatrick: FitzpatrickType,
  uvIndex: number
): number {
  const safeUv = Math.max(0.5, uvIndex);
  const medJ = FITZPATRICK_MED_JOULES_PER_M2[fitzpatrick];
  return Math.max(3, Math.round(medJ / (safeUv * ERYTHEMAL_JOULES_PER_MIN_PER_UVI)));
}

export function calculateReapplicationIntervalMinutes(
  peakUvIndex: number,
  spfRating: SpfRating,
  postLaserActive: boolean,
  protectedExposureCapMinutes: number
): number {
  const baseMinutes = spfRating === 50 ? 120 : spfRating === 30 ? 105 : 75;
  const uvPenalty = peakUvIndex >= 10 ? 15 : peakUvIndex >= 8 ? 10 : 0;
  const raw = (baseMinutes - uvPenalty) * (postLaserActive ? 0.75 : 1.0);
  const rounded5 = Math.round(raw / 5) * 5;
  const clamped = Math.max(45, Math.min(120, rounded5));
  return Math.min(clamped, Math.max(45, protectedExposureCapMinutes));
}

export function calculatePihRisk(
  fitzpatrick: FitzpatrickType,
  peakUvIndex: number,
  spfRating: SpfRating,
  paGrade: PaProtectionGrade,
  postLaserActive: boolean
): { score: number; grade: PihRiskGrade } {
  const melaninBase = FITZPATRICK_PIH_BASELINE[fitzpatrick];
  const uvLoad = peakUvIndex * 2.4;
  const postLaserPenalty = postLaserActive ? 28 : 0;
  const spfCredit = spfRating === 50 ? 16 : spfRating === 30 ? 9 : 3;
  const paCredit = paGrade === 'PA++++' ? 14 : paGrade === 'PA+++' ? 8 : 2;

  const rawScore = Math.round(melaninBase + uvLoad + postLaserPenalty - spfCredit - paCredit);
  const score = Math.max(5, Math.min(99, rawScore));

  let grade: PihRiskGrade = 'low';
  if (score >= 75) {
    grade = 'critical';
  } else if (score >= 55) {
    grade = 'high';
  } else if (score >= 30) {
    grade = 'moderate';
  }

  return { score, grade };
}

function buildReapplicationSlots(
  peakUvIndex: number,
  intervalMinutes: number
): ReapplicationSlot[] {
  const slots: ReapplicationSlot[] = [];
  // Clinical morning first coat at 07:30, repeating across active UV window until 16:30
  const startMin = 7 * 60 + 30;
  const endMin = 16 * 60 + 30;

  for (let t = startMin; t <= endMin; t += intervalMinutes) {
    const hourDecimal = Number((t / 60).toFixed(2));
    const uvAtSlot = Number((peakUvIndex * computeSolarElevationFactor(hourDecimal)).toFixed(1));
    if (t === startMin || uvAtSlot >= 1.5) {
      slots.push({
        timeLabel: formatMinutesAsClock(t),
        hourDecimal,
        uvAtSlot,
      });
    }
  }

  return slots;
}

function buildSkincareProtocol(
  fitzpatrick: FitzpatrickType,
  peakUvIndex: number,
  spfRating: SpfRating,
  paGrade: PaProtectionGrade,
  postLaserActive: boolean,
  reapplicationIntervalMinutes: number
): SkincareRegimenStep[] {
  const highMelaninOrPih = fitzpatrick === 'IV' || fitzpatrick === 'V' || fitzpatrick === 'VI';

  if (postLaserActive) {
    return [
      {
        phase: 'AM',
        title: {
          vi: '01 · Khóa Hàng Rào & Ức Chế Tyrosinase Không Acid',
          en: '01 · Acid-Free Barrier Seal & Tyrosinase Calm',
        },
        actives: {
          vi: 'Panthenol B5 5% · Madecassoside · Tranexamic Acid 3%',
          en: '5% Panthenol B5 · Madecassoside · 3% Tranexamic Acid',
        },
        guidance: {
          vi: 'Ngưng toàn bộ Vitamin C L-AA pH thấp để tránh kích ứng vi thương sau PicoSure/CO2. Thoa tinh chất làm dịu trên nền da ẩm.',
          en: 'Pause low-pH L-Ascorbic Acid during the 14-day post-laser window to prevent stinging and cytokine-driven melanocyte rebound.',
        },
      },
      {
        phase: 'SHIELD',
        title: {
          vi: '02 · Màng Lọc Khoáng Thuần Vật Lý + Iron Oxide Chống HEV',
          en: '02 · Pure Mineral Zinc + Iron Oxide HEV Shield',
        },
        actives: {
          vi: highMelaninOrPih
            ? 'Non-Nano Zinc Oxide 20% · Iron Oxide (Chặn Ánh Sáng Xanh) · SPF 50+ PA++++'
            : 'Non-Nano Zinc Oxide 18% · Ectoin 1% · SPF 50+ PA++++',
          en: highMelaninOrPih
            ? '20% Non-Nano Zinc Oxide · Iron Oxides (HEV Block) · SPF 50+ PA++++'
            : '18% Non-Nano Zinc Oxide · 1% Ectoin · SPF 50+ PA++++',
        },
        guidance: {
          vi: `Định lượng chuẩn 2 đốt ngón tay (~1.2g toàn mặt & cổ). Cấu hình hiện tại SPF ${spfRating === 50 ? '50+' : spfRating} ${paGrade} — ưu tiên khoáng thuần 14 ngày đầu.`,
          en: `Apply full 2-finger dosage (~1.2g face & neck). Active selection SPF ${spfRating === 50 ? '50+' : spfRating} ${paGrade} — mineral-only shield mandatory for 14 days.`,
        },
      },
      {
        phase: 'MIDDAY',
        title: {
          vi: `03 · Thoa Lại Mỗi ${reapplicationIntervalMinutes} Phút & Hạ Nhiệt Biểu Bì`,
          en: `03 · Reapply Every ${reapplicationIntervalMinutes} Min & Thermal De-Escalation`,
        },
        actives: {
          vi: 'Xịt Khoáng Isotonic Thụy Sĩ · Phấn Khoáng SPF 50+ / Gel Khoáng',
          en: 'Swiss Isotonic Thermal Mist · Mineral Fluid / Brush SPF 50+',
        },
        guidance: {
          vi: peakUvIndex >= 9
            ? 'Tránh nắng trực tiếp khung 10:00–15:00, kết hợp mũ UPF 50+ và kính chống UVA 400nm khi di chuyển ngoài trời.'
            : 'Thấm nhẹ bã nhờn trước khi dặm lại lớp màng lọc; tránh khẩu trang ma sát mạnh lên vùng da vừa bắn laser.',
          en: peakUvIndex >= 9
            ? 'Avoid direct noon irradiance (10:00–15:00); pair with UPF 50+ wide-brim protection and UV400 eyewear outdoors.'
            : 'Blot excess sebum gently before re-coating; minimize mechanical friction over freshly treated laser zones.',
        },
      },
      {
        phase: 'PM',
        title: {
          vi: '04 · Tái Tạo Tế Bào Đêm & Cấm Retinoid 14 Ngày',
          en: '04 · Nocturnal Cellular Repair & 14-Day Retinoid Washout',
        },
        actives: {
          vi: 'Swiss Exosome Peptide Balm · Ceramide NP 3:1:1 · Squalane',
          en: 'Swiss Exosome Peptide Balm · Ceramide NP 3:1:1 · Squalane',
        },
        guidance: {
          vi: 'Làm sạch dịu nhẹ pH 5.5 không tạo bọt sulfate. Tuyệt đối không dùng Retinol, Tretinoin, AHA/BHA trong tối thiểu 14 ngày.',
          en: 'Sulfate-free pH 5.5 micellar/milk cleanse. Strictly suspend Retinol, Tretinoin, and AHA/BHA exfoliants for at least 14 days.',
        },
      },
    ];
  }

  return [
    {
      phase: 'AM',
      title: {
        vi: '01 · Chống Oxy Hóa Quang Học & Trung Hòa Gốc Tự Do',
        en: '01 · Photoprotective Antioxidant & ROS Neutralization',
      },
      actives: {
        vi: highMelaninOrPih
          ? 'Niacinamide 5% · Tranexamic 2% · Vitamin C Ester 10%'
          : 'L-Ascorbic Acid 15% · Ferulic Acid 0.5% · Vitamin E 1%',
        en: highMelaninOrPih
          ? '5% Niacinamide · 2% Tranexamic · 10% THD Vitamin C'
          : '15% L-Ascorbic Acid · 0.5% Ferulic · 1% Tocopherol',
      },
      guidance: {
        vi: 'Tăng cường hiệu quả trung hòa tia UVA nội sinh gấp 4 lần khi xếp lớp trước kem chống nắng phổ rộng.',
        en: 'Boosts endogenous UVA free-radical scavenging up to 4x when layered underneath broad-spectrum photoprotection.',
      },
    },
    {
      phase: 'SHIELD',
      title: {
        vi: '02 · Chống Nắng Phổ Rộng Lai Sinh Học (UVA1 + UVB)',
        en: '02 · Hybrid Broad-Spectrum UVA1 + UVB Photoprotection',
      },
      actives: {
        vi: `Tinosorb S/M · Uvinul A Plus · SPF ${spfRating === 50 ? '50+' : spfRating} ${paGrade}`,
        en: `Tinosorb S/M · Uvinul A Plus · SPF ${spfRating === 50 ? '50+' : spfRating} ${paGrade}`,
      },
      guidance: {
        vi: `Bảo vệ ${PA_UVA_PROTECTION_PCT[paGrade]}% phổ tia UVA dài. Thoa trước khi ra nắng 15 phút với đủ 2 đốt ngón tay cho vùng mặt và cổ.`,
        en: `Blocks ~${PA_UVA_PROTECTION_PCT[paGrade]}% of long-wave UVA irradiance. Apply 15 minutes pre-exposure at 2 mg/cm^2.`,
      },
    },
    {
      phase: 'MIDDAY',
      title: {
        vi: `03 · Chu Kỳ Dặm Lại Mỗi ${reapplicationIntervalMinutes} Phút`,
        en: `03 · Photostable Reapplication Every ${reapplicationIntervalMinutes} Min`,
      },
      actives: {
        vi: 'Luminous Fluid SPF 50+ · Ectoin Chống Nhiệt Đô Thị',
        en: 'Luminous Fluid SPF 50+ · Urban Anti-Pollution Ectoin',
      },
      guidance: {
        vi: peakUvIndex >= 9
          ? 'Cường độ UV cực đại rất cao: duy trì chu kỳ thoa lại đúng mốc giờ vàng 10:30–14:30.'
          : 'Dặm lại lớp chống nắng vào giờ nghỉ trưa để duy trì tính toàn vẹn màng lọc trước khi ra ngoài buổi chiều.',
        en: peakUvIndex >= 9
          ? 'Extreme tropical irradiance detected: adhere strictly to midday reapplication markers across 10:30–14:30.'
          : 'Refresh UV film prior to afternoon transit to compensate for sebum breakdown and photodegradation.',
      },
    },
    {
      phase: 'PM',
      title: {
        vi: '04 · Phục Hồi DNA Biểu Bì & Ổn Định Sắc Tố Ban Đêm',
        en: '04 · Evening Barrier Repair & Pigment Stabilization',
      },
      actives: {
        vi: highMelaninOrPih
          ? 'Azelaic Acid 10% · Niacinamide 4% · Ceramide Complex'
          : 'Encapsulated Retinaldehyde 0.05% · Peptide Phục Hồi',
        en: highMelaninOrPih
          ? '10% Azelaic Acid · 4% Niacinamide · Ceramide Complex'
          : '0.05% Encapsulated Retinaldehyde · Repair Peptides',
      },
      guidance: {
        vi: 'Tẩy trang nhũ hóa sạch màng lọc chống nắng, sau đó khóa ẩm bằng lipid sinh học chuẩn Thụy Sĩ.',
        en: 'Double-cleanse UV filters completely before applying Swiss biomimetic lipids to support nocturnal turnover.',
      },
    },
  ];
}

function buildAlerts(
  fitzpatrick: FitzpatrickType,
  peakUvIndex: number,
  spfRating: SpfRating,
  paGrade: PaProtectionGrade,
  postLaserActive: boolean,
  pihGrade: PihRiskGrade
): UvClinicalAlert[] {
  const alerts: UvClinicalAlert[] = [];

  if (postLaserActive) {
    alerts.push({
      code: 'POST_LASER_045X_SENSITIVITY_ACTIVE',
      severity: 'critical',
      title: {
        vi: 'Cảnh Báo Nhạy Nắng Sau Laser/Peel (Hệ Số An Toàn 0.45x · 14 Ngày)',
        en: 'Post-Laser / Post-Peel Photosensitivity Guard (0.45x Threshold · 14 Days)',
      },
      detail: {
        vi: 'Ngưỡng phơi nắng an toàn (MED) bị rút xuống còn 45% trong 14 ngày đầu sau PicoSure/CO2/Peel. Mọi tiếp xúc UV không che chắn đều có nguy cơ kích hoạt PIH sâu.',
        en: 'Minimal Erythema Dose (MED) safe threshold drops to 45% for 14 days following PicoSure, CO2, or clinical peel. Unshielded UV exposure sharply elevates rebound PIH risk.',
      },
    });

    if (spfRating < 50 || paGrade !== 'PA++++') {
      alerts.push({
        code: 'POST_LASER_SPF50_PA4_REQUIRED',
        severity: 'critical',
        title: {
          vi: 'Khuyến Cáo Nâng Cấp Ngay Lên SPF 50+ & PA++++',
          en: 'Mandatory Upgrade Required: Switch to SPF 50+ PA++++',
        },
        detail: {
          vi: `Lựa chọn hiện tại (SPF ${spfRating} ${paGrade}) chưa đủ ngưỡng bảo vệ UVA1 cho da sau thủ thuật. Cần nâng lên SPF 50+ PA++++ khoáng thuần.`,
          en: `Current configuration (SPF ${spfRating} ${paGrade}) falls below Swiss post-procedure UVA1 standards. Upgrade immediately to Mineral SPF 50+ PA++++.`,
        },
      });
    }
  }

  if (peakUvIndex >= 10) {
    alerts.push({
      code: 'EXTREME_TROPICAL_UV_PEAK',
      severity: 'caution',
      title: {
        vi: `Cường Độ UV Cực Đại (UV ${peakUvIndex}) Khung 10:30–14:30`,
        en: `Extreme Tropical UV Irradiance (UV ${peakUvIndex}) · 10:30–14:30 Window`,
      },
      detail: {
        vi: 'Tia UVB và UVA1 đạt đỉnh nguy hại tại vĩ độ nhiệt đới. Hạn chế phơi nắng trực tiếp và rút ngắn chu kỳ thoa lại.',
        en: 'Equatorial zenith UVA1/UVB reaches extreme biological load. Minimize direct outdoor exposure and adhere to shortened reapplication intervals.',
      },
    });
  }

  if (pihGrade === 'high' || pihGrade === 'critical') {
    alerts.push({
      code: 'ELEVATED_MELANIN_PIH_ALERT',
      severity: pihGrade === 'critical' ? 'critical' : 'caution',
      title: {
        vi: `Nguy Cơ Tăng Sắc Tố PIH Mức ${pihGrade === 'critical' ? 'RẤT CAO' : 'CAO'} (Fitzpatrick ${fitzpatrick})`,
        en: `${pihGrade === 'critical' ? 'CRITICAL' : 'HIGH'} Melanin PIH Risk (Fitzpatrick ${fitzpatrick})`,
      },
      detail: {
        vi: 'Bổ sung màng lọc có Iron Oxide để chắn ánh sáng xanh (HEV 400–500nm) và hoạt chất ức chế melanocyte (Tranexamic 3% / Azelaic).',
        en: 'Pair UV filters with Iron Oxide tinted mineral coverage to block HEV visible light (400–500nm) alongside tyrosinase suppression.',
      },
    });
  }

  if (alerts.length === 0) {
    alerts.push({
      code: 'CLINICAL_PHOTOPROTECTION_OPTIMAL',
      severity: 'info',
      title: {
        vi: 'Cấu Hình Chống Nắng Đạt Chuẩn Lâm Sàng Zürich',
        en: 'Photoprotection Profile Verified to Swiss Clinical Standard',
      },
      detail: {
        vi: 'Ngưỡng bảo vệ UVA/UVB cân bằng tốt với tông da và cường độ UV mục tiêu. Duy trì chu kỳ thoa lại đều đặn.',
        en: 'UVA/UVB photoprotection is well calibrated to your Fitzpatrick phototype and target UV index. Maintain steady reapplication cadence.',
      },
    });
  }

  return alerts;
}

export function generateUvProtectionPlan(input: UvProtectionInput): UvProtectionPlan {
  const peakUvIndex = clampUvIndex(input.peakUvIndex);
  const procedureMode: PostProcedureMode = input.postLaserActive
    ? input.procedureMode && input.procedureMode !== 'none'
      ? input.procedureMode
      : 'picosure-755'
    : 'none';

  const photosensitivityMultiplier = input.postLaserActive
    ? POST_LASER_PHOTOSENSITIVITY_MULTIPLIER
    : 1.0;
  const postProcedureGuardDays = input.postLaserActive ? POST_PROCEDURE_GUARD_DAYS : 0;

  const medThresholdJoulesPerM2 = FITZPATRICK_MED_JOULES_PER_M2[input.fitzpatrick];
  const unprotectedMedMinutes = calculateUnprotectedMedMinutes(input.fitzpatrick, peakUvIndex);
  const effectiveSafeMedMinutes = Math.max(
    3,
    Math.round(unprotectedMedMinutes * photosensitivityMultiplier)
  );

  const spfMult = REAL_WORLD_SPF_MULTIPLIER[input.spfRating];
  const protectedExposureCapMinutes = Math.min(
    480,
    Math.max(effectiveSafeMedMinutes, Math.round(effectiveSafeMedMinutes * spfMult))
  );

  const reapplicationIntervalMinutes = calculateReapplicationIntervalMinutes(
    peakUvIndex,
    input.spfRating,
    input.postLaserActive,
    protectedExposureCapMinutes
  );

  const reapplicationSlots = buildReapplicationSlots(peakUvIndex, reapplicationIntervalMinutes);
  const reapplyHours = new Set(reapplicationSlots.map((slot) => Math.round(slot.hourDecimal)));

  const diurnalCurve: DiurnalUvPoint[] = [];
  for (let hour = 6; hour <= 18; hour += 1) {
    const uvAtHour = Number((peakUvIndex * computeSolarElevationFactor(hour)).toFixed(1));
    const rawHourMed = medThresholdJoulesPerM2 / (Math.max(0.5, uvAtHour) * ERYTHEMAL_JOULES_PER_MIN_PER_UVI);
    const safeMedMinutes = Math.min(
      240,
      Math.max(3, Math.round(rawHourMed * photosensitivityMultiplier))
    );
    const protectedSafeMinutes = Math.min(480, Math.round(safeMedMinutes * spfMult));

    diurnalCurve.push({
      hour,
      timeLabel: `${String(hour).padStart(2, '0')}:00`,
      uvIndex: uvAtHour,
      safeMedMinutes,
      protectedSafeMinutes,
      reapplyMarker: reapplyHours.has(hour),
    });
  }

  const pih = calculatePihRisk(
    input.fitzpatrick,
    peakUvIndex,
    input.spfRating,
    input.paGrade,
    input.postLaserActive
  );

  const skincareProtocol = buildSkincareProtocol(
    input.fitzpatrick,
    peakUvIndex,
    input.spfRating,
    input.paGrade,
    input.postLaserActive,
    reapplicationIntervalMinutes
  );

  const alerts = buildAlerts(
    input.fitzpatrick,
    peakUvIndex,
    input.spfRating,
    input.paGrade,
    input.postLaserActive,
    pih.grade
  );

  const fitzRank =
    input.fitzpatrick === 'I'
      ? 1
      : input.fitzpatrick === 'II'
      ? 2
      : input.fitzpatrick === 'III'
      ? 3
      : input.fitzpatrick === 'IV'
      ? 4
      : input.fitzpatrick === 'V'
      ? 5
      : 6;

  const modeTag = input.postLaserActive ? 'POSTLASER' : 'STD';
  const protocolCode = `LUM-UV-F${fitzRank}-UV${peakUvIndex}-SPF${input.spfRating}-${modeTag}`;

  return {
    protocolCode,
    fitzpatrick: input.fitzpatrick,
    peakUvIndex,
    spfRating: input.spfRating,
    paGrade: input.paGrade,
    postLaserActive: input.postLaserActive,
    procedureMode,
    photosensitivityMultiplier,
    postProcedureGuardDays,
    medThresholdJoulesPerM2,
    unprotectedMedMinutes,
    effectiveSafeMedMinutes,
    protectedExposureCapMinutes,
    uvaProtectionPct: PA_UVA_PROTECTION_PCT[input.paGrade],
    reapplicationIntervalMinutes,
    reapplicationSlots,
    pihRiskScore: pih.score,
    pihRiskGrade: pih.grade,
    diurnalCurve,
    skincareProtocol,
    alerts,
  };
}
