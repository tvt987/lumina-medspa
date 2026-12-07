import type { LaserWavelengthNm } from './dermalLaser3dEngine';
import type { MedspaActivityPhaseId } from './medspaActivityDirector';

export interface LaserPulseAudioParams {
  readonly wavelengthNm: LaserWavelengthNm;
  readonly fluenceJcm2: number;
  readonly blocked?: boolean;
  readonly cryogenOn?: boolean;
}

export interface MedspaAudioFoleySnapshot {
  readonly enabled: boolean;
  readonly paused: boolean;
  readonly contextCreated: boolean;
  readonly supported: boolean;
  readonly disposed: boolean;
  readonly cryogenActive: boolean;
  readonly activePhaseId: MedspaActivityPhaseId;
}

export interface MedspaAudioFoleyOptions {
  readonly audioContextFactory?: () => AudioContext | null;
  readonly attachGlobalLifecycle?: boolean;
  readonly onStateChange?: (snapshot: MedspaAudioFoleySnapshot) => void;
}

export interface MedspaAudioFoleyController {
  isEnabled(): boolean;
  isPaused(): boolean;
  hasContext(): boolean;
  getSnapshot(): MedspaAudioFoleySnapshot;
  setEnabled(enabled: boolean): boolean;
  toggle(): boolean;
  setPaused(paused: boolean): void;
  setAmbientContext(phaseId: MedspaActivityPhaseId, cryogenOn: boolean): void;
  playLaserPulse(params: LaserPulseAudioParams): void;
  playPhaseTransition(phaseId: MedspaActivityPhaseId): void;
  playTourStopChime(stopIndex: number): void;
  dispose(): void;
}

const PHASE_CHORD_HZ: Readonly<Record<MedspaActivityPhaseId, readonly [number, number, number]>> = {
  'skin-mapping': [261.63, 392.0, 587.33], // C4, G4, D5 — airy optical diagnostic fifth/ninth
  'pico-laser': [293.66, 440.0, 659.25], // D4, A4, E5 — warm golden focus
  'cryo-sooth': [246.94, 369.99, 554.37], // B3, F#4, C#5 — serene cool aqua clarity
  'glow-finish': [261.63, 329.63, 493.88], // C4, E4, B4 — warm champagne Maj7 resolve
};

const PHASE_TRANSITION_INTERVALS_HZ: Readonly<
  Record<MedspaActivityPhaseId, readonly [number, number]>
> = {
  'skin-mapping': [587.33, 880.0], // D5 -> A5
  'pico-laser': [659.25, 987.77], // E5 -> B5
  'cryo-sooth': [523.25, 783.99], // C5 -> G5
  'glow-finish': [783.99, 1174.66], // G5 -> D6
};

const TOUR_STOP_CHIME_HZ: readonly number[] = [523.25, 659.25, 783.99, 987.77];

/**
 * Maps picosecond wavelength & fluence to a clean harmonic chime frequency (Hz).
 * Shorter wavelengths (532nm) sound brighter/higher; deeper 1064nm sounds warmer/lower.
 */
export function computeLaserPulsePitchHz(
  wavelengthNm: LaserWavelengthNm,
  fluenceJcm2: number,
): number {
  const safeFluence = Number.isFinite(fluenceJcm2) ? Math.max(0.2, Math.min(20, fluenceJcm2)) : 3.0;
  const baseHz =
    wavelengthNm === 532 ? 1244.5 : wavelengthNm === 755 ? 987.77 : 739.99;
  const fluenceScale = 1 + ((safeFluence - 3.0) / 18.0) * 0.12;
  return Math.round(baseHz * Math.max(0.88, Math.min(1.18, fluenceScale)) * 100) / 100;
}

/**
 * Computes bounded harmonic gain from fluence so laser chimes stay delicate and non-fatiguing.
 */
export function computeFluenceHarmonicGain(fluenceJcm2: number): number {
  const safe = Number.isFinite(fluenceJcm2) ? Math.max(0.2, Math.min(20, fluenceJcm2)) : 3.0;
  const norm = Math.min(1, safe / 12.0);
  return Math.round((0.055 + norm * 0.055) * 1000) / 1000;
}

export function resolvePhaseChordFrequencies(
  phaseId: MedspaActivityPhaseId,
): readonly [number, number, number] {
  return PHASE_CHORD_HZ[phaseId];
}

function defaultAudioContextFactory(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (typeof ctor !== 'function') return null;
  try {
    return new ctor();
  } catch {
    return null;
  }
}

function safeRampParam(param: AudioParam | undefined, value: number, timeSec: number): void {
  if (!param) return;
  try {
    if (typeof param.cancelScheduledValues === 'function') {
      param.cancelScheduledValues(timeSec);
    }
    if (typeof param.setTargetAtTime === 'function') {
      param.setTargetAtTime(value, timeSec, 0.035);
    } else {
      param.value = value;
    }
  } catch {
    // ignore browser scheduling edge cases
  }
}

/**
 * Opt-in procedural Web Audio synthesizer for the Lumina Zurich Aesthetic Suite.
 * - Muted by default: creates ZERO AudioContext until the user clicks Sound ON.
 * - Synthesizes tranquil harmonic spa chord bed, cryo-cooling mist whisper,
 *   picosecond laser pulse chimes (wavelength & fluence modulated), and soft phase chimes.
 * - Auto-silences immediately on tvt:pause-bg-webgl, document.hidden, Docs open, or dispose().
 */
export function createMedspaAudioFoley(
  options: MedspaAudioFoleyOptions = {},
): MedspaAudioFoleyController {
  const factory = options.audioContextFactory ?? defaultAudioContextFactory;
  const attachGlobalLifecycle = options.attachGlobalLifecycle ?? true;

  let ctx: AudioContext | null = null;
  let masterGain: GainNode | null = null;
  let bedFilter: BiquadFilterNode | null = null;
  let bedGain: GainNode | null = null;
  let padOscs: OscillatorNode[] = [];
  let shimmerLfo: OscillatorNode | null = null;
  let shimmerGain: GainNode | null = null;
  let mistSource: AudioBufferSourceNode | null = null;
  let mistFilter: BiquadFilterNode | null = null;
  let mistGain: GainNode | null = null;

  let enabled = false;
  let externalPaused = false;
  let hiddenPaused = typeof document !== 'undefined' ? Boolean(document.hidden) : false;
  let modalPaused = false;
  let supported = true;
  let disposed = false;
  let activePhaseId: MedspaActivityPhaseId = 'skin-mapping';
  let cryogenActive = true;

  const isEffectivelyPaused = (): boolean =>
    disposed || externalPaused || hiddenPaused || modalPaused;

  const getSnapshot = (): MedspaAudioFoleySnapshot => ({
    enabled: enabled && !disposed,
    paused: isEffectivelyPaused(),
    contextCreated: ctx !== null,
    supported,
    disposed,
    cryogenActive,
    activePhaseId,
  });

  const notify = () => {
    options.onStateChange?.(getSnapshot());
  };

  const applyGainState = () => {
    if (!ctx || !masterGain || disposed) return;
    const now = ctx.currentTime ?? 0;
    const audible = enabled && !isEffectivelyPaused();
    const targetMaster = audible ? 0.85 : 0.0001;
    safeRampParam(masterGain.gain, targetMaster, now);

    if (mistGain) {
      const mistTarget =
        audible && (cryogenActive || activePhaseId === 'cryo-sooth')
          ? activePhaseId === 'cryo-sooth'
            ? 0.036
            : 0.014
          : 0.0001;
      safeRampParam(mistGain.gain, mistTarget, now);
    }

    if (audible) {
      if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
        void ctx.resume().catch(() => {
          // ignore autoplay promise rejection
        });
      }
    } else if (ctx.state === 'running' && typeof ctx.suspend === 'function') {
      void ctx.suspend().catch(() => {
        // ignore suspend failure
      });
    }
  };

  const ensureAudioGraph = (): boolean => {
    if (disposed || !supported) return false;
    if (ctx) return true;

    const created = factory();
    if (!created) {
      supported = false;
      return false;
    }
    ctx = created;

    try {
      const now = ctx.currentTime ?? 0;
      masterGain = ctx.createGain();
      masterGain.gain.value = 0.0001;
      masterGain.connect(ctx.destination);

      // 1. Tranquil Warm Harmonic Spa Chord Bed
      bedFilter = ctx.createBiquadFilter();
      bedFilter.type = 'lowpass';
      bedFilter.frequency.value = 540;
      bedFilter.Q.value = 0.7;

      bedGain = ctx.createGain();
      bedGain.gain.value = 0.032;

      bedFilter.connect(bedGain);
      bedGain.connect(masterGain);

      const chord = resolvePhaseChordFrequencies(activePhaseId);
      padOscs = chord.map((freq, idx) => {
        const osc = ctx!.createOscillator();
        osc.type = idx === 0 ? 'sine' : 'triangle';
        osc.frequency.value = freq;
        const voiceGain = ctx!.createGain();
        voiceGain.gain.value = idx === 0 ? 0.45 : idx === 1 ? 0.32 : 0.22;
        osc.connect(voiceGain);
        voiceGain.connect(bedFilter!);
        osc.start(now);
        return osc;
      });

      // Gentle LFO breathing shimmer on filter cutoff
      shimmerLfo = ctx.createOscillator();
      shimmerLfo.type = 'sine';
      shimmerLfo.frequency.value = 0.14;
      shimmerGain = ctx.createGain();
      shimmerGain.gain.value = 65;
      shimmerLfo.connect(shimmerGain);
      shimmerGain.connect(bedFilter.frequency);
      shimmerLfo.start(now);

      // 2. Gentle Cryo-Cooling Mist Whisper (looped filtered noise buffer)
      if (typeof ctx.createBuffer === 'function' && typeof ctx.createBufferSource === 'function') {
        const sampleRate = Math.max(8000, ctx.sampleRate || 44100);
        const frameCount = Math.min(sampleRate * 2, 88200);
        const noiseBuf = ctx.createBuffer(1, frameCount, sampleRate);
        const channelData = noiseBuf.getChannelData(0);
        let b0 = 0;
        let b1 = 0;
        let seed = 1337;
        for (let i = 0; i < frameCount; i += 1) {
          seed = (seed * 16807) % 2147483647;
          const white = (seed / 2147483647) * 2 - 1;
          b0 = 0.992 * b0 + white * 0.045;
          b1 = 0.94 * b1 + white * 0.12;
          channelData[i] = (b0 + b1) * 0.35;
        }
        mistSource = ctx.createBufferSource();
        mistSource.buffer = noiseBuf;
        mistSource.loop = true;

        mistFilter = ctx.createBiquadFilter();
        mistFilter.type = 'bandpass';
        mistFilter.frequency.value = 1850;
        mistFilter.Q.value = 1.6;

        mistGain = ctx.createGain();
        mistGain.gain.value = 0.0001;

        mistSource.connect(mistFilter);
        mistFilter.connect(mistGain);
        mistGain.connect(masterGain);
        mistSource.start(now);
      }

      return true;
    } catch {
      supported = false;
      ctx = null;
      masterGain = null;
      return false;
    }
  };

  const triggerTone = (
    startHz: number,
    endHz: number,
    durationSec: number,
    peakGain: number,
    waveType: OscillatorType = 'sine',
    delaySec = 0,
  ) => {
    if (!ctx || !masterGain || !enabled || isEffectivelyPaused()) return;
    try {
      const now = (ctx.currentTime ?? 0) + delaySec;
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = waveType;
      osc.frequency.setValueAtTime(startHz, now);
      if (Math.abs(endHz - startHz) > 0.5 && typeof osc.frequency.exponentialRampToValueAtTime === 'function') {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, endHz), now + durationSec);
      }

      env.gain.setValueAtTime(0.0001, now);
      if (typeof env.gain.linearRampToValueAtTime === 'function') {
        env.gain.linearRampToValueAtTime(peakGain, now + 0.012);
      } else {
        env.gain.value = peakGain;
      }
      if (typeof env.gain.exponentialRampToValueAtTime === 'function') {
        env.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
      }

      osc.connect(env);
      env.connect(masterGain);
      osc.start(now);
      osc.stop(now + durationSec + 0.02);
    } catch {
      // safe no-op
    }
  };

  const handleVisibilityChange = () => {
    if (typeof document === 'undefined') return;
    hiddenPaused = Boolean(document.hidden);
    applyGainState();
    notify();
  };

  const handleModalPause = (ev: Event) => {
    const paused = Boolean((ev as CustomEvent<{ paused?: boolean }>).detail?.paused);
    if (paused === modalPaused) return;
    modalPaused = paused;
    applyGainState();
    notify();
  };

  if (attachGlobalLifecycle) {
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibilityChange);
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('tvt:pause-bg-webgl', handleModalPause);
    }
  }

  return {
    isEnabled(): boolean {
      return enabled && !disposed;
    },

    isPaused(): boolean {
      return isEffectivelyPaused();
    },

    hasContext(): boolean {
      return ctx !== null;
    },

    getSnapshot,

    setEnabled(nextEnabled: boolean): boolean {
      if (disposed) return false;
      if (nextEnabled) {
        const ready = ensureAudioGraph();
        if (!ready) {
          enabled = false;
          notify();
          return false;
        }
        enabled = true;
        applyGainState();
        // Subtle welcome glass chime on opt-in
        triggerTone(587.33, 587.33, 0.24, 0.045, 'sine', 0);
        triggerTone(880.0, 880.0, 0.34, 0.036, 'sine', 0.07);
      } else {
        enabled = false;
        applyGainState();
      }
      notify();
      return enabled;
    },

    toggle(): boolean {
      return this.setEnabled(!enabled);
    },

    setPaused(paused: boolean): void {
      if (disposed) return;
      externalPaused = paused;
      applyGainState();
      notify();
    },

    setAmbientContext(phaseId: MedspaActivityPhaseId, cryogenOn: boolean): void {
      activePhaseId = phaseId;
      cryogenActive = cryogenOn;
      if (!ctx || disposed) return;

      const now = ctx.currentTime ?? 0;
      const chord = resolvePhaseChordFrequencies(phaseId);
      for (let i = 0; i < padOscs.length && i < chord.length; i += 1) {
        safeRampParam(padOscs[i].frequency, chord[i], now);
      }
      if (bedFilter) {
        const cutoff =
          phaseId === 'cryo-sooth'
            ? 680
            : phaseId === 'glow-finish'
            ? 620
            : phaseId === 'pico-laser'
            ? 500
            : 540;
        safeRampParam(bedFilter.frequency, cutoff, now);
      }
      applyGainState();
    },

    playLaserPulse(params: LaserPulseAudioParams): void {
      if (!enabled || isEffectivelyPaused() || !ctx) return;
      if (params.blocked) {
        // Gentle clinical thermal-guard interlock double cue
        triggerTone(311.13, 277.18, 0.11, 0.055, 'triangle', 0);
        triggerTone(246.94, 220.0, 0.14, 0.05, 'triangle', 0.1);
        return;
      }

      const pitchHz = computeLaserPulsePitchHz(params.wavelengthNm, params.fluenceJcm2);
      const gain = computeFluenceHarmonicGain(params.fluenceJcm2);

      // Precision picosecond optical micro-ping + silky harmonic overtone
      triggerTone(pitchHz * 1.45, pitchHz, 0.095, gain, 'sine', 0);
      triggerTone(pitchHz * 2.0, pitchHz * 1.98, 0.19, gain * 0.42, 'triangle', 0.015);

      // Brief cryo mist swell immediately after laser pulse when cryogen is active
      if ((params.cryogenOn ?? cryogenActive) && mistGain) {
        const now = ctx.currentTime ?? 0;
        safeRampParam(mistGain.gain, 0.052, now);
        safeRampParam(mistGain.gain, activePhaseId === 'cryo-sooth' ? 0.036 : 0.014, now + 0.22);
      }
    },

    playPhaseTransition(phaseId: MedspaActivityPhaseId): void {
      activePhaseId = phaseId;
      if (!enabled || isEffectivelyPaused() || !ctx) return;
      this.setAmbientContext(phaseId, cryogenActive);
      const [firstHz, secondHz] = PHASE_TRANSITION_INTERVALS_HZ[phaseId];
      triggerTone(firstHz, firstHz, 0.28, 0.042, 'sine', 0);
      triggerTone(secondHz, secondHz, 0.42, 0.034, 'sine', 0.09);
    },

    playTourStopChime(stopIndex: number): void {
      if (!enabled || isEffectivelyPaused() || !ctx) return;
      const idx =
        ((Math.floor(stopIndex) % TOUR_STOP_CHIME_HZ.length) + TOUR_STOP_CHIME_HZ.length) %
        TOUR_STOP_CHIME_HZ.length;
      const rootHz = TOUR_STOP_CHIME_HZ[idx];
      triggerTone(rootHz, rootHz, 0.22, 0.034, 'sine', 0);
      triggerTone(rootHz * 1.5, rootHz * 1.5, 0.3, 0.024, 'sine', 0.06);
    },

    dispose(): void {
      if (disposed) return;
      disposed = true;
      enabled = false;

      if (attachGlobalLifecycle) {
        if (typeof document !== 'undefined') {
          document.removeEventListener('visibilitychange', handleVisibilityChange);
        }
        if (typeof window !== 'undefined') {
          window.removeEventListener('tvt:pause-bg-webgl', handleModalPause);
        }
      }

      for (const osc of padOscs) {
        try {
          osc.stop();
          osc.disconnect();
        } catch {
          // ignore
        }
      }
      padOscs = [];

      for (const node of [shimmerLfo, mistSource]) {
        if (!node) continue;
        try {
          node.stop();
          node.disconnect();
        } catch {
          // ignore
        }
      }
      shimmerLfo = null;
      mistSource = null;

      for (const node of [shimmerGain, bedFilter, bedGain, mistFilter, mistGain, masterGain]) {
        if (!node) continue;
        try {
          node.disconnect();
        } catch {
          // ignore
        }
      }
      shimmerGain = null;
      bedFilter = null;
      bedGain = null;
      mistFilter = null;
      mistGain = null;
      masterGain = null;

      if (ctx && typeof ctx.close === 'function') {
        void ctx.close().catch(() => {
          // ignore close rejection
        });
      }
      ctx = null;
      notify();
    },
  };
}
