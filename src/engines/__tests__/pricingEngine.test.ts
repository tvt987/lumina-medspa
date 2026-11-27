import { describe, expect, it } from 'vitest';
import { TREATMENTS } from '../../data/clinicalData';
import {
  BOOKING_DEPOSIT_RATE,
  BUNDLE_TIER_2_DISCOUNT_RATE,
  BUNDLE_TIER_3_DISCOUNT_RATE,
  INSTALLMENT_TERMS,
  MEMBER_COMBO_DISCOUNT_RATE,
  USD_EXCHANGE_RATE,
  bundlePricingToPackageResult,
  calculateInstallmentPlan,
  calculatePackagePricing,
  calculateVipBundlePlan,
  convertVndToUsd,
  formatCurrency,
} from '../pricingEngine';

describe('pricingEngine', () => {
  it('converts VND to USD accurately using clinical exchange rate', () => {
    expect(convertVndToUsd(USD_EXCHANGE_RATE * 100)).toBe(100);
    expect(convertVndToUsd(128_000_000)).toBe(Math.round(128_000_000 / USD_EXCHANGE_RATE));
  });

  it('guards against zero, negative, and non-finite VND values', () => {
    expect(convertVndToUsd(0)).toBe(0);
    expect(convertVndToUsd(-500_000)).toBe(0);
    expect(convertVndToUsd(Number.NaN)).toBe(0);
  });

  it('formats VND and USD cleanly with tabular locale grouping', () => {
    expect(formatCurrency(18_500_000, 'VND')).toContain('VNĐ');
    expect(formatCurrency(18_500_000, 'VND')).toMatch(/18[.,]500[.,]000 VNĐ/);
    expect(formatCurrency(25_400_000, 'USD')).toBe('$1,000');
  });

  it('calculates single-treatment pricing with zero combo discount', () => {
    const veneer = TREATMENTS[0];
    const result = calculatePackagePricing([veneer], true);
    expect(result.itemCount).toBe(1);
    expect(result.subtotalVnd).toBe(veneer.priceVnd);
    expect(result.memberComboApplied).toBe(false);
    expect(result.discountVnd).toBe(0);
    expect(result.finalVnd).toBe(veneer.priceVnd);
    expect(result.depositVnd).toBe(Math.round(veneer.priceVnd * BOOKING_DEPOSIT_RATE));
  });

  it('applies exact 15% Lumina Member Combo discount when 2+ services are bundled', () => {
    const combo = [TREATMENTS[0], TREATMENTS[3]];
    const subtotal = combo[0].priceVnd + combo[1].priceVnd;
    const result = calculatePackagePricing(combo, true);

    expect(result.itemCount).toBe(2);
    expect(result.memberComboApplied).toBe(true);
    expect(result.discountRate).toBe(MEMBER_COMBO_DISCOUNT_RATE);
    expect(result.discountVnd).toBe(Math.round(subtotal * 0.15));
    expect(result.finalVnd).toBe(subtotal - result.discountVnd);
  });

  it('respects memberComboOptIn = false even with multiple treatments', () => {
    const combo = [TREATMENTS[0], TREATMENTS[2]];
    const result = calculatePackagePricing(combo, false);
    expect(result.memberComboApplied).toBe(false);
    expect(result.discountVnd).toBe(0);
    expect(result.finalVnd).toBe(combo[0].priceVnd + combo[1].priceVnd);
  });

  it('deduplicates repeated treatment IDs in package pricing', () => {
    const dup = [TREATMENTS[1], TREATMENTS[1]];
    const result = calculatePackagePricing(dup, true);
    expect(result.itemCount).toBe(1);
    expect(result.subtotalVnd).toBe(TREATMENTS[1].priceVnd);
    expect(result.memberComboApplied).toBe(false);
  });

  it('handles empty treatment list safely', () => {
    const result = calculatePackagePricing([], true);
    expect(result.subtotalVnd).toBe(0);
    expect(result.finalVnd).toBe(0);
    expect(result.depositVnd).toBe(0);
    expect(result.memberComboApplied).toBe(false);
  });

  it('applies tiered -10% package discount for 2 combined treatments in VIP Bundle Estimator', () => {
    const duo = [
      { treatment: TREATMENTS[2], sessions: 1 },
      { treatment: TREATMENTS[5], sessions: 1 },
    ];
    const expectedSubtotal = TREATMENTS[2].priceVnd + TREATMENTS[5].priceVnd;
    const result = calculateVipBundlePlan(duo, true);

    expect(result.distinctTreatmentCount).toBe(2);
    expect(result.discountTier).toBe('duo-10');
    expect(result.discountRate).toBe(BUNDLE_TIER_2_DISCOUNT_RATE);
    expect(result.discountVnd).toBe(Math.round(expectedSubtotal * 0.1));
    expect(result.finalVnd).toBe(expectedSubtotal - result.discountVnd);
    expect(result.depositVnd).toBe(Math.round(result.finalVnd * BOOKING_DEPOSIT_RATE));
    expect(result.remainingBalanceVnd).toBe(result.finalVnd - result.depositVnd);
  });

  it('applies tiered -15% VIP Master Suite discount when 3+ treatments are combined', () => {
    const trio = [
      { treatment: TREATMENTS[0], sessions: 1 },
      { treatment: TREATMENTS[3], sessions: 1 },
      { treatment: TREATMENTS[5], sessions: 1 },
    ];
    const expectedSubtotal =
      TREATMENTS[0].priceVnd + TREATMENTS[3].priceVnd + TREATMENTS[5].priceVnd;
    const result = calculateVipBundlePlan(trio, true);

    expect(result.distinctTreatmentCount).toBe(3);
    expect(result.discountTier).toBe('vip-15');
    expect(result.discountRate).toBe(BUNDLE_TIER_3_DISCOUNT_RATE);
    expect(result.discountVnd).toBe(Math.round(expectedSubtotal * 0.15));
    expect(result.finalVnd).toBe(expectedSubtotal - result.discountVnd);
  });

  it('rewards multi-session treatment plans with -10% (2x) and -15% (3x) package tiers', () => {
    const twoSessions = calculateVipBundlePlan([{ treatment: TREATMENTS[3], sessions: 2 }], true);
    expect(twoSessions.totalSessions).toBe(2);
    expect(twoSessions.discountTier).toBe('duo-10');
    expect(twoSessions.discountRate).toBe(0.1);

    const threeSessions = calculateVipBundlePlan([{ treatment: TREATMENTS[3], sessions: 3 }], true);
    expect(threeSessions.totalSessions).toBe(3);
    expect(threeSessions.discountTier).toBe('vip-15');
    expect(threeSessions.discountRate).toBe(0.15);
    expect(threeSessions.subtotalVnd).toBe(TREATMENTS[3].priceVnd * 3);
  });

  it('simulates 0% APR medical installments across 3, 6, and 12 months with exact VND reconciliation', () => {
    const finalVnd = 115_200_000;
    const depositVnd = 11_520_000;

    for (const term of INSTALLMENT_TERMS) {
      const plan = calculateInstallmentPlan(finalVnd, depositVnd, term);
      expect(plan.apr).toBe(0);
      expect(plan.months).toBe(term);
      expect(plan.financedVnd).toBe(finalVnd - depositVnd);
      expect(plan.monthlyVnd * (term - 1) + plan.finalMonthVnd).toBe(plan.financedVnd);
      expect(plan.monthlyVnd).toBeGreaterThan(0);
    }
  });

  it('converts VIP bundle results cleanly to PackagePricingResult for booking persistence', () => {
    const bundle = calculateVipBundlePlan(
      [
        { treatment: TREATMENTS[6], sessions: 1 },
        { treatment: TREATMENTS[7], sessions: 1 },
      ],
      true
    );
    const pkg = bundlePricingToPackageResult(bundle);
    expect(pkg.memberComboApplied).toBe(true);
    expect(pkg.discountRate).toBe(0.1);
    expect(pkg.finalVnd).toBe(bundle.finalVnd);
    expect(pkg.depositVnd).toBe(bundle.depositVnd);
  });
});
