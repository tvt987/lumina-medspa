import { describe, expect, it } from 'vitest';
import {
  TECHCOMBANK_VIETQR,
  buildEmvVietQrPayload,
  buildVietQrDeposit,
  buildVietQrImageUrl,
  computeCrc16Ccitt,
  sanitizeVietQrMemo,
} from '../vietQrEngine';

describe('vietQrEngine', () => {
  it('configures authentic Techcombank VIP beneficiary coordinates', () => {
    expect(TECHCOMBANK_VIETQR.bankBin).toBe('970407');
    expect(TECHCOMBANK_VIETQR.accountNumber).toBe('19077742964012');
    expect(TECHCOMBANK_VIETQR.accountName).toBe('TRUONG VAN TINH');
  });

  it('computes canonical ISO/IEC 13239 CRC-16/CCITT-FALSE checksum', () => {
    expect(computeCrc16Ccitt('123456789')).toBe('29B1');
  });

  it('sanitizes Vietnamese diacritics and potential XSS payloads out of transfer memos', () => {
    expect(sanitizeVietQrMemo('Đặt cọc <script>alert(1)</script> LUM-2026-AB12')).toBe(
      'DAT COC SCRIPT ALERT 1 SCRIPT LUM-2026-AB12'
    );
    expect(sanitizeVietQrMemo('   ')).toBe('LUMINA VIP DEPOSIT');
    expect(sanitizeVietQrMemo('A'.repeat(120)).length).toBeLessThanOrEqual(50);
  });

  it('encodes a valid dynamic EMVCo NAPAS 247 VietQR payload with verified trailing CRC', () => {
    const payload = buildEmvVietQrPayload({
      amountVnd: 12_800_000,
      memo: 'LUM-2026-ABCD DEPOSIT',
    });

    expect(payload.startsWith('000201010212')).toBe(true);
    expect(payload).toContain('A000000727');
    expect(payload).toContain('970407');
    expect(payload).toContain('19077742964012');
    expect(payload).toContain('QRIBFTTA');
    expect(payload).toContain('5303704');
    expect(payload).toContain('540812800000');
    expect(payload).toContain('5802VN');

    const bodyWithoutCrc = payload.slice(0, -4);
    const trailingCrc = payload.slice(-4);
    expect(trailingCrc).toBe(computeCrc16Ccitt(bodyWithoutCrc));
  });

  it('builds a live Techcombank VietQR SVG quick-link URL with exact deposit query params', () => {
    const url = buildVietQrImageUrl({
      amountVnd: 6_800_000,
      memo: 'LUM-2026-9XYZ DEPOSIT',
    });

    const parsed = new URL(url);
    expect(parsed.origin).toBe('https://img.vietqr.io');
    expect(parsed.pathname).toBe('/image/970407-19077742964012-compact2.svg');
    expect(parsed.searchParams.get('amount')).toBe('6800000');
    expect(parsed.searchParams.get('addInfo')).toBe('LUM-2026-9XYZ DEPOSIT');
    expect(parsed.searchParams.get('accountName')).toBe('TRUONG VAN TINH');
  });

  it('falls back cleanly to static VietQR when amount is zero or negative', () => {
    const details = buildVietQrDeposit({ amountVnd: -500, memo: 'LUMINA TEST' });
    expect(details.amountVnd).toBe(0);
    expect(details.emvPayload.startsWith('000201010211')).toBe(true);
    expect(details.imageUrl).not.toContain('amount=');
  });
});
