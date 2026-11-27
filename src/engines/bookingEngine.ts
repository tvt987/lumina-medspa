import { BRANCHES, DOCTORS, TREATMENTS } from '../data/clinicalData';
import type {
  AppointmentRequest,
  BookedSlotRecord,
  ConfirmedAppointment,
  Currency,
  Locale,
  PackagePricingResult,
  ScheduleDay,
  TimeSlot,
} from '../types/clinical';
import { calculatePackagePricing, formatCurrency } from './pricingEngine';

export const CLINIC_TIME_SLOTS = [
  '09:00',
  '10:30',
  '12:00',
  '14:00',
  '15:30',
  '17:00',
  '18:30',
] as const;

const WEEKDAYS_VI = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
const WEEKDAYS_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function formatIsoDate(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function generateNextSevenDays(baseDate: Date = new Date()): ScheduleDay[] {
  const days: ScheduleDay[] = [];
  const start = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate());
  for (let i = 0; i < 7; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    const wd = d.getDay();
    days.push({
      dateIso: formatIsoDate(d),
      weekdayVi: WEEKDAYS_VI[wd],
      weekdayEn: WEEKDAYS_EN[wd],
      dayNumber: pad2(d.getDate()),
      monthShortVi: `Th${d.getMonth() + 1}`,
      monthShortEn: MONTHS_EN[d.getMonth()],
    });
  }
  return days;
}

export function deterministicHash(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/**
 * Deterministic clinic schedule availability engine.
 * Combines realistic pre-existing clinic occupancy with live user-booked slots
 * so slot conflicts are always strictly prevented.
 */
export function getAvailableTimeSlots(
  branchId: string,
  doctorId: string,
  dateIso: string,
  bookedRecords: BookedSlotRecord[] = []
): TimeSlot[] {
  return CLINIC_TIME_SLOTS.map((time, index) => {
    const userReserved = bookedRecords.some(
      (record) =>
        record.branchId === branchId &&
        record.doctorId === doctorId &&
        record.dateIso === dateIso &&
        record.time === time
    );

    if (userReserved) {
      return { time, status: 'reserved' };
    }

    const seed = deterministicHash(`${branchId}|${doctorId}|${dateIso}|${time}`);
    // Keep roughly ~25% realistic pre-occupied slots, never locking all slots (slot 0 & 4 stay open unless user-booked)
    const isClinicOccupied = index !== 0 && index !== 4 && seed % 4 === 0;
    return {
      time,
      status: isClinicOccupied ? 'occupied' : 'available',
    };
  });
}

export function isSlotAvailable(
  branchId: string,
  doctorId: string,
  dateIso: string,
  time: string,
  bookedRecords: BookedSlotRecord[] = []
): boolean {
  const slots = getAvailableTimeSlots(branchId, doctorId, dateIso, bookedRecords);
  const match = slots.find((s) => s.time === time);
  return match?.status === 'available';
}

export function generateBookingCode(seedInput: string): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let value = deterministicHash(seedInput);
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += alphabet[value % alphabet.length];
    value = Math.floor(value / alphabet.length) + deterministicHash(`${seedInput}-${i}`);
  }
  return `LUM-2026-${suffix}`;
}

/**
 * Generates a crisp deterministic 21x21 QR-style check-in matrix with authentic 7x7 finder patterns
 * in three corners and payload bits derived from the booking code.
 */
export function generateQrMatrix(code: string, size = 21): boolean[][] {
  const grid: boolean[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => false)
  );

  const placeFinder = (rowOffset: number, colOffset: number) => {
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 7; c++) {
        const isBorder = r === 0 || r === 6 || c === 0 || c === 6;
        const isCenter = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        grid[rowOffset + r][colOffset + c] = isBorder || isCenter;
      }
    }
  };

  placeFinder(0, 0);
  placeFinder(0, size - 7);
  placeFinder(size - 7, 0);

  const isReservedZone = (r: number, c: number) => {
    const inTopLeft = r < 8 && c < 8;
    const inTopRight = r < 8 && c >= size - 8;
    const inBottomLeft = r >= size - 8 && c < 8;
    return inTopLeft || inTopRight || inBottomLeft;
  };

  // Timing patterns along row 6 and col 6
  for (let i = 8; i < size - 8; i++) {
    grid[6][i] = i % 2 === 0;
    grid[i][6] = i % 2 === 0;
  }

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (isReservedZone(r, c) || r === 6 || c === 6) continue;
      const bitSeed = deterministicHash(`${code}:${r}:${c}`);
      grid[r][c] = (bitSeed & 1) === 1;
    }
  }

  return grid;
}

export function validatePatientContact(name: string, phone: string): {
  valid: boolean;
  errorKey?: 'name_required' | 'phone_invalid';
} {
  if (name.trim().length < 2) {
    return { valid: false, errorKey: 'name_required' };
  }
  const normalizedPhone = phone.replace(/[\s\-().+]/g, '');
  if (!/^\d{9,13}$/.test(normalizedPhone)) {
    return { valid: false, errorKey: 'phone_invalid' };
  }
  return { valid: true };
}

export function createAppointmentBooking(
  request: AppointmentRequest,
  bookedRecords: BookedSlotRecord[],
  pricingOverride?: PackagePricingResult
): { ok: true; appointment: ConfirmedAppointment; record: BookedSlotRecord } | { ok: false; error: string } {
  const contactCheck = validatePatientContact(request.patientName, request.patientPhone);
  if (!contactCheck.valid) {
    return { ok: false, error: contactCheck.errorKey ?? 'invalid_contact' };
  }

  if (request.treatmentIds.length === 0) {
    return { ok: false, error: 'treatment_required' };
  }

  if (
    !isSlotAvailable(
      request.branchId,
      request.doctorId,
      request.dateIso,
      request.time,
      bookedRecords
    )
  ) {
    return { ok: false, error: 'slot_conflict' };
  }

  const selectedTreatments = TREATMENTS.filter((t) => request.treatmentIds.includes(t.id));
  if (selectedTreatments.length === 0) {
    return { ok: false, error: 'treatment_required' };
  }

  const pricing =
    pricingOverride ?? calculatePackagePricing(selectedTreatments, request.memberComboApplied);
  const seed = `${request.branchId}|${request.doctorId}|${request.dateIso}|${request.time}|${request.patientPhone.trim()}`;
  const bookingCode = generateBookingCode(seed);

  const appointment: ConfirmedAppointment = {
    ...request,
    patientName: request.patientName.trim(),
    patientPhone: request.patientPhone.trim(),
    patientEmail: request.patientEmail?.trim() || undefined,
    notes: request.notes?.trim() || undefined,
    bookingCode,
    createdAtIso: new Date().toISOString(),
    pricing,
    qrMatrix: generateQrMatrix(bookingCode),
  };

  const record: BookedSlotRecord = {
    branchId: request.branchId,
    doctorId: request.doctorId,
    dateIso: request.dateIso,
    time: request.time,
    bookingCode,
  };

  return { ok: true, appointment, record };
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\r/g, '')
    .replace(/\\/g, '\\\\')
    .replace(/\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

export function buildIcsCalendarInvite(
  appointment: ConfirmedAppointment,
  locale: Locale = 'vi'
): string {
  const branch = BRANCHES.find((b) => b.id === appointment.branchId);
  const doctor = DOCTORS.find((d) => d.id === appointment.doctorId);
  const selectedTreatments = TREATMENTS.filter((t) =>
    appointment.treatmentIds.includes(t.id)
  );

  const [year, month, day] = appointment.dateIso.split('-').map(Number);
  const [hour, minute] = appointment.time.split(':').map(Number);
  const totalMinutes = selectedTreatments.reduce(
    (sum, item) => sum + item.durationMinutes,
    0
  );
  const durationMins = Math.max(60, Math.min(totalMinutes || 60, 180));

  const startDate = new Date(year, month - 1, day, hour, minute, 0);
  const endDate = new Date(startDate.getTime() + durationMins * 60_000);

  const formatLocalIcs = (d: Date) =>
    `${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}T${pad2(
      d.getHours()
    )}${pad2(d.getMinutes())}00`;

  const treatmentNames = selectedTreatments.map((t) => t.name[locale]).join(' + ');
  const summary =
    locale === 'vi'
      ? `LUMINA VIP · ${treatmentNames} (${appointment.bookingCode})`
      : `LUMINA VIP · ${treatmentNames} (${appointment.bookingCode})`;

  const descriptionLines = [
    `Booking Code: ${appointment.bookingCode}`,
    `Patient: ${appointment.patientName} (${appointment.patientPhone})`,
    `Specialist: ${doctor?.name ?? appointment.doctorId}`,
    `Protocol: ${treatmentNames}`,
    `Complimentary Perk: 3D iTero Element 5D Scan (0 VND)`,
    `VIP Hotline / Zalo: 0931 467 024`,
  ];

  const location = branch ? `${branch.name[locale]} — ${branch.address[locale]}` : 'LUMINA MedSpa';
  const dtStamp = formatLocalIcs(new Date());

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//LUMINA Dental & Aesthetic MedSpa//Swiss Concierge//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${appointment.bookingCode}@lumina-medspa.ch`,
    `DTSTAMP:${dtStamp}`,
    `DTSTART;TZID=Asia/Ho_Chi_Minh:${formatLocalIcs(startDate)}`,
    `DTEND;TZID=Asia/Ho_Chi_Minh:${formatLocalIcs(endDate)}`,
    `SUMMARY:${escapeIcsText(summary)}`,
    `LOCATION:${escapeIcsText(location)}`,
    `DESCRIPTION:${escapeIcsText(descriptionLines.join('\n'))}`,
    'STATUS:CONFIRMED',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n');
}

export function buildVipPassText(
  appointment: ConfirmedAppointment,
  locale: Locale,
  currency: Currency
): string {
  const branch = BRANCHES.find((b) => b.id === appointment.branchId);
  const doctor = DOCTORS.find((d) => d.id === appointment.doctorId);
  const selectedTreatments = TREATMENTS.filter((t) =>
    appointment.treatmentIds.includes(t.id)
  );

  const lines = [
    '============================================================',
    '        LUMINA — SWISS DENTAL & AESTHETIC MEDSPA            ',
    '                 DIGITAL VIP APPOINTMENT PASS               ',
    '============================================================',
    `BOOKING CODE   : ${appointment.bookingCode}`,
    `PATIENT        : ${appointment.patientName}`,
    `PHONE          : ${appointment.patientPhone}`,
    `BRANCH         : ${branch?.name[locale] ?? appointment.branchId}`,
    `ADDRESS        : ${branch?.address[locale] ?? ''}`,
    `SPECIALIST     : ${doctor?.name ?? appointment.doctorId}`,
    `DATE & TIME    : ${appointment.dateIso} · ${appointment.time} (ICT)`,
    '------------------------------------------------------------',
    'CLINICAL PROTOCOL:',
    ...selectedTreatments.map(
      (t) => `  - [${t.code}] ${t.name[locale]} (${formatCurrency(t.priceVnd, currency)})`
    ),
    '------------------------------------------------------------',
    `SUBTOTAL       : ${formatCurrency(appointment.pricing.subtotalVnd, currency)}`,
    `PACKAGE SAVINGS: ${
      appointment.pricing.memberComboApplied
        ? `-${formatCurrency(appointment.pricing.discountVnd, currency)} (-${Math.round(
            appointment.pricing.discountRate * 100
          )}%)`
        : formatCurrency(0, currency)
    }`,
    `TOTAL ESTIMATE : ${formatCurrency(appointment.pricing.finalVnd, currency)}`,
    `VIETQR DEPOSIT : ${formatCurrency(appointment.pricing.depositVnd, currency)} (Techcombank 19077742964012 - TRUONG VAN TINH)`,
    'VIP PERK       : 3D iTero Element 5D Scan (0 VND / Complimentary)',
    'CONCIERGE      : Hotline & Zalo 0931 467 024',
    '============================================================',
  ];

  return lines.join('\n');
}

export function buildVipPassJson(appointment: ConfirmedAppointment): string {
  const branch = BRANCHES.find((b) => b.id === appointment.branchId);
  const doctor = DOCTORS.find((d) => d.id === appointment.doctorId);
  const selectedTreatments = TREATMENTS.filter((t) =>
    appointment.treatmentIds.includes(t.id)
  );

  return JSON.stringify(
    {
      clinic: 'LUMINA Swiss Dental & Aesthetic MedSpa',
      bookingCode: appointment.bookingCode,
      createdAt: appointment.createdAtIso,
      status: 'CONFIRMED',
      patient: {
        name: appointment.patientName,
        phone: appointment.patientPhone,
        email: appointment.patientEmail ?? null,
        notes: appointment.notes ?? null,
      },
      schedule: {
        date: appointment.dateIso,
        time: appointment.time,
        timezone: 'Asia/Ho_Chi_Minh',
        branch: branch?.name.en ?? appointment.branchId,
        address: branch?.address.en ?? '',
        specialist: doctor?.name ?? appointment.doctorId,
      },
      protocol: selectedTreatments.map((t) => ({
        id: t.id,
        code: t.code,
        name: t.name.en,
        priceVnd: t.priceVnd,
      })),
      pricing: appointment.pricing,
      vipConcierge: '0931 467 024',
    },
    null,
    2
  );
}
