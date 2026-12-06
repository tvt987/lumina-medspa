import type { Locale } from '../types/clinical';

export type MedspaActivityPhaseId =
  | 'skin-mapping'
  | 'pico-laser'
  | 'cryo-sooth'
  | 'glow-finish';

export interface MedspaPhaseRigTargets {
  readonly headYaw: number;
  readonly headPitch: number;
  readonly torsoLean: number;
  readonly leftArmRaise: number;
  readonly leftArmReach: number;
  readonly leftElbowBend: number;
  readonly rightArmRaise: number;
  readonly rightArmGesture: number;
  readonly rightElbowBend: number;
  readonly handpieceSweepAmpX: number;
  readonly handpieceSweepAmpZ: number;
  readonly handpieceLiftY: number;
  readonly scanRingIntensity: number;
  readonly laserSweepIntensity: number;
  readonly cryoHaloIntensity: number;
  readonly glowAuraIntensity: number;
}

export interface MedspaPhaseTelemetryBase {
  readonly hydrationPct: number;
  readonly melaninDelta: number;
  readonly surfaceTempC: number;
  readonly collagenGainPct: number;
  readonly scanFrequencyHz: number;
}

export interface MedspaActivityPhaseSpec {
  readonly id: MedspaActivityPhaseId;
  readonly stepNumber: 1 | 2 | 3 | 4;
  readonly code: string;
  readonly label: Readonly<Record<Locale, string>>;
  readonly subtitle: Readonly<Record<Locale, string>>;
  readonly actorStatus: Readonly<Record<Locale, string>>;
  readonly accentHex: string;
  readonly beamAccentHex: string;
  readonly durationSec: number;
  readonly telemetryBase: MedspaPhaseTelemetryBase;
  readonly rigTargets: MedspaPhaseRigTargets;
}

export interface MedspaDirectorState {
  readonly phaseId: MedspaActivityPhaseId;
  readonly autoCycle: boolean;
  readonly phaseElapsedSec: number;
  readonly totalElapsedSec: number;
  readonly cycleCount: number;
}

export interface MedspaDiagnosticTelemetrySnapshot {
  readonly phaseId: MedspaActivityPhaseId;
  readonly phaseCode: string;
  readonly hydrationPct: number;
  readonly melaninIndex: number;
  readonly surfaceTempC: number;
  readonly collagenRenewalPct: number;
  readonly scanProgressPct: number;
}

export const MAX_DIRECTOR_DT_SEC = 0.05;
export const DEFAULT_PHASE_DURATION_SEC = 8.0;

export const MEDSPA_ACTIVITY_PHASES: readonly MedspaActivityPhaseSpec[] = [
  {
    id: 'skin-mapping',
    stepNumber: 1,
    code: 'OCT-MAP',
    label: {
      en: 'Skin Mapping',
      vi: 'Soi Da 3D AI',
    },
    subtitle: {
      en: '3D Optical Topography & Melanin Scan',
      vi: 'Quét Địa Hình 3D & Chỉ Số Melanin',
    },
    actorStatus: {
      en: 'Dr. Linh maps dermal layers on AI monitor',
      vi: 'BS. Linh soi lớp bì trên màn hình AI',
    },
    accentHex: '#06B6D4',
    beamAccentHex: '#22D3EE',
    durationSec: DEFAULT_PHASE_DURATION_SEC,
    telemetryBase: {
      hydrationPct: 82,
      melaninDelta: 0,
      surfaceTempC: 33.4,
      collagenGainPct: 14,
      scanFrequencyHz: 1.6,
    },
    rigTargets: {
      headYaw: 0.24,
      headPitch: -0.05,
      torsoLean: 0.04,
      leftArmRaise: 0.36,
      leftArmReach: 0.42,
      leftElbowBend: 0.68,
      rightArmRaise: 0.62,
      rightArmGesture: 0.72,
      rightElbowBend: 0.42,
      handpieceSweepAmpX: 0.08,
      handpieceSweepAmpZ: 0.06,
      handpieceLiftY: 0.16,
      scanRingIntensity: 1.0,
      laserSweepIntensity: 0.15,
      cryoHaloIntensity: 0.08,
      glowAuraIntensity: 0.06,
    },
  },
  {
    id: 'pico-laser',
    stepNumber: 2,
    code: 'PICO-TX',
    label: {
      en: 'Pico Laser',
      vi: 'Bắn Laser Pico',
    },
    subtitle: {
      en: 'Golden-Amber Fractional Picosecond Sweep',
      vi: 'Quét Tia Fractional Picosecond Ánh Kim',
    },
    actorStatus: {
      en: 'Dr. Linh guides articulated Pico handpiece',
      vi: 'BS. Linh điều hướng đầu phát Laser Pico',
    },
    accentHex: '#D99B38',
    beamAccentHex: '#F59E0B',
    durationSec: DEFAULT_PHASE_DURATION_SEC,
    telemetryBase: {
      hydrationPct: 84,
      melaninDelta: -6,
      surfaceTempC: 39.2,
      collagenGainPct: 26,
      scanFrequencyHz: 3.1,
    },
    rigTargets: {
      headYaw: -0.26,
      headPitch: -0.14,
      torsoLean: 0.11,
      leftArmRaise: 0.76,
      leftArmReach: 0.94,
      leftElbowBend: 0.32,
      rightArmRaise: 0.28,
      rightArmGesture: 0.24,
      rightElbowBend: 0.72,
      handpieceSweepAmpX: 0.28,
      handpieceSweepAmpZ: 0.18,
      handpieceLiftY: -0.04,
      scanRingIntensity: 0.42,
      laserSweepIntensity: 1.0,
      cryoHaloIntensity: 0.22,
      glowAuraIntensity: 0.18,
    },
  },
  {
    id: 'cryo-sooth',
    stepNumber: 3,
    code: 'CRYO-18',
    label: {
      en: 'Cryo Sooth',
      vi: 'Làm Dịu Cryo',
    },
    subtitle: {
      en: 'Aqua Cryo-Mist Halo & Frost Cooling',
      vi: 'Phun Sương Làm Mát & Vòng Băng Cryo',
    },
    actorStatus: {
      en: 'Dr. Linh monitors thermal comfort during cryo',
      vi: 'BS. Linh theo dõi độ dịu nhiệt bề mặt',
    },
    accentHex: '#0EA5E9',
    beamAccentHex: '#38BDF8',
    durationSec: DEFAULT_PHASE_DURATION_SEC,
    telemetryBase: {
      hydrationPct: 95,
      melaninDelta: -8,
      surfaceTempC: 18.4,
      collagenGainPct: 30,
      scanFrequencyHz: 1.2,
    },
    rigTargets: {
      headYaw: -0.1,
      headPitch: -0.06,
      torsoLean: 0.05,
      leftArmRaise: 0.56,
      leftArmReach: 0.66,
      leftElbowBend: 0.54,
      rightArmRaise: 0.44,
      rightArmGesture: 0.46,
      rightElbowBend: 0.58,
      handpieceSweepAmpX: 0.12,
      handpieceSweepAmpZ: 0.12,
      handpieceLiftY: 0.12,
      scanRingIntensity: 0.28,
      laserSweepIntensity: 0.05,
      cryoHaloIntensity: 1.0,
      glowAuraIntensity: 0.14,
    },
  },
  {
    id: 'glow-finish',
    stepNumber: 4,
    code: 'GLOW-RX',
    label: {
      en: 'Glow Finish',
      vi: 'Hoàn Tất Phác Đồ',
    },
    subtitle: {
      en: 'Champagne Collagen-Renewal Aura & Plan',
      vi: 'Tái Tạo Collagen Ánh Champagne & Kê Toa',
    },
    actorStatus: {
      en: 'Dr. Linh logs post-laser renewal care plan',
      vi: 'BS. Linh lưu phác đồ phục hồi hậu liệu trình',
    },
    accentHex: '#C89B54',
    beamAccentHex: '#F3CF8A',
    durationSec: DEFAULT_PHASE_DURATION_SEC,
    telemetryBase: {
      hydrationPct: 98,
      melaninDelta: -12,
      surfaceTempC: 32.1,
      collagenGainPct: 38,
      scanFrequencyHz: 0.9,
    },
    rigTargets: {
      headYaw: 0.14,
      headPitch: 0.02,
      torsoLean: 0.01,
      leftArmRaise: 0.24,
      leftArmReach: 0.34,
      leftElbowBend: 0.78,
      rightArmRaise: 0.58,
      rightArmGesture: 0.64,
      rightElbowBend: 0.48,
      handpieceSweepAmpX: 0.04,
      handpieceSweepAmpZ: 0.04,
      handpieceLiftY: 0.22,
      scanRingIntensity: 0.22,
      laserSweepIntensity: 0.04,
      cryoHaloIntensity: 0.06,
      glowAuraIntensity: 1.0,
    },
  },
] as const;

const PHASE_LOOKUP: Readonly<Record<MedspaActivityPhaseId, MedspaActivityPhaseSpec>> = {
  'skin-mapping': MEDSPA_ACTIVITY_PHASES[0],
  'pico-laser': MEDSPA_ACTIVITY_PHASES[1],
  'cryo-sooth': MEDSPA_ACTIVITY_PHASES[2],
  'glow-finish': MEDSPA_ACTIVITY_PHASES[3],
};

export function getActivityPhaseSpec(phaseId: MedspaActivityPhaseId): MedspaActivityPhaseSpec {
  return PHASE_LOOKUP[phaseId];
}

export function getNextActivityPhaseId(phaseId: MedspaActivityPhaseId): MedspaActivityPhaseId {
  const idx = MEDSPA_ACTIVITY_PHASES.findIndex((p) => p.id === phaseId);
  if (idx < 0) return MEDSPA_ACTIVITY_PHASES[0].id;
  return MEDSPA_ACTIVITY_PHASES[(idx + 1) % MEDSPA_ACTIVITY_PHASES.length].id;
}

export function createMedspaDirectorState(
  initialPhase: MedspaActivityPhaseId = 'skin-mapping',
  autoCycle = true,
): MedspaDirectorState {
  return {
    phaseId: initialPhase,
    autoCycle,
    phaseElapsedSec: 0,
    totalElapsedSec: 0,
    cycleCount: 0,
  };
}

export function selectMedspaActivityPhase(
  state: MedspaDirectorState,
  phaseId: MedspaActivityPhaseId,
  disableAutoCycle = true,
): MedspaDirectorState {
  return {
    ...state,
    phaseId,
    autoCycle: disableAutoCycle ? false : state.autoCycle,
    phaseElapsedSec: 0,
  };
}

export function toggleMedspaAutoCycle(state: MedspaDirectorState): MedspaDirectorState {
  return {
    ...state,
    autoCycle: !state.autoCycle,
  };
}

export function advanceMedspaDirector(
  state: MedspaDirectorState,
  rawDtSec: number,
): MedspaDirectorState {
  if (!Number.isFinite(rawDtSec) || rawDtSec <= 0) {
    return state;
  }
  const dt = Math.min(MAX_DIRECTOR_DT_SEC, rawDtSec);
  const spec = getActivityPhaseSpec(state.phaseId);
  const nextPhaseElapsed = state.phaseElapsedSec + dt;
  const nextTotalElapsed = state.totalElapsedSec + dt;

  if (state.autoCycle && nextPhaseElapsed >= spec.durationSec) {
    const nextPhaseId = getNextActivityPhaseId(state.phaseId);
    const completedCycle = nextPhaseId === MEDSPA_ACTIVITY_PHASES[0].id;
    return {
      ...state,
      phaseId: nextPhaseId,
      phaseElapsedSec: nextPhaseElapsed - spec.durationSec,
      totalElapsedSec: nextTotalElapsed,
      cycleCount: completedCycle ? state.cycleCount + 1 : state.cycleCount,
    };
  }

  return {
    ...state,
    phaseElapsedSec: nextPhaseElapsed,
    totalElapsedSec: nextTotalElapsed,
  };
}

export function computePhaseTelemetrySnapshot(
  phaseId: MedspaActivityPhaseId,
  fitzpatrick: number,
  roadmapWeek: number,
  phaseProgress01: number,
): MedspaDiagnosticTelemetrySnapshot {
  const spec = getActivityPhaseSpec(phaseId);
  const clampedFitz = Math.max(1, Math.min(6, Math.round(fitzpatrick)));
  const clampedWeek = Math.max(0, Math.min(12, Math.round(roadmapWeek)));
  const progress = Math.max(0, Math.min(1, Number.isFinite(phaseProgress01) ? phaseProgress01 : 0));

  const baseMelanin = 18 + (clampedFitz - 1) * 11;
  const melaninIndex = Math.max(12, Math.round(baseMelanin + spec.telemetryBase.melaninDelta * (0.4 + 0.6 * progress)));
  const hydrationPct = Math.min(99, Math.round(spec.telemetryBase.hydrationPct + progress * 2));
  const collagenRenewalPct = Math.min(99, Math.round(spec.telemetryBase.collagenGainPct + clampedWeek * 3.8));
  const surfaceTempC = Math.round((spec.telemetryBase.surfaceTempC - progress * 0.4) * 10) / 10;

  return {
    phaseId,
    phaseCode: spec.code,
    hydrationPct,
    melaninIndex,
    surfaceTempC,
    collagenRenewalPct,
    scanProgressPct: Math.round(progress * 100),
  };
}
