import { useMemo } from 'react';
import { BRANCHES, CLINIC_CONTACT, DOCTORS, TREATMENTS } from '../data/clinicalData';
import { generateQrMatrix } from '../engines/bookingEngine';
import {
  calculateInstallmentPlan,
  calculateVipBundlePlan,
  formatCurrency,
} from '../engines/pricingEngine';
import { TECHCOMBANK_VIETQR, buildVietQrDeposit } from '../engines/vietQrEngine';
import type {
  Currency,
  InstallmentMonths,
  Locale,
  VaultAppointment,
} from '../types/clinical';
import { LuminaMark } from './Icons';

interface PrintableClinicalPlanProps {
  locale: Locale;
  currency: Currency;
  appointment: VaultAppointment | null;
  draftTreatmentIds: string[];
  draftSessionMap: Record<string, number>;
  draftDoctorId: string;
  draftInstallmentMonths: InstallmentMonths;
}

export function PrintableClinicalPlan({
  locale,
  currency,
  appointment,
  draftTreatmentIds,
  draftSessionMap,
  draftDoctorId,
  draftInstallmentMonths,
}: PrintableClinicalPlanProps) {
  const draftBundle = useMemo(() => {
    const items = TREATMENTS.filter((t) => draftTreatmentIds.includes(t.id)).map((treatment) => ({
      treatment,
      sessions: draftSessionMap[treatment.id] ?? 1,
    }));
    return calculateVipBundlePlan(items, true);
  }, [draftTreatmentIds, draftSessionMap]);

  const docCode = appointment ? appointment.bookingCode : 'LUM-PLAN-2026';
  const branch = appointment
    ? BRANCHES.find((b) => b.id === appointment.branchId) ?? BRANCHES[0]
    : BRANCHES[0];
  const doctor = DOCTORS.find((d) => d.id === (appointment?.doctorId ?? draftDoctorId)) ?? DOCTORS[0];

  const lineItems = useMemo(() => {
    if (appointment) {
      return TREATMENTS.filter((t) => appointment.treatmentIds.includes(t.id)).map((treatment) => {
        const sessions = appointment.sessionMap?.[treatment.id] ?? 1;
        return {
          treatment,
          sessions,
          lineSubtotalVnd: treatment.priceVnd * sessions,
        };
      });
    }
    return draftBundle.lineItems;
  }, [appointment, draftBundle.lineItems]);

  const subtotalVnd = appointment ? appointment.pricing.subtotalVnd : draftBundle.subtotalVnd;
  const discountRate = appointment ? appointment.pricing.discountRate : draftBundle.discountRate;
  const discountVnd = appointment ? appointment.pricing.discountVnd : draftBundle.discountVnd;
  const finalVnd = appointment ? appointment.pricing.finalVnd : draftBundle.finalVnd;
  const depositVnd = appointment ? appointment.pricing.depositVnd : draftBundle.depositVnd;
  const months = appointment ? appointment.installmentMonths : draftInstallmentMonths;

  const installment = useMemo(
    () => calculateInstallmentPlan(finalVnd, depositVnd, months),
    [finalVnd, depositVnd, months]
  );

  const checkInMatrix = useMemo(
    () => appointment?.qrMatrix ?? generateQrMatrix(docCode, 21),
    [appointment, docCode]
  );

  const vietQr = useMemo(
    () =>
      buildVietQrDeposit({
        amountVnd: depositVnd,
        memo: appointment?.vietQrMemo ?? `${docCode} DEPOSIT`,
      }),
    [depositVnd, appointment, docCode]
  );

  const issuedDate = appointment
    ? appointment.createdAtIso.slice(0, 10)
    : new Date().toISOString().slice(0, 10);

  const statusText = appointment
    ? appointment.status === 'deposit_paid'
      ? 'DEPOSIT PAID'
      : appointment.status === 'completed'
      ? 'COMPLETED'
      : appointment.status === 'cancelled'
      ? 'CANCELLED'
      : 'CONFIRMED'
    : 'BESPOKE ESTIMATE';

  return (
    <aside
      id="printable-clinical-plan"
      aria-label="Printable A4 Clinical Treatment Plan and VIP Pass"
      className="print-only-sheet"
    >
      <div className="a4-sheet">
        {/* Swiss Clinical Masthead */}
        <header className="a4-header">
          <div className="a4-brand">
            <LuminaMark className="h-7 w-7 text-[#9A7842]" />
            <div>
              <div className="font-serif-display text-2xl font-semibold tracking-[0.14em] leading-none text-[#11100F]">
                LUMINA
              </div>
              <div className="font-mono-tech text-[9px] uppercase tracking-[0.18em] text-[#5C5349] mt-1">
                SWISS DENTAL &amp; AESTHETIC MEDSPA · ISO-13485 CERTIFIED
              </div>
            </div>
          </div>

          <div className="text-right font-mono-tech text-[10px] leading-relaxed text-[#3A342E]">
            <div className="font-bold text-xs text-[#11100F]">{docCode}</div>
            <div>STATUS: {statusText}</div>
            <div>ISSUED: {issuedDate}</div>
          </div>
        </header>

        {/* Document Title */}
        <div className="a4-title-band">
          <h1 className="font-serif-display text-[22px] font-semibold text-[#11100F]">
            {locale === 'vi'
              ? 'PHÁC ĐỒ ĐIỀU TRỊ LÂM SÀNG & THẺ HẸN VIP A4'
              : 'CLINICAL TREATMENT PLAN & DIGITAL VIP APPOINTMENT PASS'}
          </h1>
          <p className="text-[11px] text-[#5C5349] mt-0.5">
            {branch.name[locale]} — {branch.address[locale]} · VIP Hotline: {CLINIC_CONTACT.hotlineDisplay}
          </p>
        </div>

        {/* Section I: Patient & Specialist Dossier */}
        <section className="a4-grid-two">
          <div className="a4-box">
            <div className="a4-box-label">
              {locale === 'vi' ? 'I. THÔNG TIN KHÁCH HÀNG VIP' : 'I. PATIENT RECORD'}
            </div>
            <div className="a4-kv">
              <span>{locale === 'vi' ? 'Họ và tên:' : 'Patient Name:'}</span>
              <strong>
                {appointment?.patientName ??
                  (locale === 'vi' ? 'Khách Hàng Tư Vấn VIP' : 'VIP Prospective Guest')}
              </strong>
            </div>
            <div className="a4-kv">
              <span>{locale === 'vi' ? 'Điện thoại / Zalo:' : 'Phone / Zalo:'}</span>
              <strong className="font-mono-tech">
                {appointment?.patientPhone ?? CLINIC_CONTACT.hotlineDisplay}
              </strong>
            </div>
            {appointment?.patientEmail && (
              <div className="a4-kv">
                <span>Email:</span>
                <strong>{appointment.patientEmail}</strong>
              </div>
            )}
            <div className="a4-kv">
              <span>{locale === 'vi' ? 'Lịch hẹn phòng riêng:' : 'Scheduled Suite:'}</span>
              <strong className="font-mono-tech">
                {appointment
                  ? `${appointment.dateIso} · ${appointment.time} (ICT)`
                  : locale === 'vi'
                  ? 'Chờ ấn định lịch'
                  : 'Pending Suite Selection'}
              </strong>
            </div>
          </div>

          <div className="a4-box">
            <div className="a4-box-label">
              {locale === 'vi' ? 'II. BÁC SĨ CHUYÊN KHOA PHỤ TRÁCH' : 'II. ATTENDING SPECIALIST'}
            </div>
            <div className="a4-kv">
              <span>{locale === 'vi' ? 'Chuyên gia:' : 'Lead Doctor:'}</span>
              <strong>{doctor.name}</strong>
            </div>
            <div className="a4-kv">
              <span>{locale === 'vi' ? 'Chuyên khoa:' : 'Specialty:'}</span>
              <strong>{doctor.specialtyLabel[locale]}</strong>
            </div>
            <div className="a4-kv">
              <span>{locale === 'vi' ? 'Bằng cấp:' : 'Credentials:'}</span>
              <strong>{doctor.credentials[locale]}</strong>
            </div>
            <div className="a4-kv">
              <span>{locale === 'vi' ? 'Đặc quyền tặng kèm:' : 'Complimentary Perk:'}</span>
              <strong>3D iTero Element 5D &amp; VISIA Scan (0 VNĐ)</strong>
            </div>
          </div>
        </section>

        {/* Section II: Clinical Protocol Table */}
        <section className="a4-section">
          <div className="a4-box-label mb-2">
            {locale === 'vi'
              ? 'III. DANH MỤC PHÁC ĐỒ ĐIỀU TRỊ CHỈ ĐỊNH'
              : 'III. PRESCRIBED CLINICAL TREATMENT PROTOCOL'}
          </div>
          <table className="a4-table">
            <thead>
              <tr>
                <th>{locale === 'vi' ? 'Mã' : 'Code'}</th>
                <th>{locale === 'vi' ? 'Liệu trình lâm sàng' : 'Clinical Service'}</th>
                <th className="text-center">{locale === 'vi' ? 'Số buổi' : 'Sessions'}</th>
                <th className="text-right">{locale === 'vi' ? 'Thời lượng' : 'Duration'}</th>
                <th className="text-right">{locale === 'vi' ? 'Thành tiền' : 'Subtotal'}</th>
              </tr>
            </thead>
            <tbody>
              {lineItems.map(({ treatment, sessions, lineSubtotalVnd }) => (
                <tr key={treatment.id}>
                  <td className="font-mono-tech font-semibold">{treatment.code}</td>
                  <td>
                    <div className="font-semibold text-[#11100F]">{treatment.name[locale]}</div>
                    <div className="text-[10px] text-[#5C5349]">{treatment.subtitle[locale]}</div>
                  </td>
                  <td className="text-center font-mono-tech">{sessions}x</td>
                  <td className="text-right font-mono-tech">
                    {treatment.durationMinutes * sessions}m
                  </td>
                  <td className="text-right font-mono-tech font-semibold">
                    {formatCurrency(lineSubtotalVnd, currency)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        {/* Section III: Financial & 0% Installment Summary */}
        <section className="a4-grid-two">
          <div className="a4-box">
            <div className="a4-box-label">
              {locale === 'vi' ? 'IV. TỔNG HỢP CHI PHÍ MINH BẠCH' : 'IV. TRANSPARENT INVESTMENT'}
            </div>
            <div className="a4-kv">
              <span>{locale === 'vi' ? 'Giá trị niêm yết:' : 'Standard Subtotal:'}</span>
              <span className="font-mono-tech">{formatCurrency(subtotalVnd, currency)}</span>
            </div>
            <div className="a4-kv">
              <span>
                {locale === 'vi'
                  ? `Ưu đãi gói VIP (-${Math.round(discountRate * 100)}%):`
                  : `VIP Package Privilege (-${Math.round(discountRate * 100)}%):`}
              </span>
              <span className="font-mono-tech font-semibold text-[#2E5B4C]">
                -{formatCurrency(discountVnd, currency)}
              </span>
            </div>
            <div className="a4-kv">
              <span>{locale === 'vi' ? 'Quét 3D iTero & VISIA:' : '3D iTero & VISIA Scan:'}</span>
              <span className="font-mono-tech font-semibold text-[#2E5B4C]">0 VNĐ</span>
            </div>
            <div className="a4-kv border-t border-[#D8D1C7] pt-2 mt-1">
              <strong className="uppercase">{locale === 'vi' ? 'Tổng thanh toán:' : 'Net Total:'}</strong>
              <strong className="font-mono-tech text-sm">{formatCurrency(finalVnd, currency)}</strong>
            </div>
          </div>

          <div className="a4-box">
            <div className="a4-box-label">
              {locale === 'vi'
                ? 'V. KẾ HOẠCH ĐẶT CỌC & TRẢ GÓP 0% Y KHOA'
                : 'V. DEPOSIT & 0% APR INSTALLMENT PLAN'}
            </div>
            <div className="a4-kv">
              <span>{locale === 'vi' ? 'Đặt cọc giữ suất (10%):' : '10% Booking Deposit:'}</span>
              <strong className="font-mono-tech">{formatCurrency(depositVnd, currency)}</strong>
            </div>
            <div className="a4-kv">
              <span>{locale === 'vi' ? 'Dư nợ trả góp 0%:' : '0% Financed Balance:'}</span>
              <span className="font-mono-tech">
                {formatCurrency(installment.financedVnd, currency)}
              </span>
            </div>
            <div className="a4-kv">
              <span>
                {locale === 'vi'
                  ? `Kỳ hạn ${installment.months} tháng (0% lãi suất):`
                  : `${installment.months}-Month 0% Term:`}
              </span>
              <strong className="font-mono-tech text-[#9A7842]">
                {formatCurrency(installment.monthlyVnd, currency)} / {locale === 'vi' ? 'tháng' : 'mo'}
              </strong>
            </div>
            <div className="a4-kv">
              <span>{locale === 'vi' ? 'Ngân hàng VietQR:' : 'VietQR Bank:'}</span>
              <span className="font-mono-tech">
                {TECHCOMBANK_VIETQR.bankShortName} · {TECHCOMBANK_VIETQR.accountNumber}
              </span>
            </div>
          </div>
        </section>

        {/* Section IV: Dual QR Verification (Check-In Pass + Live Techcombank VietQR) */}
        <section className="a4-grid-two">
          <div className="a4-qr-box">
            <svg
              viewBox={`0 0 ${checkInMatrix.length} ${checkInMatrix.length}`}
              width={92}
              height={92}
              className="shrink-0"
              aria-label={`Check-in QR ${docCode}`}
            >
              <rect width={checkInMatrix.length} height={checkInMatrix.length} fill="#FFFFFF" />
              {checkInMatrix.map((row, rIdx) =>
                row.map((cell, cIdx) =>
                  cell ? (
                    <rect
                      key={`${rIdx}-${cIdx}`}
                      x={cIdx}
                      y={rIdx}
                      width={1}
                      height={1}
                      fill="#11100F"
                    />
                  ) : null
                )
              )}
            </svg>
            <div className="text-[10.5px] leading-relaxed">
              <div className="font-mono-tech text-[9.5px] uppercase tracking-wider font-bold text-[#9A7842]">
                VIP RECEPTION CHECK-IN QR
              </div>
              <div className="font-mono-tech font-bold text-xs text-[#11100F] mt-0.5">
                {docCode}
              </div>
              <p className="text-[#5C5349] mt-1">
                {locale === 'vi'
                  ? 'Xuất trình mã QR tại quầy lễ tân riêng để vào thẳng phòng quét 3D iTero không cần chờ.'
                  : 'Present at private reception for immediate zero-wait escort to your 3D iTero suite.'}
              </p>
            </div>
          </div>

          <div className="a4-qr-box">
            <img
              src={vietQr.imageUrl}
              alt={`Techcombank VietQR ${vietQr.accountNumber}`}
              width={100}
              height={120}
              decoding="async"
              className="w-[92px] h-auto shrink-0 rounded border border-[#E2DDD5]"
            />
            <div className="text-[10.5px] leading-relaxed">
              <div className="font-mono-tech text-[9.5px] uppercase tracking-wider font-bold text-[#2E5B4C]">
                TECHCOMBANK VIETQR · BIN {vietQr.bankBin}
              </div>
              <div className="font-mono-tech font-bold text-[11px] text-[#11100F] mt-0.5">
                {vietQr.accountNumber} · {vietQr.accountName}
              </div>
              <div className="font-mono-tech text-[10px] text-[#3A342E] mt-0.5">
                {formatCurrency(vietQr.amountVnd, 'VND')} · {vietQr.memo}
              </div>
              <p className="text-[#5C5349] mt-1">
                {locale === 'vi'
                  ? 'Quét mã để khóa ưu đãi gói & giữ lịch bác sĩ chuyên khoa.'
                  : 'Scan to lock bundle privilege and reserve specialist slot.'}
              </p>
            </div>
          </div>
        </section>

        {/* Section V: Pre-Visit Clinical Checklist & Signatures */}
        <footer className="a4-footer">
          <div className="text-[10px] text-[#5C5349] leading-relaxed mb-4">
            <strong className="text-[#11100F]">
              {locale === 'vi' ? 'Lưu ý chuẩn bị trước trị liệu: ' : 'Pre-Visit Clinical Preparation: '}
            </strong>
            {locale === 'vi'
              ? 'Vui lòng đến trước 15 phút để thực hiện quét 3D iTero Element 5D & phân tích da VISIA miễn phí. Tránh sử dụng đồ uống có cồn hoặc chất kích thích 24 giờ trước các liệu trình laser / nâng cơ.'
              : 'Please arrive 15 minutes prior for complimentary 3D iTero Element 5D & VISIA diagnostics. Avoid alcohol or retinoids 24 hours prior to laser or lifting procedures.'}
          </div>

          <div className="a4-signatures">
            <div>
              <div className="a4-sig-line" />
              <div className="font-mono-tech text-[9.5px] uppercase tracking-wider text-[#5C5349]">
                {locale === 'vi' ? 'Xác nhận của Khách Hàng VIP' : 'VIP Patient Consent Signature'}
              </div>
            </div>
            <div>
              <div className="a4-sig-line" />
              <div className="font-mono-tech text-[9.5px] uppercase tracking-wider text-[#5C5349]">
                {doctor.name} · LUMINA SWISS MEDSPA
              </div>
            </div>
          </div>
        </footer>
      </div>
    </aside>
  );
}
