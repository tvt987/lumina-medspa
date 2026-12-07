import type { SVGProps } from 'react';

type IconProps = SVGProps<SVGSVGElement>;

export function LuminaMark(props: IconProps) {
  return (
    <svg viewBox="0 0 32 32" fill="none" aria-hidden="true" {...props}>
      <path
        d="M16 3L18.6 13.4L29 16L18.6 18.6L16 29L13.4 18.6L3 16L13.4 13.4L16 3Z"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <circle cx="16" cy="16" r="2.2" fill="currentColor" />
    </svg>
  );
}

export function StarIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" {...props}>
      <path d="M10 1.8L12.4 7L18 7.6L13.8 11.4L15 17L10 14.1L5 17L6.2 11.4L2 7.6L7.6 7L10 1.8Z" />
    </svg>
  );
}

export function ShieldCheckIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true" {...props}>
      <path d="M12 3L4.5 6.2V11.8C4.5 16.5 7.7 20.4 12 21.8C16.3 20.4 19.5 16.5 19.5 11.8V6.2L12 3Z" strokeLinejoin="round" />
      <path d="M8.8 12.2L11 14.4L15.4 9.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Scan3DIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true" {...props}>
      <path d="M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8M16 4H18.5A1.5 1.5 0 0 1 20 5.5V8M20 16V18.5A1.5 1.5 0 0 1 18.5 20H16M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16" strokeLinecap="round" />
      <path d="M12 7.5L16.5 10V14.5L12 17L7.5 14.5V10L12 7.5Z" strokeLinejoin="round" />
      <path d="M12 12V17M12 12L16.5 10M12 12L7.5 10" strokeLinecap="round" />
    </svg>
  );
}

export function ArrowRightIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true" {...props}>
      <path d="M4 10H16M11.5 5.5L16 10L11.5 14.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ArrowUpRightIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true" {...props}>
      <path d="M6 14L14 6M8 6H14V12" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function CompareArrowsIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true" {...props}>
      <path d="M7.5 6L3.5 10L7.5 14M12.5 6L16.5 10L12.5 14" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function SparkleDiamondIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true" {...props}>
      <path d="M12 3L14.2 9.8L21 12L14.2 14.2L12 21L9.8 14.2L3 12L9.8 9.8L12 3Z" strokeLinejoin="round" />
    </svg>
  );
}

export function CalendarIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true" {...props}>
      <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" />
      <path d="M8 3V6.5M16 3V6.5M3.5 9.5H20.5" strokeLinecap="round" />
    </svg>
  );
}

export function ClockIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true" {...props}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12L15 13.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function MapPinIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true" {...props}>
      <path d="M12 20.5C15.8 16.5 18.5 13.3 18.5 10C18.5 6.4 15.6 3.5 12 3.5C8.4 3.5 5.5 6.4 5.5 10C5.5 13.3 8.2 16.5 12 20.5Z" strokeLinejoin="round" />
      <circle cx="12" cy="10" r="2.4" />
    </svg>
  );
}

export function SunIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true" {...props}>
      <circle cx="12" cy="12" r="4.2" />
      <path d="M12 2.5V5M12 19V21.5M4.9 4.9L6.7 6.7M17.3 17.3L19.1 19.1M2.5 12H5M19 12H21.5M4.9 19.1L6.7 17.3M17.3 6.7L19.1 4.9" strokeLinecap="round" />
    </svg>
  );
}

export function MoonIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true" {...props}>
      <path d="M19.5 14.5A7.8 7.8 0 0 1 9.5 4.5A8.2 8.2 0 1 0 19.5 14.5Z" strokeLinejoin="round" />
    </svg>
  );
}

export function CheckIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true" {...props}>
      <path d="M4.5 10.5L8.2 14.2L15.8 6.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function PlusIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true" {...props}>
      <path d="M10 4.5V15.5M4.5 10H15.5" strokeLinecap="round" />
    </svg>
  );
}

export function DownloadIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true" {...props}>
      <path d="M12 4.5V15.5M12 15.5L7.8 11.3M12 15.5L16.2 11.3M4.5 19.5H19.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function CopyIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true" {...props}>
      <rect x="9" y="9" width="11" height="11" rx="2" />
      <path d="M6 15H5A2 2 0 0 1 3 13V5A2 2 0 0 1 5 3H13A2 2 0 0 1 15 5V6" strokeLinecap="round" />
    </svg>
  );
}

export function PhoneIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true" {...props}>
      <path d="M6.8 4.2H9.8L11.2 8.2L9.2 9.6C10.3 11.9 12.1 13.7 14.4 14.8L15.8 12.8L19.8 14.2V17.2C19.8 18.6 18.7 19.8 17.2 19.8C10.5 19.4 4.6 13.5 4.2 6.8C4.2 5.3 5.4 4.2 6.8 4.2Z" strokeLinejoin="round" />
    </svg>
  );
}

export function MenuIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true" {...props}>
      <path d="M4 7H20M4 12H20M4 17H20" strokeLinecap="round" />
    </svg>
  );
}

export function CloseIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true" {...props}>
      <path d="M6 6L18 18M18 6L6 18" strokeLinecap="round" />
    </svg>
  );
}

export function MinusIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true" {...props}>
      <path d="M4.5 10H15.5" strokeLinecap="round" />
    </svg>
  );
}

export function PrinterIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true" {...props}>
      <path d="M7 9V4.5H17V9" strokeLinejoin="round" />
      <rect x="4" y="9" width="16" height="8" rx="2" />
      <path d="M7 14.5H17V19.5H7V14.5Z" strokeLinejoin="round" />
      <circle cx="17" cy="12" r="0.9" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function QrCodeIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true" {...props}>
      <rect x="3.5" y="3.5" width="6.5" height="6.5" rx="1" />
      <rect x="14" y="3.5" width="6.5" height="6.5" rx="1" />
      <rect x="3.5" y="14" width="6.5" height="6.5" rx="1" />
      <path d="M14 14H17V17H14V14ZM18.5 14H20.5V16M20.5 18.5V20.5H17.5M14 19V20.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function VaultIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true" {...props}>
      <rect x="3.5" y="4.5" width="17" height="15" rx="2.5" />
      <circle cx="12" cy="12" r="3.2" />
      <path d="M12 8.8V7.2M12 16.8V15.2M15.2 12H16.8M7.2 12H8.8" strokeLinecap="round" />
    </svg>
  );
}

export function CreditCardIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true" {...props}>
      <rect x="3" y="5.5" width="18" height="13" rx="2.2" />
      <path d="M3 10H21M7 14.5H11" strokeLinecap="round" />
    </svg>
  );
}

export function RefreshClockIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true" {...props}>
      <path d="M4.5 12A7.5 7.5 0 1 1 6.7 17.3" strokeLinecap="round" />
      <path d="M4.5 16.5V12H9" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M12 8.2V12L14.6 13.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function LayersIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true" {...props}>
      <path d="M12 4L3.5 8.5L12 13L20.5 8.5L12 4Z" strokeLinejoin="round" />
      <path d="M3.5 12.5L12 17L20.5 12.5M3.5 16.5L12 21L20.5 16.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function AlertTriangleIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true" {...props}>
      <path d="M12 4L20.5 19H3.5L12 4Z" strokeLinejoin="round" />
      <path d="M12 10V13.8" strokeLinecap="round" />
      <circle cx="12" cy="16.5" r="0.8" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function ActivityPulseIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true" {...props}>
      <path d="M3 12H7L9.8 6L14.2 18L17 12H21" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function DropletShieldIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true" {...props}>
      <path
        d="M12 3.2C9.2 7.2 6 10.6 6 14.3A6 6 0 0 0 18 14.3C18 10.6 14.8 7.2 12 3.2Z"
        strokeLinejoin="round"
      />
      <path d="M9.5 14.6A2.6 2.6 0 0 0 12.1 17.2" strokeLinecap="round" />
    </svg>
  );
}

export function BuildingSuiteIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true" {...props}>
      <rect x="4" y="4" width="16" height="16" rx="2.5" />
      <path d="M9 4V20M15 4V20M4 10H20M4 15H20" strokeLinecap="round" />
    </svg>
  );
}

export function CrosshairTargetIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true" {...props}>
      <circle cx="12" cy="12" r="7.5" />
      <circle cx="12" cy="12" r="2.2" />
      <path d="M12 2.5V6M12 18V21.5M2.5 12H6M18 12H21.5" strokeLinecap="round" />
    </svg>
  );
}

export function CryoSnowflakeIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true" {...props}>
      <path d="M12 3V21M4.2 7.5L19.8 16.5M19.8 7.5L4.2 16.5" strokeLinecap="round" />
      <path d="M9.8 5.2L12 7.2L14.2 5.2M9.8 18.8L12 16.8L14.2 18.8M6.2 10.6L8.2 9.8L7.4 7.4M17.8 13.4L15.8 14.2L16.6 16.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function LaserBeamIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true" {...props}>
      <path d="M13 3L5.5 13.5H12L11 21L18.5 10.5H12L13 3Z" strokeLinejoin="round" />
    </svg>
  );
}

export function SuiteLockIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true" {...props}>
      <rect x="4.5" y="10.5" width="15" height="10" rx="2.5" />
      <path d="M8 10.5V7.5A4 4 0 0 1 16 7.5V10.5" strokeLinecap="round" />
      <circle cx="12" cy="15.5" r="1.4" fill="currentColor" stroke="none" />
    </svg>
  );
}

export const LockSlotIcon = SuiteLockIcon;

export function CameraOrbitIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true" {...props}>
      <ellipse cx="12" cy="12" rx="9" ry="4.2" />
      <path d="M12 3.5V20.5" strokeLinecap="round" strokeDasharray="2 2.5" />
      <circle cx="12" cy="12" r="2.2" />
    </svg>
  );
}

export function BookOpenIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true" {...props}>
      <path d="M12 6.2C10.4 4.9 8.1 4.4 5.5 4.8L4 5.1V18.8L5.6 18.5C8.1 18.1 10.4 18.6 12 19.8" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M12 6.2C13.6 4.9 15.9 4.4 18.5 4.8L20 5.1V18.8L18.4 18.5C15.9 18.1 13.6 18.6 12 19.8V6.2Z" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function CompassTourIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true" {...props}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M15.4 8.6L13.5 13.5L8.6 15.4L10.5 10.5L15.4 8.6Z" strokeLinejoin="round" />
      <circle cx="12" cy="12" r="1.1" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function VolumeOnIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true" {...props}>
      <path d="M4.5 9.5H8.5L13.5 5.5V18.5L8.5 14.5H4.5V9.5Z" strokeLinejoin="round" />
      <path d="M16.5 8.8A4.8 4.8 0 0 1 16.5 15.2" strokeLinecap="round" />
      <path d="M19 6.5A8 8 0 0 1 19 17.5" strokeLinecap="round" />
    </svg>
  );
}

export function VolumeOffIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true" {...props}>
      <path d="M4.5 9.5H8.5L13.5 5.5V18.5L8.5 14.5H4.5V9.5Z" strokeLinejoin="round" />
      <path d="M16.5 9.5L21 14M21 9.5L16.5 14" strokeLinecap="round" />
    </svg>
  );
}

export function ChevronRightIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true" {...props}>
      <path d="M7.5 5L12.5 10L7.5 15" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
