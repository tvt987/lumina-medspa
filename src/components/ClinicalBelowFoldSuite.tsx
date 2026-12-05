import { BeforeAfterComparator } from './BeforeAfterComparator';
import { BookingSection } from './BookingSection';
import { DiagnosticQuiz } from './DiagnosticQuiz';
import { PatientVaultSection } from './PatientVaultSection';
import { PrintableClinicalPlan } from './PrintableClinicalPlan';
import { TechnologyAndReviews } from './TechnologyAndReviews';
import { TreatmentBundleEstimator } from './TreatmentBundleEstimator';
import { TreatmentCatalog } from './TreatmentCatalog';
import TreatmentRoadmapStudio from './TreatmentRoadmapStudio';
import UvProtectionLab from './UvProtectionLab';
import type {
  AppointmentStatus,
  BookedSlotRecord,
  ClinicalRoadmapPlan,
  ConfirmedAppointment,
  Currency,
  DiagnosticRecommendation,
  InstallmentMonths,
  Locale,
  PaymentPlanOptionId,
  Treatment,
  VaultAppointment,
} from '../types/clinical';

export interface ClinicalBelowFoldSuiteProps {
  locale: Locale;
  currency: Currency;
  selectedTreatmentIds: string[];
  sessionMap: Record<string, number>;
  selectedDoctorId: string;
  memberComboOptIn: boolean;
  installmentMonths: InstallmentMonths;
  bookedRecords: BookedSlotRecord[];
  vaultAppointments: VaultAppointment[];
  activePassCode: string | null;
  activePassAppointment: VaultAppointment | null;
  printAppointment: VaultAppointment | null;
  onSelectForBooking: (treatment: Treatment) => void;
  onToggleComboTreatment: (treatmentId: string) => void;
  onChangeSessions: (treatmentId: string, nextSessions: number) => void;
  onApplyPresetBundle: (treatmentIds: string[], sessions?: Record<string, number>) => void;
  onChangeInstallmentMonths: (months: InstallmentMonths) => void;
  onApplyRecommendation: (rec: DiagnosticRecommendation, useCombo: boolean) => void;
  onApplyRoadmap: (
    plan: ClinicalRoadmapPlan,
    paymentOption: PaymentPlanOptionId,
    targetSection: 'booking' | 'bundle-estimator',
  ) => void;
  onChangeDoctor: (doctorId: string) => void;
  onToggleMemberCombo: (optIn: boolean) => void;
  onBookingConfirmed: (appointment: ConfirmedAppointment, record: BookedSlotRecord) => void;
  onUpdateStatus: (bookingCode: string, nextStatus: AppointmentStatus) => void;
  onReschedule: (
    bookingCode: string,
    nextSchedule: {
      branchId: string;
      doctorId: string;
      dateIso: string;
      time: string;
    },
  ) => { ok: boolean; error?: string };
  onCancelAppointment: (bookingCode: string) => void;
  onOpenVipPass: (appointment: VaultAppointment) => void;
  onPrintPlan: (appointment: VaultAppointment | null) => void;
  onNavigate: (sectionId: string) => void;
  onResetBooking: () => void;
}

export function ClinicalBelowFoldSuite({
  locale,
  currency,
  selectedTreatmentIds,
  sessionMap,
  selectedDoctorId,
  memberComboOptIn,
  installmentMonths,
  bookedRecords,
  vaultAppointments,
  activePassCode,
  activePassAppointment,
  printAppointment,
  onSelectForBooking,
  onToggleComboTreatment,
  onChangeSessions,
  onApplyPresetBundle,
  onChangeInstallmentMonths,
  onApplyRecommendation,
  onApplyRoadmap,
  onChangeDoctor,
  onToggleMemberCombo,
  onBookingConfirmed,
  onUpdateStatus,
  onReschedule,
  onCancelAppointment,
  onOpenVipPass,
  onPrintPlan,
  onNavigate,
  onResetBooking,
}: ClinicalBelowFoldSuiteProps) {
  return (
    <>
      <TreatmentCatalog
        locale={locale}
        currency={currency}
        selectedTreatmentIds={selectedTreatmentIds}
        onSelectForBooking={onSelectForBooking}
        onToggleComboTreatment={onToggleComboTreatment}
        onProceedToBooking={() => onNavigate('bundle-estimator')}
      />

      <TreatmentRoadmapStudio
        locale={locale}
        currency={currency}
        onApplyToBooking={(plan, paymentOption) =>
          onApplyRoadmap(plan, paymentOption, 'booking')
        }
        onApplyToQuote={(plan, paymentOption) =>
          onApplyRoadmap(plan, paymentOption, 'bundle-estimator')
        }
      />

      <UvProtectionLab locale={locale} currency={currency} />

      <BeforeAfterComparator
        locale={locale}
        onBookCaseTreatment={onSelectForBooking}
      />

      <DiagnosticQuiz
        locale={locale}
        currency={currency}
        onApplyRecommendation={onApplyRecommendation}
      />

      <TreatmentBundleEstimator
        locale={locale}
        currency={currency}
        selectedTreatmentIds={selectedTreatmentIds}
        sessionMap={sessionMap}
        installmentMonths={installmentMonths}
        onToggleTreatment={onToggleComboTreatment}
        onChangeSessions={onChangeSessions}
        onApplyPresetBundle={onApplyPresetBundle}
        onChangeInstallmentMonths={onChangeInstallmentMonths}
        onProceedToBooking={() => onNavigate('booking')}
        onPrintTreatmentPlan={() => onPrintPlan(null)}
      />

      <BookingSection
        locale={locale}
        currency={currency}
        selectedTreatmentIds={selectedTreatmentIds}
        sessionMap={sessionMap}
        selectedDoctorId={selectedDoctorId}
        memberComboOptIn={memberComboOptIn}
        installmentMonths={installmentMonths}
        bookedRecords={bookedRecords}
        confirmedAppointment={activePassAppointment}
        onChangeDoctor={onChangeDoctor}
        onToggleTreatment={onToggleComboTreatment}
        onToggleMemberCombo={onToggleMemberCombo}
        onChangeInstallmentMonths={onChangeInstallmentMonths}
        onBookingConfirmed={onBookingConfirmed}
        onMarkDepositPaid={(code) => onUpdateStatus(code, 'deposit_paid')}
        onPrintAppointment={(appt) => onPrintPlan(appt)}
        onOpenVault={() => onNavigate('vault')}
        onResetBooking={onResetBooking}
      />

      <PatientVaultSection
        locale={locale}
        currency={currency}
        appointments={vaultAppointments}
        activePassCode={activePassCode}
        onOpenVipPass={onOpenVipPass}
        onUpdateStatus={onUpdateStatus}
        onReschedule={onReschedule}
        onCancelAppointment={onCancelAppointment}
        onPrintAppointment={(appt) => onPrintPlan(appt)}
        onGoToBooking={() => onNavigate('booking')}
      />

      <TechnologyAndReviews locale={locale} />

      <PrintableClinicalPlan
        locale={locale}
        currency={currency}
        appointment={printAppointment}
        draftTreatmentIds={selectedTreatmentIds}
        draftSessionMap={sessionMap}
        draftDoctorId={selectedDoctorId}
        draftInstallmentMonths={installmentMonths}
      />
    </>
  );
}

export default ClinicalBelowFoldSuite;
