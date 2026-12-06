import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PHASE_DURATION_SEC,
  MAX_DIRECTOR_DT_SEC,
  MEDSPA_ACTIVITY_PHASES,
  advanceMedspaDirector,
  computePhaseTelemetrySnapshot,
  createMedspaDirectorState,
  getActivityPhaseSpec,
  getNextActivityPhaseId,
  selectMedspaActivityPhase,
  toggleMedspaAutoCycle,
} from '../medspaActivityDirector';

describe('Wave 18 Living World — MedSpa Activity Director', () => {
  it('defines 4 bilingual clinical choreography phases in sequence with valid rig targets', () => {
    expect(MEDSPA_ACTIVITY_PHASES).toHaveLength(4);
    expect(MEDSPA_ACTIVITY_PHASES.map((p) => p.id)).toEqual([
      'skin-mapping',
      'pico-laser',
      'cryo-sooth',
      'glow-finish',
    ]);

    for (const phase of MEDSPA_ACTIVITY_PHASES) {
      expect(phase.label.en.length).toBeGreaterThan(3);
      expect(phase.label.vi.length).toBeGreaterThan(3);
      expect(phase.actorStatus.en.length).toBeGreaterThan(8);
      expect(phase.actorStatus.vi.length).toBeGreaterThan(8);
      expect(phase.durationSec).toBe(DEFAULT_PHASE_DURATION_SEC);
    }

    const pico = getActivityPhaseSpec('pico-laser');
    expect(pico.label.en).toContain('Pico');
    expect(pico.label.vi).toContain('Pico');
    expect(pico.rigTargets.laserSweepIntensity).toBe(1.0);
  });

  it('cycles next phase ids deterministically around the 4-phase clinical loop', () => {
    expect(getNextActivityPhaseId('skin-mapping')).toBe('pico-laser');
    expect(getNextActivityPhaseId('pico-laser')).toBe('cryo-sooth');
    expect(getNextActivityPhaseId('cryo-sooth')).toBe('glow-finish');
    expect(getNextActivityPhaseId('glow-finish')).toBe('skin-mapping');
  });

  it('transitions immediately on manual phase selection and pauses auto-cycle by default', () => {
    const initial = createMedspaDirectorState('skin-mapping', true);
    expect(initial.phaseId).toBe('skin-mapping');
    expect(initial.autoCycle).toBe(true);

    const moved = advanceMedspaDirector(initial, 0.04);
    expect(moved.phaseElapsedSec).toBeCloseTo(0.04, 5);

    const selected = selectMedspaActivityPhase(moved, 'pico-laser');
    expect(selected.phaseId).toBe('pico-laser');
    expect(selected.autoCycle).toBe(false);
    expect(selected.phaseElapsedSec).toBe(0);

    const toggled = toggleMedspaAutoCycle(selected);
    expect(toggled.autoCycle).toBe(true);

    const keepAuto = selectMedspaActivityPhase(toggled, 'cryo-sooth', false);
    expect(keepAuto.phaseId).toBe('cryo-sooth');
    expect(keepAuto.autoCycle).toBe(true);
  });

  it('clamps large frame delta spikes to MAX_DIRECTOR_DT_SEC and ignores invalid dt', () => {
    const state = createMedspaDirectorState('skin-mapping', true);
    expect(advanceMedspaDirector(state, 0)).toBe(state);
    expect(advanceMedspaDirector(state, -0.5)).toBe(state);
    expect(advanceMedspaDirector(state, Number.NaN)).toBe(state);

    const afterSpike = advanceMedspaDirector(state, 4.5);
    expect(afterSpike.phaseElapsedSec).toBeCloseTo(MAX_DIRECTOR_DT_SEC, 6);
    expect(afterSpike.totalElapsedSec).toBeCloseTo(MAX_DIRECTOR_DT_SEC, 6);
  });

  it('auto-cycles cleanly across all 4 phases and increments cycleCount on full wrap', () => {
    let state = createMedspaDirectorState('skin-mapping', true);
    const seenPhases = new Set([state.phaseId]);

    // 4 phases * 8.0s = 32.0s; advance in 0.05s clamped steps (660 steps = 33.0s)
    for (let i = 0; i < 660; i += 1) {
      state = advanceMedspaDirector(state, 0.05);
      seenPhases.add(state.phaseId);
    }

    expect(seenPhases.size).toBe(4);
    expect(state.cycleCount).toBe(1);
    expect(state.phaseId).toBe('skin-mapping');
  });

  it('holds active phase indefinitely when autoCycle is disabled', () => {
    let state = selectMedspaActivityPhase(
      createMedspaDirectorState('skin-mapping', true),
      'cryo-sooth',
      true,
    );
    for (let i = 0; i < 300; i += 1) {
      state = advanceMedspaDirector(state, 0.05);
    }
    expect(state.phaseId).toBe('cryo-sooth');
    expect(state.cycleCount).toBe(0);
    expect(state.phaseElapsedSec).toBeCloseTo(15.0, 2);
  });

  it('computes clinically grounded diagnostic stand telemetry across phases and Fitzpatrick phototypes', () => {
    const mapFitz1 = computePhaseTelemetrySnapshot('skin-mapping', 1, 2, 0.5);
    const mapFitz5 = computePhaseTelemetrySnapshot('skin-mapping', 5, 2, 0.5);
    expect(mapFitz5.melaninIndex).toBeGreaterThan(mapFitz1.melaninIndex);

    const cryo = computePhaseTelemetrySnapshot('cryo-sooth', 3, 6, 0.6);
    const pico = computePhaseTelemetrySnapshot('pico-laser', 3, 6, 0.6);
    const glow = computePhaseTelemetrySnapshot('glow-finish', 3, 12, 1.0);

    expect(cryo.surfaceTempC).toBeLessThan(20);
    expect(pico.surfaceTempC).toBeGreaterThan(cryo.surfaceTempC);
    expect(glow.hydrationPct).toBeGreaterThanOrEqual(98);
    expect(glow.collagenRenewalPct).toBeGreaterThan(mapFitz1.collagenRenewalPct);
    expect(glow.scanProgressPct).toBe(100);
  });
});
