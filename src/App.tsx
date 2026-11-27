import { useEffect, useMemo, useState } from 'react';
import { BeforeAfterComparator } from './components/BeforeAfterComparator';
import { BookingSection } from './components/BookingSection';
import { DiagnosticQuiz } from './components/DiagnosticQuiz';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { HeroSection } from './components/HeroSection';
import { PatientVaultSection } from './components/PatientVaultSection';
import { PrintableClinicalPlan } from './components/PrintableClinicalPlan';
import { TechnologyAndReviews } from './components/TechnologyAndReviews';
import { TreatmentBundleEstimator } from './components/TreatmentBundleEstimator';
import { TreatmentCatalog } from './components/TreatmentCatalog';
import { DOCTORS, TREATMENTS } from './data/clinicalData';
import {
  cancelVaultAppointment,
  deriveActiveBookedSlots,
  loadVaultAppointments,
  rescheduleVaultAppointment,
  saveVaultAppointments,
  toVaultAppointment,
  updateAppointmentStatus,
  upsertVaultAppointment,
} from './engines/patientVaultEngine';
import type {
  AppointmentStatus,
  BookedSlotRecord,
  ConfirmedAppointment,
  Currency,
  DiagnosticRecommendation,
  InstallmentMonths,
  Locale,
  Theme,
  Treatment,
  VaultAppointment,
} from './types/clinical';

function readStored<T extends string>(key: string, allowed: readonly T[], fallback: T): T {
  try {
    const val = window.localStorage.getItem(key) as T | null;
    if (val && allowed.includes(val)) {
      return val;
    }
  } catch {
    // ignore storage restriction
  }
  return fallback;
}

export function App() {
  const [locale, setLocale] = useState<Locale>(() =>
    readStored('lumina_locale', ['vi', 'en'] as const, 'vi')
  );
  const [currency, setCurrency] = useState<Currency>(() =>
    readStored('lumina_currency', ['VND', 'USD'] as const, 'VND')
  );
  const [theme, setTheme] = useState<Theme>(() =>
    readStored('lumina_theme', ['light', 'dark'] as const, 'light')
  );

  const [selectedTreatmentIds, setSelectedTreatmentIds] = useState<string[]>([
    TREATMENTS[0].id,
    TREATMENTS[3].id,
  ]);
  const [sessionMap, setSessionMap] = useState<Record<string, number>>({});
  const [installmentMonths, setInstallmentMonths] = useState<InstallmentMonths>(6);
  const [selectedDoctorId, setSelectedDoctorId] = useState<string>(DOCTORS[0].id);
  const [memberComboOptIn, setMemberComboOptIn] = useState<boolean>(true);

  const [vaultAppointments, setVaultAppointments] = useState<VaultAppointment[]>(() =>
    loadVaultAppointments()
  );
  const [activePassCode, setActivePassCode] = useState<string | null>(null);
  const [printTargetCode, setPrintTargetCode] = useState<string | null>(null);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      window.localStorage.setItem('lumina_theme', theme);
    } catch {
      // ignore
    }
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = locale;
    try {
      window.localStorage.setItem('lumina_locale', locale);
    } catch {
      // ignore
    }
  }, [locale]);

  useEffect(() => {
    try {
      window.localStorage.setItem('lumina_currency', currency);
    } catch {
      // ignore
    }
  }, [currency]);

  useEffect(() => {
    saveVaultAppointments(vaultAppointments);
  }, [vaultAppointments]);

  const bookedRecords = useMemo(
    () => deriveActiveBookedSlots(vaultAppointments),
    [vaultAppointments]
  );

  const activePassAppointment = useMemo(
    () =>
      activePassCode
        ? vaultAppointments.find((item) => item.bookingCode === activePassCode) ?? null
        : null,
    [vaultAppointments, activePassCode]
  );

  const printAppointment = useMemo(
    () =>
      printTargetCode
        ? vaultAppointments.find((item) => item.bookingCode === printTargetCode) ?? null
        : activePassAppointment,
    [vaultAppointments, printTargetCode, activePassAppointment]
  );

  const activeVaultCount = useMemo(
    () =>
      vaultAppointments.filter(
        (appt) => appt.status === 'confirmed' || appt.status === 'deposit_paid'
      ).length,
    [vaultAppointments]
  );

  const scrollToSection = (sectionId: string) => {
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleSelectTreatmentForBooking = (treatment: Treatment) => {
    setSelectedTreatmentIds((prev) =>
      prev.includes(treatment.id) ? prev : [treatment.id]
    );
    setSelectedDoctorId(treatment.leadDoctorId);
    setActivePassCode(null);
    scrollToSection('booking');
  };

  const handleToggleComboTreatment = (treatmentId: string) => {
    setActivePassCode(null);
    setSelectedTreatmentIds((prev) => {
      if (prev.includes(treatmentId)) {
        return prev.length > 1 ? prev.filter((id) => id !== treatmentId) : prev;
      }
      return [...prev, treatmentId];
    });
  };

  const handleChangeSessions = (treatmentId: string, nextSessions: number) => {
    const safeSessions = Math.max(1, Math.min(3, Math.round(nextSessions)));
    setSessionMap((prev) => ({
      ...prev,
      [treatmentId]: safeSessions,
    }));
  };

  const handleApplyPresetBundle = (
    treatmentIds: string[],
    sessions?: Record<string, number>
  ) => {
    setSelectedTreatmentIds(treatmentIds);
    setSessionMap(sessions ?? {});
    const primaryTreatment = TREATMENTS.find((t) => t.id === treatmentIds[0]);
    if (primaryTreatment) {
      setSelectedDoctorId(primaryTreatment.leadDoctorId);
    }
    setMemberComboOptIn(true);
    setActivePassCode(null);
  };

  const handleApplyRecommendation = (
    rec: DiagnosticRecommendation,
    useCombo: boolean
  ) => {
    setSelectedTreatmentIds(
      useCombo
        ? [rec.primaryTreatment.id, rec.complementaryTreatment.id]
        : [rec.primaryTreatment.id]
    );
    setSessionMap({});
    setSelectedDoctorId(rec.recommendedDoctorId);
    setMemberComboOptIn(useCombo);
    setActivePassCode(null);
    scrollToSection('booking');
  };

  const handleBookingConfirmed = (
    appointment: ConfirmedAppointment,
    _record: BookedSlotRecord
  ) => {
    const activeSessionMap = Object.fromEntries(
      appointment.treatmentIds.map((id) => [id, sessionMap[id] ?? 1])
    );
    const vaultEntry = toVaultAppointment(appointment, {
      installmentMonths,
      sessionMap: activeSessionMap,
      status: 'confirmed',
    });
    setVaultAppointments((prev) => upsertVaultAppointment(prev, vaultEntry));
    setActivePassCode(vaultEntry.bookingCode);
  };

  const handleUpdateStatus = (bookingCode: string, nextStatus: AppointmentStatus) => {
    setVaultAppointments((prev) => updateAppointmentStatus(prev, bookingCode, nextStatus));
  };

  const handleReschedule = (
    bookingCode: string,
    nextSchedule: {
      branchId: string;
      doctorId: string;
      dateIso: string;
      time: string;
    }
  ): { ok: boolean; error?: string } => {
    const result = rescheduleVaultAppointment(
      vaultAppointments,
      bookingCode,
      nextSchedule
    );
    if (!result.ok) {
      return { ok: false, error: result.error };
    }
    setVaultAppointments(result.appointments);
    return { ok: true };
  };

  const handleCancelAppointment = (bookingCode: string) => {
    setVaultAppointments((prev) => cancelVaultAppointment(prev, bookingCode));
  };

  const handleOpenVipPassFromVault = (appointment: VaultAppointment) => {
    setActivePassCode(appointment.bookingCode);
    setTimeout(() => {
      scrollToSection('vip-appointment-pass');
    }, 60);
  };

  const triggerA4Print = (appointment: VaultAppointment | null) => {
    setPrintTargetCode(appointment ? appointment.bookingCode : null);
    setTimeout(() => {
      try {
        window.print();
      } catch {
        // ignore in headless test environments
      }
    }, 80);
  };

  return (
    <>
      <div className="min-h-screen flex flex-col no-print">
        <Header
          locale={locale}
          currency={currency}
          theme={theme}
          selectedCount={selectedTreatmentIds.length}
          vaultCount={activeVaultCount}
          onToggleLocale={() => setLocale((prev) => (prev === 'vi' ? 'en' : 'vi'))}
          onToggleCurrency={() =>
            setCurrency((prev) => (prev === 'VND' ? 'USD' : 'VND'))
          }
          onToggleTheme={() =>
            setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))
          }
          onNavigate={scrollToSection}
        />

        <main className="flex-1">
          <HeroSection
            locale={locale}
            onBookNow={() => scrollToSection('booking')}
            onStartDiagnostic={() => scrollToSection('diagnostic')}
          />

          <TreatmentCatalog
            locale={locale}
            currency={currency}
            selectedTreatmentIds={selectedTreatmentIds}
            onSelectForBooking={handleSelectTreatmentForBooking}
            onToggleComboTreatment={handleToggleComboTreatment}
            onProceedToBooking={() => scrollToSection('bundle-estimator')}
          />

          <BeforeAfterComparator
            locale={locale}
            onBookCaseTreatment={handleSelectTreatmentForBooking}
          />

          <DiagnosticQuiz
            locale={locale}
            currency={currency}
            onApplyRecommendation={handleApplyRecommendation}
          />

          <TreatmentBundleEstimator
            locale={locale}
            currency={currency}
            selectedTreatmentIds={selectedTreatmentIds}
            sessionMap={sessionMap}
            installmentMonths={installmentMonths}
            onToggleTreatment={handleToggleComboTreatment}
            onChangeSessions={handleChangeSessions}
            onApplyPresetBundle={handleApplyPresetBundle}
            onChangeInstallmentMonths={setInstallmentMonths}
            onProceedToBooking={() => scrollToSection('booking')}
            onPrintTreatmentPlan={() => triggerA4Print(null)}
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
            onChangeDoctor={setSelectedDoctorId}
            onToggleTreatment={handleToggleComboTreatment}
            onToggleMemberCombo={setMemberComboOptIn}
            onChangeInstallmentMonths={setInstallmentMonths}
            onBookingConfirmed={handleBookingConfirmed}
            onMarkDepositPaid={(code) => handleUpdateStatus(code, 'deposit_paid')}
            onPrintAppointment={(appt) => triggerA4Print(appt)}
            onOpenVault={() => scrollToSection('vault')}
            onResetBooking={() => setActivePassCode(null)}
          />

          <PatientVaultSection
            locale={locale}
            currency={currency}
            appointments={vaultAppointments}
            activePassCode={activePassCode}
            onOpenVipPass={handleOpenVipPassFromVault}
            onUpdateStatus={handleUpdateStatus}
            onReschedule={handleReschedule}
            onCancelAppointment={handleCancelAppointment}
            onPrintAppointment={(appt) => triggerA4Print(appt)}
            onGoToBooking={() => scrollToSection('booking')}
          />

          <TechnologyAndReviews locale={locale} />
        </main>

        <Footer locale={locale} />
      </div>

      {/* Formal Printable A4 Clinical Treatment Plan & VIP Pass (@media print) */}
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

export default App;
