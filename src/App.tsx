import { Suspense, lazy, startTransition, useDeferredValue, useEffect, useMemo, useState } from 'react';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { HeroSection } from './components/HeroSection';
import { StudioShortcutLegend } from './components/StudioShortcutLegend';
import { DOCTORS, TREATMENTS } from './data/clinicalData';
import { resolveApiMode } from './engines/apiClient';
import {
  STUDIO_EVENTS,
  shouldIgnoreKeyboardEvent,
} from './engines/studioRuntime';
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
import { resolveInstallmentMonthsFromPaymentOption } from './engines/treatmentRoadmapEngine';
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
  Theme,
  Treatment,
  VaultAppointment,
} from './types/clinical';

// Single consolidated lazy chunk for ALL below-the-fold clinical modules & A4 print dossier
// (prevents 15+ simultaneous dynamic module GET bursts at T=0 while keeping entry JS <= 55 kB).
const ClinicalBelowFoldSuite = lazy(() => import('./components/ClinicalBelowFoldSuite'));
const ProjectDocsDrawer = lazy(() => import('./components/ProjectDocsDrawer'));

function SectionSkeleton({ id }: { id: string }) {
  return (
    <section
      id={id}
      aria-busy="true"
      className="py-16 lg:py-24 border-b swiss-hairline"
      style={{ backgroundColor: 'var(--bg)' }}
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div
          className="h-4 w-48 rounded-full animate-pulse"
          style={{ backgroundColor: 'var(--surface-muted)' }}
        />
        <div
          className="mt-4 h-10 max-w-xl rounded-2xl animate-pulse"
          style={{ backgroundColor: 'var(--surface-muted)' }}
        />
      </div>
    </section>
  );
}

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
  const [shortcutLegendOpen, setShortcutLegendOpen] = useState<boolean>(false);
  const [docsOpen, setDocsOpen] = useState<boolean>(false);
  const [docsMounted, setDocsMounted] = useState<boolean>(false);
  const [belowFoldReady, setBelowFoldReady] = useState<boolean>(false);

  const deferredSelectedTreatmentIds = useDeferredValue(selectedTreatmentIds);
  const deferredSessionMap = useDeferredValue(sessionMap);

  const handleOpenDocs = () => {
    setDocsMounted(true);
    setDocsOpen(true);
  };

  // Stagger the single below-the-fold chunk slightly after initial 3D hero stage mount
  useEffect(() => {
    const timer = window.setTimeout(() => {
      startTransition(() => setBelowFoldReady(true));
    }, 240);
    return () => window.clearTimeout(timer);
  }, []);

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

  // Wave 9+11 Studio Global Keyboard Shortcuts
  useEffect(() => {
    const sectionHotkeys: Record<string, string> = {
      '1': 'hero',
      '2': 'treatments',
      '3': 'roadmap',
      '4': 'uv-protection-lab',
      '5': 'booking',
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShortcutLegendOpen((open) => (open ? false : open));
        setDocsOpen((open) => (open ? false : open));
        return;
      }
      if (docsOpen) {
        return;
      }
      const target = e.target as HTMLElement | null;
      if (
        shouldIgnoreKeyboardEvent(
          target,
          e.key,
          e.ctrlKey || e.metaKey || e.altKey
        )
      ) {
        return;
      }
      if (e.key === '?') {
        e.preventDefault();
        setShortcutLegendOpen((open) => !open);
        return;
      }
      const mappedSection = sectionHotkeys[e.key];
      if (mappedSection) {
        e.preventDefault();
        setBelowFoldReady(true);
        const el = document.getElementById(mappedSection);
        el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
      const lower = e.key.toLowerCase();
      if (e.code === 'Space' || e.key === ' ') {
        e.preventDefault();
        window.dispatchEvent(new CustomEvent(STUDIO_EVENTS.toggleSim));
        return;
      }
      if (lower === 'r') {
        e.preventDefault();
        window.dispatchEvent(new CustomEvent(STUDIO_EVENTS.resetCamera));
        return;
      }
      if (lower === 'l') {
        e.preventDefault();
        setLocale((prev) => (prev === 'vi' ? 'en' : 'vi'));
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [docsOpen]);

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
    setBelowFoldReady(true);
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      window.setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 120);
    }
  };

  const handleSelectTreatmentForBooking = (treatment: Treatment) => {
    startTransition(() => {
      setSelectedTreatmentIds((prev) =>
        prev.includes(treatment.id) ? prev : [treatment.id]
      );
      setSelectedDoctorId(treatment.leadDoctorId);
      setActivePassCode(null);
    });
    scrollToSection('booking');
  };

  const handleToggleComboTreatment = (treatmentId: string) => {
    startTransition(() => {
      setActivePassCode(null);
      setSelectedTreatmentIds((prev) => {
        if (prev.includes(treatmentId)) {
          return prev.length > 1 ? prev.filter((id) => id !== treatmentId) : prev;
        }
        return [...prev, treatmentId];
      });
    });
  };

  const handleChangeSessions = (treatmentId: string, nextSessions: number) => {
    const safeSessions = Math.max(1, Math.min(3, Math.round(nextSessions)));
    startTransition(() => {
      setSessionMap((prev) => ({
        ...prev,
        [treatmentId]: safeSessions,
      }));
    });
  };

  const handleApplyPresetBundle = (
    treatmentIds: string[],
    sessions?: Record<string, number>
  ) => {
    startTransition(() => {
      setSelectedTreatmentIds(treatmentIds);
      setSessionMap(sessions ?? {});
      const primaryTreatment = TREATMENTS.find((t) => t.id === treatmentIds[0]);
      if (primaryTreatment) {
        setSelectedDoctorId(primaryTreatment.leadDoctorId);
      }
      setMemberComboOptIn(true);
      setActivePassCode(null);
    });
  };

  const handleApplyRecommendation = (
    rec: DiagnosticRecommendation,
    useCombo: boolean
  ) => {
    startTransition(() => {
      setSelectedTreatmentIds(
        useCombo
          ? [rec.primaryTreatment.id, rec.complementaryTreatment.id]
          : [rec.primaryTreatment.id]
      );
      setSessionMap({});
      setSelectedDoctorId(rec.recommendedDoctorId);
      setMemberComboOptIn(useCombo);
      setActivePassCode(null);
    });
    scrollToSection('booking');
  };

  const applyRoadmapProtocol = (
    plan: ClinicalRoadmapPlan,
    paymentOption: PaymentPlanOptionId,
    targetSection: 'booking' | 'bundle-estimator'
  ) => {
    startTransition(() => {
      setSelectedTreatmentIds(plan.recommendedTreatmentIds);
      setSessionMap(plan.recommendedSessionMap);
      setSelectedDoctorId(plan.leadDoctorId);
      setInstallmentMonths(resolveInstallmentMonthsFromPaymentOption(paymentOption));
      setMemberComboOptIn(paymentOption !== 'pay-per-session');
      setActivePassCode(null);
    });
    scrollToSection(targetSection);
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
    setBelowFoldReady(true);
    setPrintTargetCode(appointment ? appointment.bookingCode : null);
    setTimeout(() => {
      try {
        window.print();
      } catch {
        // ignore in headless test environments
      }
    }, 120);
  };

  const apiMode = useMemo(() => resolveApiMode(), []);

  return (
    <>
      <div className="min-h-screen flex flex-col no-print">
        <Header
          locale={locale}
          currency={currency}
          theme={theme}
          apiMode={apiMode}
          selectedCount={selectedTreatmentIds.length}
          vaultCount={activeVaultCount}
          onToggleLocale={() => setLocale((prev) => (prev === 'vi' ? 'en' : 'vi'))}
          onToggleCurrency={() =>
            setCurrency((prev) => (prev === 'VND' ? 'USD' : 'VND'))
          }
          onToggleTheme={() =>
            setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))
          }
          onToggleShortcuts={() => setShortcutLegendOpen((prev) => !prev)}
          onOpenDocs={handleOpenDocs}
          onNavigate={scrollToSection}
        />

        <main className="flex-1">
          <HeroSection
            locale={locale}
            currency={currency}
            theme={theme}
            onToggleTheme={() =>
              setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))
            }
            onBookNow={() => scrollToSection('booking')}
            onStartDiagnostic={() => scrollToSection('roadmap')}
            onPrintPlan={() => triggerA4Print(null)}
            onLockSuiteSlot={(treatmentId, doctorId) => {
              setSelectedTreatmentIds((prev) =>
                prev.includes(treatmentId) ? prev : [treatmentId, ...prev]
              );
              setSelectedDoctorId(doctorId);
              setActivePassCode(null);
              scrollToSection('booking');
            }}
          />

          {belowFoldReady && (
            <Suspense fallback={<SectionSkeleton id="treatments" />}>
              <ClinicalBelowFoldSuite
                locale={locale}
                currency={currency}
                selectedTreatmentIds={deferredSelectedTreatmentIds}
                sessionMap={deferredSessionMap}
                selectedDoctorId={selectedDoctorId}
                memberComboOptIn={memberComboOptIn}
                installmentMonths={installmentMonths}
                bookedRecords={bookedRecords}
                vaultAppointments={vaultAppointments}
                activePassCode={activePassCode}
                activePassAppointment={activePassAppointment}
                printAppointment={printAppointment}
                onSelectForBooking={handleSelectTreatmentForBooking}
                onToggleComboTreatment={handleToggleComboTreatment}
                onChangeSessions={handleChangeSessions}
                onApplyPresetBundle={handleApplyPresetBundle}
                onChangeInstallmentMonths={setInstallmentMonths}
                onApplyRecommendation={handleApplyRecommendation}
                onApplyRoadmap={applyRoadmapProtocol}
                onChangeDoctor={setSelectedDoctorId}
                onToggleMemberCombo={setMemberComboOptIn}
                onBookingConfirmed={handleBookingConfirmed}
                onUpdateStatus={handleUpdateStatus}
                onReschedule={handleReschedule}
                onCancelAppointment={handleCancelAppointment}
                onOpenVipPass={handleOpenVipPassFromVault}
                onPrintPlan={triggerA4Print}
                onNavigate={scrollToSection}
                onResetBooking={() => setActivePassCode(null)}
              />
            </Suspense>
          )}
        </main>

        <Footer locale={locale} />
      </div>

      <StudioShortcutLegend
        open={shortcutLegendOpen}
        locale={locale}
        onClose={() => setShortcutLegendOpen(false)}
      />

      {(docsMounted || docsOpen) && (
        <Suspense fallback={null}>
          <ProjectDocsDrawer
            open={docsOpen}
            locale={locale}
            onClose={() => setDocsOpen(false)}
          />
        </Suspense>
      )}
    </>
  );
}

export default App;
