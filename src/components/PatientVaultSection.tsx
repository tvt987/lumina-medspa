import { useMemo, useState } from 'react';
import { BRANCHES, DOCTORS, TREATMENTS } from '../data/clinicalData';
import {
  generateNextSevenDays,
  getAvailableTimeSlots,
} from '../engines/bookingEngine';
import {
  computeVaultStats,
  deriveActiveBookedSlots,
} from '../engines/patientVaultEngine';
import {
  calculateInstallmentPlan,
  formatCurrency,
} from '../engines/pricingEngine';
import type {
  AppointmentStatus,
  Currency,
  Locale,
  VaultAppointment,
} from '../types/clinical';
import {
  ArrowRightIcon,
  CalendarIcon,
  CheckIcon,
  CloseIcon,
  MapPinIcon,
  PrinterIcon,
  QrCodeIcon,
  RefreshClockIcon,
  ShieldCheckIcon,
  VaultIcon,
} from './Icons';

interface PatientVaultSectionProps {
  locale: Locale;
  currency: Currency;
  appointments: VaultAppointment[];
  activePassCode: string | null;
  onOpenVipPass: (appointment: VaultAppointment) => void;
  onUpdateStatus: (bookingCode: string, nextStatus: AppointmentStatus) => void;
  onReschedule: (
    bookingCode: string,
    nextSchedule: {
      branchId: string;
      doctorId: string;
      dateIso: string;
      time: string;
    }
  ) => { ok: boolean; error?: string };
  onCancelAppointment: (bookingCode: string) => void;
  onPrintAppointment: (appointment: VaultAppointment) => void;
  onGoToBooking: () => void;
}

type VaultFilter = 'all' | AppointmentStatus;

function getStatusBadgeStyle(status: AppointmentStatus): {
  bg: string;
  color: string;
  labelVi: string;
  labelEn: string;
} {
  switch (status) {
    case 'deposit_paid':
      return {
        bg: 'var(--sage-soft)',
        color: 'var(--sage)',
        labelVi: 'Đã Đặt Cọc · Deposit Paid',
        labelEn: 'Deposit Paid',
      };
    case 'completed':
      return {
        bg: 'var(--accent-soft)',
        color: 'var(--accent-strong)',
        labelVi: 'Hoàn Tất · Completed',
        labelEn: 'Completed',
      };
    case 'cancelled':
      return {
        bg: 'var(--danger-soft)',
        color: 'var(--danger)',
        labelVi: 'Đã Hủy · Slot Released',
        labelEn: 'Cancelled · Slot Free',
      };
    default:
      return {
        bg: 'var(--accent-soft)',
        color: 'var(--accent-strong)',
        labelVi: 'Đã Xác Nhận · Confirmed',
        labelEn: 'Confirmed',
      };
  }
}

export function PatientVaultSection({
  locale,
  currency,
  appointments,
  activePassCode,
  onOpenVipPass,
  onUpdateStatus,
  onReschedule,
  onCancelAppointment,
  onPrintAppointment,
  onGoToBooking,
}: PatientVaultSectionProps) {
  const [filter, setFilter] = useState<VaultFilter>('all');
  const [reschedulingCode, setReschedulingCode] = useState<string | null>(null);
  const [draftDateIso, setDraftDateIso] = useState<string>('');
  const [draftTime, setDraftTime] = useState<string>('');
  const [rescheduleError, setRescheduleError] = useState<string | null>(null);

  const scheduleDays = useMemo(() => generateNextSevenDays(), []);
  const stats = useMemo(() => computeVaultStats(appointments), [appointments]);

  const filteredAppointments = useMemo(() => {
    if (filter === 'all') return appointments;
    return appointments.filter((appt) => appt.status === filter);
  }, [appointments, filter]);

  const startReschedule = (appt: VaultAppointment) => {
    if (reschedulingCode === appt.bookingCode) {
      setReschedulingCode(null);
      setRescheduleError(null);
      return;
    }
    setReschedulingCode(appt.bookingCode);
    setDraftDateIso(appt.dateIso);
    setDraftTime(appt.time);
    setRescheduleError(null);
  };

  const handleConfirmReschedule = (appt: VaultAppointment) => {
    if (!draftDateIso || !draftTime) return;
    const res = onReschedule(appt.bookingCode, {
      branchId: appt.branchId,
      doctorId: appt.doctorId,
      dateIso: draftDateIso,
      time: draftTime,
    });
    if (!res.ok) {
      setRescheduleError(
        locale === 'vi'
          ? 'Khung giờ vừa chọn đã có lịch hẹn khác. Vui lòng chọn giờ trống.'
          : 'Selected slot is already occupied. Please choose another available time.'
      );
      return;
    }
    setReschedulingCode(null);
    setRescheduleError(null);
  };

  const filterTabs: { key: VaultFilter; labelVi: string; labelEn: string }[] = [
    { key: 'all', labelVi: 'Tất Cả', labelEn: 'All' },
    { key: 'confirmed', labelVi: 'Confirmed', labelEn: 'Confirmed' },
    { key: 'deposit_paid', labelVi: 'Deposit Paid', labelEn: 'Deposit Paid' },
    { key: 'completed', labelVi: 'Completed', labelEn: 'Completed' },
    { key: 'cancelled', labelVi: 'Đã Hủy', labelEn: 'Cancelled' },
  ];

  return (
    <section
      id="vault"
      className="scroll-mt-20 py-16 lg:py-24 border-b swiss-hairline"
      style={{ backgroundColor: 'var(--bg-subtle)' }}
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
          <div className="max-w-2xl">
            <div
              className="font-mono-tech text-[11px] uppercase tracking-[0.2em] mb-3 inline-flex items-center gap-2"
              style={{ color: 'var(--accent-strong)' }}
            >
              <VaultIcon className="h-3.5 w-3.5" />
              <span>
                {locale === 'vi'
                  ? 'PATIENT VAULT / HỒ SƠ LỊCH HẸN LƯU TRỮ CỤC BỘ'
                  : 'PATIENT VAULT / PERSISTENT MY APPOINTMENTS'}
              </span>
            </div>
            <h2 className="font-serif-display text-3xl sm:text-4xl lg:text-5xl font-medium leading-[1.08]">
              {locale === 'vi'
                ? 'Kho Lưu Trữ Hồ Sơ & Lịch Hẹn Của Tôi'
                : 'Persistent Patient Vault & Appointment History'}
            </h2>
            <p
              className="mt-3 text-sm sm:text-[15px] leading-relaxed"
              style={{ color: 'var(--ink-secondary)' }}
            >
              {locale === 'vi'
                ? 'Mọi lịch hẹn đã đặt được lưu an toàn ngay trên trình duyệt. Theo dõi trạng thái đặt cọc, đổi lịch tự động nhả khung giờ cũ, hủy lịch hoặc mở lại Thẻ VIP & in phác đồ A4 bất cứ lúc nào.'
                : 'Every completed booking persists securely in your local Patient Vault. Track Confirmed, Deposit Paid, and Completed statuses, reschedule or cancel with instant slot release, and re-open your Digital VIP Pass anytime.'}
            </p>
          </div>

          {/* Filter Pills */}
          <div className="flex flex-wrap gap-1.5">
            {filterTabs.map((tab) => {
              const active = filter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setFilter(tab.key)}
                  className="rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer"
                  style={{
                    backgroundColor: active ? 'var(--ink)' : 'var(--surface)',
                    color: active ? 'var(--bg)' : 'var(--ink-secondary)',
                    borderColor: active ? 'var(--ink)' : 'var(--border-strong)',
                  }}
                >
                  {locale === 'vi' ? tab.labelVi : tab.labelEn}
                </button>
              );
            })}
          </div>
        </div>

        {/* Vault KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 mb-8">
          <div className="swiss-card rounded-2xl p-4">
            <div
              className="font-mono-tech text-[10px] uppercase tracking-[0.16em]"
              style={{ color: 'var(--ink-muted)' }}
            >
              {locale === 'vi' ? 'Tổng Hồ Sơ Đã Lưu' : 'Saved Bookings'}
            </div>
            <div className="font-mono-tech text-2xl font-bold mt-1.5">{stats.totalCount}</div>
          </div>
          <div className="swiss-card rounded-2xl p-4">
            <div
              className="font-mono-tech text-[10px] uppercase tracking-[0.16em]"
              style={{ color: 'var(--sage)' }}
            >
              {locale === 'vi' ? 'Lịch Đang Giữ Chỗ' : 'Active Reserved Slots'}
            </div>
            <div className="font-mono-tech text-2xl font-bold mt-1.5" style={{ color: 'var(--sage)' }}>
              {stats.activeCount}
            </div>
          </div>
          <div className="swiss-card rounded-2xl p-4">
            <div
              className="font-mono-tech text-[10px] uppercase tracking-[0.16em]"
              style={{ color: 'var(--accent-strong)' }}
            >
              {locale === 'vi' ? 'Tổng Tiền Cọc Đã Xác Nhận' : 'Verified Deposits'}
            </div>
            <div className="font-mono-tech text-lg sm:text-xl font-bold mt-1.5 truncate">
              {formatCurrency(stats.totalDepositsPaidVnd, currency)}
            </div>
          </div>
          <div className="swiss-card rounded-2xl p-4">
            <div
              className="font-mono-tech text-[10px] uppercase tracking-[0.16em]"
              style={{ color: 'var(--ink-muted)' }}
            >
              {locale === 'vi' ? 'Liệu Trình Hoàn Tất' : 'Completed Visits'}
            </div>
            <div className="font-mono-tech text-2xl font-bold mt-1.5">{stats.completedCount}</div>
          </div>
        </div>

        {/* Appointment Vault List OR Empty State */}
        {appointments.length === 0 ? (
          <div
            className="swiss-card rounded-3xl p-8 sm:p-10 text-center max-w-2xl mx-auto"
          >
            <div
              className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border mb-4"
              style={{
                borderColor: 'var(--border-strong)',
                backgroundColor: 'var(--accent-soft)',
                color: 'var(--accent-strong)',
              }}
            >
              <VaultIcon className="h-5 w-5" />
            </div>
            <h3 className="font-serif-display text-2xl sm:text-3xl font-medium">
              {locale === 'vi'
                ? 'Hồ Sơ Patient Vault Chưa Có Lịch Hẹn'
                : 'Your Patient Vault Is Ready'}
            </h3>
            <p
              className="mt-2.5 text-sm leading-relaxed max-w-md mx-auto"
              style={{ color: 'var(--ink-secondary)' }}
            >
              {locale === 'vi'
                ? 'Hoàn tất đặt lịch phía trên để lưu tự động Thẻ Check-In QR, mã đặt cọc VietQR Techcombank và quản lý đổi/hủy lịch ngay tại đây.'
                : 'Complete a booking above to automatically store your Digital VIP Pass, track Techcombank VietQR deposits, and reschedule or release slots anytime.'}
            </p>
            <button
              type="button"
              onClick={onGoToBooking}
              className="mt-6 inline-flex items-center gap-2 rounded-full px-6 py-3 text-xs font-semibold btn-primary cursor-pointer"
            >
              <span>
                {locale === 'vi' ? 'Đặt Lịch Phòng Trị Liệu Ngay' : 'Create Your First Booking'}
              </span>
              <ArrowRightIcon className="h-4 w-4" />
            </button>
          </div>
        ) : filteredAppointments.length === 0 ? (
          <div className="swiss-card rounded-2xl p-8 text-center text-sm" style={{ color: 'var(--ink-muted)' }}>
            {locale === 'vi'
              ? 'Không có lịch hẹn nào thuộc trạng thái đang lọc.'
              : 'No appointments match this status filter.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {filteredAppointments.map((appt) => {
              const badge = getStatusBadgeStyle(appt.status);
              const branch = BRANCHES.find((b) => b.id === appt.branchId);
              const doctor = DOCTORS.find((d) => d.id === appt.doctorId);
              const treatments = TREATMENTS.filter((t) => appt.treatmentIds.includes(t.id));
              const installment = calculateInstallmentPlan(
                appt.pricing.finalVnd,
                appt.pricing.depositVnd,
                appt.installmentMonths
              );
              const isOpenInPass = activePassCode === appt.bookingCode;
              const isRescheduling = reschedulingCode === appt.bookingCode;
              const isClosed = appt.status === 'cancelled' || appt.status === 'completed';

              // Available slots for rescheduling (excluding THIS appointment's own current lock)
              const otherActiveSlots = isRescheduling
                ? deriveActiveBookedSlots(
                    appointments.filter((item) => item.bookingCode !== appt.bookingCode)
                  )
                : [];
              const rescheduleSlots = isRescheduling
                ? getAvailableTimeSlots(
                    appt.branchId,
                    appt.doctorId,
                    draftDateIso || appt.dateIso,
                    otherActiveSlots
                  )
                : [];

              return (
                <article
                  key={appt.bookingCode}
                  data-booking-code={appt.bookingCode}
                  className="swiss-card rounded-3xl p-5 sm:p-6 flex flex-col justify-between gap-4"
                  style={{
                    borderColor: isOpenInPass ? 'var(--accent)' : undefined,
                  }}
                >
                  <div className="space-y-4">
                    {/* Top Row: Code + Status Badge */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono-tech text-sm font-bold tracking-wider">
                          {appt.bookingCode}
                        </span>
                        {appt.rescheduleCount > 0 && (
                          <span
                            className="font-mono-tech text-[10px] px-2 py-0.5 rounded-full border"
                            style={{
                              borderColor: 'var(--border-strong)',
                              color: 'var(--ink-muted)',
                            }}
                          >
                            {locale === 'vi'
                              ? `Đổi lịch #${appt.rescheduleCount}`
                              : `Rescheduled #${appt.rescheduleCount}`}
                          </span>
                        )}
                      </div>

                      <span
                        className="inline-flex items-center gap-1.5 font-mono-tech text-[10.5px] uppercase tracking-[0.12em] px-2.5 py-1 rounded-full font-semibold"
                        style={{
                          backgroundColor: badge.bg,
                          color: badge.color,
                        }}
                      >
                        <ShieldCheckIcon className="h-3.5 w-3.5" />
                        <span>{locale === 'vi' ? badge.labelVi : badge.labelEn}</span>
                      </span>
                    </div>

                    {/* Patient & Schedule Info */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <div className="font-serif-display text-2xl font-semibold leading-tight">
                          {appt.patientName}
                        </div>
                        <div
                          className="font-mono-tech text-xs mt-0.5"
                          style={{ color: 'var(--ink-muted)' }}
                        >
                          {appt.patientPhone}
                        </div>
                      </div>
                      <div
                        className="rounded-xl border px-3 py-2 text-xs font-mono-tech"
                        style={{
                          backgroundColor: 'var(--bg-subtle)',
                          borderColor: 'var(--border)',
                        }}
                      >
                        <div
                          className="flex items-center gap-1.5 font-semibold"
                          style={{ color: 'var(--accent-strong)' }}
                        >
                          <CalendarIcon className="h-3.5 w-3.5" />
                          <span>
                            {appt.dateIso} · {appt.time}
                          </span>
                        </div>
                        <div
                          className="flex items-center gap-1.5 mt-1 text-[11px]"
                          style={{ color: 'var(--ink-muted)' }}
                        >
                          <MapPinIcon className="h-3 w-3 shrink-0" />
                          <span className="truncate">{branch?.name[locale]}</span>
                        </div>
                      </div>
                    </div>

                    {/* Protocol Chips & Specialist */}
                    <div
                      className="rounded-2xl border p-3.5 space-y-2.5 text-xs"
                      style={{
                        backgroundColor: 'var(--bg-subtle)',
                        borderColor: 'var(--border)',
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span style={{ color: 'var(--ink-muted)' }}>
                          {locale === 'vi' ? 'Bác sĩ phụ trách' : 'Senior Specialist'}
                        </span>
                        <span className="font-semibold text-right">{doctor?.name}</span>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {treatments.map((t) => {
                          const qty = appt.sessionMap?.[t.id] ?? 1;
                          return (
                            <span
                              key={t.id}
                              className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium"
                              style={{
                                backgroundColor: 'var(--surface)',
                                borderColor: 'var(--border-strong)',
                              }}
                            >
                              <span>{t.name[locale]}</span>
                              {qty > 1 && (
                                <span
                                  className="font-mono-tech text-[10px] font-bold"
                                  style={{ color: 'var(--accent-strong)' }}
                                >
                                  ×{qty}
                                </span>
                              )}
                            </span>
                          );
                        })}
                      </div>

                      <div
                        className="pt-2.5 border-t grid grid-cols-3 gap-2"
                        style={{ borderColor: 'var(--border)' }}
                      >
                        <div>
                          <div className="text-[10.5px]" style={{ color: 'var(--ink-muted)' }}>
                            {locale === 'vi' ? 'Tổng gói' : 'Net Total'}
                          </div>
                          <div className="font-mono-tech font-bold mt-0.5">
                            {formatCurrency(appt.pricing.finalVnd, currency)}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10.5px]" style={{ color: 'var(--ink-muted)' }}>
                            {locale === 'vi' ? 'Cọc VietQR 10%' : '10% Deposit'}
                          </div>
                          <div
                            className="font-mono-tech font-bold mt-0.5"
                            style={{ color: 'var(--sage)' }}
                          >
                            {formatCurrency(appt.pricing.depositVnd, currency)}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10.5px]" style={{ color: 'var(--ink-muted)' }}>
                            {locale === 'vi'
                              ? `Góp 0% (${installment.months}T)`
                              : `0% (${installment.months}M)`}
                          </div>
                          <div
                            className="font-mono-tech font-bold mt-0.5"
                            style={{ color: 'var(--accent-strong)' }}
                          >
                            {formatCurrency(installment.monthlyVnd, currency)}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Inline Reschedule Panel */}
                    {isRescheduling && (
                      <div
                        className="rounded-2xl border p-4 space-y-3"
                        style={{
                          backgroundColor: 'var(--surface-elevated)',
                          borderColor: 'var(--accent)',
                        }}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono-tech text-[10.5px] uppercase tracking-[0.14em] font-semibold">
                            {locale === 'vi'
                              ? 'CHỌN NGÀY & GIỜ MỚI (TỰ ĐỘNG NHẢ SLOT CŨ)'
                              : 'PICK NEW DATE & TIME (AUTO-RELEASES OLD SLOT)'}
                          </span>
                          <button
                            type="button"
                            onClick={() => setReschedulingCode(null)}
                            aria-label="Close reschedule panel"
                            className="p-1 rounded-full cursor-pointer"
                          >
                            <CloseIcon className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5">
                          {scheduleDays.map((d) => {
                            const selected = d.dateIso === draftDateIso;
                            return (
                              <button
                                key={d.dateIso}
                                type="button"
                                onClick={() => {
                                  setDraftDateIso(d.dateIso);
                                  setRescheduleError(null);
                                }}
                                className="rounded-lg border py-1.5 px-1 text-center font-mono-tech text-[10px] cursor-pointer"
                                style={{
                                  backgroundColor: selected ? 'var(--ink)' : 'var(--bg-subtle)',
                                  color: selected ? 'var(--bg)' : 'var(--ink)',
                                  borderColor: selected ? 'var(--ink)' : 'var(--border)',
                                }}
                              >
                                <div className="opacity-75">
                                  {locale === 'vi' ? d.weekdayVi : d.weekdayEn}
                                </div>
                                <div className="text-xs font-bold">{d.dayNumber}</div>
                              </button>
                            );
                          })}
                        </div>

                        <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5">
                          {rescheduleSlots.map((slot) => {
                            const disabled = slot.status !== 'available';
                            const picked = draftTime === slot.time && !disabled;
                            return (
                              <button
                                key={slot.time}
                                type="button"
                                disabled={disabled}
                                onClick={() => {
                                  setDraftTime(slot.time);
                                  setRescheduleError(null);
                                }}
                                className="rounded-lg border py-1.5 px-2 font-mono-tech text-[11px] font-semibold disabled:opacity-40 cursor-pointer"
                                style={{
                                  backgroundColor: picked ? 'var(--accent)' : 'var(--surface)',
                                  color: picked ? 'var(--accent-ink)' : 'var(--ink)',
                                  borderColor: picked ? 'var(--accent)' : 'var(--border)',
                                }}
                              >
                                {slot.time}
                              </button>
                            );
                          })}
                        </div>

                        {rescheduleError && (
                          <p className="text-xs font-medium" style={{ color: 'var(--danger)' }}>
                            {rescheduleError}
                          </p>
                        )}

                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setReschedulingCode(null)}
                            className="rounded-full px-3.5 py-1.5 text-[11px] font-semibold btn-secondary cursor-pointer"
                          >
                            {locale === 'vi' ? 'Đóng' : 'Cancel'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleConfirmReschedule(appt)}
                            className="rounded-full px-4 py-1.5 text-[11px] font-semibold btn-primary cursor-pointer"
                          >
                            {locale === 'vi' ? 'Lưu Lịch Mới' : 'Save New Slot'}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Card Footer Action Bar */}
                  <div
                    className="pt-3 border-t flex flex-wrap items-center gap-2"
                    style={{ borderColor: 'var(--border)' }}
                  >
                    <button
                      type="button"
                      onClick={() => onOpenVipPass(appt)}
                      className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[11px] font-semibold btn-primary cursor-pointer"
                    >
                      <QrCodeIcon className="h-3.5 w-3.5" />
                      <span>{locale === 'vi' ? 'Mở Thẻ VIP' : 'Open VIP Pass'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onPrintAppointment(appt)}
                      className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-[11px] font-semibold btn-secondary cursor-pointer"
                    >
                      <PrinterIcon className="h-3.5 w-3.5" />
                      <span>{locale === 'vi' ? 'In A4' : 'Print A4'}</span>
                    </button>

                    {appt.status === 'confirmed' && (
                      <button
                        type="button"
                        onClick={() => onUpdateStatus(appt.bookingCode, 'deposit_paid')}
                        className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-[11px] font-semibold btn-accent cursor-pointer"
                      >
                        <CheckIcon className="h-3.5 w-3.5" />
                        <span>
                          {locale === 'vi' ? 'Xác Nhận Cọc QR' : 'Mark Deposit Paid'}
                        </span>
                      </button>
                    )}

                    {appt.status === 'deposit_paid' && (
                      <button
                        type="button"
                        onClick={() => onUpdateStatus(appt.bookingCode, 'completed')}
                        className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-[11px] font-semibold btn-secondary cursor-pointer"
                      >
                        <CheckIcon className="h-3.5 w-3.5" />
                        <span>{locale === 'vi' ? 'Hoàn Tất' : 'Mark Completed'}</span>
                      </button>
                    )}

                    {!isClosed && (
                      <>
                        <button
                          type="button"
                          onClick={() => startReschedule(appt)}
                          className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-[11px] font-semibold btn-secondary cursor-pointer"
                        >
                          <RefreshClockIcon className="h-3.5 w-3.5" />
                          <span>{locale === 'vi' ? 'Đổi Lịch' : 'Reschedule'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onCancelAppointment(appt.bookingCode)}
                          className="inline-flex items-center gap-1 rounded-full border px-3 py-2 text-[11px] font-semibold cursor-pointer transition-colors"
                          style={{
                            borderColor: 'var(--danger)',
                            color: 'var(--danger)',
                            backgroundColor: 'var(--danger-soft)',
                          }}
                        >
                          <CloseIcon className="h-3 w-3" />
                          <span>{locale === 'vi' ? 'Hủy & Nhả Slot' : 'Cancel Slot'}</span>
                        </button>
                      </>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
