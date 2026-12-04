/**
 * Wave 9 VIP Pro Ultra — Deterministic 60/120Hz rAF Lifecycle,
 * Frame-Rate-Independent Smoothing, Throttled FPS Telemetry & Studio Shortcut Guards.
 */

export const STUDIO_EVENTS = {
  toggleSim: 'lumina:studio-toggle-sim',
  resetCamera: 'lumina:studio-reset-camera',
} as const;

export interface FpsTelemetrySnapshot {
  fps: number;
  frameTimeMs: number;
  label: string;
}

export interface FpsTelemetryTracker {
  recordFrame: (frameDeltaMs: number, nowMs: number) => FpsTelemetrySnapshot | null;
  reset: (nowMs: number) => void;
}

export interface RafLifecycleState {
  tabVisible: boolean;
  inViewport: boolean;
  disposed: boolean;
}

export interface RafLifecycleController {
  setTabVisible: (visible: boolean) => boolean;
  setInViewport: (visible: boolean) => boolean;
  markDisposed: () => boolean;
  shouldRun: () => boolean;
  getState: () => Readonly<RafLifecycleState>;
}

export interface KeyboardEventTargetLike {
  tagName?: string;
  isContentEditable?: boolean;
  getAttribute?: (name: string) => string | null;
}

/**
 * Clamps rAF frame delta in seconds to [0, maxDtSec] (default 50ms) so
 * tab switches, background throttling, or 120Hz/60Hz variance never cause physics spikes.
 */
export function clampFrameDelta(
  nowMs: number,
  lastMs: number,
  maxDtSec = 0.05
): number {
  if (!Number.isFinite(nowMs) || !Number.isFinite(lastMs)) return 0;
  const rawSec = (nowMs - lastMs) / 1000;
  if (rawSec <= 0) return 0;
  return Math.min(rawSec, maxDtSec);
}

/**
 * Frame-rate-independent exponential smoothing factor:
 * alpha = 1 - exp(-ratePerSec * dtSec), yielding identical motion at 60Hz, 90Hz & 120Hz.
 */
export function smoothExpAlpha(ratePerSec: number, dtSec: number): number {
  if (ratePerSec <= 0 || dtSec <= 0) return 0;
  return 1 - Math.exp(-ratePerSec * dtSec);
}

/**
 * Throttled (default 500ms) FPS & frame-time aggregator designed for zero 60Hz React re-renders.
 * Returns a snapshot at most once per `updateIntervalMs`, otherwise returns null.
 */
export function createFpsTelemetryTracker(
  updateIntervalMs = 500
): FpsTelemetryTracker {
  let windowStartMs = 0;
  let frameCount = 0;
  let deltaSumMs = 0;

  return {
    recordFrame(frameDeltaMs: number, nowMs: number): FpsTelemetrySnapshot | null {
      if (windowStartMs === 0) {
        windowStartMs = nowMs;
      }
      if (Number.isFinite(frameDeltaMs) && frameDeltaMs > 0) {
        frameCount += 1;
        deltaSumMs += Math.min(frameDeltaMs, 100);
      }
      const elapsedMs = nowMs - windowStartMs;
      if (elapsedMs < updateIntervalMs || frameCount === 0) {
        return null;
      }
      const avgFrameMs = deltaSumMs / frameCount;
      const fps = Math.max(1, Math.min(240, Math.round(1000 / Math.max(avgFrameMs, 4))));
      const roundedMs = Math.round(avgFrameMs * 10) / 10;
      windowStartMs = nowMs;
      frameCount = 0;
      deltaSumMs = 0;
      return {
        fps,
        frameTimeMs: roundedMs,
        label: `${fps} FPS · ${roundedMs.toFixed(1)}ms`,
      };
    },
    reset(nowMs: number) {
      windowStartMs = nowMs;
      frameCount = 0;
      deltaSumMs = 0;
    },
  };
}

/**
 * Pure state machine governing rAF pause/resume across `document.visibilitychange`
 * and `IntersectionObserver` so off-screen or hidden WebGL canvases waste 0% GPU.
 */
export function createRafLifecycleController(
  initialTabVisible = true,
  initialInViewport = true
): RafLifecycleController {
  const state: RafLifecycleState = {
    tabVisible: initialTabVisible,
    inViewport: initialInViewport,
    disposed: false,
  };

  const shouldRun = () => state.tabVisible && state.inViewport && !state.disposed;

  return {
    setTabVisible(visible: boolean) {
      state.tabVisible = visible;
      return shouldRun();
    },
    setInViewport(visible: boolean) {
      state.inViewport = visible;
      return shouldRun();
    },
    markDisposed() {
      state.disposed = true;
      return false;
    },
    shouldRun,
    getState: () => ({ ...state }),
  };
}

/**
 * Resolves continuous animation velocity scale respecting both manual pause (`Space`)
 * and OS `prefers-reduced-motion: reduce`.
 */
export function resolveMotionScale(
  reducedMotion: boolean,
  simPaused: boolean
): number {
  if (simPaused) return 0;
  return reducedMotion ? 0.15 : 1;
}

const FORM_INPUT_TAGS = new Set(['INPUT', 'TEXTAREA', 'SELECT', 'OPTION']);
const SPACE_INTERACTIVE_TAGS = new Set(['BUTTON', 'A', 'SUMMARY']);

/**
 * Guards global VIP Pro Studio keyboard shortcuts so typing in form controls,
 * using OS/browser modifier combos, or pressing Space on focused buttons/links is never hijacked.
 */
export function shouldIgnoreKeyboardEvent(
  target: KeyboardEventTargetLike | null,
  key: string,
  hasModifier: boolean
): boolean {
  if (hasModifier) return true;
  if (!target) return false;
  if (target.isContentEditable) return true;
  const tag = (target.tagName ?? '').toUpperCase();
  if (FORM_INPUT_TAGS.has(tag)) return true;
  if (key === ' ' || key === 'Spacebar') {
    if (SPACE_INTERACTIVE_TAGS.has(tag)) return true;
    const role = target.getAttribute?.('role');
    if (role === 'button' || role === 'tab' || role === 'slider') return true;
  }
  return false;
}
