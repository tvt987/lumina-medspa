import type { Currency, PackagePricingResult, Treatment } from '../types/clinical';

export const USD_EXCHANGE_RATE = 25_400;
export const MEMBER_COMBO_DISCOUNT_RATE = 0.15;
export const BOOKING_DEPOSIT_RATE = 0.1;

export function convertVndToUsd(amountVnd: number): number {
  if (!Number.isFinite(amountVnd) || amountVnd <= 0) {
    return 0;
  }
  return Math.round(amountVnd / USD_EXCHANGE_RATE);
}

export function formatCurrency(amountVnd: number, currency: Currency): string {
  const safeVnd = Math.max(0, Math.round(amountVnd));
  if (currency === 'USD') {
    const usd = convertVndToUsd(safeVnd);
    return `$${usd.toLocaleString('en-US')}`;
  }
  return `${safeVnd.toLocaleString('vi-VN')} VNĐ`;
}

export function calculatePackagePricing(
  treatments: Treatment[],
  memberComboOptIn: boolean
): PackagePricingResult {
  const uniqueMap = new Map<string, Treatment>();
  for (const item of treatments) {
    uniqueMap.set(item.id, item);
  }
  const uniqueItems = Array.from(uniqueMap.values());
  const subtotalVnd = uniqueItems.reduce((sum, item) => sum + item.priceVnd, 0);

  // Member combo -15% applies whenever 2+ clinical treatments are bundled OR explicit VIP combo protocol is opted in with >= 1 item
  const eligibleCombo = memberComboOptIn && uniqueItems.length >= 2;
  const discountRate = eligibleCombo ? MEMBER_COMBO_DISCOUNT_RATE : 0;
  const discountVnd = Math.round(subtotalVnd * discountRate);
  const finalVnd = Math.max(0, subtotalVnd - discountVnd);
  const depositVnd = Math.round(finalVnd * BOOKING_DEPOSIT_RATE);

  return {
    subtotalVnd,
    discountRate,
    discountVnd,
    finalVnd,
    depositVnd,
    memberComboApplied: eligibleCombo,
    itemCount: uniqueItems.length,
  };
}
