import { useEffect, useMemo, useState } from 'react';
import { generateQrMatrix } from '../engines/bookingEngine';
import { formatCurrency } from '../engines/pricingEngine';
import { buildVietQrDeposit } from '../engines/vietQrEngine';
import type { Currency, Locale } from '../types/clinical';
import { CheckIcon, CopyIcon, QrCodeIcon, ShieldCheckIcon } from './Icons';

interface VietQrDepositCardProps {
  locale: Locale;
  currency: Currency;
  amountVnd: number;
  memo: string;
  compact?: boolean;
  depositPaid?: boolean;
  onMarkDepositPaid?: () => void;
}

export function VietQrDepositCard({
  locale,
  currency,
  amountVnd,
  memo,
  compact = false,
  depositPaid = false,
  onMarkDepositPaid,
}: VietQrDepositCardProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const [copiedField, setCopiedField] = useState<'account' | 'memo' | 'amount' | null>(null);

  const deposit = useMemo(
    () => buildVietQrDeposit({ amountVnd, memo }),
    [amountVnd, memo]
  );

  // Reset image fallback state whenever URL updates dynamically
  useEffect(() => {
    setImgFailed(false);
  }, [deposit.imageUrl]);

  const fallbackMatrix = useMemo(
    () => generateQrMatrix(deposit.emvPayload, 21),
    [deposit.emvPayload]
  );

  const handleCopy = async (field: 'account' | 'memo' | 'amount', value: string) => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      // Fallback visual confirmation in non-HTTPS environments
    }
    setCopiedField(field);
    setTimeout(() => setCopiedField((prev) => (prev === field ? null : prev)), 2000);
  };

  return (
    <div
      className={`rounded-2xl border ${compact ? 'p-4' : 'p-5'} space-y-4`}
      style={{
        backgroundColor: 'var(--surface-elevated)',
        borderColor: depositPaid ? 'var(--sage)' : 'var(--border-strong)',
      }}
    >
      {/* Header Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-2">
          <QrCodeIcon className="h-4 w-4" style={{ color: 'var(--accent-strong)' }} />
          <span
            className="font-mono-tech text-[10.5px] uppercase tracking-[0.16em] font-semibold"
            style={{ color: 'var(--accent-strong)' }}
          >
            {locale === 'vi'
              ? 'VIETQR TECHCOMBANK · CỌC GIỮ SUẤT 10%'
              : 'LIVE TECHCOMBANK VIETQR · 10% DEPOSIT'}
          </span>
        </div>
        <span
          className="font-mono-tech text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full font-semibold"
          style={{
            backgroundColor: depositPaid ? 'var(--sage-soft)' : 'var(--accent-soft)',
            color: depositPaid ? 'var(--sage)' : 'var(--accent-strong)',
          }}
        >
          {depositPaid
            ? locale === 'vi'
              ? 'ĐÃ XÁC NHẬN CỌC'
              : 'DEPOSIT VERIFIED'
            : 'NAPAS 247 · BIN 970407'}
        </span>
      </div>

      {/* Body Grid */}
      <div className={`grid grid-cols-1 ${compact ? 'sm:grid-cols-12' : 'sm:grid-cols-12'} gap-4 items-center`}>
        {/* Live VietQR Frame */}
        <div className="sm:col-span-5 flex flex-col items-center">
          <div
            className="w-full max-w-[200px] rounded-2xl border p-2.5 bg-white shadow-xs"
            style={{ borderColor: 'var(--border-strong)' }}
          >
            {!imgFailed ? (
              <img
                src={deposit.imageUrl}
                alt={`Techcombank VietQR ${deposit.accountNumber} ${deposit.memo}`}
                width={220}
                height={264}
                loading="lazy"
                decoding="async"
                onError={() => setImgFailed(true)}
                className="w-full h-auto block rounded-lg"
              />
            ) : (
              <div className="p-2 text-center space-y-2">
                <svg
                  viewBox={`0 0 ${fallbackMatrix.length} ${fallbackMatrix.length}`}
                  width={156}
                  height={156}
                  role="img"
                  aria-label={`Fallback EMV VietQR ${deposit.accountNumber}`}
                  className="mx-auto block"
                >
                  <rect
                    width={fallbackMatrix.length}
                    height={fallbackMatrix.length}
                    fill="#FFFFFF"
                  />
                  {fallbackMatrix.map((row, rIdx) =>
                    row.map((cell, cIdx) =>
                      cell ? (
                        <rect
                          key={`${rIdx}-${cIdx}`}
                          x={cIdx}
                          y={rIdx}
                          width={1}
                          height={1}
                          fill="#1B1815"
                        />
                      ) : null
                    )
                  )}
                </svg>
                <div className="font-mono-tech text-[9.5px] text-stone-700 font-semibold">
                  TCB · {deposit.accountNumber}
                </div>
              </div>
            )}
          </div>
          <span
            className="font-mono-tech text-[10px] mt-2 text-center"
            style={{ color: 'var(--ink-muted)' }}
          >
            {locale === 'vi'
              ? 'Quét bằng App Ngân hàng bất kỳ'
              : 'Scan with any Vietnamese Banking App'}
          </span>
        </div>

        {/* Account Telemetry & Quick Copy */}
        <div className="sm:col-span-7 space-y-2.5 text-xs">
          <div
            className="rounded-xl border px-3 py-2 flex items-center justify-between gap-2"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              borderColor: 'var(--border)',
            }}
          >
            <div className="min-w-0">
              <div className="text-[10.5px]" style={{ color: 'var(--ink-muted)' }}>
                {locale === 'vi' ? 'Ngân hàng thụ hưởng' : 'Beneficiary Bank'}
              </div>
              <div className="font-semibold truncate mt-0.5">
                {deposit.bankShortName} · BIN {deposit.bankBin}
              </div>
            </div>
          </div>

          <div
            className="rounded-xl border px-3 py-2 flex items-center justify-between gap-2"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              borderColor: 'var(--border)',
            }}
          >
            <div className="min-w-0">
              <div className="text-[10.5px]" style={{ color: 'var(--ink-muted)' }}>
                {locale === 'vi' ? 'Số tài khoản · Chủ TK' : 'Account No. · Holder'}
              </div>
              <div className="font-mono-tech font-bold text-xs sm:text-[13px] tracking-wide mt-0.5">
                {deposit.accountNumber}
              </div>
              <div
                className="font-mono-tech text-[10.5px] font-semibold tracking-wider"
                style={{ color: 'var(--accent-strong)' }}
              >
                {deposit.accountName}
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleCopy('account', deposit.accountNumber)}
              className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 font-mono-tech text-[10.5px] font-medium shrink-0 cursor-pointer transition-colors"
              style={{
                borderColor: 'var(--border-strong)',
                backgroundColor: 'var(--surface)',
                color: 'var(--ink)',
              }}
            >
              {copiedField === 'account' ? (
                <>
                  <CheckIcon className="h-3 w-3" style={{ color: 'var(--sage)' }} />
                  <span>{locale === 'vi' ? 'Đã chép' : 'Copied'}</span>
                </>
              ) : (
                <>
                  <CopyIcon className="h-3 w-3" />
                  <span>{locale === 'vi' ? 'STK' : 'Copy'}</span>
                </>
              )}
            </button>
          </div>

          <div
            className="rounded-xl border px-3 py-2 flex items-center justify-between gap-2"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              borderColor: 'var(--border)',
            }}
          >
            <div className="min-w-0">
              <div className="text-[10.5px]" style={{ color: 'var(--ink-muted)' }}>
                {locale === 'vi' ? 'Số tiền đặt cọc (10%)' : 'Deposit Amount (10%)'}
              </div>
              <div className="font-mono-tech font-bold text-[12.5px] sm:text-[13px] whitespace-nowrap mt-0.5">
                {formatCurrency(deposit.amountVnd, currency)}
              </div>
              {currency === 'USD' && (
                <div className="font-mono-tech text-[10px] whitespace-nowrap" style={{ color: 'var(--ink-muted)' }}>
                  {formatCurrency(deposit.amountVnd, 'VND')}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => handleCopy('amount', String(deposit.amountVnd))}
              className="inline-flex items-center gap-1 rounded-lg border px-2 py-1 font-mono-tech text-[10px] font-medium shrink-0 cursor-pointer transition-colors"
              style={{
                borderColor: 'var(--border-strong)',
                backgroundColor: 'var(--surface)',
                color: 'var(--ink)',
              }}
            >
              {copiedField === 'amount' ? (
                <>
                  <CheckIcon className="h-3 w-3" style={{ color: 'var(--sage)' }} />
                  <span>{locale === 'vi' ? 'Đã chép' : 'Copied'}</span>
                </>
              ) : (
                <>
                  <CopyIcon className="h-3 w-3" />
                  <span>{locale === 'vi' ? 'Tiền' : 'VND'}</span>
                </>
              )}
            </button>
          </div>

          <div
            className="rounded-xl border px-3 py-2 flex items-center justify-between gap-2"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              borderColor: 'var(--border)',
            }}
          >
            <div className="min-w-0">
              <div className="text-[10.5px]" style={{ color: 'var(--ink-muted)' }}>
                {locale === 'vi' ? 'Nội dung chuyển khoản' : 'Transfer Memo'}
              </div>
              <div className="font-mono-tech font-semibold text-[11px] truncate mt-0.5">
                {deposit.memo}
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleCopy('memo', deposit.memo)}
              className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 font-mono-tech text-[10.5px] font-medium shrink-0 cursor-pointer transition-colors"
              style={{
                borderColor: 'var(--border-strong)',
                backgroundColor: 'var(--surface)',
                color: 'var(--ink)',
              }}
            >
              {copiedField === 'memo' ? (
                <>
                  <CheckIcon className="h-3 w-3" style={{ color: 'var(--sage)' }} />
                  <span>{locale === 'vi' ? 'Đã chép' : 'Copied'}</span>
                </>
              ) : (
                <>
                  <CopyIcon className="h-3 w-3" />
                  <span>{locale === 'vi' ? 'ND' : 'Memo'}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Optional One-Click Confirm Deposit Action (for confirmed appointments) */}
      {onMarkDepositPaid && !depositPaid && (
        <button
          type="button"
          onClick={onMarkDepositPaid}
          className="w-full inline-flex items-center justify-center gap-2 rounded-full py-2.5 px-4 text-xs font-semibold btn-accent cursor-pointer"
        >
          <ShieldCheckIcon className="h-4 w-4" />
          <span>
            {locale === 'vi'
              ? 'Xác Nhận Đã Chuyển Cọc VietQR'
              : 'Confirm VietQR Deposit Paid'}
          </span>
        </button>
      )}
    </div>
  );
}
