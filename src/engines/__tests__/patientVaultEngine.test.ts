import { describe, expect, it } from 'vitest';
import { createAppointmentBooking, isSlotAvailable } from '../bookingEngine';
import {
  PATIENT_VAULT_STORAGE_KEY,
  cancelVaultAppointment,
  computeVaultStats,
  deriveActiveBookedSlots,
  loadVaultAppointments,
  rescheduleVaultAppointment,
  saveVaultAppointments,
  toVaultAppointment,
  updateAppointmentStatus,
  upsertVaultAppointment,
} from '../patientVaultEngine';
import type { StorageLike } from '../patientVaultEngine';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, val) => {
      map.set(key, val);
    },
  };
}

function makeSampleVaultEntry(overrides?: {
  dateIso?: string;
  time?: string;
  patientPhone?: string;
}) {
  const created = createAppointmentBooking(
    {
      branchId: 'q1-thaodien',
      doctorId: 'dr-elena-vu',
      dateIso: overrides?.dateIso ?? '2026-12-03',
      time: overrides?.time ?? '09:00',
      treatmentIds: ['veneer-emax', 'picosure-pro'],
      memberComboApplied: true,
      patientName: 'Nguyễn Minh Thư',
      patientPhone: overrides?.patientPhone ?? '0931467024',
    },
    []
  );
  if (!created.ok) {
    throw new Error(`Expected booking success, got ${created.error}`);
  }
  return toVaultAppointment(created.appointment, { installmentMonths: 6 });
}

describe('patientVaultEngine', () => {
  it('persists and restores appointments from localStorage with regenerated QR matrices', () => {
    const storage = createMemoryStorage();
    const entry = makeSampleVaultEntry();

    expect(saveVaultAppointments([entry], storage)).toBe(true);
    const raw = storage.getItem(PATIENT_VAULT_STORAGE_KEY);
    expect(raw).toBeTruthy();
    expect(raw).not.toContain('qrMatrix'); // compact storage omits derived matrix

    const restored = loadVaultAppointments(storage);
    expect(restored).toHaveLength(1);
    expect(restored[0].bookingCode).toBe(entry.bookingCode);
    expect(restored[0].status).toBe('confirmed');
    expect(restored[0].qrMatrix).toHaveLength(21);
    expect(restored[0].vietQrUrl).toContain('970407-19077742964012');
  });

  it('recovers safely from corrupted storage JSON or malformed entries', () => {
    const storage = createMemoryStorage();
    storage.setItem(PATIENT_VAULT_STORAGE_KEY, '{broken-json');
    expect(loadVaultAppointments(storage)).toEqual([]);

    storage.setItem(PATIENT_VAULT_STORAGE_KEY, JSON.stringify([{ bad: true }, null, 42]));
    expect(loadVaultAppointments(storage)).toEqual([]);
  });

  it('transitions status from Confirmed -> Deposit Paid -> Completed and releases slot upon completion', () => {
    const entry = makeSampleVaultEntry();
    let list = upsertVaultAppointment([], entry);

    expect(deriveActiveBookedSlots(list)).toHaveLength(1);
    expect(isSlotAvailable(entry.branchId, entry.doctorId, entry.dateIso, entry.time, deriveActiveBookedSlots(list))).toBe(false);

    list = updateAppointmentStatus(list, entry.bookingCode, 'deposit_paid', '2026-11-27T09:00:00Z');
    expect(list[0].status).toBe('deposit_paid');
    expect(list[0].depositPaidAtIso).toBe('2026-11-27T09:00:00Z');
    expect(deriveActiveBookedSlots(list)).toHaveLength(1);

    list = updateAppointmentStatus(list, entry.bookingCode, 'completed', '2026-12-03T11:00:00Z');
    expect(list[0].status).toBe('completed');
    expect(deriveActiveBookedSlots(list)).toHaveLength(0);
  });

  it('cancels an appointment and immediately releases its reserved time slot', () => {
    const entry = makeSampleVaultEntry({ time: '15:30' });
    const activeList = [entry];

    expect(
      isSlotAvailable(
        entry.branchId,
        entry.doctorId,
        entry.dateIso,
        '15:30',
        deriveActiveBookedSlots(activeList)
      )
    ).toBe(false);

    const cancelledList = cancelVaultAppointment(activeList, entry.bookingCode);
    expect(cancelledList[0].status).toBe('cancelled');

    const slotsAfterCancel = deriveActiveBookedSlots(cancelledList);
    expect(slotsAfterCancel).toHaveLength(0);
    expect(
      isSlotAvailable(entry.branchId, entry.doctorId, entry.dateIso, '15:30', slotsAfterCancel)
    ).toBe(true);
  });

  it('reschedules an appointment, releasing the previous slot and locking the new slot', () => {
    const entry = makeSampleVaultEntry({ dateIso: '2026-12-04', time: '09:00' });
    const list = [entry];

    const res = rescheduleVaultAppointment(list, entry.bookingCode, {
      branchId: entry.branchId,
      doctorId: entry.doctorId,
      dateIso: '2026-12-04',
      time: '15:30',
    });

    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.updated.time).toBe('15:30');
    expect(res.updated.rescheduleCount).toBe(1);

    const activeSlots = deriveActiveBookedSlots(res.appointments);
    // Old slot 09:00 is now free again; new slot 15:30 is locked!
    expect(isSlotAvailable(entry.branchId, entry.doctorId, '2026-12-04', '09:00', activeSlots)).toBe(true);
    expect(isSlotAvailable(entry.branchId, entry.doctorId, '2026-12-04', '15:30', activeSlots)).toBe(false);
  });

  it('rejects rescheduling into a slot already locked by another active patient booking', () => {
    const apptA = makeSampleVaultEntry({
      dateIso: '2026-12-05',
      time: '09:00',
      patientPhone: '0931467024',
    });
    const apptB = makeSampleVaultEntry({
      dateIso: '2026-12-05',
      time: '15:30',
      patientPhone: '0908111222',
    });

    const res = rescheduleVaultAppointment([apptA, apptB], apptA.bookingCode, {
      branchId: apptB.branchId,
      doctorId: apptB.doctorId,
      dateIso: apptB.dateIso,
      time: apptB.time,
    });

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error).toBe('slot_conflict');
    }
  });

  it('blocks rescheduling closed appointments and aggregates vault KPI statistics cleanly', () => {
    const confirmed = makeSampleVaultEntry({ time: '09:00', patientPhone: '0931111111' });
    const paid = updateAppointmentStatus(
      [makeSampleVaultEntry({ time: '15:30', patientPhone: '0932222222' })],
      makeSampleVaultEntry({ time: '15:30', patientPhone: '0932222222' }).bookingCode,
      'deposit_paid'
    )[0];
    const cancelled = cancelVaultAppointment(
      [makeSampleVaultEntry({ dateIso: '2026-12-06', time: '09:00', patientPhone: '0933333333' })],
      makeSampleVaultEntry({ dateIso: '2026-12-06', time: '09:00', patientPhone: '0933333333' }).bookingCode
    )[0];

    const blocked = rescheduleVaultAppointment([cancelled], cancelled.bookingCode, {
      branchId: cancelled.branchId,
      doctorId: cancelled.doctorId,
      dateIso: '2026-12-06',
      time: '15:30',
    });
    expect(blocked.ok).toBe(false);

    const stats = computeVaultStats([confirmed, paid, cancelled]);
    expect(stats.totalCount).toBe(3);
    expect(stats.activeCount).toBe(2);
    expect(stats.depositPaidCount).toBe(1);
    expect(stats.cancelledCount).toBe(1);
    expect(stats.totalDepositsPaidVnd).toBe(paid.pricing.depositVnd);
  });
});
