export type Locale = 'vi' | 'en';
export type Currency = 'VND' | 'USD';
export type Theme = 'light' | 'dark';

export interface LocalizedText {
  vi: string;
  en: string;
}

export type TreatmentCategory = 'dental' | 'dermatology' | 'rejuvenation';

export interface Treatment {
  id: string;
  code: string;
  category: TreatmentCategory;
  name: LocalizedText;
  subtitle: LocalizedText;
  description: LocalizedText;
  priceVnd: number;
  durationMinutes: number;
  sessions: LocalizedText;
  downtime: LocalizedText;
  downtimeLevel: 'none' | 'minimal' | 'mild';
  leadDoctorId: string;
  image: string;
  imageObjectPosition?: string;
  highlights: LocalizedText[];
  featured?: boolean;
}

export interface Branch {
  id: string;
  code: string;
  name: LocalizedText;
  city: LocalizedText;
  address: LocalizedText;
  hours: string;
  hotline: string;
  suiteCount: number;
}

export interface Doctor {
  id: string;
  monogram: string;
  name: string;
  title: LocalizedText;
  specialty: TreatmentCategory;
  specialtyLabel: LocalizedText;
  credentials: LocalizedText;
  experienceYears: number;
  casesCompleted: number;
  branchIds: string[];
  languages: string[];
}

export interface BeforeAfterCase {
  id: string;
  code: string;
  treatmentId: string;
  title: LocalizedText;
  categoryLabel: LocalizedText;
  image: string;
  imageObjectPosition: string;
  beforeFilter: string;
  afterFilter: string;
  beforeOverlayGradient: string;
  sessions: LocalizedText;
  improvementMetric: LocalizedText;
  improvementLabel: LocalizedText;
  recovery: LocalizedText;
  clinicalNote: LocalizedText;
}

export type DiagnosticGoal = 'smile-aesthetics' | 'alignment' | 'radiance' | 'anti-aging';
export type DiagnosticTimeline = 'express-7d' | 'gradual-90d' | 'sensitive-care';
export type DiagnosticBudget = 'essential' | 'executive' | 'bespoke';

export interface DiagnosticInput {
  goal: DiagnosticGoal;
  timeline: DiagnosticTimeline;
  budget: DiagnosticBudget;
}

export interface DiagnosticRecommendation {
  protocolCode: string;
  protocolName: LocalizedText;
  matchScore: number;
  primaryTreatment: Treatment;
  complementaryTreatment: Treatment;
  recommendedDoctorId: string;
  estimatedSessions: LocalizedText;
  downtimeSummary: LocalizedText;
  clinicalRationale: LocalizedText;
  pricing: PackagePricingResult;
}

export interface PackagePricingResult {
  subtotalVnd: number;
  discountRate: number;
  discountVnd: number;
  finalVnd: number;
  depositVnd: number;
  memberComboApplied: boolean;
  itemCount: number;
}

export interface ScheduleDay {
  dateIso: string; // YYYY-MM-DD
  weekdayVi: string;
  weekdayEn: string;
  dayNumber: string;
  monthShortVi: string;
  monthShortEn: string;
}

export type SlotStatus = 'available' | 'occupied' | 'reserved';

export interface TimeSlot {
  time: string; // HH:mm
  status: SlotStatus;
}

export interface BookedSlotRecord {
  branchId: string;
  doctorId: string;
  dateIso: string;
  time: string;
  bookingCode: string;
}

export interface AppointmentRequest {
  branchId: string;
  doctorId: string;
  dateIso: string;
  time: string;
  treatmentIds: string[];
  memberComboApplied: boolean;
  patientName: string;
  patientPhone: string;
  patientEmail?: string;
  notes?: string;
}

export interface ConfirmedAppointment extends AppointmentRequest {
  bookingCode: string;
  createdAtIso: string;
  pricing: PackagePricingResult;
  qrMatrix: boolean[][];
}

export interface PatientReview {
  id: string;
  caseCode: string;
  patientName: string;
  patientMeta: LocalizedText;
  treatmentName: LocalizedText;
  rating: string;
  verifiedDate: string;
  quote: LocalizedText;
}
