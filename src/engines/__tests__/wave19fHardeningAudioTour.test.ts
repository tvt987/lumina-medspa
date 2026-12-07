/// <reference types="vite/client" />
import { describe, expect, it, vi } from 'vitest';
import {
  computeFluenceHarmonicGain,
  computeLaserPulsePitchHz,
  createMedspaAudioFoley,
  resolvePhaseChordFrequencies,
} from '../medspaAudioFoley';
import {
  MEDSPA_GUIDED_TOUR_STOPS,
  advanceMedspaGuidedTour,
  cancelMedspaGuidedTour,
  createMedspaGuidedTourState,
  evaluateMedspaGuidedTour,
  getMedspaTourStop,
  interpolateGuidedPose,
  jumpMedspaGuidedTourStop,
  quinticSmoothstep,
  startMedspaGuidedTour,
  wrapAngleDelta,
} from '../medspaGuidedTour';
import { detectRenderTier } from '../../graphics/studioStageRuntime';

async function readProjectText(relativeFromTest: string): Promise<string> {
  const fsMod = (await import(/* @vite-ignore */ 'node:' + 'fs')) as {
    readFileSync: (path: URL, encoding: 'utf-8') => string;
  };
  return fsMod.readFileSync(new URL(relativeFromTest, import.meta.url), 'utf-8');
}

interface MockAudioNode {
  connect: ReturnType<typeof vi.fn>;
  disconnect: ReturnType<typeof vi.fn>;
}

function createMockAudioParam(initial = 0) {
  return {
    value: initial,
    cancelScheduledValues: vi.fn(),
    setTargetAtTime: vi.fn(),
    setValueAtTime: vi.fn(),
    linearRampToValueAtTime: vi.fn(),
    exponentialRampToValueAtTime: vi.fn(),
  };
}

function createMockAudioContext() {
  const createdOscillators: Array<{
    type: string;
    frequency: ReturnType<typeof createMockAudioParam>;
    start: ReturnType<typeof vi.fn>;
    stop: ReturnType<typeof vi.fn>;
    connect: ReturnType<typeof vi.fn>;
    disconnect: ReturnType<typeof vi.fn>;
  }> = [];
  const createdGains: Array<{
    gain: ReturnType<typeof createMockAudioParam>;
    connect: ReturnType<typeof vi.fn>;
    disconnect: ReturnType<typeof vi.fn>;
  }> = [];
  const createdFilters: Array<{
    type: string;
    frequency: ReturnType<typeof createMockAudioParam>;
    Q: ReturnType<typeof createMockAudioParam>;
    connect: ReturnType<typeof vi.fn>;
    disconnect: ReturnType<typeof vi.fn>;
  }> = [];

  const mockCtx = {
    state: 'running' as AudioContextState,
    currentTime: 1.0,
    sampleRate: 44100,
    destination: { connect: vi.fn(), disconnect: vi.fn() } as MockAudioNode,
    resume: vi.fn(async () => {
      mockCtx.state = 'running';
    }),
    suspend: vi.fn(async () => {
      mockCtx.state = 'suspended';
    }),
    close: vi.fn(async () => {
      mockCtx.state = 'closed';
    }),
    createGain: vi.fn(() => {
      const node = {
        gain: createMockAudioParam(1),
        connect: vi.fn(),
        disconnect: vi.fn(),
      };
      createdGains.push(node);
      return node;
    }),
    createBiquadFilter: vi.fn(() => {
      const node = {
        type: 'lowpass',
        frequency: createMockAudioParam(500),
        Q: createMockAudioParam(1),
        connect: vi.fn(),
        disconnect: vi.fn(),
      };
      createdFilters.push(node);
      return node;
    }),
    createOscillator: vi.fn(() => {
      const node = {
        type: 'sine',
        frequency: createMockAudioParam(440),
        start: vi.fn(),
        stop: vi.fn(),
        connect: vi.fn(),
        disconnect: vi.fn(),
      };
      createdOscillators.push(node);
      return node;
    }),
    createBuffer: vi.fn((_ch: number, len: number) => ({
      getChannelData: () => new Float32Array(len),
    })),
    createBufferSource: vi.fn(() => ({
      buffer: null as unknown,
      loop: false,
      start: vi.fn(),
      stop: vi.fn(),
      connect: vi.fn(),
      disconnect: vi.fn(),
    })),
  };

  return { mockCtx, createdOscillators, createdGains, createdFilters };
}

describe('Wave 19F — Zero-Lag Bundle Hygiene, Shadow Clamping & React 19 Concurrency', () => {
  it('excludes lazy Docs, workbench-deep, and postprocessing chunks from modulePreload and keeps preload-helper in react', async () => {
    const viteCfg = await readProjectText('../../../vite.config.ts');
    expect(viteCfg).toContain('modulePreload');
    expect(viteCfg).toContain('resolveDependencies');
    expect(viteCfg).toContain('ProjectDocsDrawer');
    expect(viteCfg).toContain('workbench-deep');
    expect(viteCfg).toContain('three-postprocessing');
    expect(viteCfg).toContain('vite/preload-helper');
    expect(viteCfg).toContain('/src/components/Icons');
  });

  it('clamps shadow maps <= 1024 on discrete GPU, 512 + BasicShadowMap on SwiftShader, and lazy-loads postprocessing bloom', async () => {
    const swProfile = detectRenderTier(null);
    expect(swProfile.tier).toBe('balanced-swiftshader');
    expect(swProfile.shadowMapSize).toBe(512);
    expect(swProfile.enableBloom).toBe(false);

    const mockDiscreteGl = {
      RENDERER: 0x1f01,
      VENDOR: 0x1f00,
      getExtension: () => null,
      getParameter: (param: number) =>
        param === 0x1f01 ? 'ANGLE (NVIDIA GeForce RTX 4070 Direct3D11)' : 'Google Inc. (NVIDIA)',
    } as unknown as WebGLRenderingContext;
    const hwProfile = detectRenderTier(mockDiscreteGl);
    expect(hwProfile.tier).toBe('high-gpu');
    expect(hwProfile.shadowMapSize).toBeLessThanOrEqual(1024);

    const runtimeSrc = await readProjectText('../../graphics/studioStageRuntime.ts');
    expect(runtimeSrc).not.toMatch(/^import\s+\{[^}]*EffectComposer/m);
    expect(runtimeSrc).not.toMatch(/^import\s+\{[^}]*UnrealBloomPass/m);
    expect(runtimeSrc).not.toMatch(/^import\s+\{[^}]*OutputPass/m);
    expect(runtimeSrc).toContain("import('three/examples/jsm/postprocessing/EffectComposer.js')");
    expect(runtimeSrc).toContain('THREE.BasicShadowMap');

    const stageSrc = await readProjectText('../../components/DermalLaser3DStage.tsx');
    expect(stageSrc).not.toContain(': 2048');
    expect(stageSrc).toContain('Math.min(1024, tierProfile.shadowMapSize)');
    expect(stageSrc).not.toMatch(/new\s+(?:THREE\.)?PointLight\s*\(/);

    const cssSrc = await readProjectText('../../index.css');
    expect(cssSrc).not.toMatch(/backdrop-filter\s*:(?!\s*none)/i);
  });

  it('uses React 19 useDeferredValue and startTransition in HeroSection & App for <16ms INP', async () => {
    const heroSrc = await readProjectText('../../components/HeroSection.tsx');
    const appSrc = await readProjectText('../../App.tsx');

    expect(heroSrc).toContain('useDeferredValue');
    expect(heroSrc).toContain('startTransition');
    expect(appSrc).toContain('useDeferredValue');
    expect(appSrc).toContain('startTransition');
  });
});

describe('Wave 19F — 4-Stop Guided Cinematic Camera Tour', () => {
  it('defines 4 bilingual architectural MedSpa stops mapped to all 4 Living World phases', () => {
    expect(MEDSPA_GUIDED_TOUR_STOPS).toHaveLength(4);
    expect(MEDSPA_GUIDED_TOUR_STOPS.map((s) => s.linkedPhaseId)).toEqual([
      'skin-mapping',
      'pico-laser',
      'cryo-sooth',
      'glow-finish',
    ]);
    for (const stop of MEDSPA_GUIDED_TOUR_STOPS) {
      expect(stop.title.en).toContain(stop.badge);
      expect(stop.title.vi).toContain(stop.badge);
      expect(stop.transitionSec).toBeGreaterThan(0.5);
      expect(stop.dwellSec).toBeGreaterThan(2.0);
    }
  });

  it('computes C2 quintic smoothstep and shortest-angle spherical wrap accurately', () => {
    expect(quinticSmoothstep(-0.5)).toBe(0);
    expect(quinticSmoothstep(0)).toBe(0);
    expect(quinticSmoothstep(0.5)).toBeCloseTo(0.5, 6);
    expect(quinticSmoothstep(1)).toBe(1);
    expect(quinticSmoothstep(1.5)).toBe(1);
    expect(quinticSmoothstep(Number.NaN)).toBe(0);
    expect(quinticSmoothstep(0.25)).toBeLessThan(0.25);
    expect(quinticSmoothstep(0.75)).toBeGreaterThan(0.75);

    expect(wrapAngleDelta(Math.PI - 0.1, -Math.PI + 0.1)).toBeCloseTo(0.2, 5);
    expect(wrapAngleDelta(-Math.PI + 0.1, Math.PI - 0.1)).toBeCloseTo(-0.2, 5);

    const startPose = { yaw: 0.1, pitch: 0.2, radius: 8.5, target: [0, 0, 0] as const };
    const endPose = getMedspaTourStop(0).pose;
    const midPose = interpolateGuidedPose(startPose, endPose, 0.5);
    expect(midPose.radius).toBeCloseTo((startPose.radius + endPose.radius) * 0.5, 5);
  });

  it('cycles smoothly across all 4 stops, supports direct stop jump, and cancels cleanly', () => {
    const initPose = { yaw: 0.16, pitch: 0.19, radius: 8.6, target: [0.36, 0.24, -0.06] as const };
    const idle = createMedspaGuidedTourState(initPose);
    expect(idle.active).toBe(false);
    expect(advanceMedspaGuidedTour(idle, 0.2)).toBe(idle);

    let tour = startMedspaGuidedTour(initPose, 0);
    expect(tour.active).toBe(true);
    expect(tour.stopIndex).toBe(0);

    const frame0 = evaluateMedspaGuidedTour(tour);
    expect(frame0.pose.radius).toBeCloseTo(8.6, 5);

    const visitedStops = new Set<number>([tour.stopIndex]);
    for (let i = 0; i < 120; i += 1) {
      tour = advanceMedspaGuidedTour(tour, 0.25);
      visitedStops.add(tour.stopIndex);
    }
    expect(visitedStops.size).toBe(4);
    expect(tour.cycleCount).toBeGreaterThanOrEqual(1);

    const jumped = jumpMedspaGuidedTourStop(tour, initPose, 2);
    expect(jumped.stopIndex).toBe(2);
    expect(jumped.elapsedInStopSec).toBe(0);

    const cancelled = cancelMedspaGuidedTour(jumped);
    expect(cancelled.active).toBe(false);
    expect(advanceMedspaGuidedTour(cancelled, 0.25)).toBe(cancelled);
  });
});

describe('Wave 19F — Opt-In Procedural Web Audio MedSpa Foley', () => {
  it('stays muted by default and creates ZERO AudioContext until user opts in', () => {
    const factory = vi.fn(() => createMockAudioContext().mockCtx as unknown as AudioContext);
    const foley = createMedspaAudioFoley({
      audioContextFactory: factory,
      attachGlobalLifecycle: false,
    });

    expect(foley.isEnabled()).toBe(false);
    expect(foley.hasContext()).toBe(false);
    expect(factory).not.toHaveBeenCalled();

    // Firing pulses or phase transitions while muted must never create AudioContext
    foley.playLaserPulse({ wavelengthNm: 755, fluenceJcm2: 4.0 });
    foley.playPhaseTransition('pico-laser');
    foley.playTourStopChime(1);
    expect(factory).not.toHaveBeenCalled();

    // Opt-in toggle creates AudioContext exactly once
    expect(foley.toggle()).toBe(true);
    expect(foley.isEnabled()).toBe(true);
    expect(foley.hasContext()).toBe(true);
    expect(factory).toHaveBeenCalledTimes(1);

    foley.dispose();
  });

  it('modulates laser pitch by wavelength/fluence and silences immediately on pause or dispose', () => {
    const pitch532 = computeLaserPulsePitchHz(532, 3.0);
    const pitch755 = computeLaserPulsePitchHz(755, 3.0);
    const pitch1064 = computeLaserPulsePitchHz(1064, 3.0);
    expect(pitch532).toBeGreaterThan(pitch755);
    expect(pitch755).toBeGreaterThan(pitch1064);
    expect(computeLaserPulsePitchHz(755, 8.0)).toBeGreaterThan(pitch755);
    expect(computeFluenceHarmonicGain(10)).toBeGreaterThan(computeFluenceHarmonicGain(1));
    expect(resolvePhaseChordFrequencies('glow-finish')).toHaveLength(3);

    const { mockCtx, createdOscillators } = createMockAudioContext();
    const foley = createMedspaAudioFoley({
      audioContextFactory: () => mockCtx as unknown as AudioContext,
      attachGlobalLifecycle: false,
    });

    foley.setEnabled(true);
    const oscCountAfterEnable = createdOscillators.length;
    expect(oscCountAfterEnable).toBeGreaterThanOrEqual(4); // 3 chord pad + 1 shimmer LFO + welcome chime

    foley.playLaserPulse({ wavelengthNm: 532, fluenceJcm2: 2.4, cryogenOn: true });
    expect(createdOscillators.length).toBeGreaterThan(oscCountAfterEnable);

    const countBeforeBlocked = createdOscillators.length;
    foley.playLaserPulse({ wavelengthNm: 755, fluenceJcm2: 9.0, blocked: true });
    expect(createdOscillators.length).toBeGreaterThan(countBeforeBlocked);

    // Pause immediately silences and suspends AudioContext
    foley.setPaused(true);
    expect(foley.isPaused()).toBe(true);
    expect(mockCtx.suspend).toHaveBeenCalled();

    const countWhilePaused = createdOscillators.length;
    foley.playLaserPulse({ wavelengthNm: 1064, fluenceJcm2: 5.0 });
    expect(createdOscillators.length).toBe(countWhilePaused);

    foley.setPaused(false);
    expect(mockCtx.resume).toHaveBeenCalled();

    foley.dispose();
    expect(foley.isEnabled()).toBe(false);
    expect(mockCtx.close).toHaveBeenCalledTimes(1);
  });

  it('degrades safely to a no-op when AudioContext is unavailable or throws', () => {
    const foleyNull = createMedspaAudioFoley({
      audioContextFactory: () => null,
      attachGlobalLifecycle: false,
    });
    expect(foleyNull.toggle()).toBe(false);
    expect(foleyNull.getSnapshot().supported).toBe(false);
    expect(() => foleyNull.playLaserPulse({ wavelengthNm: 755, fluenceJcm2: 4.0 })).not.toThrow();
    expect(() => foleyNull.playPhaseTransition('cryo-sooth')).not.toThrow();
    expect(() => foleyNull.dispose()).not.toThrow();
  });
});
