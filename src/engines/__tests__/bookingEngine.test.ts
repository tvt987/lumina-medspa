import { describe, expect, it } from 'vitest';
import {
  CLINIC_TIME_SLOTS,
  buildIcsCalendarInvite,
  buildVipPassJson,
  buildVipPassText,
  createAppointmentBooking,
  generateBookingCode,
  generateNextSevenDays,
  generateQrMatrix,
  getAvailableTimeSlots,
  isSlotAvailable,
  validatePatientContact,
} from '../bookingEngine';

describe('bookingEngine', () => {
  it('generates exactly 7 consecutive calendar days starting from baseDate', () => {
    const days = generateNextSevenDays(new Date(2026, 10, 26)); // 2026-11-26
    expect(days).toHaveLength(7);
    expect(days[0].dateIso).toBe('2026-11-26');
    expect(days[6].dateIso).toBe('2026-12-02');
  });

  it('returns deterministic time slots with guaranteed open anchor slots when unbooked', () => {
    const slotsA = getAvailableTimeSlots('q1-thaodien', 'dr-elena-vu', '2026-11-28', []);
    const slotsB = getAvailableTimeSlots('q1-thaodien', 'dr-elena-vu', '2026-11-28', []);

    expect(slotsA).toEqual(slotsB);
    expect(slotsA).toHaveLength(CLINIC_TIME_SLOTS.length);
    expect(slotsA[0].status).toBe('available');
    expect(slotsA[4].status).toBe('available');
  });

  it('prevents double-booking conflicts once a time slot is reserved', () => {
    const branchId = 'q1-thaodien';
    const doctorId = 'dr-elena-vu';
    const dateIso = '2026-11-29';
    const time = '09:00';

    expect(isSlotAvailable(branchId, doctorId, dateIso, time, [])).toBe(true);

    const firstBooking = createAppointmentBooking(
      {
        branchId,
        doctorId,
        dateIso,
        time,
        treatmentIds: ['veneer-emax'],
        memberComboApplied: false,
        patientName: 'Nguyễn Thanh Hà',
        patientPhone: '0931467024',
      },
      []
    );

    expect(firstBooking.ok).toBe(true);
    if (!firstBooking.ok) return;

    const existing = [firstBooking.record];
    expect(isSlotAvailable(branchId, doctorId, dateIso, time, existing)).toBe(false);

    const conflictAttempt = createAppointmentBooking(
      {
        branchId,
        doctorId,
        dateIso,
        time,
        treatmentIds: ['veneer-emax'],
        memberComboApplied: false,
        patientName: 'Trần Minh Quân',
        patientPhone: '0908123456',
      },
      existing
    );

    expect(conflictAttempt.ok).toBe(false);
    if (!conflictAttempt.ok) {
      expect(conflictAttempt.error).toBe('slot_conflict');
    }
  });

  it('generates deterministic LUM-2026-XXXX booking codes', () => {
    const code1 = generateBookingCode('q1|dr-elena-vu|2026-11-29|09:00|0931467024');
    const code2 = generateBookingCode('q1|dr-elena-vu|2026-11-29|09:00|0931467024');
    const code3 = generateBookingCode('q3|dr-marc-nguyen|2026-11-30|15:30|0908111222');

    expect(code1).toMatch(/^LUM-2026-[A-Z2-9]{4}$/);
    expect(code1).toBe(code2);
    expect(code1).not.toBe(code3);
  });

  it('validates patient name and phone formatting cleanly', () => {
    expect(validatePatientContact('A', '0931467024')).toEqual({
      valid: false,
      errorKey: 'name_required',
    });
    expect(validatePatientContact('Lê Gia Hân', '12345')).toEqual({
      valid: false,
      errorKey: 'phone_invalid',
    });
    expect(validatePatientContact('Lê Gia Hân', '+84 931-467-024')).toEqual({
      valid: true,
    });
  });

  it('rejects booking request when no treatments are selected', () => {
    const res = createAppointmentBooking(
      {
        branchId: 'q1-thaodien',
        doctorId: 'dr-elena-vu',
        dateIso: '2026-11-29',
        time: '09:00',
        treatmentIds: [],
        memberComboApplied: false,
        patientName: 'Phạm Hoàng Nam',
        patientPhone: '0912345678',
      },
      []
    );
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error).toBe('treatment_required');
    }
  });

  it('builds a deterministic 21x21 QR matrix with valid corner finder patterns', () => {
    const matrix = generateQrMatrix('LUM-2026-ABCD');
    expect(matrix).toHaveLength(21);
    expect(matrix[0]).toHaveLength(21);
    // Top-left finder corners & center
    expect(matrix[0][0]).toBe(true);
    expect(matrix[0][6]).toBe(true);
    expect(matrix[3][3]).toBe(true);
    expect(matrix[1][1]).toBe(false);
    // Top-right & bottom-left finder centers
    expect(matrix[3][17]).toBe(true);
    expect(matrix[17][3]).toBe(true);
  });

  it('exports a standards-compliant RFC-5545 .ics calendar invite', () => {
    const created = createAppointmentBooking(
      {
        branchId: 'q1-thaodien',
        doctorId: 'dr-claire-tran',
        dateIso: '2026-12-01',
        time: '15:30',
        treatmentIds: ['picosure-pro', 'hydrafacial-md'],
        memberComboApplied: true,
        patientName: 'Võ Lan Phương',
        patientPhone: '0931467024',
      },
      []
    );
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    const ics = buildIcsCalendarInvite(created.appointment, 'vi');
    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('END:VCALENDAR');
    expect(ics).toContain('BEGIN:VEVENT');
    expect(ics).toContain(`UID:${created.appointment.bookingCode}@lumina-medspa.ch`);
    expect(ics).toContain('DTSTART;TZID=Asia/Ho_Chi_Minh:20261201T153000');
    expect(ics).toContain('DTEND;TZID=Asia/Ho_Chi_Minh:20261201T171500');
    expect(ics).toContain('STATUS:CONFIRMED');
  });

  it('formats VIP Pass text and structured JSON pass cleanly', () => {
    const created = createAppointmentBooking(
      {
        branchId: 'hn-hoankiem',
        doctorId: 'dr-julian-le',
        dateIso: '2026-12-02',
        time: '09:00',
        treatmentIds: ['ultherapy-prime', 'thermage-flx'],
        memberComboApplied: true,
        patientName: 'Đỗ Khánh Linh',
        patientPhone: '0988777666',
      },
      []
    );
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    const txt = buildVipPassText(created.appointment, 'en', 'USD');
    expect(txt).toContain(created.appointment.bookingCode);
    expect(txt).toContain('Đỗ Khánh Linh');
    expect(txt).toContain('-15%');
    expect(txt).toContain('$');

    const parsed = JSON.parse(buildVipPassJson(created.appointment));
    expect(parsed.bookingCode).toBe(created.appointment.bookingCode);
    expect(parsed.status).toBe('CONFIRMED');
    expect(parsed.protocol).toHaveLength(2);
    expect(parsed.pricing.memberComboApplied).toBe(true);
  });
});
