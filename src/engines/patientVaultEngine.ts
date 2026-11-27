import type {
  AppointmentStatus,
  BookedSlotRecord,
  ConfirmedAppointment,
  InstallmentMonths,
  VaultAppointment,
} from '../types/clinical';
import { generateQrMatrix, isSlotAvailable } from './bookingEngine';
import { buildVietQrDeposit } from './vietQrEngine';

export const PATIENT_VAULT_STORAGE_KEY = 'lumina_patient_vault_v2';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const VALID_STATUSES: readonly AppointmentStatus[] = [
  'confirmed',
  'deposit_paid',
  'completed',
  'cancelled',
];

const VALID_INSTALLMENTS: readonly InstallmentMonths[] = [3, 6, 12];

function getDefaultStorage(): StorageLike | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function toVaultAppointment(
  appointment: ConfirmedAppointment,
  options?: {
    installmentMonths?: InstallmentMonths;
    sessionMap?: Record<string, number>;
    status?: AppointmentStatus;
  }
): VaultAppointment {
  const memo = `${appointment.bookingCode} DEPOSIT`;
  const qr = buildVietQrDeposit({
    amountVnd: appointment.pricing.depositVnd,
    memo,
  });

  return {
    ...appointment,
    status: options?.status ?? 'confirmed',
    updatedAtIso: appointment.createdAtIso,
    installmentMonths: options?.installmentMonths ?? 6,
    sessionMap: options?.sessionMap,
    rescheduleCount: 0,
    vietQrMemo: qr.memo,
    vietQrUrl: qr.imageUrl,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function sanitizeLoadedAppointment(raw: unknown): VaultAppointment | null {
  if (!isRecord(raw)) return null;

  const bookingCode = typeof raw.bookingCode === 'string' ? raw.bookingCode.trim() : '';
  const branchId = typeof raw.branchId === 'string' ? raw.branchId : '';
  const doctorId = typeof raw.doctorId === 'string' ? raw.doctorId : '';
  const dateIso = typeof raw.dateIso === 'string' ? raw.dateIso : '';
  const time = typeof raw.time === 'string' ? raw.time : '';
  const patientName = typeof raw.patientName === 'string' ? raw.patientName : '';
  const patientPhone = typeof raw.patientPhone === 'string' ? raw.patientPhone : '';

  if (
    !bookingCode ||
    !branchId ||
    !doctorId ||
    !dateIso ||
    !time ||
    !patientName ||
    !patientPhone ||
    !Array.isArray(raw.treatmentIds) ||
    !isRecord(raw.pricing)
  ) {
    return null;
  }

  const treatmentIds = raw.treatmentIds.filter(
    (id): id is string => typeof id === 'string' && id.length > 0
  );
  if (treatmentIds.length === 0) return null;

  const status: AppointmentStatus =
    typeof raw.status === 'string' && VALID_STATUSES.includes(raw.status as AppointmentStatus)
      ? (raw.status as AppointmentStatus)
      : 'confirmed';

  const installmentMonths: InstallmentMonths =
    typeof raw.installmentMonths === 'number' &&
    VALID_INSTALLMENTS.includes(raw.installmentMonths as InstallmentMonths)
      ? (raw.installmentMonths as InstallmentMonths)
      : 6;

  const subtotalVnd = Number(raw.pricing.subtotalVnd) || 0;
  const discountRate = Number(raw.pricing.discountRate) || 0;
  const discountVnd = Number(raw.pricing.discountVnd) || 0;
  const finalVnd = Number(raw.pricing.finalVnd) || 0;
  const depositVnd = Number(raw.pricing.depositVnd) || Math.round(finalVnd * 0.1);
  const itemCount = Number(raw.pricing.itemCount) || treatmentIds.length;
  const memberComboApplied = Boolean(raw.pricing.memberComboApplied);

  const createdAtIso =
    typeof raw.createdAtIso === 'string' ? raw.createdAtIso : new Date().toISOString();
  const updatedAtIso =
    typeof raw.updatedAtIso === 'string' ? raw.updatedAtIso : createdAtIso;

  const memo =
    typeof raw.vietQrMemo === 'string' && raw.vietQrMemo.trim()
      ? raw.vietQrMemo
      : `${bookingCode} DEPOSIT`;
  const qr = buildVietQrDeposit({ amountVnd: depositVnd, memo });

  const sessionMap: Record<string, number> | undefined = isRecord(raw.sessionMap)
    ? Object.fromEntries(
        Object.entries(raw.sessionMap)
          .filter(([, v]) => typeof v === 'number' && Number.isFinite(v))
          .map(([k, v]) => [k, Math.max(1, Math.min(6, Math.round(v as number)))])
      )
    : undefined;

  return {
    branchId,
    doctorId,
    dateIso,
    time,
    treatmentIds,
    memberComboApplied,
    patientName,
    patientPhone,
    patientEmail: typeof raw.patientEmail === 'string' ? raw.patientEmail : undefined,
    notes: typeof raw.notes === 'string' ? raw.notes : undefined,
    bookingCode,
    createdAtIso,
    updatedAtIso,
    depositPaidAtIso: typeof raw.depositPaidAtIso === 'string' ? raw.depositPaidAtIso : undefined,
    pricing: {
      subtotalVnd,
      discountRate,
      discountVnd,
      finalVnd,
      depositVnd,
      memberComboApplied,
      itemCount,
    },
    qrMatrix: generateQrMatrix(bookingCode),
    status,
    installmentMonths,
    sessionMap,
    rescheduleCount: typeof raw.rescheduleCount === 'number' ? Math.max(0, raw.rescheduleCount) : 0,
    vietQrMemo: qr.memo,
    vietQrUrl: qr.imageUrl,
  };
}

export function loadVaultAppointments(
  storage: StorageLike | null = getDefaultStorage()
): VaultAppointment[] {
  if (!storage) return [];
  try {
    const serialized = storage.getItem(PATIENT_VAULT_STORAGE_KEY);
    if (!serialized) return [];
    const parsed: unknown = JSON.parse(serialized);
    if (!Array.isArray(parsed)) return [];
    const valid: VaultAppointment[] = [];
    for (const item of parsed) {
      const clean = sanitizeLoadedAppointment(item);
      if (clean) valid.push(clean);
    }
    return valid;
  } catch {
    return [];
  }
}

export function saveVaultAppointments(
  appointments: VaultAppointment[],
  storage: StorageLike | null = getDefaultStorage()
): boolean {
  if (!storage) return false;
  try {
    // Strip large redundant qrMatrix when persisting (deterministically rebuilt on load)
    const compact = appointments.map(({ qrMatrix: _omit, ...rest }) => rest);
    storage.setItem(PATIENT_VAULT_STORAGE_KEY, JSON.stringify(compact));
    return true;
  } catch {
    return false;
  }
}

/**
 * Only active appointments ('confirmed' | 'deposit_paid') lock clinic time slots.
 * Cancelled or completed appointments immediately release their slots!
 */
export function deriveActiveBookedSlots(
  appointments: VaultAppointment[]
): BookedSlotRecord[] {
  return appointments
    .filter((appt) => appt.status === 'confirmed' || appt.status === 'deposit_paid')
    .map((appt) => ({
      branchId: appt.branchId,
      doctorId: appt.doctorId,
      dateIso: appt.dateIso,
      time: appt.time,
      bookingCode: appt.bookingCode,
    }));
}

export function upsertVaultAppointment(
  list: VaultAppointment[],
  appointment: VaultAppointment
): VaultAppointment[] {
  const withoutExisting = list.filter((item) => item.bookingCode !== appointment.bookingCode);
  return [appointment, ...withoutExisting];
}

export function updateAppointmentStatus(
  list: VaultAppointment[],
  bookingCode: string,
  nextStatus: AppointmentStatus,
  nowIso: string = new Date().toISOString()
): VaultAppointment[] {
  return list.map((item) => {
    if (item.bookingCode !== bookingCode) return item;
    return {
      ...item,
      status: nextStatus,
      updatedAtIso: nowIso,
      depositPaidAtIso:
        nextStatus === 'deposit_paid'
          ? item.depositPaidAtIso ?? nowIso
          : item.depositPaidAtIso,
    };
  });
}

export function cancelVaultAppointment(
  list: VaultAppointment[],
  bookingCode: string,
  nowIso: string = new Date().toISOString()
): VaultAppointment[] {
  return updateAppointmentStatus(list, bookingCode, 'cancelled', nowIso);
}

export function rescheduleVaultAppointment(
  list: VaultAppointment[],
  bookingCode: string,
  nextSchedule: {
    branchId: string;
    doctorId: string;
    dateIso: string;
    time: string;
  },
  nowIso: string = new Date().toISOString()
): { ok: true; appointments: VaultAppointment[]; updated: VaultAppointment } | { ok: false; error: string } {
  const target = list.find((item) => item.bookingCode === bookingCode);
  if (!target) {
    return { ok: false, error: 'not_found' };
  }
  if (target.status === 'cancelled' || target.status === 'completed') {
    return { ok: false, error: 'cannot_reschedule_closed' };
  }

  // Check slot availability against all OTHER active bookings (releasing target's previous slot)
  const otherSlots = deriveActiveBookedSlots(
    list.filter((item) => item.bookingCode !== bookingCode)
  );

  if (
    !isSlotAvailable(
      nextSchedule.branchId,
      nextSchedule.doctorId,
      nextSchedule.dateIso,
      nextSchedule.time,
      otherSlots
    )
  ) {
    return { ok: false, error: 'slot_conflict' };
  }

  const updated: VaultAppointment = {
    ...target,
    branchId: nextSchedule.branchId,
    doctorId: nextSchedule.doctorId,
    dateIso: nextSchedule.dateIso,
    time: nextSchedule.time,
    rescheduleCount: target.rescheduleCount + 1,
    updatedAtIso: nowIso,
  };

  const appointments = list.map((item) =>
    item.bookingCode === bookingCode ? updated : item
  );

  return { ok: true, appointments, updated };
}

export interface VaultSummaryStats {
  totalCount: number;
  activeCount: number;
  depositPaidCount: number;
  completedCount: number;
  cancelledCount: number;
  totalDepositsPaidVnd: number;
}

export function computeVaultStats(appointments: VaultAppointment[]): VaultSummaryStats {
  let activeCount = 0;
  let depositPaidCount = 0;
  let completedCount = 0;
  let cancelledCount = 0;
  let totalDepositsPaidVnd = 0;

  for (const appt of appointments) {
    if (appt.status === 'confirmed') {
      activeCount++;
    } else if (appt.status === 'deposit_paid') {
      activeCount++;
      depositPaidCount++;
      totalDepositsPaidVnd += appt.pricing.depositVnd;
    } else if (appt.status === 'completed') {
      completedCount++;
      totalDepositsPaidVnd += appt.pricing.depositVnd;
    } else if (appt.status === 'cancelled') {
      cancelledCount++;
    }
  }

  return {
    totalCount: appointments.length,
    activeCount,
    depositPaidCount,
    completedCount,
    cancelledCount,
    totalDepositsPaidVnd,
  };
}
