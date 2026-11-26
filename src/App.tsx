import { useEffect, useState } from 'react';
import { BeforeAfterComparator } from './components/BeforeAfterComparator';
import { BookingSection } from './components/BookingSection';
import { DiagnosticQuiz } from './components/DiagnosticQuiz';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { HeroSection } from './components/HeroSection';
import { TechnologyAndReviews } from './components/TechnologyAndReviews';
import { TreatmentCatalog } from './components/TreatmentCatalog';
import { DOCTORS, TREATMENTS } from './data/clinicalData';
import type {
  BookedSlotRecord,
  ConfirmedAppointment,
  Currency,
  DiagnosticRecommendation,
  Locale,
  Theme,
  Treatment,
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
  ]);
  const [selectedDoctorId, setSelectedDoctorId] = useState<string>(DOCTORS[0].id);
  const [memberComboOptIn, setMemberComboOptIn] = useState<boolean>(true);
  const [bookedRecords, setBookedRecords] = useState<BookedSlotRecord[]>([]);
  const [confirmedAppointment, setConfirmedAppointment] =
    useState<ConfirmedAppointment | null>(null);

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
    setConfirmedAppointment(null);
    scrollToSection('booking');
  };

  const handleToggleComboTreatment = (treatmentId: string) => {
    setConfirmedAppointment(null);
    setSelectedTreatmentIds((prev) => {
      if (prev.includes(treatmentId)) {
        return prev.length > 1 ? prev.filter((id) => id !== treatmentId) : prev;
      }
      return [...prev, treatmentId];
    });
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
    setSelectedDoctorId(rec.recommendedDoctorId);
    setMemberComboOptIn(useCombo);
    setConfirmedAppointment(null);
    scrollToSection('booking');
  };

  const handleBookingConfirmed = (
    appointment: ConfirmedAppointment,
    record: BookedSlotRecord
  ) => {
    setBookedRecords((prev) => [...prev, record]);
    setConfirmedAppointment(appointment);
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Header
        locale={locale}
        currency={currency}
        theme={theme}
        selectedCount={selectedTreatmentIds.length}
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
          onProceedToBooking={() => scrollToSection('booking')}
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

        <BookingSection
          locale={locale}
          currency={currency}
          selectedTreatmentIds={selectedTreatmentIds}
          selectedDoctorId={selectedDoctorId}
          memberComboOptIn={memberComboOptIn}
          bookedRecords={bookedRecords}
          confirmedAppointment={confirmedAppointment}
          onChangeDoctor={setSelectedDoctorId}
          onToggleTreatment={handleToggleComboTreatment}
          onToggleMemberCombo={setMemberComboOptIn}
          onBookingConfirmed={handleBookingConfirmed}
          onResetBooking={() => setConfirmedAppointment(null)}
        />

        <TechnologyAndReviews locale={locale} />
      </main>

      <Footer locale={locale} />
    </div>
  );
}

export default App;
