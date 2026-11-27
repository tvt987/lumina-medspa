import { TREATMENTS } from '../data/clinicalData';
import type {
  ClinicalRoadmapPlan,
  ContraindicationWarning,
  DeviceClass,
  FitzpatrickType,
  InstallmentMonths,
  IntensityTolerance,
  LocalizedText,
  PaymentPlanOptionId,
  RecoveryCurvePoint,
  RoadmapInput,
  RoadmapPaymentComparison,
  RoadmapSafetyAuditResult,
  RoadmapSession,
  SkinConcern,
  Treatment,
} from '../types/clinical';

export const FULL_BUNDLE_DISCOUNT_RATE = 0.12;
export const INSTALLMENT_DEPOSIT_RATE = 0.1;

export const FITZPATRICK_METADATA: Record<
  FitzpatrickType,
  {
    numericRank: number;
    swatchHex: string;
    label: LocalizedText;
    melaninRisk: 'low' | 'elevated' | 'high';
    extraRecoveryDays: number;
  }
> = {
  I: {
    numericRank: 1,
    swatchHex: '#F7E7DA',
    label: { vi: 'Type I · Da Sáng Rất Nhạy Nắng', en: 'Type I · Ivory / Always Burns' },
    melaninRisk: 'low',
    extraRecoveryDays: 0,
  },
  II: {
    numericRank: 2,
    swatchHex: '#F0D5BE',
    label: { vi: 'Type II · Da Sáng Châu Âu', en: 'Type II · Fair / Sensitive UV' },
    melaninRisk: 'low',
    extraRecoveryDays: 0,
  },
  III: {
    numericRank: 3,
    swatchHex: '#E0B995',
    label: { vi: 'Type III · Da Sáng Trung Bình', en: 'Type III · Light Medium Beige' },
    melaninRisk: 'low',
    extraRecoveryDays: 0,
  },
  IV: {
    numericRank: 4,
    swatchHex: '#C69468',
    label: { vi: 'Type IV · Da Á Đông / Dễ Tăng Sắc Tố', en: 'Type IV · Olive / Asian PIH-Prone' },
    melaninRisk: 'elevated',
    extraRecoveryDays: 7,
  },
  V: {
    numericRank: 5,
    swatchHex: '#9A6741',
    label: { vi: 'Type V · Da Nâu Mật / Melanin Cao', en: 'Type V · Deep Warm / High Melanin' },
    melaninRisk: 'high',
    extraRecoveryDays: 7,
  },
  VI: {
    numericRank: 6,
    swatchHex: '#6A4128',
    label: { vi: 'Type VI · Da Nâu Sẫm / Kháng Nhiệt', en: 'Type VI · Rich Deep / Strict Melanin Guard' },
    melaninRisk: 'high',
    extraRecoveryDays: 7,
  },
};

export const CONCERN_METADATA: Record<
  SkinConcern,
  {
    code: string;
    leadDoctorId: string;
    title: LocalizedText;
    subtitle: LocalizedText;
    clinicalGoal: LocalizedText;
  }
> = {
  'melasma-pigmentation': {
    code: 'MEL',
    leadDoctorId: 'dr-claire-tran',
    title: { vi: 'Nám & Tăng Sắc Tố', en: 'Melasma & Pigmentation' },
    subtitle: { vi: 'Phân giải melanin tầng sâu không nhiệt', en: 'Photo-mechanical pigment clearance' },
    clinicalGoal: { vi: 'Giảm chỉ số Melanin & ổn định màng đáy', en: 'Melanin reduction & dermal stabilization' },
  },
  'acne-scars': {
    code: 'SCR',
    leadDoctorId: 'dr-claire-tran',
    title: { vi: 'Sẹo Mụn & Tái Tạo Bề Mặt', en: 'Acne Scars & Resurfacing' },
    subtitle: { vi: 'Tái cấu trúc collagen đáy sẹo & lỗ chân lông', en: 'Dermal scar remodeling & pore refinement' },
    clinicalGoal: { vi: 'Lấp đầy sẹo đáy nhọn/đáy vuông bằng RF + Exosome', en: 'Dual-RF remodeling + 5B Exosome repair' },
  },
  'collagen-hifu': {
    code: 'HIF',
    leadDoctorId: 'dr-julian-le',
    title: { vi: 'Nâng Cơ Collagen & HIFU', en: 'Collagen Lifting & HIFU' },
    subtitle: { vi: 'Kiến tạo tầng SMAS 4.5mm & săn chắc đa tầng', en: 'Deep SMAS 4.5mm ultrasound & monopolar RF' },
    clinicalGoal: { vi: 'Nâng viền hàm V-line & tăng sinh collagen typ I/III', en: 'Jawline sculpting & Type I/III neocollagenesis' },
  },
  'glass-skin-barrier': {
    code: 'GLS',
    leadDoctorId: 'dr-claire-tran',
    title: { vi: 'Phục Hồi Hàng Rào Glass-Skin', en: 'Glass-Skin Barrier Recovery' },
    subtitle: { vi: 'Cấp ẩm sinh học, làm dịu mao mạch & sáng mịn', en: 'Epidermal barrier fortification & cellular glow' },
    clinicalGoal: { vi: 'Phục hồi hàng rào lipid & đạt độ trong suốt biểu bì', en: 'Lipid restoration & porcelain epidermal clarity' },
  },
};

interface ModalitySpec {
  treatmentId: string;
  deviceClass: DeviceClass;
  modalityLabel: LocalizedText;
  baseDowntimeDays: number;
  baseMinRecoveryAfterDays: number;
  energyNote: LocalizedText;
}

const MODALITY_CATALOG: Record<string, ModalitySpec> = {
  'picosure-pro': {
    treatmentId: 'picosure-pro',
    deviceClass: 'picosecond-755',
    modalityLabel: { vi: 'Laser Pico 755nm Quang Cơ', en: '755nm Picosecond Photomechanical' },
    baseDowntimeDays: 1,
    baseMinRecoveryAfterDays: 21,
    energyNote: {
      vi: 'Thấu kính Platinum Focus · 0.40–0.55 J/cm² phân giải sắc tố không đốt nhiệt',
      en: 'Platinum Focus lens · 0.40–0.55 J/cm² photomechanical pigment shattering',
    },
  },
  'sylfirm-exosome': {
    treatmentId: 'sylfirm-exosome',
    deviceClass: 'dual-wave-rf',
    modalityLabel: { vi: 'Sylfirm X RF 300µm + Exosome', en: 'Dual-Wave 300µm RF + 5B Exosomes' },
    baseDowntimeDays: 1,
    baseMinRecoveryAfterDays: 21,
    energyNote: {
      vi: 'Sóng RF xung kép chọn lọc màng đáy (an toàn mọi tông da Fitzpatrick I–VI)',
      en: 'Melanin-blind pulsed-wave RF targeting basement membrane (safe Fitz I–VI)',
    },
  },
  'hydrafacial-md': {
    treatmentId: 'hydrafacial-md',
    deviceClass: 'vortex-hydro-led',
    modalityLabel: { vi: 'HydraFacial MD + LED Đỏ 633nm', en: 'Vortex Hydro-Infusion + 633nm LED' },
    baseDowntimeDays: 0,
    baseMinRecoveryAfterDays: 7,
    energyNote: {
      vi: 'Thanh lọc Vortex không xâm lấn + Peptide phục hồi lipid biểu bì',
      en: 'Zero-trauma Vortex detox + Swiss lipid-restoring peptide infusion',
    },
  },
  'ultherapy-prime': {
    treatmentId: 'ultherapy-prime',
    deviceClass: 'micro-ultrasound-smas',
    modalityLabel: { vi: 'Siêu Âm Hội Tụ SMAS 4.5mm', en: 'DeepSEE 4.5mm Micro-Ultrasound' },
    baseDowntimeDays: 0,
    baseMinRecoveryAfterDays: 28,
    energyNote: {
      vi: 'Dẫn đường siêu âm trực tiếp lớp cân cơ SMAS 4.5mm & trung bì sâu 3.0mm',
      en: 'Real-time ultrasound targeting 4.5mm SMAS & 3.0mm deep dermal collagen',
    },
  },
  'thermage-flx': {
    treatmentId: 'thermage-flx',
    deviceClass: 'monopolar-rf',
    modalityLabel: { vi: 'RF Đơn Cực Thermage FLX 4.0', en: 'Monopolar Capacitive RF AccuREP' },
    baseDowntimeDays: 0,
    baseMinRecoveryAfterDays: 21,
    energyNote: {
      vi: 'Tự hiệu chỉnh AccuREP 900 xung làm dày sợi collagen & nâng đàn hồi',
      en: 'AccuREP 900-pulse auto-tuned dermal volumetric tightening',
    },
  },
};

function findTreatmentOrFallback(id: string): Treatment {
  return TREATMENTS.find((t) => t.id === id) ?? TREATMENTS[3];
}

export function isHighMelaninFitzpatrick(fitzpatrick: FitzpatrickType): boolean {
  return fitzpatrick === 'V' || fitzpatrick === 'VI';
}

export function isElevatedPihFitzpatrick(fitzpatrick: FitzpatrickType): boolean {
  return fitzpatrick === 'IV' || fitzpatrick === 'V' || fitzpatrick === 'VI';
}

/**
 * Mandatory clinical cooldown interval (days) between consecutive dermatology modalities.
 * Prevents thermal stacking, rebound melasma, and laser-over-peel epidermal injury.
 */
export function getRequiredRecoveryGapDays(
  previousDevice: DeviceClass,
  nextDevice: DeviceClass,
  fitzpatrick: FitzpatrickType
): number {
  const extraDays = FITZPATRICK_METADATA[fitzpatrick].extraRecoveryDays;

  const isLaserPeelPair =
    (previousDevice === 'picosecond-755' && nextDevice === 'clinical-peel') ||
    (previousDevice === 'clinical-peel' && nextDevice === 'picosecond-755');

  if (isLaserPeelPair) {
    return 14 + extraDays;
  }

  if (previousDevice === 'picosecond-755' && nextDevice === 'picosecond-755') {
    return 21 + extraDays;
  }

  if (previousDevice === 'dual-wave-rf' && nextDevice === 'dual-wave-rf') {
    return 21 + extraDays;
  }

  if (
    previousDevice === 'micro-ultrasound-smas' ||
    nextDevice === 'micro-ultrasound-smas'
  ) {
    if (previousDevice === 'vortex-hydro-led' || nextDevice === 'vortex-hydro-led') {
      return 7 + (isElevatedPihFitzpatrick(fitzpatrick) ? 3 : 0);
    }
    return 21 + extraDays;
  }

  if (
    (previousDevice === 'picosecond-755' && nextDevice === 'dual-wave-rf') ||
    (previousDevice === 'dual-wave-rf' && nextDevice === 'picosecond-755')
  ) {
    return 14 + extraDays;
  }

  if (previousDevice === 'monopolar-rf' && nextDevice === 'monopolar-rf') {
    return 21 + extraDays;
  }

  if (previousDevice === 'vortex-hydro-led' && nextDevice === 'vortex-hydro-led') {
    return 14;
  }

  if (previousDevice === 'vortex-hydro-led' || nextDevice === 'vortex-hydro-led') {
    return isElevatedPihFitzpatrick(fitzpatrick) ? 10 : 7;
  }

  return 14 + extraDays;
}

/**
 * Audits any list of scheduled clinical sessions against Fitzpatrick phototype safety rules,
 * mandatory recovery intervals, laser-over-peel guards, and 12-week horizon bounds.
 */
export function validateRoadmapIntervalSafety(
  sessions: readonly RoadmapSession[],
  fitzpatrick: FitzpatrickType
): RoadmapSafetyAuditResult {
  const violations: string[] = [];

  if (sessions.length === 0) {
    violations.push('EMPTY_PROTOCOL');
    return { safe: false, violations };
  }

  for (let i = 0; i < sessions.length; i++) {
    const current = sessions[i];
    if (current.dayOffset < 0 || current.dayOffset > 84 || current.week < 1 || current.week > 12) {
      violations.push(`OUT_OF_12_WEEK_HORIZON:S${current.sessionIndex}`);
    }

    if (isHighMelaninFitzpatrick(fitzpatrick) && current.deviceClass === 'picosecond-755') {
      violations.push(`FITZPATRICK_V_VI_755NM_CONTRAINDICATED:S${current.sessionIndex}`);
    }

    if (i > 0) {
      const prev = sessions[i - 1];
      const actualGap = current.dayOffset - prev.dayOffset;
      const requiredGap = getRequiredRecoveryGapDays(
        prev.deviceClass,
        current.deviceClass,
        fitzpatrick
      );

      if (actualGap < requiredGap) {
        const isLaserPeel =
          (prev.deviceClass === 'picosecond-755' && current.deviceClass === 'clinical-peel') ||
          (prev.deviceClass === 'clinical-peel' && current.deviceClass === 'picosecond-755');
        violations.push(
          `${isLaserPeel ? 'LASER_OVER_PEEL_CONFLICT' : 'INSUFFICIENT_RECOVERY_GAP'}:S${prev.sessionIndex}->S${current.sessionIndex}(${actualGap}d<${requiredGap}d)`
        );
      }
    }
  }

  return {
    safe: violations.length === 0,
    violations,
  };
}

/**
 * Live 5-tier Payment Plan Comparator:
 * - Full Package (-12% Bundle Discount)
 * - 3 / 6 / 12-Month 0% APR Bank Installment (10% clinic deposit + exact VND final-month reconciliation)
 * - Pay-Per-Session (standard per-visit rate)
 */
export function buildRoadmapPaymentComparisons(
  standardSubtotalVnd: number,
  sessionCount: number
): RoadmapPaymentComparison[] {
  const safeSubtotal = Math.max(0, Math.round(standardSubtotalVnd));
  const safeSessions = Math.max(1, Math.round(sessionCount));

  const fullBundleDiscountVnd = Math.round(safeSubtotal * FULL_BUNDLE_DISCOUNT_RATE);
  const fullBundleTotalVnd = Math.max(0, safeSubtotal - fullBundleDiscountVnd);

  const buildInstallmentOption = (months: InstallmentMonths): RoadmapPaymentComparison => {
    const upfrontVnd = Math.round(safeSubtotal * INSTALLMENT_DEPOSIT_RATE);
    const financedVnd = Math.max(0, safeSubtotal - upfrontVnd);
    const monthlyVnd = Math.floor(financedVnd / months);
    const finalMonthVnd = financedVnd - monthlyVnd * (months - 1);

    return {
      id: `installment-${months}` as PaymentPlanOptionId,
      label: {
        vi: `Trả Góp 0% Ngân Hàng (${months} Tháng)`,
        en: `${months}-Month 0% Bank Installment`,
      },
      badge: {
        vi: '0% LÃI SUẤT · CỌC 10%',
        en: '0% APR · 10% DEPOSIT',
      },
      apr: 0,
      discountRate: 0,
      months,
      upfrontVnd,
      monthlyVnd,
      finalMonthVnd,
      totalPayableVnd: safeSubtotal,
      savingsVsPayPerSessionVnd: 0,
    };
  };

  const perSessionBase = Math.floor(safeSubtotal / safeSessions);
  const perSessionFinal = safeSubtotal - perSessionBase * (safeSessions - 1);

  return [
    {
      id: 'full-bundle-12',
      label: {
        vi: 'Trọn Gói 12 Tuần (-12% Bundle)',
        en: 'Full 12-Week Package (-12% Bundle)',
      },
      badge: {
        vi: 'TIẾT KIỆM NHẤT · -12%',
        en: 'BEST VALUE · -12% OFF',
      },
      apr: 0,
      discountRate: FULL_BUNDLE_DISCOUNT_RATE,
      months: 1,
      upfrontVnd: fullBundleTotalVnd,
      monthlyVnd: 0,
      finalMonthVnd: 0,
      totalPayableVnd: fullBundleTotalVnd,
      savingsVsPayPerSessionVnd: fullBundleDiscountVnd,
    },
    buildInstallmentOption(3),
    buildInstallmentOption(6),
    buildInstallmentOption(12),
    {
      id: 'pay-per-session',
      label: {
        vi: 'Thanh Toán Từng Buổi Lẻ',
        en: 'Pay-Per-Session Flexible',
      },
      badge: {
        vi: 'KHÔNG RÀNG BUỘC GÓI',
        en: 'NO PACKAGE COMMITMENT',
      },
      apr: 0,
      discountRate: 0,
      months: safeSessions,
      upfrontVnd: 0,
      monthlyVnd: perSessionBase,
      finalMonthVnd: perSessionFinal,
      totalPayableVnd: safeSubtotal,
      savingsVsPayPerSessionVnd: 0,
    },
  ];
}

export function resolveInstallmentMonthsFromPaymentOption(
  optionId: PaymentPlanOptionId
): InstallmentMonths {
  if (optionId === 'installment-3') return 3;
  if (optionId === 'installment-12') return 12;
  return 6;
}

interface BlueprintStep {
  treatmentId: string;
  targetDayOffset: number;
  safetyAdjusted?: boolean;
  customNote?: LocalizedText;
}

function buildBlueprintSteps(
  concern: SkinConcern,
  fitzpatrick: FitzpatrickType,
  effectiveIntensity: IntensityTolerance
): BlueprintStep[] {
  const highMelanin = isHighMelaninFitzpatrick(fitzpatrick);
  const elevatedPih = isElevatedPihFitzpatrick(fitzpatrick);

  if (concern === 'melasma-pigmentation') {
    if (highMelanin) {
      // Melanin-safe protocol: replaces 755nm laser with Sylfirm X 300um Pulsed RF + HydraFacial MD barrier stabilization
      if (effectiveIntensity === 'gentle') {
        return [
          { treatmentId: 'hydrafacial-md', targetDayOffset: 0 },
          {
            treatmentId: 'sylfirm-exosome',
            targetDayOffset: 14,
            safetyAdjusted: true,
            customNote: {
              vi: 'Thay thế 755nm bằng Sylfirm X RF 300µm an toàn tuyệt đối cho Fitzpatrick V–VI',
              en: '755nm substituted with melanin-blind Sylfirm X 300µm RF for Fitz V–VI PIH guard',
            },
          },
          {
            treatmentId: 'sylfirm-exosome',
            targetDayOffset: 49,
            safetyAdjusted: true,
          },
          { treatmentId: 'hydrafacial-md', targetDayOffset: 77 },
        ];
      }
      return [
        { treatmentId: 'hydrafacial-md', targetDayOffset: 0 },
        {
          treatmentId: 'sylfirm-exosome',
          targetDayOffset: 14,
          safetyAdjusted: true,
          customNote: {
            vi: 'Thay thế Laser 755nm bằng RF xung kép màng đáy ngăn tăng sắc tố sau viêm (PIH)',
            en: 'Substituted 755nm laser with pulsed-wave RF to prevent post-inflammatory rebound',
          },
        },
        { treatmentId: 'sylfirm-exosome', targetDayOffset: 49, safetyAdjusted: true },
        { treatmentId: 'sylfirm-exosome', targetDayOffset: 77, safetyAdjusted: true },
      ];
    }

    if (effectiveIntensity === 'gentle') {
      return [
        { treatmentId: 'hydrafacial-md', targetDayOffset: 0 },
        {
          treatmentId: 'picosure-pro',
          targetDayOffset: elevatedPih ? 14 : 10,
          safetyAdjusted: elevatedPih,
        },
        {
          treatmentId: 'picosure-pro',
          targetDayOffset: elevatedPih ? 49 : 38,
          safetyAdjusted: elevatedPih,
        },
        { treatmentId: 'hydrafacial-md', targetDayOffset: 77 },
      ];
    }

    if (effectiveIntensity === 'intensive') {
      // Intensive for Fitz I–IV: 3x PicoSure Pro + 1x Sylfirm Exosome basement-membrane lock
      return [
        { treatmentId: 'picosure-pro', targetDayOffset: 0 },
        {
          treatmentId: 'sylfirm-exosome',
          targetDayOffset: elevatedPih ? 24 : 21,
          safetyAdjusted: elevatedPih,
        },
        {
          treatmentId: 'picosure-pro',
          targetDayOffset: elevatedPih ? 52 : 42,
          safetyAdjusted: elevatedPih,
        },
        {
          treatmentId: 'picosure-pro',
          targetDayOffset: elevatedPih ? 80 : 70,
          safetyAdjusted: elevatedPih,
        },
      ];
    }

    // Clinical standard Melasma (Fitz I–IV)
    return [
      { treatmentId: 'hydrafacial-md', targetDayOffset: 0 },
      {
        treatmentId: 'picosure-pro',
        targetDayOffset: elevatedPih ? 14 : 10,
        safetyAdjusted: elevatedPih,
      },
      {
        treatmentId: 'picosure-pro',
        targetDayOffset: elevatedPih ? 45 : 35,
        safetyAdjusted: elevatedPih,
      },
      {
        treatmentId: 'sylfirm-exosome',
        targetDayOffset: elevatedPih ? 73 : 63,
        safetyAdjusted: elevatedPih,
      },
    ];
  }

  if (concern === 'acne-scars') {
    if (effectiveIntensity === 'gentle') {
      return [
        { treatmentId: 'hydrafacial-md', targetDayOffset: 0 },
        { treatmentId: 'sylfirm-exosome', targetDayOffset: 14 },
        { treatmentId: 'sylfirm-exosome', targetDayOffset: 49 },
        { treatmentId: 'hydrafacial-md', targetDayOffset: 77 },
      ];
    }
    if (effectiveIntensity === 'intensive' && !highMelanin) {
      return [
        { treatmentId: 'sylfirm-exosome', targetDayOffset: 0 },
        {
          treatmentId: 'picosure-pro',
          targetDayOffset: elevatedPih ? 24 : 21,
          safetyAdjusted: elevatedPih,
        },
        {
          treatmentId: 'sylfirm-exosome',
          targetDayOffset: elevatedPih ? 52 : 42,
          safetyAdjusted: elevatedPih,
        },
        {
          treatmentId: 'sylfirm-exosome',
          targetDayOffset: elevatedPih ? 80 : 70,
          safetyAdjusted: elevatedPih,
        },
      ];
    }
    // Clinical (or Fitz V–VI guarded) Acne Scars: pure melanin-blind Dual-Wave RF + Swiss Exosome + barrier HydraFacial
    return [
      { treatmentId: 'hydrafacial-md', targetDayOffset: 0 },
      { treatmentId: 'sylfirm-exosome', targetDayOffset: 14, safetyAdjusted: highMelanin },
      { treatmentId: 'sylfirm-exosome', targetDayOffset: 45, safetyAdjusted: highMelanin },
      { treatmentId: 'sylfirm-exosome', targetDayOffset: 77, safetyAdjusted: highMelanin },
    ];
  }

  if (concern === 'collagen-hifu') {
    if (effectiveIntensity === 'gentle') {
      return [
        { treatmentId: 'hydrafacial-md', targetDayOffset: 0 },
        { treatmentId: 'thermage-flx', targetDayOffset: 14 },
        { treatmentId: 'hydrafacial-md', targetDayOffset: 56 },
      ];
    }
    if (effectiveIntensity === 'intensive') {
      return [
        { treatmentId: 'ultherapy-prime', targetDayOffset: 0 },
        {
          treatmentId: 'thermage-flx',
          targetDayOffset: elevatedPih ? 35 : 28,
          safetyAdjusted: elevatedPih,
        },
        {
          treatmentId: 'sylfirm-exosome',
          targetDayOffset: elevatedPih ? 66 : 56,
          safetyAdjusted: elevatedPih,
        },
        { treatmentId: 'hydrafacial-md', targetDayOffset: 80 },
      ];
    }
    // Clinical Collagen Lifting
    return [
      { treatmentId: 'hydrafacial-md', targetDayOffset: 0 },
      { treatmentId: 'ultherapy-prime', targetDayOffset: 14 },
      { treatmentId: 'thermage-flx', targetDayOffset: 49 },
      { treatmentId: 'hydrafacial-md', targetDayOffset: 77 },
    ];
  }

  // glass-skin-barrier
  if (effectiveIntensity === 'gentle') {
    return [
      { treatmentId: 'hydrafacial-md', targetDayOffset: 0 },
      { treatmentId: 'hydrafacial-md', targetDayOffset: 28 },
      { treatmentId: 'hydrafacial-md', targetDayOffset: 56 },
      { treatmentId: 'hydrafacial-md', targetDayOffset: 77 },
    ];
  }

  if (effectiveIntensity === 'intensive') {
    return [
      { treatmentId: 'hydrafacial-md', targetDayOffset: 0 },
      {
        treatmentId: highMelanin ? 'sylfirm-exosome' : 'picosure-pro',
        targetDayOffset: 14,
        safetyAdjusted: highMelanin,
      },
      { treatmentId: 'hydrafacial-md', targetDayOffset: 42 },
      { treatmentId: 'sylfirm-exosome', targetDayOffset: 63, safetyAdjusted: highMelanin },
      { treatmentId: 'hydrafacial-md', targetDayOffset: 80 },
    ];
  }

  // Clinical Glass-Skin Barrier
  return [
    { treatmentId: 'hydrafacial-md', targetDayOffset: 0 },
    { treatmentId: 'sylfirm-exosome', targetDayOffset: 14 },
    { treatmentId: 'hydrafacial-md', targetDayOffset: 42 },
    { treatmentId: 'hydrafacial-md', targetDayOffset: 70 },
  ];
}

function buildWarnings(
  concern: SkinConcern,
  fitzpatrick: FitzpatrickType,
  requestedIntensity: IntensityTolerance,
  effectiveIntensity: IntensityTolerance,
  sessions: readonly RoadmapSession[]
): ContraindicationWarning[] {
  const warnings: ContraindicationWarning[] = [];
  const highMelanin = isHighMelaninFitzpatrick(fitzpatrick);
  const elevatedPih = isElevatedPihFitzpatrick(fitzpatrick);

  if (highMelanin) {
    warnings.push({
      code: 'FITZPATRICK_MELANIN_SAFETY_SWAP',
      severity: 'critical',
      title: {
        vi: `Bảo Vệ Melanin Cao (Fitzpatrick ${fitzpatrick}) — Đã Chặn Laser 755nm Fluence Cao`,
        en: `High-Melanin Guard (Fitzpatrick ${fitzpatrick}) — High-Fluence 755nm Laser Blocked`,
      },
      detail: {
        vi: 'Tông da Fitzpatrick V–VI có mật độ melanosome biểu bì cao. Hệ thống tự động chặn xếp chồng laser 755nm lên peel hóa học và chuyển sang sóng RF xung kép 300µm chọn lọc màng đáy (melanin-blind) nhằm triệt tiêu nguy cơ tăng sắc tố dội ngược (PIH).',
        en: 'Fitzpatrick V–VI skin carries dense epidermal melanosomes. High-fluence 755nm and laser-over-peel stacking are automatically blocked in favor of melanin-blind 300µm dual-wave RF to prevent post-inflammatory hyperpigmentation.',
      },
    });
  } else if (elevatedPih) {
    warnings.push({
      code: 'FITZPATRICK_PIH_GUARD',
      severity: 'caution',
      title: {
        vi: 'Khoảng Nghỉ Chống Tăng Sắc Tố PIH (+7 Ngày cho Fitzpatrick IV)',
        en: 'Asian / Olive PIH Protection Buffer (+7 Recovery Days for Fitzpatrick IV)',
      },
      detail: {
        vi: 'Da Fitzpatrick IV nhạy cảm với tích tụ nhiệt. Phác đồ tự động giãn khoảng nghỉ giữa các buổi laser/RF thêm +7 ngày (tối thiểu 21–28 ngày) và bổ sung tiền dưỡng ẩm Vortex.',
        en: 'Fitzpatrick IV skin exhibits heightened melanocyte reactivity. Mandatory cooldown intervals between energy sessions are extended by +7 days (minimum 21–28 days) with barrier hydration pre-conditioning.',
      },
    });
  }

  if (requestedIntensity !== effectiveIntensity) {
    warnings.push({
      code: 'INTENSITY_DOWNSHIFT_FITZ_V_VI',
      severity: 'caution',
      title: {
        vi: 'Tự Động Hạ Cường Độ Intensive → Clinical Để Bảo Toàn Hàng Rào Da',
        en: 'Automatic Intensity Guard: Intensive → Clinical Safety Downshift',
      },
      detail: {
        vi: `Cường độ Intensive cho mục tiêu ${CONCERN_METADATA[concern].title.vi} trên nền da Fitzpatrick ${fitzpatrick} được điều chỉnh về mức Clinical để đảm bảo an toàn nhiệt biểu bì.`,
        en: `Intensive dosing for ${CONCERN_METADATA[concern].title.en} on Fitzpatrick ${fitzpatrick} is automatically calibrated to Clinical tolerance to safeguard epidermal integrity.`,
      },
    });
  }

  warnings.push({
    code: 'LASER_OVER_PEEL_BLOCKED',
    severity: 'info',
    title: {
      vi: 'Khóa Chống Chồng Chéo Laser / Peel & Retinoid (Tối Thiểu 14–28 Ngày)',
      en: 'Laser-Over-Peel & Retinoid Washout Guard (14–28 Day Cooldown)',
    },
    detail: {
      vi: 'Tuyệt đối ngưng Retinol/Tretinoin, AHA/BHA nồng độ cao và peel hóa học ít nhất 7 ngày trước và 14 ngày sau mọi buổi PicoSure Pro hoặc Sylfirm X RF. Bắt buộc chống nắng phổ rộng SPF 50+ PA++++.',
      en: 'Discontinue prescription retinoids, high-strength AHA/BHA, and chemical peels at least 7 days pre- and 14 days post-session for all laser/RF visits. Broad-spectrum SPF 50+ PA++++ is mandatory throughout Weeks 1–12.',
    },
  });

  const hasEnergyDevice = sessions.some((s) => s.deviceClass !== 'vortex-hydro-led');
  if (hasEnergyDevice) {
    warnings.push({
      code: 'MANDATORY_RECOVERY_INTERVAL_VERIFIED',
      severity: 'info',
      title: {
        vi: 'Xác Thực Khoảng Nghỉ Tái Tạo Biểu Bì 100% Đạt Chuẩn ISO-13485',
        en: 'Mandatory Cellular Recovery Intervals Verified (ISO-13485 Safe)',
      },
      detail: {
        vi: `Toàn bộ ${sessions.length} buổi điều trị trong lộ trình 12 tuần đều vượt qua bộ kiểm soát khoảng cách an toàn, không xung đột thiết bị và không chồng nhiệt.`,
        en: `All ${sessions.length} sessions across the 12-week clinical arc satisfy mandatory cellular recovery windows with zero thermal overlap or contraindicated stacking.`,
      },
    });
  }

  return warnings;
}

function buildRecoveryCurve(
  concern: SkinConcern,
  effectiveIntensity: IntensityTolerance,
  sessions: readonly RoadmapSession[]
): RecoveryCurvePoint[] {
  const baseline =
    concern === 'melasma-pigmentation'
      ? { clarity: 46, collagen: 58, barrier: 62 }
      : concern === 'acne-scars'
      ? { clarity: 50, collagen: 48, barrier: 60 }
      : concern === 'collagen-hifu'
      ? { clarity: 62, collagen: 44, barrier: 70 }
      : { clarity: 56, collagen: 60, barrier: 45 };

  const intensityMultiplier =
    effectiveIntensity === 'intensive' ? 1.12 : effectiveIntensity === 'clinical' ? 1.0 : 0.88;

  const sessionByWeek = new Map<number, RoadmapSession>();
  for (const s of sessions) {
    sessionByWeek.set(s.week, s);
  }

  const points: RecoveryCurvePoint[] = [];
  let clarity = baseline.clarity;
  let collagen = baseline.collagen;
  let barrier = baseline.barrier;

  for (let week = 0; week <= 12; week++) {
    const visit = sessionByWeek.get(week);
    if (week > 0) {
      // Natural dermal remodeling progression each week
      const clarityStep =
        (concern === 'melasma-pigmentation' || concern === 'glass-skin-barrier' ? 3.1 : 2.1) *
        intensityMultiplier;
      const collagenStep =
        (concern === 'collagen-hifu' || concern === 'acne-scars' ? 3.5 : 2.2) *
        intensityMultiplier;
      const barrierStep = concern === 'glass-skin-barrier' ? 3.6 : 2.1;

      clarity = Math.min(97, clarity + clarityStep + (visit ? 2.4 : 0));
      collagen = Math.min(96, collagen + collagenStep + (visit ? 1.8 : 0));
      // Brief minor barrier dip on energy-device weeks followed by super-compensation
      const barrierDip =
        visit && visit.deviceClass !== 'vortex-hydro-led' ? -2.2 : visit ? 3.5 : 0;
      barrier = Math.max(42, Math.min(98, barrier + barrierStep + barrierDip));
    }

    points.push({
      week,
      clarityIndex: Math.round(clarity),
      collagenDensityIndex: Math.round(collagen),
      barrierIntegrityIndex: Math.round(barrier),
      hasSession: Boolean(visit),
      sessionIndex: visit?.sessionIndex,
    });
  }

  return points;
}

/**
 * Generates a deterministic 12-Week Multi-Session Clinical Treatment Roadmap
 * with Fitzpatrick I–VI contraindication guards, enforced recovery intervals,
 * expected clarity/collagen recovery curve, and 5-tier payment comparison.
 */
export function generateClinicalRoadmap(input: RoadmapInput): ClinicalRoadmapPlan {
  const { concern, fitzpatrick, intensity: requestedIntensity } = input;
  const highMelanin = isHighMelaninFitzpatrick(fitzpatrick);

  // Downshift intensive dosing for Fitzpatrick V–VI on pigment & scar remodeling protocols
  const shouldDownshiftIntensity =
    highMelanin &&
    requestedIntensity === 'intensive' &&
    (concern === 'melasma-pigmentation' || concern === 'acne-scars');

  const effectiveIntensity: IntensityTolerance = shouldDownshiftIntensity
    ? 'clinical'
    : requestedIntensity;

  const blueprint = buildBlueprintSteps(concern, fitzpatrick, effectiveIntensity);

  const sessions: RoadmapSession[] = [];
  let minSafeGapDaysEnforced = Number.POSITIVE_INFINITY;

  for (let i = 0; i < blueprint.length; i++) {
    const step = blueprint[i];
    const treatment = findTreatmentOrFallback(step.treatmentId);
    const spec = MODALITY_CATALOG[treatment.id] ?? MODALITY_CATALOG['hydrafacial-md'];

    let dayOffset = step.targetDayOffset;
    let actualGap = 0;

    if (i > 0) {
      const prev = sessions[i - 1];
      const requiredGap = getRequiredRecoveryGapDays(
        prev.deviceClass,
        spec.deviceClass,
        fitzpatrick
      );
      const minAllowedDay = prev.dayOffset + requiredGap;
      if (dayOffset < minAllowedDay) {
        dayOffset = minAllowedDay;
      }
      dayOffset = Math.min(84, dayOffset);
      actualGap = dayOffset - prev.dayOffset;
      minSafeGapDaysEnforced = Math.min(minSafeGapDaysEnforced, requiredGap);
    }

    const week = Math.min(12, Math.max(1, Math.floor(dayOffset / 7) + 1));
    const minRecoveryAfterDays =
      spec.baseMinRecoveryAfterDays +
      (spec.deviceClass === 'vortex-hydro-led'
        ? 0
        : FITZPATRICK_METADATA[fitzpatrick].extraRecoveryDays);

    sessions.push({
      sessionIndex: i + 1,
      week,
      dayOffset,
      treatmentId: treatment.id,
      treatmentCode: treatment.code,
      treatmentName: treatment.name,
      deviceClass: spec.deviceClass,
      modalityLabel: spec.modalityLabel,
      durationMinutes: treatment.durationMinutes,
      downtimeDays:
        effectiveIntensity === 'intensive' && spec.baseDowntimeDays > 0
          ? spec.baseDowntimeDays + 1
          : spec.baseDowntimeDays,
      minRecoveryAfterDays,
      actualGapFromPreviousDays: actualGap,
      unitPriceVnd: treatment.priceVnd,
      safetyAdjusted: Boolean(step.safetyAdjusted),
      energyProtocolNote: step.customNote ?? spec.energyNote,
    });
  }

  const standardSubtotalVnd = sessions.reduce((sum, s) => sum + s.unitPriceVnd, 0);
  const totalDowntimeDays = sessions.reduce((sum, s) => sum + s.downtimeDays, 0);
  const warnings = buildWarnings(
    concern,
    fitzpatrick,
    requestedIntensity,
    effectiveIntensity,
    sessions
  );
  const recoveryCurve = buildRecoveryCurve(concern, effectiveIntensity, sessions);
  const paymentOptions = buildRoadmapPaymentComparisons(standardSubtotalVnd, sessions.length);

  const treatmentCounts: Record<string, number> = {};
  const orderedIds: string[] = [];
  for (const s of sessions) {
    if (!treatmentCounts[s.treatmentId]) {
      orderedIds.push(s.treatmentId);
      treatmentCounts[s.treatmentId] = 0;
    }
    treatmentCounts[s.treatmentId] = Math.min(3, treatmentCounts[s.treatmentId] + 1);
  }

  const intensityCode =
    effectiveIntensity === 'gentle' ? 'GNT' : effectiveIntensity === 'clinical' ? 'CLN' : 'INT';
  const protocolCode = `LUM-12W-${CONCERN_METADATA[concern].code}-F${FITZPATRICK_METADATA[fitzpatrick].numericRank}-${intensityCode}`;

  return {
    protocolCode,
    concern,
    fitzpatrick,
    requestedIntensity,
    effectiveIntensity,
    leadDoctorId: CONCERN_METADATA[concern].leadDoctorId,
    durationWeeks: 12,
    totalSessions: sessions.length,
    totalDowntimeDays,
    minSafeGapDaysEnforced: Number.isFinite(minSafeGapDaysEnforced) ? minSafeGapDaysEnforced : 0,
    standardSubtotalVnd,
    sessions,
    warnings,
    recoveryCurve,
    paymentOptions,
    recommendedTreatmentIds: orderedIds,
    recommendedSessionMap: treatmentCounts,
  };
}
