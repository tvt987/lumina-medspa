import type {
  BundleDiscountTier,
  BundleLineItem,
  Currency,
  InstallmentMonths,
  InstallmentPlanResult,
  PackagePricingResult,
  Treatment,
  VipBundlePricingResult,
} from '../types/clinical';

export const USD_EXCHANGE_RATE = 25_400;
export const MEMBER_COMBO_DISCOUNT_RATE = 0.15;
export const BUNDLE_TIER_2_DISCOUNT_RATE = 0.1;
export const BUNDLE_TIER_3_DISCOUNT_RATE = 0.15;
export const BOOKING_DEPOSIT_RATE = 0.1;
export const INSTALLMENT_TERMS: readonly InstallmentMonths[] = [3, 6, 12] as const;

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

/**
 * v2.0 VIP Treatment Plan & Multi-Session Bundle Pricing Engine.
 * - 1 treatment (1 session): standard clinical rate (0% discount)
 * - 2 treatments or 2 total sessions: -10% Multi-Protocol Package discount
 * - 3+ treatments or 3+ total sessions: -15% VIP Master Suite discount
 */
export function calculateVipBundlePlan(
  items: BundleLineItem[],
  applyPackagePrivilege = true
): VipBundlePricingResult {
  const merged = new Map<string, { treatment: Treatment; sessions: number }>();

  for (const entry of items) {
    const clampedSessions = Math.max(1, Math.min(6, Math.round(entry.sessions || 1)));
    const existing = merged.get(entry.treatment.id);
    if (existing) {
      existing.sessions = Math.max(existing.sessions, clampedSessions);
    } else {
      merged.set(entry.treatment.id, {
        treatment: entry.treatment,
        sessions: clampedSessions,
      });
    }
  }

  const lineItems = Array.from(merged.values()).map(({ treatment, sessions }) => ({
    treatment,
    sessions,
    lineSubtotalVnd: treatment.priceVnd * sessions,
  }));

  const distinctTreatmentCount = lineItems.length;
  const totalSessions = lineItems.reduce((sum, li) => sum + li.sessions, 0);
  const totalDurationMinutes = lineItems.reduce(
    (sum, li) => sum + li.treatment.durationMinutes * li.sessions,
    0
  );
  const subtotalVnd = lineItems.reduce((sum, li) => sum + li.lineSubtotalVnd, 0);

  const qualifyingUnits = Math.max(distinctTreatmentCount, totalSessions);

  let discountTier: BundleDiscountTier = 'single';
  let discountRate = 0;

  if (applyPackagePrivilege && qualifyingUnits >= 3) {
    discountTier = 'vip-15';
    discountRate = BUNDLE_TIER_3_DISCOUNT_RATE;
  } else if (applyPackagePrivilege && qualifyingUnits >= 2) {
    discountTier = 'duo-10';
    discountRate = BUNDLE_TIER_2_DISCOUNT_RATE;
  }

  const discountVnd = Math.round(subtotalVnd * discountRate);
  const finalVnd = Math.max(0, subtotalVnd - discountVnd);
  const depositVnd = Math.round(finalVnd * BOOKING_DEPOSIT_RATE);
  const remainingBalanceVnd = Math.max(0, finalVnd - depositVnd);

  return {
    lineItems,
    distinctTreatmentCount,
    totalSessions,
    totalDurationMinutes,
    subtotalVnd,
    discountTier,
    discountRate,
    discountVnd,
    finalVnd,
    depositVnd,
    remainingBalanceVnd,
  };
}

/**
 * 0% APR Swiss Medical Installment Simulator (3 / 6 / 12 months).
 * Computes monthly payments on financed balance (after 10% VietQR deposit)
 * and ensures exact Dong reconciliation on the final installment month.
 */
export function calculateInstallmentPlan(
  finalVnd: number,
  depositVnd: number,
  months: InstallmentMonths
): InstallmentPlanResult {
  const safeFinal = Math.max(0, Math.round(Number.isFinite(finalVnd) ? finalVnd : 0));
  const safeDeposit = Math.max(
    0,
    Math.min(safeFinal, Math.round(Number.isFinite(depositVnd) ? depositVnd : 0))
  );
  const financedVnd = Math.max(0, safeFinal - safeDeposit);
  const monthlyVnd = Math.floor(financedVnd / months);
  const finalMonthVnd = financedVnd - monthlyVnd * (months - 1);
  const fullPackageMonthlyVnd = Math.round(safeFinal / months);

  return {
    months,
    apr: 0,
    finalVnd: safeFinal,
    depositVnd: safeDeposit,
    financedVnd,
    monthlyVnd,
    finalMonthVnd,
    fullPackageMonthlyVnd,
  };
}

export function bundlePricingToPackageResult(
  bundle: VipBundlePricingResult
): PackagePricingResult {
  return {
    subtotalVnd: bundle.subtotalVnd,
    discountRate: bundle.discountRate,
    discountVnd: bundle.discountVnd,
    finalVnd: bundle.finalVnd,
    depositVnd: bundle.depositVnd,
    memberComboApplied: bundle.discountRate > 0,
    itemCount: bundle.distinctTreatmentCount,
  };
}
