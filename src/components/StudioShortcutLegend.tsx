import type { Locale } from '../types/clinical';
import { CloseIcon } from './Icons';

interface StudioShortcutLegendProps {
  open: boolean;
  locale: Locale;
  onClose: () => void;
}

export function StudioShortcutLegend({
  open,
  locale,
  onClose,
}: StudioShortcutLegendProps) {
  if (!open) return null;

  const items = [
    {
      keys: '1 – 5',
      desc:
        locale === 'vi'
          ? 'Chuyển nhanh 3D Laser · Liệu Trình · Phác Đồ · Lab UV · Đặt Lịch'
          : 'Jump to 3D Laser · Treatments · 12-Wk Plan · UV Lab · Booking',
    },
    {
      keys: 'Space',
      desc:
        locale === 'vi'
          ? 'Tạm dừng / tiếp tục mô phỏng 3D thời gian thực'
          : 'Play / pause live 3D simulation & turntable',
    },
    {
      keys: 'R',
      desc:
        locale === 'vi'
          ? 'Đặt lại góc quay camera 3D chuẩn Swiss Orbit'
          : 'Smoothly reset 3D camera to Clinical Orbit',
    },
    {
      keys: 'L',
      desc:
        locale === 'vi'
          ? 'Chuyển đổi nhanh ngôn ngữ VI / EN'
          : 'Toggle Vietnamese / English interface',
    },
    {
      keys: '? / Esc',
      desc:
        locale === 'vi'
          ? 'Mở hoặc đóng bảng phím tắt Studio'
          : 'Open or dismiss Studio keyboard legend',
    },
  ];

  return (
    <div
      role="dialog"
      aria-modal="false"
      aria-label={locale === 'vi' ? 'Phím tắt Lumina Studio' : 'Lumina Studio Keyboard Shortcuts'}
      data-testid="studio-shortcut-legend"
      className="no-print fixed bottom-4 right-4 z-50 w-[min(92vw,360px)] rounded-2xl border p-4 backdrop-blur-xl"
      style={{
        backgroundColor: 'var(--glass)',
        borderColor: 'var(--border-strong)',
        boxShadow: 'var(--shadow-float)',
        color: 'var(--ink)',
      }}
    >
      <div className="flex items-center justify-between gap-2 pb-2.5 border-b swiss-hairline">
        <div>
          <div
            className="font-mono-tech text-[10px] font-semibold uppercase tracking-[0.16em]"
            style={{ color: 'var(--accent-strong)' }}
          >
            VIP PRO STUDIO · HOTKEYS
          </div>
          <div className="font-serif-display text-base font-semibold">
            {locale === 'vi' ? 'Phím Tắt Điều Khiển 3D' : 'Studio Keyboard Shortcuts'}
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={locale === 'vi' ? 'Đóng bảng phím tắt' : 'Close keyboard shortcuts'}
          className="flex h-7 w-7 items-center justify-center rounded-full border cursor-pointer transition-colors"
          style={{
            borderColor: 'var(--border-strong)',
            backgroundColor: 'var(--surface)',
            color: 'var(--ink)',
          }}
        >
          <CloseIcon className="h-3.5 w-3.5" />
        </button>
      </div>

      <ul className="mt-3 space-y-2">
        {items.map((item) => (
          <li
            key={item.keys}
            className="flex items-start justify-between gap-3 text-xs leading-snug"
          >
            <kbd
              className="shrink-0 rounded-md border px-2 py-0.5 font-mono-tech text-[10px] font-semibold"
              style={{
                borderColor: 'var(--border-strong)',
                backgroundColor: 'var(--surface)',
                color: 'var(--accent-strong)',
              }}
            >
              {item.keys}
            </kbd>
            <span className="text-right" style={{ color: 'var(--ink-secondary)' }}>
              {item.desc}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
