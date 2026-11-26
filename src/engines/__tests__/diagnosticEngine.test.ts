import { describe, expect, it } from 'vitest';
import { DOCTORS } from '../../data/clinicalData';
import { computeDiagnosticProtocol } from '../diagnosticEngine';

describe('diagnosticEngine', () => {
  it('recommends Express Smile & Luminance protocol for 7-day timeline', () => {
    const rec = computeDiagnosticProtocol({
      goal: 'smile-aesthetics',
      timeline: 'express-7d',
      budget: 'executive',
    });

    expect(rec.protocolCode).toBe('LUM-AI-S01');
    expect(rec.primaryTreatment.id).toBe('swiss-gbt-whitening');
    expect(rec.complementaryTreatment.id).toBe('hydrafacial-md');
    expect(rec.pricing.memberComboApplied).toBe(true);
    expect(rec.pricing.discountRate).toBe(0.15);
  });

  it('recommends Swiss Veneer E.max suite for bespoke smile aesthetics', () => {
    const rec = computeDiagnosticProtocol({
      goal: 'smile-aesthetics',
      timeline: 'gradual-90d',
      budget: 'bespoke',
    });

    expect(rec.protocolCode).toBe('LUM-AI-S02');
    expect(rec.primaryTreatment.id).toBe('veneer-emax');
    expect(rec.matchScore).toBeGreaterThanOrEqual(96);
  });

  it('recommends Invisalign Diamond 3D for alignment goal', () => {
    const rec = computeDiagnosticProtocol({
      goal: 'alignment',
      timeline: 'gradual-90d',
      budget: 'executive',
    });

    expect(rec.protocolCode).toBe('LUM-AI-A01');
    expect(rec.primaryTreatment.id).toBe('invisalign-diamond');
    expect(rec.recommendedDoctorId).toBe('dr-marc-nguyen');
  });

  it('routes sensitive skin radiance goal to Sylfirm X + Exosome protocol', () => {
    const rec = computeDiagnosticProtocol({
      goal: 'radiance',
      timeline: 'sensitive-care',
      budget: 'executive',
    });

    expect(rec.protocolCode).toBe('LUM-AI-D02');
    expect(rec.primaryTreatment.id).toBe('sylfirm-exosome');
    expect(rec.complementaryTreatment.id).toBe('hydrafacial-md');
  });

  it('routes essential radiance budget to HydraFacial + PicoSure Pro', () => {
    const rec = computeDiagnosticProtocol({
      goal: 'radiance',
      timeline: 'express-7d',
      budget: 'essential',
    });

    expect(rec.protocolCode).toBe('LUM-AI-D01');
    expect(rec.primaryTreatment.id).toBe('hydrafacial-md');
    expect(rec.complementaryTreatment.id).toBe('picosure-pro');
  });

  it('routes bespoke anti-aging to dual-layer Ultherapy Prime + Thermage FLX', () => {
    const rec = computeDiagnosticProtocol({
      goal: 'anti-aging',
      timeline: 'gradual-90d',
      budget: 'bespoke',
    });

    expect(rec.protocolCode).toBe('LUM-AI-R02');
    expect(rec.primaryTreatment.id).toBe('ultherapy-prime');
    expect(rec.complementaryTreatment.id).toBe('thermage-flx');
    expect(rec.recommendedDoctorId).toBe('dr-julian-le');
  });

  it('always pairs distinct primary and complementary services with valid lead doctor', () => {
    const goals = ['smile-aesthetics', 'alignment', 'radiance', 'anti-aging'] as const;
    const timelines = ['express-7d', 'gradual-90d', 'sensitive-care'] as const;
    const budgets = ['essential', 'executive', 'bespoke'] as const;

    for (const goal of goals) {
      for (const timeline of timelines) {
        for (const budget of budgets) {
          const rec = computeDiagnosticProtocol({ goal, timeline, budget });
          expect(rec.primaryTreatment.id).not.toBe(rec.complementaryTreatment.id);
          expect(DOCTORS.some((d) => d.id === rec.recommendedDoctorId)).toBe(true);
          expect(rec.pricing.finalVnd).toBeLessThan(rec.pricing.subtotalVnd);
        }
      }
    }
  });
});
