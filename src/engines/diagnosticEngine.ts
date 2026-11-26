import { TREATMENTS } from '../data/clinicalData';
import type {
  DiagnosticInput,
  DiagnosticRecommendation,
  Treatment,
} from '../types/clinical';
import { calculatePackagePricing } from './pricingEngine';

function getTreatmentOrThrow(id: string): Treatment {
  const found = TREATMENTS.find((t) => t.id === id);
  if (!found) {
    throw new Error(`Unknown clinical treatment id: ${id}`);
  }
  return found;
}

export function computeDiagnosticProtocol(
  input: DiagnosticInput
): DiagnosticRecommendation {
  let primaryId: string;
  let complementaryId: string;
  let protocolCode: string;
  let protocolName: { vi: string; en: string };
  let matchScore: number;
  let clinicalRationale: { vi: string; en: string };
  let estimatedSessions: { vi: string; en: string };
  let downtimeSummary: { vi: string; en: string };

  if (input.goal === 'smile-aesthetics') {
    if (input.budget === 'essential' || input.timeline === 'express-7d') {
      primaryId = 'swiss-gbt-whitening';
      complementaryId = 'hydrafacial-md';
      protocolCode = 'LUM-AI-S01';
      protocolName = {
        vi: 'Phác Đồ Bật Sáng Nụ Cười & Da Express 72H',
        en: '72H Express Smile & Luminance Protocol',
      };
      matchScore = 98;
      estimatedSessions = { vi: '1 buổi duy nhất · 120 phút', en: 'Single 120-min executive visit' };
      downtimeSummary = { vi: '0 ngày · Sẵn sàng sự kiện ngay', en: 'Zero downtime · Event-ready' };
      clinicalRationale = {
        vi: 'Làm sạch sinh học EMS kết hợp bật 4–6 tông răng Zoom WhiteSpeed và cấp ẩm HydraFacial giúp rạng rỡ toàn diện mà không gây ê buốt hay cần nghỉ dưỡng.',
        en: 'Swiss EMS Biofilm prophylaxis with cold-LED brightening plus HydraFacial Platinum delivers immediate camera-ready radiance with zero sensitivity.',
      };
    } else {
      primaryId = 'veneer-emax';
      complementaryId = 'swiss-gbt-whitening';
      protocolCode = 'LUM-AI-S02';
      protocolName = {
        vi: 'Phác Đồ Kiến Tạo Nụ Cười Swiss Veneer E.max',
        en: 'Swiss E.max Bespoke Smile Architecture',
      };
      matchScore = 99;
      estimatedSessions = { vi: '2 buổi chính · Hoàn tất trong 5 ngày', en: '2 core visits · Complete in 5 days' };
      downtimeSummary = { vi: '0 ngày · Bảo tồn 95% men răng thật', en: 'Zero downtime · 95% enamel preserved' };
      clinicalRationale = {
        vi: 'Sứ thủy tinh Ivoclar siêu mỏng 0.2mm thiết kế theo tỷ lệ gương mặt DSD kết hợp làm sạch sinh học EMS giúp đường cười hài hòa tự nhiên bền bỉ 15 năm.',
        en: 'Ultra-thin 0.2mm Ivoclar veneers engineered via Digital Smile Design paired with Swiss EMS prophylaxis ensure natural translucency and 15-year longevity.',
      };
    }
  } else if (input.goal === 'alignment') {
    primaryId = 'invisalign-diamond';
    complementaryId = 'swiss-gbt-whitening';
    protocolCode = 'LUM-AI-A01';
    protocolName = {
      vi: 'Phác Đồ Chỉnh Nha Kỹ Thuật Số Invisalign 3D',
      en: 'Invisalign Diamond 3D Digital Arch Protocol',
    };
    matchScore = input.timeline === 'gradual-90d' ? 99 : 96;
    estimatedSessions = { vi: 'Lộ trình 12–18 tháng · Quét 3D iTero ngày đầu', en: '12–18 month roadmap · Day-1 3D iTero scan' };
    downtimeSummary = { vi: '0 ngày · Khay trong suốt tháo lắp linh hoạt', en: 'Zero downtime · Invisible removable trays' };
    clinicalRationale = {
      vi: 'Mô phỏng ClinCheck 3D định tuyến chuẩn xác chuyển động từng răng đến 0.1mm, kết hợp EMS Biofilm duy trì nướu khỏe suốt quá trình đeo khay.',
      en: 'ClinCheck 3D AI calibrates tooth vectors to 0.1mm accuracy while Swiss EMS Biofilm preserves pristine gum health throughout aligner staging.',
    };
  } else if (input.goal === 'radiance') {
    if (input.timeline === 'sensitive-care' && input.budget !== 'essential') {
      primaryId = 'sylfirm-exosome';
      complementaryId = 'hydrafacial-md';
      protocolCode = 'LUM-AI-D02';
      protocolName = {
        vi: 'Phác Đồ Phục Hồi Nền Da Nhạy Cảm RF & Exosome',
        en: 'Sensitive Barrier Restore · Dual-RF & Exosome',
      };
      matchScore = 98;
      estimatedSessions = { vi: '3 buổi chuyên sâu · Cách 28 ngày', en: '3 clinical sessions · 28-day cycle' };
      downtimeSummary = { vi: '12–24 giờ ửng hồng cực nhẹ', en: '12–24h minimal flush' };
      clinicalRationale = {
        vi: 'Sóng RF xung kép 300µm kết hợp 5 tỷ tinh thể Exosome tái thiết màng đáy biểu bì, làm dịu giãn mao mạch và tăng độ căng mịn bền vững cho da nhạy cảm.',
        en: 'Pulsed-wave 300µm RF with 5B Swiss exosomes repairs fragile basement membrane, calming redness while elevating dermal clarity.',
      };
    } else if (input.budget === 'essential') {
      primaryId = 'hydrafacial-md';
      complementaryId = 'picosure-pro';
      protocolCode = 'LUM-AI-D01';
      protocolName = {
        vi: 'Phác Đồ Thanh Lọc & Căng Bóng Glass Skin',
        en: 'Glass Skin Clarity & Detox Protocol',
      };
      matchScore = 97;
      estimatedSessions = { vi: '2–3 buổi · Cách 21 ngày', en: '2–3 sessions · 21-day cycle' };
      downtimeSummary = { vi: '0–3 giờ · Không bong tróc', en: '0–3h · Zero peeling' };
      clinicalRationale = {
        vi: 'Thanh lọc sâu Vortex HydraFacial trước khi chiếu xung PicoSure Pro 755nm giúp tối đa hóa khả năng phân giải melanin và se khít lỗ chân lông.',
        en: 'Vortex hydro-detox primes the epidermis before 755nm picosecond energy, maximizing pigment clearance and pore refinement.',
      };
    } else {
      primaryId = 'picosure-pro';
      complementaryId = 'sylfirm-exosome';
      protocolCode = 'LUM-AI-D03';
      protocolName = {
        vi: 'Phác Đồ Đặc Trị Sắc Tố PicoSure Pro + Exosome',
        en: 'Executive Pigment Clearance & Exosome Suite',
      };
      matchScore = 99;
      estimatedSessions = { vi: '3 buổi chuẩn FDA · 6–8 tuần', en: '3 FDA-grade sessions · 6–8 weeks' };
      downtimeSummary = { vi: '0–24 giờ hồng nhẹ · An toàn da châu Á', en: '0–24h mild flush · Fitzpatrick III–V safe' };
      clinicalRationale = {
        vi: 'Laser PicoSure Pro 755nm phá vỡ cụm sắc tố nám bằng sóng quang cơ kết hợp Exosome tái tạo hàng rào da, ngăn tái phát sắc tố tối ưu.',
        en: 'Photo-mechanical 755nm picosecond pulses clear stubborn melasma while lyophilized exosomes prevent post-inflammatory rebound.',
      };
    }
  } else {
    // anti-aging
    if (input.budget === 'bespoke' || input.timeline === 'gradual-90d') {
      primaryId = 'ultherapy-prime';
      complementaryId = 'thermage-flx';
      protocolCode = 'LUM-AI-R02';
      protocolName = {
        vi: 'Phác Đồ Độc Bản Ultherapy Prime × Thermage FLX',
        en: 'Bespoke Dual-Layer Lift · Ultherapy × Thermage',
      };
      matchScore = 99;
      estimatedSessions = { vi: '1 buổi kép · Tái tạo collagen 18 tháng', en: '1 dual-layer session · 18-mo collagen lift' };
      downtimeSummary = { vi: '0 ngày · Không phẫu thuật, không sưng', en: 'Zero downtime · Non-surgical' };
      clinicalRationale = {
        vi: 'Tác động đồng thời hai tầng: Ultherapy Prime nâng cơ tầng cân cơ SMAS 4.5mm và Thermage FLX 4.0 làm săn chắc bề mặt trung bì cho hiệu ứng trẻ hóa toàn diện.',
        en: 'Dual-plane synergy: Ultherapy Prime anchors the 4.5mm SMAS fascia while Thermage FLX tightens dermal collagen for balanced architectural lift.',
      };
    } else {
      primaryId = 'thermage-flx';
      complementaryId = 'hydrafacial-md';
      protocolCode = 'LUM-AI-R01';
      protocolName = {
        vi: 'Phác Đồ Săn Chắc Đường Viền Hàm & Cấp Ẩm',
        en: 'Contour Tightening & Peptide Glow Protocol',
      };
      matchScore = 97;
      estimatedSessions = { vi: '1 buổi · Hiệu quả thấy rõ sau 48 giờ', en: 'Single visit · Visible contour in 48h' };
      downtimeSummary = { vi: '0 ngày nghỉ dưỡng', en: 'Zero downtime' };
      clinicalRationale = {
        vi: 'Sóng RF đơn cực Thermage FLX 4.0 kích thích tăng sinh collagen sâu kết hợp HydraFacial Platinum cấp ẩm biểu bì tức thì.',
        en: 'Monopolar Thermage FLX 4.0 contracts deep dermal fibers while HydraFacial Platinum restores supple surface luminosity.',
      };
    }
  }

  const primaryTreatment = getTreatmentOrThrow(primaryId);
  const complementaryTreatment = getTreatmentOrThrow(complementaryId);
  const pricing = calculatePackagePricing([primaryTreatment, complementaryTreatment], true);

  return {
    protocolCode,
    protocolName,
    matchScore,
    primaryTreatment,
    complementaryTreatment,
    recommendedDoctorId: primaryTreatment.leadDoctorId,
    estimatedSessions,
    downtimeSummary,
    clinicalRationale,
    pricing,
  };
}
