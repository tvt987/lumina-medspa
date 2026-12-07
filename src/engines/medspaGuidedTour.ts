import type { Locale } from '../types/clinical';
import type { MedspaActivityPhaseId } from './medspaActivityDirector';

export interface GuidedCameraPose {
  readonly yaw: number;
  readonly pitch: number;
  readonly radius: number;
  readonly target: readonly [number, number, number];
}

export type MedspaTourStopId =
  | 'chief-dermatologist-console'
  | 'pico-laser-epidermal'
  | 'cryo-melanin-zone'
  | 'medspa-suite-overview';

export interface MedspaTourStopSpec {
  readonly id: MedspaTourStopId;
  readonly index: 0 | 1 | 2 | 3;
  readonly badge: '01' | '02' | '03' | '04';
  readonly title: Readonly<Record<Locale, string>>;
  readonly caption: Readonly<Record<Locale, string>>;
  readonly linkedPhaseId: MedspaActivityPhaseId;
  readonly pose: GuidedCameraPose;
  readonly transitionSec: number;
  readonly dwellSec: number;
  readonly dwellYawDriftRad: number;
}

export interface MedspaGuidedTourState {
  readonly active: boolean;
  readonly stopIndex: number;
  readonly elapsedInStopSec: number;
  readonly fromPose: GuidedCameraPose;
  readonly cycleCount: number;
}

export interface EvaluatedTourFrame {
  readonly pose: GuidedCameraPose;
  readonly stop: MedspaTourStopSpec;
  readonly transitionProgress01: number;
  readonly stopProgress01: number;
}

export const MAX_TOUR_DT_SEC = 0.4;

export const MEDSPA_GUIDED_TOUR_STOPS: readonly MedspaTourStopSpec[] = [
  {
    id: 'chief-dermatologist-console',
    index: 0,
    badge: '01',
    title: {
      en: '01 Chief Dermatologist & Dermal Console',
      vi: '01 BS. Linh & Trạm Soi Da AI',
    },
    caption: {
      en: 'Dr. Linh maps dermal layers beside the live hydration & melanin stand',
      vi: 'BS. Linh soi lớp bì cùng trạm đo độ ẩm & melanin trực tiếp',
    },
    linkedPhaseId: 'skin-mapping',
    pose: {
      yaw: -0.26,
      pitch: 0.12,
      radius: 4.55,
      target: [2.24, 0.56, 0.08],
    },
    transitionSec: 1.25,
    dwellSec: 4.2,
    dwellYawDriftRad: 0.08,
  },
  {
    id: 'pico-laser-epidermal',
    index: 1,
    badge: '02',
    title: {
      en: '02 Picosecond Laser Arm & Epidermal Layer',
      vi: '02 Cánh Tay Laser Pico & Biểu Bì',
    },
    caption: {
      en: 'Articulated pearl & rose-gold handpiece delivering fractional 755nm micro-columns',
      vi: 'Đầu phát Laser Pico ngọc trai - vàng hồng quét cột vi điểm lên tầng biểu bì',
    },
    linkedPhaseId: 'pico-laser',
    pose: {
      yaw: 0.54,
      pitch: 0.24,
      radius: 4.35,
      target: [0.32, 0.88, 0.02],
    },
    transitionSec: 1.45,
    dwellSec: 4.2,
    dwellYawDriftRad: -0.09,
  },
  {
    id: 'cryo-melanin-zone',
    index: 2,
    badge: '03',
    title: {
      en: '03 Cryo-Coolant & Melanin Target Zone',
      vi: '03 Sương Lạnh Cryo & Tầng Melanin',
    },
    caption: {
      en: '-18°C DCD cryogenic mist protecting basal melanosomes & papillary capillaries',
      vi: 'Phun sương lạnh -18°C bảo vệ tế bào melanin đáy và mao mạch nhú bì',
    },
    linkedPhaseId: 'cryo-sooth',
    pose: {
      yaw: -0.44,
      pitch: 0.2,
      radius: 4.3,
      target: [-0.04, 0.4, 0.06],
    },
    transitionSec: 1.45,
    dwellSec: 4.2,
    dwellYawDriftRad: 0.08,
  },
  {
    id: 'medspa-suite-overview',
    index: 3,
    badge: '04',
    title: {
      en: '04 Full MedSpa Suite Overview',
      vi: '04 Toàn Cảnh Phòng Khám Zürich',
    },
    caption: {
      en: 'Sunlit Zurich travertine suite, OCT microscope plinth, vitrine & collagen glow aura',
      vi: 'Toàn cảnh phòng điều trị Zürich đá travertine, khối OCT 4.2mm & hào quang tái tạo',
    },
    linkedPhaseId: 'glow-finish',
    pose: {
      yaw: 0.16,
      pitch: 0.19,
      radius: 8.65,
      target: [0.36, 0.24, -0.06],
    },
    transitionSec: 1.55,
    dwellSec: 4.4,
    dwellYawDriftRad: -0.06,
  },
] as const;

/**
 * C2-continuous quintic smoothstep (zero 1st and 2nd derivatives at endpoints 0 and 1).
 */
export function quinticSmoothstep(t: number): number {
  if (!Number.isFinite(t) || t <= 0) return 0;
  if (t >= 1) return 1;
  return t * t * t * (t * (t * 6 - 15) + 10);
}

/**
 * Shortest angular delta in [-PI, PI] so spherical yaw glides never spin the long way around.
 */
export function wrapAngleDelta(fromRad: number, toRad: number): number {
  let delta = (toRad - fromRad) % (Math.PI * 2);
  if (delta > Math.PI) delta -= Math.PI * 2;
  if (delta < -Math.PI) delta += Math.PI * 2;
  return delta;
}

export function interpolateGuidedPose(
  fromPose: GuidedCameraPose,
  toPose: GuidedCameraPose,
  rawT: number,
): GuidedCameraPose {
  const s = quinticSmoothstep(rawT);
  const yawDelta = wrapAngleDelta(fromPose.yaw, toPose.yaw);
  return {
    yaw: fromPose.yaw + yawDelta * s,
    pitch: fromPose.pitch + (toPose.pitch - fromPose.pitch) * s,
    radius: fromPose.radius + (toPose.radius - fromPose.radius) * s,
    target: [
      fromPose.target[0] + (toPose.target[0] - fromPose.target[0]) * s,
      fromPose.target[1] + (toPose.target[1] - fromPose.target[1]) * s,
      fromPose.target[2] + (toPose.target[2] - fromPose.target[2]) * s,
    ],
  };
}

export function getMedspaTourStop(stopIndex: number): MedspaTourStopSpec {
  const len = MEDSPA_GUIDED_TOUR_STOPS.length;
  const safeIdx = ((Math.floor(stopIndex) % len) + len) % len;
  return MEDSPA_GUIDED_TOUR_STOPS[safeIdx];
}

export function createMedspaGuidedTourState(
  initialPose?: GuidedCameraPose,
): MedspaGuidedTourState {
  const fallback = initialPose ?? MEDSPA_GUIDED_TOUR_STOPS[3].pose;
  return {
    active: false,
    stopIndex: 0,
    elapsedInStopSec: 0,
    fromPose: {
      yaw: fallback.yaw,
      pitch: fallback.pitch,
      radius: fallback.radius,
      target: [fallback.target[0], fallback.target[1], fallback.target[2]],
    },
    cycleCount: 0,
  };
}

export function startMedspaGuidedTour(
  currentPose: GuidedCameraPose,
  stopIndex = 0,
): MedspaGuidedTourState {
  const safeIdx =
    ((Math.floor(stopIndex) % MEDSPA_GUIDED_TOUR_STOPS.length) +
      MEDSPA_GUIDED_TOUR_STOPS.length) %
    MEDSPA_GUIDED_TOUR_STOPS.length;
  return {
    active: true,
    stopIndex: safeIdx,
    elapsedInStopSec: 0,
    fromPose: {
      yaw: currentPose.yaw,
      pitch: currentPose.pitch,
      radius: currentPose.radius,
      target: [currentPose.target[0], currentPose.target[1], currentPose.target[2]],
    },
    cycleCount: 0,
  };
}

export function cancelMedspaGuidedTour(state: MedspaGuidedTourState): MedspaGuidedTourState {
  if (!state.active) return state;
  return {
    ...state,
    active: false,
  };
}

export function evaluateMedspaGuidedTour(state: MedspaGuidedTourState): EvaluatedTourFrame {
  const stop = getMedspaTourStop(state.stopIndex);
  const totalSec = stop.transitionSec + stop.dwellSec;
  const transitionProgress01 =
    stop.transitionSec > 0 ? Math.max(0, Math.min(1, state.elapsedInStopSec / stop.transitionSec)) : 1;
  const stopProgress01 = totalSec > 0 ? Math.max(0, Math.min(1, state.elapsedInStopSec / totalSec)) : 1;

  if (state.elapsedInStopSec < stop.transitionSec) {
    return {
      pose: interpolateGuidedPose(state.fromPose, stop.pose, transitionProgress01),
      stop,
      transitionProgress01,
      stopProgress01,
    };
  }

  const dwellProgress =
    stop.dwellSec > 0
      ? Math.max(0, Math.min(1, (state.elapsedInStopSec - stop.transitionSec) / stop.dwellSec))
      : 1;
  // Subtle smooth parallax showcase arc during dwell
  const drift = Math.sin(dwellProgress * Math.PI * 0.5) * stop.dwellYawDriftRad;
  return {
    pose: {
      yaw: stop.pose.yaw + drift,
      pitch: stop.pose.pitch,
      radius: stop.pose.radius,
      target: [stop.pose.target[0], stop.pose.target[1], stop.pose.target[2]],
    },
    stop,
    transitionProgress01: 1,
    stopProgress01,
  };
}

export function jumpMedspaGuidedTourStop(
  state: MedspaGuidedTourState,
  currentPose: GuidedCameraPose,
  nextStopIndex: number,
): MedspaGuidedTourState {
  const len = MEDSPA_GUIDED_TOUR_STOPS.length;
  const safeIdx = ((Math.floor(nextStopIndex) % len) + len) % len;
  return {
    ...state,
    active: true,
    stopIndex: safeIdx,
    elapsedInStopSec: 0,
    fromPose: {
      yaw: currentPose.yaw,
      pitch: currentPose.pitch,
      radius: currentPose.radius,
      target: [currentPose.target[0], currentPose.target[1], currentPose.target[2]],
    },
  };
}

export function advanceMedspaGuidedTour(
  state: MedspaGuidedTourState,
  rawDtSec: number,
): MedspaGuidedTourState {
  if (!state.active || !Number.isFinite(rawDtSec) || rawDtSec <= 0) {
    return state;
  }

  const dt = Math.min(MAX_TOUR_DT_SEC, rawDtSec);
  const stop = getMedspaTourStop(state.stopIndex);
  const totalStopSec = stop.transitionSec + stop.dwellSec;
  const nextElapsed = state.elapsedInStopSec + dt;

  if (nextElapsed >= totalStopSec) {
    const endPose = evaluateMedspaGuidedTour({
      ...state,
      elapsedInStopSec: totalStopSec,
    }).pose;
    const nextStopIndex = (state.stopIndex + 1) % MEDSPA_GUIDED_TOUR_STOPS.length;
    return {
      active: true,
      stopIndex: nextStopIndex,
      elapsedInStopSec: nextElapsed - totalStopSec,
      fromPose: endPose,
      cycleCount: nextStopIndex === 0 ? state.cycleCount + 1 : state.cycleCount,
    };
  }

  return {
    ...state,
    elapsedInStopSec: nextElapsed,
  };
}
