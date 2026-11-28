import { Suspense, lazy, useMemo, useState } from 'react';
import {
  FACIAL_TREATMENT_ZONES,
  LASER_WAVELENGTH_LIST,
  LASER_WAVELENGTH_PROFILES,
  computeAutoCalibratedParams,
  computeLaserCalibration,
  type CameraMode3D,
  type FacialZoneId,
  type FitzpatrickLevel,
  type LaserWavelengthNm,
} from '../engines/dermalLaser3dEngine';
import type { Locale, Theme } from '../types/clinical';
import {
  AlertTriangleIcon,
  ArrowRightIcon,
  CameraOrbitIcon,
  CryoSnowflakeIcon,
  LayersIcon,
  LaserBeamIcon,
  LockSlotIcon,
  Scan3DIcon,
  ShieldCheckIcon,
  SparkleDiamondIcon,
} from './Icons';

const DermalLaser3DStage = lazy(() => import('./DermalLaser3DStage'));

interface HeroSectionProps {
  locale: Locale;
  theme: Theme;
  onBookNow: () => void;
  onStartDiagnostic: () => void;
  onLockSuiteSlot?: (treatmentId: string, doctorId: string) => void;
}

const FITZ_LEVELS: readonly { level: FitzpatrickLevel; roman: string }[] = [
  { level: 1, roman: 'I' },
  { level: 2, roman: 'II' },
  { level: 3, roman: 'III' },
  { level: 4, roman: 'IV' },
  { level: 5, roman: 'V' },
  { level: 6, roman: 'VI' },
];

export function HeroSection({
  locale,
  theme,
  onBookNow,
  onStartDiagnostic,
  onLockSuiteSlot,
}: HeroSectionProps) {
  const [zoneId, setZoneId] = useState<FacialZoneId>('z3-malar-cheek');
  const [fitzpatrick, setFitzpatrick] = useState<FitzpatrickLevel>(3);
  const [wavelengthNm, setWavelengthNm] = useState<LaserWavelengthNm>(755);
  const [fluenceJcm2, setFluenceJcm2] = useState<number>(
    LASER_WAVELENGTH_PROFILES[755].defaultFluenceJcm2
  );
  const [cryogenOn, setCryogenOn] = useState<boolean>(true);
  const [cameraMode, setCameraMode] = useState<CameraMode3D>('clinical-orbit');
  const [pulseCount, setPulseCount] = useState<number>(0);
  const [pulseTriggerId, setPulseTriggerId] = useState<number>(0);
  const [blockedFlashId, setBlockedFlashId] = useState<number>(0);
  const [suiteLockedCode, setSuiteLockedCode] = useState<string | null>(null);

  const calibration = useMemo(
    () =>
      computeLaserCalibration(
        zoneId,
        fitzpatrick,
        wavelengthNm,
        fluenceJcm2,
        cryogenOn
      ),
    [zoneId, fitzpatrick, wavelengthNm, fluenceJcm2, cryogenOn]
  );

  const handleSelectZone = (nextId: FacialZoneId) => {
    setZoneId(nextId);
    const nextZone = FACIAL_TREATMENT_ZONES.find((z) => z.id === nextId);
    if (nextZone) {
      const safe = computeAutoCalibratedParams(
        nextId,
        fitzpatrick,
        nextZone.recommendedWavelengthNm
      );
      setWavelengthNm(safe.wavelengthNm);
      setFluenceJcm2(safe.fluenceJcm2);
    }
    setSuiteLockedCode(null);
  };

  const handleSelectWavelength = (nextWl: LaserWavelengthNm) => {
    setWavelengthNm(nextWl);
    setFluenceJcm2(LASER_WAVELENGTH_PROFILES[nextWl].defaultFluenceJcm2);
  };

  const handleFirePulse = () => {
    if (calibration.interlockBlocked) {
      setBlockedFlashId((v) => v + 1);
      return;
    }
    setPulseCount((c) => c + 1);
    setPulseTriggerId((v) => v + 1);
  };

  const handleAutoCalibrate = () => {
    const safe = computeAutoCalibratedParams(zoneId, fitzpatrick, wavelengthNm);
    setWavelengthNm(safe.wavelengthNm);
    setFluenceJcm2(safe.fluenceJcm2);
    setCryogenOn(safe.cryogenOn);
  };

  const handleLockSuite = () => {
    setSuiteLockedCode(calibration.zone.suiteCode);
    if (onLockSuiteSlot) {
      onLockSuiteSlot(
        calibration.zone.linkedTreatmentId,
        calibration.zone.linkedDoctorId
      );
    } else {
      onBookNow();
    }
  };

  const riskBadgeStyle =
    calibration.erythemaRisk === 'THERMAL GUARD BLOCK'
      ? { backgroundColor: 'rgba(185, 28, 28, 0.14)', color: '#B91C1C', borderColor: 'rgba(185, 28, 28, 0.35)' }
      : calibration.erythemaRisk === 'CAUTION'
      ? { backgroundColor: 'rgba(180, 83, 9, 0.14)', color: '#B45309', borderColor: 'rgba(180, 83, 9, 0.35)' }
      : { backgroundColor: 'rgba(5, 150, 105, 0.14)', color: '#047857', borderColor: 'rgba(5, 150, 105, 0.35)' };

  return (
    <section
      id="hero"
      className="relative overflow-hidden border-b swiss-hairline"
      style={{ backgroundColor: 'var(--bg)' }}
    >
      <div className="pointer-events-none absolute inset-0 opacity-[0.35] clinical-grid-bg" />

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-7 pb-12 lg:pt-10 lg:pb-14">
        {/* Compact Swiss Editorial Header Row */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 mb-6">
          <div className="max-w-2xl">
            <div
              className="inline-flex items-center gap-2 rounded-full border px-3 py-1 mb-3"
              style={{
                borderColor: 'var(--border-strong)',
                backgroundColor: 'var(--surface)',
              }}
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: 'var(--sage)' }}
              />
              <span
                className="font-mono-tech text-[10px] uppercase tracking-[0.16em]"
                style={{ color: 'var(--ink-secondary)' }}
              >
                {locale === 'vi'
                  ? 'LUMINA v5.0 · THREE.JS 3D DERMAL LASER TWIN · ISO-13485'
                  : 'LUMINA v5.0 · THREE.JS 3D DERMAL LASER TWIN · ISO-13485'}
              </span>
            </div>

            <h1 className="font-serif-display text-3xl sm:text-4xl lg:text-[2.85rem] font-medium leading-[1.06] tracking-tight">
              {locale === 'vi' ? (
                <>
                  Hiệu Chuẩn{' '}
                  <span className="italic font-normal" style={{ color: 'var(--accent-strong)' }}>
                    Laser 3D
                  </span>{' '}
                  &amp; Giải Phẫu Tầng Da Thụy Sĩ
                </>
              ) : (
                <>
                  Swiss 3D{' '}
                  <span className="italic font-normal" style={{ color: 'var(--accent-strong)' }}>
                    Dermal Laser
                  </span>{' '}
                  &amp; Aesthetic Calibration Twin
                </>
              )}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleLockSuite}
              className="inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-xs sm:text-sm font-semibold tracking-wide whitespace-nowrap btn-primary cursor-pointer"
            >
              <LockSlotIcon className="h-4 w-4 shrink-0" />
              <span>
                {locale === 'vi'
                  ? `Khóa Phòng Laser (${calibration.zone.suiteCode})`
                  : `Lock Suite Slot (409)`}
              </span>
            </button>
            <button
              type="button"
              onClick={onStartDiagnostic}
              className="inline-flex items-center justify-center gap-2 rounded-full px-4 py-2.5 text-xs sm:text-sm font-semibold tracking-wide whitespace-nowrap btn-secondary cursor-pointer"
            >
              <SparkleDiamondIcon
                className="h-4 w-4 shrink-0"
                style={{ color: 'var(--accent-strong)' }}
              />
              <span>{locale === 'vi' ? 'Phác Đồ 12 Tuần' : '12-Wk Protocol'}</span>
              <ArrowRightIcon className="h-3.5 w-3.5 shrink-0" />
            </button>
          </div>
        </div>

        {/* Main 60fps Three.js 3D Stage + Live Clinical Photobiology Calibration Console */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* Left 7 Cols: Interactive 60fps 3D Facial Bust + Sapphire Handpiece + Skin Cutaway Slab */}
          <div className="lg:col-span-7 flex flex-col gap-3">
            <div
              className="relative rounded-3xl p-2 sm:p-2.5 border flex-1 flex flex-col"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--border-strong)',
                boxShadow: 'var(--shadow-float)',
              }}
            >
              {/* Camera Mode & Status Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 px-1 pb-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      {
                        id: 'clinical-orbit' as const,
                        label: locale === 'vi' ? 'Xoay 3D' : 'Clinical Orbit',
                        icon: <CameraOrbitIcon className="h-3.5 w-3.5" />,
                      },
                      {
                        id: 'dermal-xray' as const,
                        label: locale === 'vi' ? 'X-Ray Tầng Da' : 'Dermal Depth X-Ray',
                        icon: <LayersIcon className="h-3.5 w-3.5" />,
                      },
                      {
                        id: 'side-profile' as const,
                        label: locale === 'vi' ? 'Góc Nghiêng' : 'Side Profile',
                        icon: <Scan3DIcon className="h-3.5 w-3.5" />,
                      },
                    ]
                  ).map((cam) => {
                    const active = cameraMode === cam.id;
                    return (
                      <button
                        key={cam.id}
                        type="button"
                        data-testid={`btn-cam-${cam.id}`}
                        onClick={() => setCameraMode(cam.id)}
                        className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-mono-tech text-[10.5px] font-semibold uppercase tracking-[0.08em] transition-colors cursor-pointer"
                        style={{
                          backgroundColor: active ? 'var(--ink)' : 'var(--surface-elevated)',
                          color: active ? 'var(--bg)' : 'var(--ink-secondary)',
                          borderColor: active ? 'var(--ink)' : 'var(--border-strong)',
                        }}
                      >
                        {cam.icon}
                        <span>{cam.label}</span>
                      </button>
                    );
                  })}
                </div>

                <span
                  className="font-mono-tech inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.1em]"
                  style={riskBadgeStyle}
                >
                  {calibration.interlockBlocked ? (
                    <AlertTriangleIcon className="h-3 w-3 shrink-0" />
                  ) : (
                    <ShieldCheckIcon className="h-3 w-3 shrink-0" />
                  )}
                  <span>{calibration.erythemaRisk}</span>
                </span>
              </div>

              {/* Lazy-loaded Three.js 3D Canvas */}
              <div className="relative h-[370px] sm:h-[430px] lg:h-[470px] w-full rounded-2xl overflow-hidden">
                <Suspense
                  fallback={
                    <div
                      className="h-full w-full flex flex-col items-center justify-center gap-2 font-mono-tech text-xs"
                      style={{ backgroundColor: 'var(--surface-muted)', color: 'var(--ink-muted)' }}
                    >
                      <Scan3DIcon className="h-6 w-6 animate-pulse" />
                      <span>
                        {locale === 'vi'
                          ? 'Đang khởi tạo Tượng 3D Alabaster & Lớp Da...'
                          : 'Initializing 3D Alabaster Bust & Dermal Strata...'}
                      </span>
                    </div>
                  }
                >
                  <DermalLaser3DStage
                    locale={locale}
                    theme={theme}
                    calibration={calibration}
                    cameraMode={cameraMode}
                    pulseCount={pulseCount}
                    pulseTriggerId={pulseTriggerId}
                    blockedFlashId={blockedFlashId}
                    onSelectZone={handleSelectZone}
                    onChangeCameraMode={setCameraMode}
                  />
                </Suspense>
              </div>

              {/* Direct 5-Zone Selector Pills */}
              <div className="mt-2.5 flex flex-wrap items-center gap-1.5 px-1">
                {FACIAL_TREATMENT_ZONES.map((z) => {
                  const active = z.id === zoneId;
                  return (
                    <button
                      key={z.id}
                      type="button"
                      data-testid={`btn-zone-${z.id}`}
                      onClick={() => handleSelectZone(z.id)}
                      className="rounded-full border px-2.5 py-1 font-mono-tech text-[10.5px] font-semibold transition-colors cursor-pointer"
                      style={{
                        backgroundColor: active ? 'var(--accent-strong)' : 'var(--surface-elevated)',
                        color: active ? '#FAF8F4' : 'var(--ink-secondary)',
                        borderColor: active ? 'var(--accent-strong)' : 'var(--border)',
                      }}
                    >
                      {z.shortLabel[locale]}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right 5 Cols: Real-Time Photobiology Calibration Console */}
          <div className="lg:col-span-5 flex flex-col">
            <div
              className="rounded-3xl border p-4 sm:p-5 flex-1 flex flex-col justify-between gap-4"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--border-strong)',
                boxShadow: 'var(--shadow-float)',
              }}
            >
              <div className="space-y-4">
                {/* Active Zone Header */}
                <div className="flex items-start justify-between gap-2 pb-3 border-b" style={{ borderColor: 'var(--border)' }}>
                  <div className="min-w-0">
                    <div className="font-mono-tech text-[10px] uppercase tracking-[0.14em]" style={{ color: 'var(--accent-strong)' }}>
                      {calibration.calibrationCode}
                    </div>
                    <h2 className="font-serif-display text-xl font-semibold mt-0.5 leading-snug">
                      {calibration.zone.label[locale]}
                    </h2>
                    <p className="text-xs mt-0.5 leading-relaxed" style={{ color: 'var(--ink-muted)' }}>
                      {calibration.zone.clinicalFocus[locale]}
                    </p>
                  </div>
                  <div
                    className="shrink-0 rounded-xl border px-2.5 py-1.5 text-right font-mono-tech"
                    style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface-elevated)' }}
                  >
                    <div className="text-[9.5px] uppercase" style={{ color: 'var(--ink-muted)' }}>
                      {locale === 'vi' ? 'Độ Dày Da' : 'Dermis'}
                    </div>
                    <div className="text-xs font-bold">{calibration.zone.skinThicknessMm.toFixed(2)} mm</div>
                  </div>
                </div>

                {/* Wavelength Selector */}
                <div>
                  <div className="font-mono-tech text-[10px] uppercase tracking-[0.14em] mb-1.5" style={{ color: 'var(--ink-muted)' }}>
                    {locale === 'vi' ? 'Bước Sóng Laser Y Khoa' : 'Clinical Laser Wavelength'}
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {LASER_WAVELENGTH_LIST.map((wl) => {
                      const active = wl.wavelengthNm === wavelengthNm;
                      return (
                        <button
                          key={wl.wavelengthNm}
                          type="button"
                          data-testid={`btn-wl-${wl.wavelengthNm}`}
                          onClick={() => handleSelectWavelength(wl.wavelengthNm)}
                          className="rounded-xl border px-2.5 py-2 text-left transition-all cursor-pointer"
                          style={{
                            backgroundColor: active ? wl.beamHex : 'var(--surface-elevated)',
                            borderColor: active ? wl.beamHex : 'var(--border)',
                            color: active ? '#FAF8F4' : 'var(--ink)',
                          }}
                        >
                          <div className="font-mono-tech text-xs font-bold">{wl.wavelengthNm}nm</div>
                          <div className="text-[10px] truncate opacity-85">
                            {wl.wavelengthNm === 532 ? 'KTP' : wl.wavelengthNm === 755 ? 'Alexandrite' : 'Nd:YAG'}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Fitzpatrick I–VI Phototype Selector (0.45x Safety Factor) */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="font-mono-tech text-[10px] uppercase tracking-[0.14em]" style={{ color: 'var(--ink-muted)' }}>
                      {locale === 'vi' ? 'Sắc Tố Da Fitzpatrick I–VI' : 'Fitzpatrick Phototype I–VI'}
                    </span>
                    <span className="font-mono-tech text-[10.5px] font-semibold" style={{ color: 'var(--accent-strong)' }}>
                      {locale === 'vi' ? 'Hệ số an toàn' : 'Safety Ceiling'}: {calibration.fitzpatrickSafetyFactor.toFixed(2)}×
                    </span>
                  </div>
                  <div className="grid grid-cols-6 gap-1.5">
                    {FITZ_LEVELS.map(({ level, roman }) => {
                      const active = level === fitzpatrick;
                      return (
                        <button
                          key={level}
                          type="button"
                          data-testid={`btn-fitz-${level}`}
                          onClick={() => setFitzpatrick(level)}
                          className="rounded-lg border py-1.5 font-mono-tech text-xs font-bold transition-all cursor-pointer"
                          style={{
                            backgroundColor: active ? 'var(--ink)' : 'var(--surface-elevated)',
                            color: active ? 'var(--bg)' : 'var(--ink)',
                            borderColor: active ? 'var(--ink)' : 'var(--border)',
                          }}
                        >
                          {roman}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Fluence Slider + Cryogen DCD Toggle */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label htmlFor="lumina-fluence-slider" className="font-mono-tech text-[10px] uppercase tracking-[0.14em]" style={{ color: 'var(--ink-muted)' }}>
                      {locale === 'vi' ? 'Năng Lượng Fluence' : 'Energy Fluence'}
                    </label>
                    <span className="font-mono-tech text-xs font-bold">
                      {calibration.fluenceJcm2.toFixed(1)} J/cm²{' '}
                      <span className="font-normal opacity-65">
                        / max {calibration.safeFluenceCeilingJcm2.toFixed(1)}
                      </span>
                    </span>
                  </div>
                  <input
                    id="lumina-fluence-slider"
                    data-testid="input-fluence-slider"
                    type="range"
                    min={calibration.wavelength.minSliderFluenceJcm2}
                    max={calibration.wavelength.maxSliderFluenceJcm2}
                    step={calibration.wavelength.sliderStepJcm2}
                    value={fluenceJcm2}
                    onChange={(e) => setFluenceJcm2(Number(e.target.value))}
                    className="w-full accent-[var(--accent-strong)] cursor-pointer"
                  />

                  <div className="flex items-center justify-between pt-1">
                    <button
                      type="button"
                      data-testid="btn-cryogen-toggle"
                      onClick={() => setCryogenOn((v) => !v)}
                      className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-mono-tech text-[10.5px] font-semibold transition-colors cursor-pointer"
                      style={{
                        backgroundColor: cryogenOn ? 'rgba(14, 116, 144, 0.14)' : 'var(--surface-elevated)',
                        borderColor: cryogenOn ? 'rgba(14, 116, 144, 0.45)' : 'var(--border)',
                        color: cryogenOn ? '#0E7490' : 'var(--ink-secondary)',
                      }}
                    >
                      <CryoSnowflakeIcon className="h-3.5 w-3.5" />
                      <span>
                        {cryogenOn
                          ? 'CRYOGEN DCD -18°C ON'
                          : locale === 'vi'
                          ? 'BẬT LÀM MÁT CRYOGEN'
                          : 'ENABLE CRYOGEN -18°C'}
                      </span>
                    </button>

                    <span className="font-mono-tech text-[10.5px]" style={{ color: 'var(--ink-muted)' }}>
                      {locale === 'vi' ? 'Xung đã bắn' : 'Pulses'}: <strong>{pulseCount}</strong>
                    </span>
                  </div>
                </div>

                {/* Live 4-Metric Clinical Photobiology Grid */}
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-xl border p-2.5" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface-elevated)' }}>
                    <div className="font-mono-tech text-[9.5px] uppercase" style={{ color: 'var(--ink-muted)' }}>
                      {locale === 'vi' ? 'Độ Sâu Xuyên Thấu' : 'Penetration Depth'}
                    </div>
                    <div className="font-mono-tech text-base font-bold mt-0.5">
                      {calibration.penetrationDepthMm.toFixed(2)} mm
                    </div>
                  </div>
                  <div className="rounded-xl border p-2.5" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface-elevated)' }}>
                    <div className="font-mono-tech text-[9.5px] uppercase" style={{ color: 'var(--ink-muted)' }}>
                      {locale === 'vi' ? 'Nhiệt Trung Bì / Biểu Bì' : 'Dermal / Epidermal'}
                    </div>
                    <div className="font-mono-tech text-base font-bold mt-0.5">
                      {calibration.peakDermalTempC}°C{' '}
                      <span className="text-xs font-normal opacity-70">/ {calibration.peakEpidermalTempC}°C</span>
                    </div>
                  </div>
                  <div className="rounded-xl border p-2.5" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface-elevated)' }}>
                    <div className="font-mono-tech text-[9.5px] uppercase" style={{ color: 'var(--ink-muted)' }}>
                      {locale === 'vi' ? 'Tái Tạo Collagen' : 'Collagen Remodel'}
                    </div>
                    <div className="font-mono-tech text-base font-bold mt-0.5" style={{ color: 'var(--sage)' }}>
                      {calibration.collagenRemodelingIndex}%
                    </div>
                  </div>
                  <div className="rounded-xl border p-2.5" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface-elevated)' }}>
                    <div className="font-mono-tech text-[9.5px] uppercase" style={{ color: 'var(--ink-muted)' }}>
                      {locale === 'vi' ? 'Tầng Mục Tiêu' : 'Target Stratum'}
                    </div>
                    <div className="font-mono-tech text-xs font-bold mt-1 uppercase truncate">
                      {calibration.targetStratum.replace('-', ' ')}
                    </div>
                  </div>
                </div>

                {/* Thermal Guard Alert Banner when blocked */}
                {calibration.interlockReason && (
                  <div
                    className="rounded-xl border p-2.5 text-xs leading-relaxed"
                    style={{
                      backgroundColor: 'rgba(185, 28, 28, 0.08)',
                      borderColor: 'rgba(185, 28, 28, 0.35)',
                      color: '#B91C1C',
                    }}
                  >
                    {calibration.interlockReason[locale]}
                  </div>
                )}

                {suiteLockedCode && (
                  <div
                    className="rounded-xl border p-2.5 font-mono-tech text-[11px]"
                    style={{
                      backgroundColor: 'rgba(5, 150, 105, 0.08)',
                      borderColor: 'rgba(5, 150, 105, 0.32)',
                      color: '#047857',
                    }}
                  >
                    {locale === 'vi'
                      ? `HTTP 201 · Đã giữ phòng ${suiteLockedCode} (${calibration.calibrationCode}) — sẵn sàng đặt lịch.`
                      : `HTTP 201 · Reserved ${suiteLockedCode} (${calibration.calibrationCode}) — ready for suite lock.`}
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className="flex flex-col sm:flex-row gap-2 pt-1">
                {calibration.interlockBlocked ? (
                  <button
                    type="button"
                    data-testid="btn-auto-calibrate"
                    onClick={handleAutoCalibrate}
                    className="flex-1 inline-flex items-center justify-center gap-2 rounded-full px-4 py-3 text-xs font-bold tracking-wide uppercase cursor-pointer"
                    style={{ backgroundColor: '#B45309', color: '#FAF8F4' }}
                  >
                    <ShieldCheckIcon className="h-4 w-4 shrink-0" />
                    <span>
                      {locale === 'vi'
                        ? 'Tự Hiệu Chuẩn Fluence An Toàn'
                        : 'Auto-Calibrate Safe Fluence'}
                    </span>
                  </button>
                ) : (
                  <button
                    type="button"
                    data-testid="btn-fire-pulse"
                    onClick={handleFirePulse}
                    className="flex-1 inline-flex items-center justify-center gap-2 rounded-full px-4 py-3 text-xs font-bold tracking-wide uppercase btn-primary cursor-pointer"
                  >
                    <LaserBeamIcon className="h-4 w-4 shrink-0" />
                    <span>
                      {locale === 'vi'
                        ? 'Bắn Xung Laser Fractional'
                        : 'Fire Fractional Pulse'}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  data-testid="btn-lock-suite"
                  onClick={handleLockSuite}
                  className="inline-flex items-center justify-center gap-1.5 rounded-full px-4 py-3 text-xs font-semibold tracking-wide btn-secondary cursor-pointer whitespace-nowrap"
                >
                  <LockSlotIcon className="h-3.5 w-3.5 shrink-0" />
                  <span>{locale === 'vi' ? 'Đặt Lịch (409)' : 'Lock Slot (409)'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
