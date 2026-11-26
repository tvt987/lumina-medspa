import { describe, expect, it } from 'vitest';
import { TREATMENTS } from '../../data/clinicalData';
import {
  BOOKING_DEPOSIT_RATE,
  MEMBER_COMBO_DISCOUNT_RATE,
  USD_EXCHANGE_RATE,
  calculatePackagePricing,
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
});
