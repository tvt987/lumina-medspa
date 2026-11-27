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

export type AppointmentStatus = 'confirmed' | 'deposit_paid' | 'completed' | 'cancelled';

export type InstallmentMonths = 3 | 6 | 12;

export type BundleDiscountTier = 'single' | 'duo-10' | 'vip-15';

export interface BundleLineItem {
  treatment: Treatment;
  sessions: number;
}

export interface VipBundlePricingResult {
  lineItems: {
    treatment: Treatment;
    sessions: number;
    lineSubtotalVnd: number;
  }[];
  distinctTreatmentCount: number;
  totalSessions: number;
  totalDurationMinutes: number;
  subtotalVnd: number;
  discountTier: BundleDiscountTier;
  discountRate: number;
  discountVnd: number;
  finalVnd: number;
  depositVnd: number;
  remainingBalanceVnd: number;
}

export interface InstallmentPlanResult {
  months: InstallmentMonths;
  apr: number;
  finalVnd: number;
  depositVnd: number;
  financedVnd: number;
  monthlyVnd: number;
  finalMonthVnd: number;
  fullPackageMonthlyVnd: number;
}

export interface VietQrDepositDetails {
  bankBin: string;
  bankCode: string;
  bankShortName: string;
  accountNumber: string;
  accountName: string;
  amountVnd: number;
  memo: string;
  imageUrl: string;
  emvPayload: string;
}

export interface VaultAppointment extends ConfirmedAppointment {
  status: AppointmentStatus;
  updatedAtIso: string;
  depositPaidAtIso?: string;
  installmentMonths: InstallmentMonths;
  sessionMap?: Record<string, number>;
  rescheduleCount: number;
  vietQrMemo: string;
  vietQrUrl: string;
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

export type SkinConcern =
  | 'melasma-pigmentation'
  | 'acne-scars'
  | 'collagen-hifu'
  | 'glass-skin-barrier';

export type FitzpatrickType = 'I' | 'II' | 'III' | 'IV' | 'V' | 'VI';

export type IntensityTolerance = 'gentle' | 'clinical' | 'intensive';

export type DeviceClass =
  | 'picosecond-755'
  | 'dual-wave-rf'
  | 'micro-ultrasound-smas'
  | 'monopolar-rf'
  | 'vortex-hydro-led'
  | 'clinical-peel';

export type RoadmapWarningSeverity = 'info' | 'caution' | 'critical';

export type PaymentPlanOptionId =
  | 'full-bundle-12'
  | 'installment-3'
  | 'installment-6'
  | 'installment-12'
  | 'pay-per-session';

export interface RoadmapInput {
  concern: SkinConcern;
  fitzpatrick: FitzpatrickType;
  intensity: IntensityTolerance;
}

export interface RoadmapSession {
  sessionIndex: number;
  week: number;
  dayOffset: number;
  treatmentId: string;
  treatmentCode: string;
  treatmentName: LocalizedText;
  deviceClass: DeviceClass;
  modalityLabel: LocalizedText;
  durationMinutes: number;
  downtimeDays: number;
  minRecoveryAfterDays: number;
  actualGapFromPreviousDays: number;
  unitPriceVnd: number;
  safetyAdjusted: boolean;
  energyProtocolNote: LocalizedText;
}

export interface ContraindicationWarning {
  code: string;
  severity: RoadmapWarningSeverity;
  title: LocalizedText;
  detail: LocalizedText;
}

export interface RecoveryCurvePoint {
  week: number;
  clarityIndex: number;
  collagenDensityIndex: number;
  barrierIntegrityIndex: number;
  hasSession: boolean;
  sessionIndex?: number;
}

export interface RoadmapPaymentComparison {
  id: PaymentPlanOptionId;
  label: LocalizedText;
  badge: LocalizedText;
  apr: number;
  discountRate: number;
  months: number;
  upfrontVnd: number;
  monthlyVnd: number;
  finalMonthVnd: number;
  totalPayableVnd: number;
  savingsVsPayPerSessionVnd: number;
}

export interface ClinicalRoadmapPlan {
  protocolCode: string;
  concern: SkinConcern;
  fitzpatrick: FitzpatrickType;
  requestedIntensity: IntensityTolerance;
  effectiveIntensity: IntensityTolerance;
  leadDoctorId: string;
  durationWeeks: 12;
  totalSessions: number;
  totalDowntimeDays: number;
  minSafeGapDaysEnforced: number;
  standardSubtotalVnd: number;
  sessions: RoadmapSession[];
  warnings: ContraindicationWarning[];
  recoveryCurve: RecoveryCurvePoint[];
  paymentOptions: RoadmapPaymentComparison[];
  recommendedTreatmentIds: string[];
  recommendedSessionMap: Record<string, number>;
}

export interface RoadmapSafetyAuditResult {
  safe: boolean;
  violations: string[];
}

export type SpfRating = 15 | 30 | 50;

export type PaProtectionGrade = 'PA++' | 'PA+++' | 'PA++++';

export type PostProcedureMode = 'none' | 'picosure-755' | 'co2-peel';

export type PihRiskGrade = 'low' | 'moderate' | 'high' | 'critical';

export type UvClimatePresetId = 'hcmc-dry' | 'coastal-phuquoc' | 'hanoi-cloud' | 'zurich-alpine';

export interface UvProtectionInput {
  fitzpatrick: FitzpatrickType;
  peakUvIndex: number; // 1..12
  spfRating: SpfRating;
  paGrade: PaProtectionGrade;
  postLaserActive: boolean;
  procedureMode?: PostProcedureMode;
}

export interface DiurnalUvPoint {
  hour: number; // 6..18
  timeLabel: string; // '06:00'..'18:00'
  uvIndex: number;
  safeMedMinutes: number;
  protectedSafeMinutes: number;
  reapplyMarker: boolean;
}

export interface ReapplicationSlot {
  timeLabel: string; // '07:30'
  hourDecimal: number; // 7.5
  uvAtSlot: number;
}

export interface SkincareRegimenStep {
  phase: 'AM' | 'SHIELD' | 'MIDDAY' | 'PM';
  title: LocalizedText;
  actives: LocalizedText;
  guidance: LocalizedText;
}

export interface UvClinicalAlert {
  code: string;
  severity: RoadmapWarningSeverity;
  title: LocalizedText;
  detail: LocalizedText;
}

export interface UvProtectionPlan {
  protocolCode: string;
  fitzpatrick: FitzpatrickType;
  peakUvIndex: number;
  spfRating: SpfRating;
  paGrade: PaProtectionGrade;
  postLaserActive: boolean;
  procedureMode: PostProcedureMode;
  photosensitivityMultiplier: number; // 0.45 when post-laser/peel else 1.0
  postProcedureGuardDays: number; // 14 when post-laser/peel else 0
  medThresholdJoulesPerM2: number;
  unprotectedMedMinutes: number;
  effectiveSafeMedMinutes: number;
  protectedExposureCapMinutes: number;
  uvaProtectionPct: number;
  reapplicationIntervalMinutes: number;
  reapplicationSlots: ReapplicationSlot[];
  pihRiskScore: number; // 0..100
  pihRiskGrade: PihRiskGrade;
  diurnalCurve: DiurnalUvPoint[];
  skincareProtocol: SkincareRegimenStep[];
  alerts: UvClinicalAlert[];
}

export type CapacityHealthStatus =
  | 'optimal'
  | 'high-throughput'
  | 'under-utilized'
  | 'device-bottleneck';

export interface ClinicCapacityInput {
  treatmentSuites: number; // 2..8
  laserDevices: number; // 1..4
  operatingHoursPerDay: number; // 8..12
  utilizationRatePct: number; // 45..90
  operatingDaysPerMonth?: number; // default 26 (20..30)
}

export interface CapExPaybackPoint {
  month: number; // 0..24
  cumulativeLaserNetVnd: number;
  remainingLaserCapExVnd: number;
  isPaidBack: boolean;
}

export interface ClinicCapacityRoiResult {
  treatmentSuites: number;
  laserDevices: number;
  effectiveLaserSuites: number;
  idleLaserDevices: number;
  operatingHoursPerDay: number;
  utilizationRatePct: number;
  operatingDaysPerMonth: number;
  monthlyAvailableSuiteHours: number;
  monthlyActiveSuiteHours: number;
  monthlyLaserSessions: number;
  monthlyClinicalCareSessions: number;
  monthlyTotalSessions: number;
  monthlyLaserRevenueVnd: number;
  monthlyCareRevenueVnd: number;
  monthlyRevenueVnd: number;
  monthlyConsumablesCostVnd: number;
  monthlyGrossProfitVnd: number;
  consumableMarginPct: number;
  monthlyFixedOpExVnd: number;
  monthlyCommissionAndCacVnd: number;
  monthlyTotalOpExVnd: number;
  monthlyNetOperatingProfitVnd: number;
  operatingMarginPct: number;
  monthlyLaserNetContributionVnd: number;
  laserCapExVnd: number;
  suiteBuildoutCapExVnd: number;
  totalCapExVnd: number;
  laserCapExPaybackMonths: number | null;
  laserCapExPaybackMonthNumber: number | null;
  fullClinicPaybackMonths: number | null;
  breakEvenUtilizationPct: number;
  healthStatus: CapacityHealthStatus;
  bottleneckAdvisory: LocalizedText;
  cashFlowTimeline: CapExPaybackPoint[];
}
