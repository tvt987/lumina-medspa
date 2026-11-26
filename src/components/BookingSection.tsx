import { useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { BRANCHES, CLINIC_CONTACT, DOCTORS, TREATMENTS } from '../data/clinicalData';
import {
  buildIcsCalendarInvite,
  buildVipPassJson,
  buildVipPassText,
  createAppointmentBooking,
  generateNextSevenDays,
  getAvailableTimeSlots,
} from '../engines/bookingEngine';
import { calculatePackagePricing, formatCurrency } from '../engines/pricingEngine';
import type {
  BookedSlotRecord,
  ConfirmedAppointment,
  Currency,
  Locale,
} from '../types/clinical';
import {
  ArrowRightIcon,
  CalendarIcon,
  CheckIcon,
  ClockIcon,
  CopyIcon,
  DownloadIcon,
  LuminaMark,
  MapPinIcon,
  PhoneIcon,
  Scan3DIcon,
  ShieldCheckIcon,
} from './Icons';

interface BookingSectionProps {
  locale: Locale;
  currency: Currency;
  selectedTreatmentIds: string[];
  selectedDoctorId: string;
  memberComboOptIn: boolean;
  bookedRecords: BookedSlotRecord[];
  confirmedAppointment: ConfirmedAppointment | null;
  onChangeDoctor: (doctorId: string) => void;
  onToggleTreatment: (treatmentId: string) => void;
  onToggleMemberCombo: (optIn: boolean) => void;
  onBookingConfirmed: (appointment: ConfirmedAppointment, record: BookedSlotRecord) => void;
  onResetBooking: () => void;
}

function triggerDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function BookingSection({
  locale,
  currency,
  selectedTreatmentIds,
  selectedDoctorId,
  memberComboOptIn,
  bookedRecords,
  confirmedAppointment,
  onChangeDoctor,
  onToggleTreatment,
  onToggleMemberCombo,
  onBookingConfirmed,
  onResetBooking,
}: BookingSectionProps) {
  const scheduleDays = useMemo(() => generateNextSevenDays(), []);
  const [branchId, setBranchId] = useState(BRANCHES[0].id);
  const [dateIso, setDateIso] = useState(scheduleDays[1]?.dateIso ?? scheduleDays[0].dateIso);
  const [selectedTime, setSelectedTime] = useState<string>('');
  const [patientName, setPatientName] = useState('');
  const [patientPhone, setPatientPhone] = useState('');
  const [patientEmail, setPatientEmail] = useState('');
  const [notes, setNotes] = useState('');
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const timeSlots = useMemo(
    () => getAvailableTimeSlots(branchId, selectedDoctorId, dateIso, bookedRecords),
    [branchId, selectedDoctorId, dateIso, bookedRecords]
  );

  const activeTime = useMemo(() => {
    const stillOpen = timeSlots.find(
      (slot) => slot.time === selectedTime && slot.status === 'available'
    );
    if (stillOpen) return stillOpen.time;
    const firstAvailable = timeSlots.find((slot) => slot.status === 'available');
    return firstAvailable?.time ?? '';
  }, [timeSlots, selectedTime]);

  const selectedTreatments = useMemo(
    () => TREATMENTS.filter((t) => selectedTreatmentIds.includes(t.id)),
    [selectedTreatmentIds]
  );

  const pricing = useMemo(
    () => calculatePackagePricing(selectedTreatments, memberComboOptIn),
    [selectedTreatments, memberComboOptIn]
  );

  const activeBranch = BRANCHES.find((b) => b.id === branchId) ?? BRANCHES[0];
  const activeDoctor = DOCTORS.find((d) => d.id === selectedDoctorId) ?? DOCTORS[0];

  const handleDoctorSelect = (docId: string) => {
    onChangeDoctor(docId);
    const doc = DOCTORS.find((d) => d.id === docId);
    if (doc && !doc.branchIds.includes(branchId)) {
      setBranchId(doc.branchIds[0]);
    }
    setErrorCode(null);
  };

  const handleBranchSelect = (nextBranchId: string) => {
    setBranchId(nextBranchId);
    const currentDoc = DOCTORS.find((d) => d.id === selectedDoctorId);
    if (currentDoc && !currentDoc.branchIds.includes(nextBranchId)) {
      const matchDoc = DOCTORS.find((d) => d.branchIds.includes(nextBranchId));
      if (matchDoc) {
        onChangeDoctor(matchDoc.id);
      }
    }
    setErrorCode(null);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setErrorCode(null);

    if (!activeTime) {
      setErrorCode('slot_conflict');
      return;
    }

    const result = createAppointmentBooking(
      {
        branchId,
        doctorId: selectedDoctorId,
        dateIso,
        time: activeTime,
        treatmentIds: selectedTreatmentIds,
        memberComboApplied: memberComboOptIn,
        patientName,
        patientPhone,
        patientEmail,
        notes,
      },
      bookedRecords
    );

    if (!result.ok) {
      setErrorCode(result.error);
      return;
    }

    onBookingConfirmed(result.appointment, result.record);
  };

  const getErrorMessage = (code: string): string => {
    const map: Record<string, { vi: string; en: string }> = {
      name_required: {
        vi: 'Vui lòng nhập họ tên đầy đủ (tối thiểu 2 ký tự).',
        en: 'Please enter your full name (at least 2 characters).',
      },
      phone_invalid: {
        vi: 'Số điện thoại không hợp lệ (cần 9–13 chữ số, ví dụ 0931 467 024).',
        en: 'Please enter a valid phone number (9–13 digits).',
      },
      treatment_required: {
        vi: 'Vui lòng chọn ít nhất 1 dịch vụ lâm sàng trước khi đặt lịch.',
        en: 'Please select at least one clinical treatment.',
      },
      slot_conflict: {
        vi: 'Khung giờ này vừa được giữ chỗ. Vui lòng chọn khung giờ trống khác.',
        en: 'This slot is no longer available. Please pick another open time slot.',
      },
    };
    return (map[code] ?? map.slot_conflict)[locale];
  };

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    }
  };

  const confirmedBranch = confirmedAppointment
    ? BRANCHES.find((b) => b.id === confirmedAppointment.branchId)
    : null;
  const confirmedDoctor = confirmedAppointment
    ? DOCTORS.find((d) => d.id === confirmedAppointment.doctorId)
    : null;
  const confirmedTreatments = confirmedAppointment
    ? TREATMENTS.filter((t) => confirmedAppointment.treatmentIds.includes(t.id))
    : [];

  return (
    <section
      id="booking"
      className="scroll-mt-20 py-16 lg:py-24 border-b swiss-hairline"
      style={{ backgroundColor: 'var(--bg)' }}
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mb-10">
          <div
            className="font-mono-tech text-[11px] uppercase tracking-[0.2em] mb-3"
            style={{ color: 'var(--accent-strong)' }}
          >
            {locale === 'vi'
              ? 'PROTOCOL 04 / LỊCH HẸN BÁC SĨ THỜI GIAN THỰC'
              : 'PROTOCOL 04 / REAL-TIME CONCIERGE BOOKING'}
          </div>
          <h2 className="font-serif-display text-3xl sm:text-4xl lg:text-5xl font-medium leading-[1.08]">
            {locale === 'vi'
              ? 'Đặt Lịch Phòng Trị Liệu Riêng & Nhận Thẻ VIP'
              : 'Reserve Your Private Suite & Digital VIP Pass'}
          </h2>
          <p
            className="mt-3 text-sm sm:text-[15px] leading-relaxed"
            style={{ color: 'var(--ink-secondary)' }}
          >
            {locale === 'vi'
              ? 'Đồng bộ trực tiếp lịch khám của bác sĩ chuyên khoa, tự động khóa trùng lịch và phát hành ngay Thẻ Check-In QR cùng tệp lịch .ICS.'
              : 'Real-time specialist availability with instant conflict protection, deterministic QR Check-In Pass, and one-click .ICS calendar invite.'}
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
          {/* Left Multi-Step Concierge Booking Engine */}
          <form
            onSubmit={handleSubmit}
            className="lg:col-span-7 swiss-card rounded-3xl p-6 sm:p-7 space-y-7"
          >
            {/* 01 Branch Selection */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <label className="font-mono-tech text-[11px] uppercase tracking-[0.16em] font-semibold">
                  {locale === 'vi' ? '01 · Chọn Chi Nhánh Lumina' : '01 · Select Lumina Branch'}
                </label>
                <span className="font-mono-tech text-[10.5px]" style={{ color: 'var(--ink-muted)' }}>
                  {activeBranch.hours}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {BRANCHES.map((b) => {
                  const selected = b.id === branchId;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => handleBranchSelect(b.id)}
                      className="rounded-2xl border p-3.5 text-left transition-all cursor-pointer"
                      style={{
                        backgroundColor: selected
                          ? 'var(--accent-soft)'
                          : 'var(--surface-elevated)',
                        borderColor: selected ? 'var(--accent)' : 'var(--border)',
                      }}
                    >
                      <div className="flex items-center justify-between gap-1 mb-1">
                        <span
                          className="font-mono-tech text-[10px] tracking-widest"
                          style={{ color: 'var(--accent-strong)' }}
                        >
                          {b.code}
                        </span>
                        <span
                          className="font-mono-tech text-[10px]"
                          style={{ color: 'var(--ink-muted)' }}
                        >
                          {b.suiteCount} suites
                        </span>
                      </div>
                      <div className="text-xs font-semibold leading-snug">
                        {b.name[locale]}
                      </div>
                      <div
                        className="text-[11px] mt-1 line-clamp-2"
                        style={{ color: 'var(--ink-muted)' }}
                      >
                        {b.address[locale]}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 02 Specialist Doctor */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <label className="font-mono-tech text-[11px] uppercase tracking-[0.16em] font-semibold">
                  {locale === 'vi'
                    ? '02 · Chọn Bác Sĩ Chuyên Khoa'
                    : '02 · Choose Senior Specialist'}
                </label>
                <span className="font-mono-tech text-[10.5px]" style={{ color: 'var(--sage)' }}>
                  {locale === 'vi' ? '4 Chuyên Gia Đầu Ngành' : '4 Senior Leads'}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {DOCTORS.map((doc) => {
                  const selected = doc.id === selectedDoctorId;
                  const atCurrentBranch = doc.branchIds.includes(branchId);
                  return (
                    <button
                      key={doc.id}
                      type="button"
                      onClick={() => handleDoctorSelect(doc.id)}
                      className="rounded-2xl border p-3.5 text-left transition-all cursor-pointer flex items-start gap-3"
                      style={{
                        backgroundColor: selected
                          ? 'var(--accent-soft)'
                          : 'var(--surface-elevated)',
                        borderColor: selected ? 'var(--accent)' : 'var(--border)',
                      }}
                    >
                      <span
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full font-serif-display text-sm font-semibold border"
                        style={{
                          backgroundColor: selected ? 'var(--ink)' : 'var(--bg-subtle)',
                          color: selected ? 'var(--bg)' : 'var(--ink)',
                          borderColor: 'var(--border-strong)',
                        }}
                      >
                        {doc.monogram}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold truncate">{doc.name}</span>
                          {selected && (
                            <CheckIcon
                              className="h-3.5 w-3.5 shrink-0"
                              style={{ color: 'var(--accent-strong)' }}
                            />
                          )}
                        </div>
                        <div
                          className="text-[11px] mt-0.5 truncate"
                          style={{ color: 'var(--accent-strong)' }}
                        >
                          {doc.specialtyLabel[locale]}
                        </div>
                        <div
                          className="font-mono-tech text-[10px] mt-1.5 flex items-center justify-between gap-2"
                          style={{ color: 'var(--ink-muted)' }}
                        >
                          <span>
                            {doc.experienceYears}y · {doc.casesCompleted.toLocaleString('en-US')}+
                          </span>
                          <span
                            style={{
                              color: atCurrentBranch ? 'var(--sage)' : 'var(--ink-muted)',
                            }}
                          >
                            {atCurrentBranch
                              ? locale === 'vi'
                                ? 'Có lịch tại chi nhánh'
                                : 'At this branch'
                              : locale === 'vi'
                              ? 'Chi nhánh khác'
                              : 'Other branch'}
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 03 Date & Real-Time Slot */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="font-mono-tech text-[11px] uppercase tracking-[0.16em] font-semibold">
                  {locale === 'vi'
                    ? '03 · Chọn Ngày & Khung Giờ Thực Tế'
                    : '03 · Select Date & Real-Time Slot'}
                </span>
                <span
                  className="font-mono-tech text-[10.5px]"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  ICT (GMT+7)
                </span>
              </div>

              {/* 7-Day Date Strip */}
              <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
                {scheduleDays.map((d) => {
                  const selected = d.dateIso === dateIso;
                  return (
                    <button
                      key={d.dateIso}
                      type="button"
                      onClick={() => {
                        setDateIso(d.dateIso);
                        setErrorCode(null);
                      }}
                      className="rounded-xl border py-2.5 px-2 text-center transition-all cursor-pointer"
                      style={{
                        backgroundColor: selected ? 'var(--ink)' : 'var(--surface-elevated)',
                        color: selected ? 'var(--bg)' : 'var(--ink)',
                        borderColor: selected ? 'var(--ink)' : 'var(--border)',
                      }}
                    >
                      <div className="font-mono-tech text-[10px] uppercase opacity-75">
                        {locale === 'vi' ? d.weekdayVi : d.weekdayEn}
                      </div>
                      <div className="font-mono-tech text-base font-semibold mt-0.5">
                        {d.dayNumber}
                      </div>
                      <div className="font-mono-tech text-[9.5px] opacity-70">
                        {locale === 'vi' ? d.monthShortVi : d.monthShortEn}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Time Slots */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {timeSlots.map((slot) => {
                  const isSelected = activeTime === slot.time && slot.status === 'available';
                  const disabled = slot.status !== 'available';
                  return (
                    <button
                      key={slot.time}
                      type="button"
                      disabled={disabled}
                      onClick={() => {
                        setSelectedTime(slot.time);
                        setErrorCode(null);
                      }}
                      className="rounded-xl border px-3 py-2.5 text-left transition-all flex items-center justify-between gap-2 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                      style={{
                        backgroundColor: isSelected
                          ? 'var(--accent)'
                          : disabled
                          ? 'var(--bg-subtle)'
                          : 'var(--surface-elevated)',
                        borderColor: isSelected ? 'var(--accent)' : 'var(--border)',
                        color: isSelected ? 'var(--accent-ink)' : 'var(--ink)',
                      }}
                    >
                      <span className="font-mono-tech text-xs font-semibold">
                        {slot.time}
                      </span>
                      <span className="font-mono-tech text-[9.5px] uppercase tracking-wider opacity-85">
                        {slot.status === 'available'
                          ? isSelected
                            ? locale === 'vi'
                              ? 'Chọn'
                              : 'Picked'
                            : locale === 'vi'
                            ? 'Trống'
                            : 'Open'
                          : slot.status === 'reserved'
                          ? locale === 'vi'
                            ? 'Đã Giữ'
                            : 'Booked'
                          : locale === 'vi'
                          ? 'Kín'
                          : 'Full'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 04 Patient Contact */}
            <div className="pt-2 border-t swiss-hairline">
              <div className="font-mono-tech text-[11px] uppercase tracking-[0.16em] font-semibold mb-4">
                {locale === 'vi'
                  ? '04 · Thông Tin Khách Hàng VIP'
                  : '04 · Patient VIP Registration'}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label
                    htmlFor="lumina-patient-name"
                    className="block text-xs font-medium mb-1.5"
                    style={{ color: 'var(--ink-secondary)' }}
                  >
                    {locale === 'vi' ? 'Họ và Tên *' : 'Full Name *'}
                  </label>
                  <input
                    id="lumina-patient-name"
                    type="text"
                    required
                    value={patientName}
                    onChange={(e) => {
                      setPatientName(e.target.value);
                      setErrorCode(null);
                    }}
                    placeholder={locale === 'vi' ? 'VD: Nguyễn Minh Thư' : 'e.g. Elena Nguyen'}
                    className="w-full rounded-xl border px-3.5 py-2.5 text-sm"
                    style={{
                      backgroundColor: 'var(--surface-elevated)',
                      borderColor: 'var(--border-strong)',
                      color: 'var(--ink)',
                    }}
                  />
                </div>

                <div>
                  <label
                    htmlFor="lumina-patient-phone"
                    className="block text-xs font-medium mb-1.5"
                    style={{ color: 'var(--ink-secondary)' }}
                  >
                    {locale === 'vi' ? 'Số Điện Thoại / Zalo *' : 'Phone / Zalo *'}
                  </label>
                  <input
                    id="lumina-patient-phone"
                    type="tel"
                    required
                    value={patientPhone}
                    onChange={(e) => {
                      setPatientPhone(e.target.value);
                      setErrorCode(null);
                    }}
                    placeholder="0931 467 024"
                    className="w-full rounded-xl border px-3.5 py-2.5 text-sm font-mono-tech"
                    style={{
                      backgroundColor: 'var(--surface-elevated)',
                      borderColor: 'var(--border-strong)',
                      color: 'var(--ink)',
                    }}
                  />
                </div>

                <div>
                  <label
                    htmlFor="lumina-patient-email"
                    className="block text-xs font-medium mb-1.5"
                    style={{ color: 'var(--ink-secondary)' }}
                  >
                    {locale === 'vi' ? 'Email Nhận Thẻ VIP (Tùy chọn)' : 'Email (Optional)'}
                  </label>
                  <input
                    id="lumina-patient-email"
                    type="email"
                    value={patientEmail}
                    onChange={(e) => setPatientEmail(e.target.value)}
                    placeholder="client@domain.com"
                    className="w-full rounded-xl border px-3.5 py-2.5 text-sm"
                    style={{
                      backgroundColor: 'var(--surface-elevated)',
                      borderColor: 'var(--border-strong)',
                      color: 'var(--ink)',
                    }}
                  />
                </div>

                <div>
                  <label
                    htmlFor="lumina-patient-notes"
                    className="block text-xs font-medium mb-1.5"
                    style={{ color: 'var(--ink-secondary)' }}
                  >
                    {locale === 'vi' ? 'Ghi Chú Y Khoa / Yêu Cầu Riêng' : 'Clinical Notes'}
                  </label>
                  <input
                    id="lumina-patient-notes"
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder={
                      locale === 'vi'
                        ? 'VD: Răng nhạy cảm, ưu tiên phòng yên tĩnh'
                        : 'e.g. Sensitive enamel, private quiet suite'
                    }
                    className="w-full rounded-xl border px-3.5 py-2.5 text-sm"
                    style={{
                      backgroundColor: 'var(--surface-elevated)',
                      borderColor: 'var(--border-strong)',
                      color: 'var(--ink)',
                    }}
                  />
                </div>
              </div>

              {errorCode && (
                <div
                  role="alert"
                  className="mt-4 rounded-xl border px-4 py-3 text-xs font-medium"
                  style={{
                    backgroundColor: 'var(--danger-soft)',
                    borderColor: 'var(--danger)',
                    color: 'var(--danger)',
                  }}
                >
                  {getErrorMessage(errorCode)}
                </div>
              )}

              <button
                type="submit"
                className="mt-5 w-full inline-flex items-center justify-center gap-2 rounded-full py-3.5 px-6 text-sm font-semibold tracking-wide btn-primary cursor-pointer"
              >
                <span>
                  {locale === 'vi'
                    ? 'Xác Nhận Lịch Hẹn & Xuất Thẻ VIP QR'
                    : 'Confirm Booking & Issue Digital VIP Pass'}
                </span>
                <ArrowRightIcon className="h-4 w-4" />
              </button>
            </div>
          </form>

          {/* Right Panel: Live Dossier OR Issued Digital VIP Appointment Pass */}
          <div className="lg:col-span-5">
            {confirmedAppointment ? (
              <div
                id="vip-appointment-pass"
                className="rounded-3xl border overflow-hidden"
                style={{
                  backgroundColor: 'var(--surface)',
                  borderColor: 'var(--accent)',
                  boxShadow: 'var(--shadow-float)',
                }}
              >
                {/* Pass Header */}
                <div
                  className="px-6 py-5 border-b flex items-center justify-between gap-3"
                  style={{
                    backgroundColor: 'var(--ink)',
                    color: 'var(--bg)',
                    borderColor: 'var(--border)',
                  }}
                >
                  <div className="flex items-center gap-2.5">
                    <LuminaMark className="h-5 w-5" style={{ color: 'var(--accent)' }} />
                    <div>
                      <div className="font-mono-tech text-[10px] uppercase tracking-[0.2em] opacity-80">
                        DIGITAL VIP APPOINTMENT PASS
                      </div>
                      <div className="font-mono-tech text-lg font-bold tracking-wider mt-0.5">
                        {confirmedAppointment.bookingCode}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopyCode(confirmedAppointment.bookingCode)}
                    className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-mono-tech border cursor-pointer"
                    style={{
                      borderColor: 'rgba(250, 248, 244, 0.25)',
                      backgroundColor: 'rgba(250, 248, 244, 0.08)',
                    }}
                  >
                    {copied ? (
                      <>
                        <CheckIcon className="h-3.5 w-3.5" />
                        <span>{locale === 'vi' ? 'Đã chép' : 'Copied'}</span>
                      </>
                    ) : (
                      <>
                        <CopyIcon className="h-3.5 w-3.5" />
                        <span>{locale === 'vi' ? 'Sao chép' : 'Copy'}</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Pass Body + SVG QR */}
                <div className="p-6 space-y-5">
                  <div className="flex items-center gap-5">
                    {/* Crisp SVG QR Check-In Pass */}
                    <div
                      className="p-2.5 rounded-2xl border shrink-0 bg-[#FAF8F4]"
                      style={{ borderColor: 'var(--border-strong)' }}
                    >
                      <svg
                        viewBox={`0 0 ${confirmedAppointment.qrMatrix.length} ${confirmedAppointment.qrMatrix.length}`}
                        width={108}
                        height={108}
                        role="img"
                        aria-label={`QR Check-In Pass ${confirmedAppointment.bookingCode}`}
                        className="block"
                      >
                        <rect
                          width={confirmedAppointment.qrMatrix.length}
                          height={confirmedAppointment.qrMatrix.length}
                          fill="#FAF8F4"
                        />
                        {confirmedAppointment.qrMatrix.map((row, rIdx) =>
                          row.map((cell, cIdx) =>
                            cell ? (
                              <rect
                                key={`${rIdx}-${cIdx}`}
                                x={cIdx}
                                y={rIdx}
                                width={1}
                                height={1}
                                fill="#1B1815"
                              />
                            ) : null
                          )
                        )}
                      </svg>
                    </div>

                    <div className="min-w-0 space-y-1.5">
                      <span
                        className="inline-flex items-center gap-1.5 font-mono-tech text-[10px] uppercase tracking-[0.14em] px-2.5 py-1 rounded-full font-semibold"
                        style={{
                          backgroundColor: 'var(--sage-soft)',
                          color: 'var(--sage)',
                        }}
                      >
                        <ShieldCheckIcon className="h-3.5 w-3.5" />
                        <span>{locale === 'vi' ? 'ĐÃ XÁC NHẬN' : 'CONFIRMED'}</span>
                      </span>
                      <div className="font-serif-display text-2xl font-semibold leading-tight truncate">
                        {confirmedAppointment.patientName}
                      </div>
                      <div
                        className="font-mono-tech text-xs"
                        style={{ color: 'var(--ink-muted)' }}
                      >
                        {confirmedAppointment.patientPhone}
                      </div>
                      <div
                        className="font-mono-tech text-xs font-semibold flex items-center gap-1.5"
                        style={{ color: 'var(--accent-strong)' }}
                      >
                        <CalendarIcon className="h-3.5 w-3.5" />
                        <span>
                          {confirmedAppointment.dateIso} · {confirmedAppointment.time}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Details Table */}
                  <div
                    className="rounded-2xl border p-4 space-y-2.5 text-xs"
                    style={{
                      backgroundColor: 'var(--bg-subtle)',
                      borderColor: 'var(--border)',
                    }}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <span style={{ color: 'var(--ink-muted)' }}>
                        {locale === 'vi' ? 'Chi nhánh' : 'Branch'}
                      </span>
                      <span className="font-semibold text-right">
                        {confirmedBranch?.name[locale]}
                      </span>
                    </div>
                    <div className="flex items-start justify-between gap-3">
                      <span style={{ color: 'var(--ink-muted)' }}>
                        {locale === 'vi' ? 'Bác sĩ phụ trách' : 'Specialist'}
                      </span>
                      <span className="font-semibold text-right">
                        {confirmedDoctor?.name}
                      </span>
                    </div>
                    <div className="flex items-start justify-between gap-3">
                      <span style={{ color: 'var(--ink-muted)' }}>
                        {locale === 'vi' ? 'Phác đồ chọn' : 'Protocol'}
                      </span>
                      <span className="font-semibold text-right">
                        {confirmedTreatments.map((t) => t.name[locale]).join(' + ')}
                      </span>
                    </div>
                    <div
                      className="pt-2.5 border-t flex items-baseline justify-between"
                      style={{ borderColor: 'var(--border)' }}
                    >
                      <span className="font-semibold">
                        {locale === 'vi' ? 'Dự toán trọn gói' : 'Total Estimate'}
                      </span>
                      <div className="text-right">
                        {confirmedAppointment.pricing.memberComboApplied && (
                          <div
                            className="font-mono-tech text-[10.5px]"
                            style={{ color: 'var(--sage)' }}
                          >
                            {locale === 'vi' ? 'Đã giảm -15% Combo' : '-15% Combo Applied'}
                          </div>
                        )}
                        <div className="font-mono-tech text-base font-bold">
                          {formatCurrency(confirmedAppointment.pricing.finalVnd, currency)}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Download Actions (.ICS / .TXT / .JSON) */}
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        triggerDownload(
                          `${confirmedAppointment.bookingCode}.ics`,
                          buildIcsCalendarInvite(confirmedAppointment, locale),
                          'text/calendar;charset=utf-8'
                        )
                      }
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl py-2.5 px-2 text-[11px] font-mono-tech font-semibold btn-primary cursor-pointer"
                    >
                      <DownloadIcon className="h-3.5 w-3.5" />
                      <span>.ICS</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        triggerDownload(
                          `${confirmedAppointment.bookingCode}-PASS.txt`,
                          buildVipPassText(confirmedAppointment, locale, currency),
                          'text/plain;charset=utf-8'
                        )
                      }
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl py-2.5 px-2 text-[11px] font-mono-tech font-semibold btn-secondary cursor-pointer"
                    >
                      <DownloadIcon className="h-3.5 w-3.5" />
                      <span>.TXT</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        triggerDownload(
                          `${confirmedAppointment.bookingCode}.json`,
                          buildVipPassJson(confirmedAppointment),
                          'application/json;charset=utf-8'
                        )
                      }
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl py-2.5 px-2 text-[11px] font-mono-tech font-semibold btn-secondary cursor-pointer"
                    >
                      <DownloadIcon className="h-3.5 w-3.5" />
                      <span>.JSON</span>
                    </button>
                  </div>

                  {/* Zalo / Hotline VIP Concierge Strip */}
                  <div
                    className="rounded-2xl border p-3.5 flex flex-wrap items-center justify-between gap-3"
                    style={{
                      backgroundColor: 'var(--sage-soft)',
                      borderColor: 'var(--sage)',
                    }}
                  >
                    <div className="flex items-center gap-2.5">
                      <PhoneIcon className="h-4 w-4" style={{ color: 'var(--sage)' }} />
                      <div>
                        <div className="text-[11px] font-semibold" style={{ color: 'var(--sage)' }}>
                          {locale === 'vi'
                            ? 'Xác Nhận Nhanh Qua Zalo / Hotline VIP'
                            : 'Instant Zalo / VIP Concierge Line'}
                        </div>
                        <div className="font-mono-tech text-xs font-bold">
                          {CLINIC_CONTACT.hotlineDisplay}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <a
                        href={CLINIC_CONTACT.zaloUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-full px-3 py-1.5 text-[11px] font-semibold btn-primary"
                      >
                        Zalo VIP
                      </a>
                      <a
                        href={CLINIC_CONTACT.hotlineHref}
                        className="rounded-full px-3 py-1.5 text-[11px] font-semibold btn-secondary"
                      >
                        {locale === 'vi' ? 'Gọi Ngay' : 'Call'}
                      </a>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={onResetBooking}
                    className="w-full rounded-full py-2.5 text-xs font-semibold btn-secondary cursor-pointer"
                  >
                    {locale === 'vi'
                      ? 'Đặt Thêm Lịch Hẹn Khác (Khung Giờ Này Đã Được Khóa)'
                      : 'Book Another Slot (This Slot Is Now Locked)'}
                  </button>
                </div>
              </div>
            ) : (
              /* Live Executive Dossier Summary */
              <div
                className="swiss-card rounded-3xl p-6 sm:p-7 space-y-5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="font-mono-tech text-[11px] uppercase tracking-[0.16em]"
                    style={{ color: 'var(--accent-strong)' }}
                  >
                    {locale === 'vi' ? 'HỒ SƠ ĐẶT LỊCH DỰ KIẾN' : 'LIVE RESERVATION DOSSIER'}
                  </span>
                  <span
                    className="inline-flex items-center gap-1.5 font-mono-tech text-[10.5px]"
                    style={{ color: 'var(--sage)' }}
                  >
                    <Scan3DIcon className="h-3.5 w-3.5" />
                    <span>{locale === 'vi' ? 'Tặng 3D iTero' : 'Free 3D Scan'}</span>
                  </span>
                </div>

                {/* Live Schedule Snapshot */}
                <div
                  className="rounded-2xl border p-4 space-y-2.5 text-xs"
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    borderColor: 'var(--border)',
                  }}
                >
                  <div className="flex items-center gap-2.5">
                    <MapPinIcon className="h-4 w-4 shrink-0" style={{ color: 'var(--accent-strong)' }} />
                    <span className="font-medium">{activeBranch.name[locale]}</span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <CalendarIcon className="h-4 w-4 shrink-0" style={{ color: 'var(--accent-strong)' }} />
                    <span className="font-mono-tech font-medium">
                      {dateIso} · {activeTime || '--:--'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <ClockIcon className="h-4 w-4 shrink-0" style={{ color: 'var(--accent-strong)' }} />
                    <span className="font-medium">{activeDoctor.name}</span>
                  </div>
                </div>

                {/* Quick Editable Clinical Services */}
                <div>
                  <div className="flex items-center justify-between mb-2.5">
                    <span className="text-xs font-semibold">
                      {locale === 'vi'
                        ? `Dịch vụ đã chọn (${selectedTreatments.length})`
                        : `Selected Services (${selectedTreatments.length})`}
                    </span>
                    <span className="font-mono-tech text-[10px]" style={{ color: 'var(--ink-muted)' }}>
                      {locale === 'vi' ? 'Chọn >=2 để giảm 15%' : 'Pick 2+ for -15%'}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {TREATMENTS.map((t) => {
                      const active = selectedTreatmentIds.includes(t.id);
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => onToggleTreatment(t.id)}
                          className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer"
                          style={{
                            backgroundColor: active ? 'var(--ink)' : 'var(--surface-elevated)',
                            color: active ? 'var(--bg)' : 'var(--ink-secondary)',
                            borderColor: active ? 'var(--ink)' : 'var(--border)',
                          }}
                        >
                          {active && <CheckIcon className="h-3 w-3" />}
                          <span>{t.name[locale]}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Member Combo Switch */}
                <label
                  className="flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 cursor-pointer"
                  style={{
                    borderColor: pricing.memberComboApplied ? 'var(--sage)' : 'var(--border)',
                    backgroundColor: pricing.memberComboApplied
                      ? 'var(--sage-soft)'
                      : 'var(--surface-elevated)',
                  }}
                >
                  <div>
                    <div className="text-xs font-semibold">
                      {locale === 'vi'
                        ? 'Áp dụng ưu đãi Lumina Member Combo (-15%)'
                        : 'Apply Lumina Member Combo (-15%)'}
                    </div>
                    <div className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                      {locale === 'vi'
                        ? 'Tự động kích hoạt khi chọn từ 2 phác đồ trở lên'
                        : 'Automatically active with 2 or more treatments'}
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={memberComboOptIn}
                    onChange={(e) => onToggleMemberCombo(e.target.checked)}
                    className="h-4 w-4 accent-[#2E5B4C]"
                  />
                </label>

                {/* Pricing Summary */}
                <div
                  className="rounded-2xl border p-4 space-y-2 text-xs"
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    borderColor: 'var(--border-strong)',
                  }}
                >
                  <div className="flex justify-between">
                    <span style={{ color: 'var(--ink-muted)' }}>
                      {locale === 'vi' ? 'Tạm tính niêm yết' : 'Subtotal'}
                    </span>
                    <span className="font-mono-tech">
                      {formatCurrency(pricing.subtotalVnd, currency)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span style={{ color: 'var(--sage)' }}>
                      {locale === 'vi' ? 'Ưu đãi Member Combo' : 'Member Combo (-15%)'}
                    </span>
                    <span className="font-mono-tech font-semibold" style={{ color: 'var(--sage)' }}>
                      -{formatCurrency(pricing.discountVnd, currency)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span style={{ color: 'var(--ink-muted)' }}>
                      {locale === 'vi' ? 'Quét 3D iTero & Soi Da VISIA' : '3D iTero & VISIA Scan'}
                    </span>
                    <span className="font-mono-tech font-semibold" style={{ color: 'var(--sage)' }}>
                      {locale === 'vi' ? '0 VNĐ' : '$0'}
                    </span>
                  </div>
                  <div
                    className="pt-2.5 border-t flex items-baseline justify-between"
                    style={{ borderColor: 'var(--border)' }}
                  >
                    <span className="font-semibold uppercase tracking-wider">
                      {locale === 'vi' ? 'Tổng Dự Kiến' : 'Estimated Total'}
                    </span>
                    <span className="font-mono-tech text-xl font-bold">
                      {formatCurrency(pricing.finalVnd, currency)}
                    </span>
                  </div>
                </div>

                {/* Direct Hotline Strip */}
                <div
                  className="pt-2 flex items-center justify-between text-xs"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  <span>
                    {locale === 'vi' ? 'Cần hỗ trợ đặt phòng gấp?' : 'Need urgent concierge help?'}
                  </span>
                  <a
                    href={CLINIC_CONTACT.hotlineHref}
                    className="font-mono-tech font-semibold underline underline-offset-4"
                    style={{ color: 'var(--accent-strong)' }}
                  >
                    {CLINIC_CONTACT.hotlineDisplay}
                  </a>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
