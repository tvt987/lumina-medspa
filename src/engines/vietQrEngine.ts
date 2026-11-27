import type { VietQrDepositDetails } from '../types/clinical';

export const TECHCOMBANK_VIETQR = {
  bankBin: '970407',
  bankCode: 'TCB',
  bankShortName: 'Techcombank',
  bankFullNameVi: 'Ngân hàng TMCP Kỹ Thương Việt Nam (Techcombank)',
  bankFullNameEn: 'Vietnam Technological and Commercial Joint Stock Bank (Techcombank)',
  accountNumber: '19077742964012',
  accountName: 'TRUONG VAN TINH',
  template: 'compact2',
} as const;

const MAX_MEMO_LENGTH = 50;

/**
 * Strips diacritics and non-ASCII/unsafe characters to produce a NAPAS 247 compliant
 * and strictly XSS-safe transfer description.
 */
export function sanitizeVietQrMemo(raw: string): string {
  const normalized = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, (ch) => (ch === 'đ' ? 'd' : 'D'))
    .toUpperCase()
    .replace(/[^A-Z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!normalized) {
    return 'LUMINA VIP DEPOSIT';
  }

  return normalized.slice(0, MAX_MEMO_LENGTH).trim();
}

function tlv(tag: string, value: string): string {
  const length = String(value.length).padStart(2, '0');
  return `${tag}${length}${value}`;
}

/**
 * Computes ISO/IEC 13239 CRC-16/CCITT-FALSE checksum (poly 0x1021, init 0xFFFF)
 * required by EMVCo QR Code / VietQR NAPAS 247 specification.
 */
export function computeCrc16Ccitt(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let bit = 0; bit < 8; bit++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

/**
 * Encodes a standards-compliant EMVCo NAPAS 247 VietQR payload string
 * for Techcombank BIN 970407 / Account 19077742964012.
 */
export function buildEmvVietQrPayload(params: {
  amountVnd: number;
  memo: string;
}): string {
  const safeAmount = Math.max(0, Math.round(Number.isFinite(params.amountVnd) ? params.amountVnd : 0));
  const safeMemo = sanitizeVietQrMemo(params.memo);

  const bankAndAccount =
    tlv('00', TECHCOMBANK_VIETQR.bankBin) +
    tlv('01', TECHCOMBANK_VIETQR.accountNumber);

  const merchantAccountInfo =
    tlv('00', 'A000000727') +
    tlv('01', bankAndAccount) +
    tlv('02', 'QRIBFTTA');

  const segments: string[] = [
    tlv('00', '01'), // Payload Format Indicator
    tlv('01', safeAmount > 0 ? '12' : '11'), // 12 = Dynamic QR, 11 = Static QR
    tlv('38', merchantAccountInfo),
    tlv('53', '704'), // Currency VND (ISO 4217)
  ];

  if (safeAmount > 0) {
    segments.push(tlv('54', String(safeAmount)));
  }

  segments.push(tlv('58', 'VN'));
  segments.push(tlv('62', tlv('08', safeMemo)));

  const unsigned = `${segments.join('')}6304`;
  const crc = computeCrc16Ccitt(unsigned);
  return `${unsigned}${crc}`;
}

/**
 * Builds the live Techcombank VietQR SVG quick-link URL with exact deposit amount,
 * transfer memo, and beneficiary name.
 */
export function buildVietQrImageUrl(params: {
  amountVnd: number;
  memo: string;
}): string {
  const safeAmount = Math.max(0, Math.round(Number.isFinite(params.amountVnd) ? params.amountVnd : 0));
  const safeMemo = sanitizeVietQrMemo(params.memo);

  const query = new URLSearchParams();
  if (safeAmount > 0) {
    query.set('amount', String(safeAmount));
  }
  query.set('addInfo', safeMemo);
  query.set('accountName', TECHCOMBANK_VIETQR.accountName);

  return `https://img.vietqr.io/image/${TECHCOMBANK_VIETQR.bankBin}-${TECHCOMBANK_VIETQR.accountNumber}-${TECHCOMBANK_VIETQR.template}.svg?${query.toString()}`;
}

export function buildVietQrDeposit(params: {
  amountVnd: number;
  memo: string;
}): VietQrDepositDetails {
  const safeAmount = Math.max(0, Math.round(Number.isFinite(params.amountVnd) ? params.amountVnd : 0));
  const safeMemo = sanitizeVietQrMemo(params.memo);

  return {
    bankBin: TECHCOMBANK_VIETQR.bankBin,
    bankCode: TECHCOMBANK_VIETQR.bankCode,
    bankShortName: TECHCOMBANK_VIETQR.bankShortName,
    accountNumber: TECHCOMBANK_VIETQR.accountNumber,
    accountName: TECHCOMBANK_VIETQR.accountName,
    amountVnd: safeAmount,
    memo: safeMemo,
    imageUrl: buildVietQrImageUrl({ amountVnd: safeAmount, memo: safeMemo }),
    emvPayload: buildEmvVietQrPayload({ amountVnd: safeAmount, memo: safeMemo }),
  };
}
