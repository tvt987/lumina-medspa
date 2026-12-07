import { Suspense, lazy, startTransition, useDeferredValue, useMemo, useState } from 'react';
import {
  FACIAL_TREATMENT_ZONES,
  HISTOLOGICAL_STRATA_42MM,
  LASER_WAVELENGTH_LIST,
  LASER_WAVELENGTH_PROFILES,
  computeAutoCalibratedParams,
  computeLaserCalibration,
  type CameraMode3D,
  type FacialZoneId,
  type FitzpatrickLevel,
  type HistologicalStratumId,
  type LaserWavelengthNm,
} from '../engines/dermalLaser3dEngine';
import type { Currency, Locale, Theme } from '../types/clinical';
import {
  ClinicalFacialZoneMap,
  CollagenWeekScrubber,
  ProtocolComparatorDrawer,
  SpectralChromophoreLab,
} from './ClinicalInspectorWidgets';
import {
  CameraOrbitIcon,
  CryoSnowflakeIcon,
  LaserBeamIcon,
  LayersIcon,
  LockSlotIcon,
  MoonIcon,
  Scan3DIcon,
  ShieldCheckIcon,
  SunIcon,
} from './Icons';

const DermalLaser3DStage = lazy(() => import('./DermalLaser3DStage'));

type InspectorTab = 'laser' | 'spectrum' | 'roadmap' | 'compare';

interface HeroSectionProps {
  locale: Locale;
  currency: Currency;
  theme: Theme;
  onToggleTheme: () => void;
  onBookNow: () => void;
  onStartDiagnostic: () => void;
  onPrintPlan: () => void;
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

function triggerJsonDownload(filename: string, payload: unknown): void {
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export function HeroSection({
  locale,
  currency,
  theme,
  onToggleTheme,
  onBookNow,
  onStartDiagnostic,
  onPrintPlan,
  onLockSuiteSlot,
}: HeroSectionProps) {
  const [zoneId, setZoneId] = useState<FacialZoneId>('z3-malar-cheek');
  const [fitzpatrick, setFitzpatrick] = useState<FitzpatrickLevel>(3);
  const [wavelengthNm, setWavelengthNm] = useState<LaserWavelengthNm>(755);
  const [fluenceJcm2, setFluenceJcm2] = useState<number>(
    LASER_WAVELENGTH_PROFILES[755].defaultFluenceJcm2,
  );
  const [cryogenOn, setCryogenOn] = useState<boolean>(true);
  const [cameraMode, setCameraMode] = useState<CameraMode3D>('clinical-orbit');
  const [octCutawayEnabled, setOctCutawayEnabled] = useState<boolean>(false);
  const [octSliceMm, setOctSliceMm] = useState<number>(1.4);
  const [roadmapWeek, setRoadmapWeek] = useState<number>(6);
  const [selectedStratum, setSelectedStratum] = useState<HistologicalStratumId>('reticular-collagen');
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('laser');
  const [inspectorCollapsed, setInspectorCollapsed] = useState<boolean>(false);
  const [pulseCount, setPulseCount] = useState<number>(0);
  const [pulseTriggerId, setPulseTriggerId] = useState<number>(0);
  const [blockedFlashId, setBlockedFlashId] = useState<number>(0);
  const [suiteLockedCode, setSuiteLockedCode] = useState<string | null>(null);
  const [exportStamp, setExportStamp] = useState<string | null>(null);

  const deferredFluenceJcm2 = useDeferredValue(fluenceJcm2);
  const deferredOctSliceMm = useDeferredValue(octSliceMm);
  const deferredRoadmapWeek = useDeferredValue(roadmapWeek);
  const deferredFitzpatrick = useDeferredValue(fitzpatrick);

  const calibration = useMemo(
    () =>
      computeLaserCalibration(
        zoneId,
        deferredFitzpatrick,
        wavelengthNm,
        deferredFluenceJcm2,
        cryogenOn,
      ),
    [zoneId, deferredFitzpatrick, wavelengthNm, deferredFluenceJcm2, cryogenOn],
  );

  const deferredCalibration = useDeferredValue(calibration);

  const handleSelectZone = (nextId: FacialZoneId) => {
    startTransition(() => {
      setZoneId(nextId);
      const nextZone = FACIAL_TREATMENT_ZONES.find((z) => z.id === nextId);
      if (nextZone) {
        const safe = computeAutoCalibratedParams(
          nextId,
          fitzpatrick,
          nextZone.recommendedWavelengthNm,
        );
        setWavelengthNm(safe.wavelengthNm);
        setFluenceJcm2(safe.fluenceJcm2);
      }
      setSuiteLockedCode(null);
    });
  };

  const handleSelectStratum = (stratumId: HistologicalStratumId) => {
    startTransition(() => {
      setSelectedStratum(stratumId);
      const spec = HISTOLOGICAL_STRATA_42MM.find((s) => s.id === stratumId);
      if (spec) {
        const safe = computeAutoCalibratedParams(zoneId, fitzpatrick, spec.recommendedWavelengthNm);
        setWavelengthNm(safe.wavelengthNm);
        setFluenceJcm2(safe.fluenceJcm2);
      }
    });
  };

  const handleSelectWavelength = (nextWl: LaserWavelengthNm) => {
    startTransition(() => {
      setWavelengthNm(nextWl);
      setFluenceJcm2(LASER_WAVELENGTH_PROFILES[nextWl].defaultFluenceJcm2);
    });
  };

  const handleFirePulse = () => {
    if (calibration.interlockBlocked) {
      setBlockedFlashId((v) => v + 1);
      return;
    }
    startTransition(() => {
      setPulseCount((c) => c + 1);
      setPulseTriggerId((v) => v + 1);
    });
  };

  const handleAutoCalibrate = () => {
    startTransition(() => {
      const safe = computeAutoCalibratedParams(zoneId, fitzpatrick, wavelengthNm);
      setWavelengthNm(safe.wavelengthNm);
      setFluenceJcm2(safe.fluenceJcm2);
      setCryogenOn(safe.cryogenOn);
    });
  };

  const handleLockSuite = () => {
    setSuiteLockedCode(calibration.zone.suiteCode);
    if (onLockSuiteSlot) {
      onLockSuiteSlot(
        calibration.zone.linkedTreatmentId,
        calibration.zone.linkedDoctorId,
      );
    } else {
      onBookNow();
    }
  };

  const handleExportJson = () => {
    const payload = {
      schema: 'lumina-clinical-plan-v6',
      exportedAtIso: new Date().toISOString(),
      calibrationCode: calibration.calibrationCode,
      zone: calibration.zone.code,
      fitzpatrick: calibration.fitzpatrickRoman,
      wavelengthNm: calibration.wavelength.wavelengthNm,
      fluenceJcm2: calibration.fluenceJcm2,
      cryogenOn: calibration.cryogenOn,
      diffusionDepthMm: calibration.diffusionDepthMm,
      arrheniusOmegaEpi: calibration.arrheniusOmegaEpi,
      peakEpidermalTempC: calibration.peakEpidermalTempC,
      peakDermalTempC: calibration.peakDermalTempC,
      cryogenProtectionMarginC: calibration.cryogenProtectionMarginC,
      octSliceMm,
      roadmapWeek,
      selectedStratum,
      pulsesFired: pulseCount,
    };
    triggerJsonDownload(`${calibration.calibrationCode.toLowerCase()}.json`, payload);
    setExportStamp(calibration.calibrationCode);
  };

  const cameraButtons: ReadonlyArray<{
    readonly id: CameraMode3D;
    readonly label: string;
    readonly icon: React.ReactNode;
  }> = [
    {
      id: 'clinical-orbit',
      label: locale === 'vi' ? 'Suite 3D' : 'Suite Hero',
      icon: <CameraOrbitIcon className="h-3.5 w-3.5 shrink-0" />,
    },
    {
      id: 'dermal-xray',
      label: locale === 'vi' ? 'OCT Macro' : 'OCT Macro',
      icon: <LayersIcon className="h-3.5 w-3.5 shrink-0" />,
    },
    {
      id: 'collagen-xray',
      label: locale === 'vi' ? 'X-Ray Sợi' : 'Collagen X-Ray',
      icon: <Scan3DIcon className="h-3.5 w-3.5 shrink-0" />,
    },
    {
      id: 'side-profile',
      label: locale === 'vi' ? 'Đầu Laser' : 'Handpiece',
      icon: <LaserBeamIcon className="h-3.5 w-3.5 shrink-0" />,
    },
  ];

  // Concise non-truncating VI / EN tab labels (scrollWidth <= clientWidth guaranteed)
  const inspectorTabs: ReadonlyArray<{ readonly id: InspectorTab; readonly label: string }> = [
    { id: 'laser', label: 'Laser' },
    { id: 'spectrum', label: locale === 'vi' ? 'Phổ' : 'Spectrum' },
    { id: 'roadmap', label: locale === 'vi' ? '12 Tuần' : '12-Wk' },
    { id: 'compare', label: locale === 'vi' ? 'So Sánh' : 'Compare' },
  ];

  return (
    <section
      id="hero"
      className="relative border-b swiss-hairline overflow-x-clip"
      style={{ backgroundColor: 'var(--bg)' }}
    >
      {/* Persistent Full-Bleed Pro Workbench (>= 72% width x >= 740px tall canvas above the fold) */}
      <div className="mx-auto max-w-[1600px] flex flex-col lg:flex-row lg:h-[calc(100vh-52px)] lg:min-h-[760px] lg:max-h-[900px]">
        {/* Primary Persistent 3D Dermal OCT Stage + Single Unified 52px Optical Dock */}
        <div className="flex-1 min-w-0 flex flex-col border-b lg:border-b-0 lg:border-r swiss-hairline">
          <div className="relative h-[340px] sm:h-[480px] lg:h-auto lg:flex-1 lg:min-h-[680px] w-full overflow-hidden">
            <Suspense
              fallback={
                <div
                  className="h-full w-full flex flex-col items-center justify-center gap-2 font-mono-tech text-xs"
                  style={{ backgroundColor: 'var(--surface-muted)', color: 'var(--ink-muted)' }}
                >
                  <Scan3DIcon className="h-6 w-6 animate-pulse" />
                  <span>
                    {locale === 'vi'
                      ? 'Đang khởi tạo Phòng OCT Zürich & Lát Cắt Mô Học 4.2mm...'
                      : 'Initializing Zurich OCT Suite & 4.2mm Living Dermal Twin...'}
                  </span>
                </div>
              }
            >
              <DermalLaser3DStage
                locale={locale}
                theme={theme}
                calibration={deferredCalibration}
                cameraMode={cameraMode}
                octSliceMm={deferredOctSliceMm}
                octCutawayEnabled={octCutawayEnabled}
                roadmapWeek={deferredRoadmapWeek}
                selectedStratum={selectedStratum}
                pulseCount={pulseCount}
                pulseTriggerId={pulseTriggerId}
                blockedFlashId={blockedFlashId}
                onSelectStratum={handleSelectStratum}
              />
            </Suspense>
          </div>

          {/* Single Unified 52px Bottom Optical Control Dock (ZERO duplicate camera switchers!) */}
          <div
            className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 lg:h-[52px] lg:py-0 border-t swiss-hairline"
            style={{ backgroundColor: 'var(--surface)' }}
          >
            {/* Camera Presets */}
            <div className="flex flex-wrap items-center gap-1">
              {cameraButtons.map((cam) => {
                const active = cameraMode === cam.id;
                return (
                  <button
                    key={cam.id}
                    type="button"
                    data-testid={`btn-cam-${cam.id}`}
                    onClick={() => startTransition(() => setCameraMode(cam.id))}
                    className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 font-mono-tech text-[10px] font-semibold uppercase tracking-[0.06em] transition-colors cursor-pointer whitespace-nowrap"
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

            {/* Sliding Optical Coherence Tomography Depth Cutaway (0.1 - 3.5mm) */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                data-testid="btn-oct-toggle"
                onClick={() => setOctCutawayEnabled((v) => !v)}
                className="rounded-full border px-2.5 py-1 font-mono-tech text-[10px] font-semibold uppercase tracking-wide transition-colors cursor-pointer whitespace-nowrap"
                style={{
                  backgroundColor: octCutawayEnabled ? 'var(--accent-strong)' : 'var(--surface-elevated)',
                  color: octCutawayEnabled ? '#FAF8F4' : 'var(--ink-secondary)',
                  borderColor: octCutawayEnabled ? 'var(--accent-strong)' : 'var(--border-strong)',
                }}
              >
                {locale === 'vi' ? 'Cắt OCT' : 'OCT Slice'} {octSliceMm.toFixed(1)}mm
              </button>

              <input
                data-testid="input-oct-slice"
                type="range"
                min={0.1}
                max={3.5}
                step={0.1}
                value={octSliceMm}
                onChange={(e) => {
                  setOctSliceMm(Number(e.target.value));
                  if (!octCutawayEnabled) setOctCutawayEnabled(true);
                }}
                aria-label="OCT cutaway depth in millimeters"
                className="w-20 sm:w-24 accent-[var(--accent-strong)] cursor-pointer"
              />

              <button
                type="button"
                data-testid="btn-dock-lighting"
                onClick={onToggleTheme}
                aria-label="Toggle suite lighting"
                className="hidden sm:inline-flex items-center gap-1 rounded-full border px-2 py-1 font-mono-tech text-[10px] font-semibold cursor-pointer whitespace-nowrap"
                style={{
                  borderColor: 'var(--border-strong)',
                  backgroundColor: 'var(--surface-elevated)',
                  color: 'var(--ink-secondary)',
                }}
              >
                {theme === 'light' ? <MoonIcon className="h-3 w-3" /> : <SunIcon className="h-3 w-3" />}
                <span>
                  {locale === 'vi'
                    ? theme === 'light'
                      ? 'Tối OCT'
                      : 'Nắng Zürich'
                    : theme === 'light'
                    ? 'Darkroom'
                    : 'Zurich Sun'}
                </span>
              </button>

              <button
                type="button"
                data-testid="btn-toggle-inspector"
                onClick={() => setInspectorCollapsed((v) => !v)}
                className="hidden lg:inline-flex items-center rounded-full border px-2 py-1 font-mono-tech text-[10px] font-semibold cursor-pointer whitespace-nowrap"
                style={{
                  borderColor: 'var(--border-strong)',
                  backgroundColor: 'var(--surface-elevated)',
                  color: 'var(--ink-secondary)',
                }}
              >
                {inspectorCollapsed
                  ? locale === 'vi'
                    ? 'Mở Bảng'
                    : 'Inspector'
                  : locale === 'vi'
                  ? 'Thu Gọn'
                  : 'Hide Rail'}
              </button>
            </div>
          </div>
        </div>

        {/* Collapsible 332px Right Clinical Inspector Rail */}
        {!inspectorCollapsed && (
          <aside
            aria-label={locale === 'vi' ? 'Bảng Hiệu Chuẩn Lâm Sàng' : 'Clinical Photobiology Inspector'}
            className="w-full lg:w-[332px] shrink-0 flex flex-col overflow-y-auto"
            style={{ backgroundColor: 'var(--surface)' }}
          >
            {/* Compact 4-Tab Bar (Zero VI Truncation) */}
            <div
              className="grid grid-cols-4 gap-1 p-2 border-b swiss-hairline shrink-0"
              role="tablist"
            >
              {inspectorTabs.map((tab) => {
                const active = inspectorTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    data-testid={`tab-inspector-${tab.id}`}
                    onClick={() => startTransition(() => setInspectorTab(tab.id))}
                    className="rounded-lg border px-1.5 py-1.5 font-mono-tech text-[10px] font-bold uppercase tracking-wide text-center whitespace-nowrap cursor-pointer"
                    style={{
                      backgroundColor: active ? 'var(--ink)' : 'var(--surface-elevated)',
                      color: active ? 'var(--bg)' : 'var(--ink-secondary)',
                      borderColor: active ? 'var(--ink)' : 'var(--border)',
                    }}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Active Inspector Tab Body */}
            <div className="flex-1 p-3 space-y-3 overflow-y-auto">
              {/* Compact Active Calibration Header */}
              <div className="flex items-start justify-between gap-2 pb-2 border-b" style={{ borderColor: 'var(--border)' }}>
                <div className="min-w-0">
                  <div className="font-mono-tech text-[9.5px] uppercase tracking-[0.12em]" style={{ color: 'var(--accent-strong)' }}>
                    {calibration.calibrationCode}
                  </div>
                  <h1 className="font-serif-display text-lg font-semibold leading-tight truncate">
                    {calibration.zone.label[locale]}
                  </h1>
                </div>
                <div
                  className="shrink-0 rounded-lg border px-2 py-1 text-right font-mono-tech"
                  style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface-elevated)' }}
                >
                  <div className="text-[8.5px] uppercase opacity-65">
                    {locale === 'vi' ? 'Độ Dày' : 'Dermis'}
                  </div>
                  <div className="text-[11px] font-bold">{calibration.zone.skinThicknessMm.toFixed(2)}mm</div>
                </div>
              </div>

              {inspectorTab === 'laser' && (
                <div className="space-y-2.5">
                  {/* 2D Clinical Facial Zone SVG Map (Z1-Z5) */}
                  <ClinicalFacialZoneMap
                    locale={locale}
                    activeZoneId={zoneId}
                    beamHex={calibration.wavelength.beamHex}
                    onSelectZone={handleSelectZone}
                  />

                  {/* Wavelength Selector */}
                  <div>
                    <div className="font-mono-tech text-[9.5px] uppercase tracking-[0.12em] mb-1 opacity-70">
                      {locale === 'vi' ? 'Bước Sóng Laser Picosecond' : 'Picosecond Wavelength'}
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
                            className="rounded-lg border px-2 py-1.5 text-left transition-all cursor-pointer"
                            style={{
                              backgroundColor: active ? wl.beamHex : 'var(--surface-elevated)',
                              borderColor: active ? wl.beamHex : 'var(--border)',
                              color: active ? '#FAF8F4' : 'var(--ink)',
                            }}
                          >
                            <div className="font-mono-tech text-[11px] font-bold">{wl.wavelengthNm}nm</div>
                            <div className="text-[9.5px] truncate opacity-85">
                              {wl.wavelengthNm === 532 ? 'KTP' : wl.wavelengthNm === 755 ? 'Alexandrite' : 'Nd:YAG'}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Fitzpatrick I-VI Phototype Selector */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-mono-tech text-[9.5px] uppercase tracking-[0.12em] opacity-70">
                        Fitzpatrick I–VI
                      </span>
                      <span className="font-mono-tech text-[10px] font-semibold" style={{ color: 'var(--accent-strong)' }}>
                        {locale === 'vi' ? 'Trần an toàn' : 'Cap'}: {calibration.fitzpatrickSafetyFactor.toFixed(2)}×
                      </span>
                    </div>
                    <div className="grid grid-cols-6 gap-1">
                      {FITZ_LEVELS.map(({ level, roman }) => {
                        const active = level === fitzpatrick;
                        return (
                          <button
                            key={level}
                            type="button"
                            data-testid={`btn-fitz-${level}`}
                            onClick={() => startTransition(() => setFitzpatrick(level))}
                            className="rounded-lg border py-1 font-mono-tech text-[11px] font-bold transition-all cursor-pointer"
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
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between font-mono-tech">
                      <label htmlFor="lumina-fluence-slider" className="text-[9.5px] uppercase tracking-wider opacity-70">
                        Fluence
                      </label>
                      <span className="text-[11px] font-bold">
                        {calibration.fluenceJcm2.toFixed(1)} J/cm²{' '}
                        <span className="font-normal opacity-65">
                          / {calibration.safeFluenceCeilingJcm2.toFixed(1)}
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
                    <div className="flex items-center justify-between pt-0.5">
                      <button
                        type="button"
                        data-testid="btn-cryogen-toggle"
                        onClick={() => startTransition(() => setCryogenOn((v) => !v))}
                        className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 font-mono-tech text-[9.5px] font-semibold transition-colors cursor-pointer"
                        style={{
                          backgroundColor: cryogenOn ? 'rgba(14, 116, 144, 0.14)' : 'var(--surface-elevated)',
                          borderColor: cryogenOn ? 'rgba(14, 116, 144, 0.45)' : 'var(--border)',
                          color: cryogenOn ? '#0E7490' : 'var(--ink-secondary)',
                        }}
                      >
                        <CryoSnowflakeIcon className="h-3 w-3 shrink-0" />
                        <span>
                          {cryogenOn ? 'CRYOGEN -18°C ON' : locale === 'vi' ? 'BẬT CRYOGEN' : 'CRYOGEN OFF'}
                        </span>
                      </button>
                      <span className="font-mono-tech text-[10px] opacity-75">
                        ΔT {calibration.cryogenProtectionMarginC.toFixed(0)}°C
                      </span>
                    </div>
                  </div>

                  {/* Live 4-Metric Photobiology Telemetry */}
                  <div className="grid grid-cols-2 gap-1.5 font-mono-tech">
                    <div className="rounded-lg border p-2" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface-elevated)' }}>
                      <div className="text-[8.5px] uppercase opacity-65">
                        {locale === 'vi' ? 'Khuếch Tán δ' : 'Optical δ'}
                      </div>
                      <div className="text-xs font-bold mt-0.5">{calibration.diffusionDepthMm.toFixed(2)} mm</div>
                    </div>
                    <div className="rounded-lg border p-2" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface-elevated)' }}>
                      <div className="text-[8.5px] uppercase opacity-65">
                        {locale === 'vi' ? 'Nhiệt Bì / Biểu' : 'Dermal / Epi'}
                      </div>
                      <div className="text-xs font-bold mt-0.5">
                        {calibration.peakDermalTempC}°C{' '}
                        <span className="text-[10px] font-normal opacity-70">/ {calibration.peakEpidermalTempC}°C</span>
                      </div>
                    </div>
                    <div className="rounded-lg border p-2" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface-elevated)' }}>
                      <div className="text-[8.5px] uppercase opacity-65">Arrhenius Ω</div>
                      <div
                        className="text-xs font-bold mt-0.5"
                        style={{ color: calibration.arrheniusInterlockBlocked ? '#DC2626' : 'var(--sage)' }}
                      >
                        {calibration.arrheniusOmegaEpi < 0.001
                          ? '<0.001'
                          : calibration.arrheniusOmegaEpi.toFixed(3)}
                      </div>
                    </div>
                    <div className="rounded-lg border p-2" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface-elevated)' }}>
                      <div className="text-[8.5px] uppercase opacity-65">Collagen</div>
                      <div className="text-xs font-bold mt-0.5" style={{ color: 'var(--sage)' }}>
                        {calibration.collagenRemodelingIndex}%
                      </div>
                    </div>
                  </div>

                  {calibration.interlockReason && (
                    <div
                      className="rounded-lg border p-2 text-[10.5px] leading-snug"
                      style={{
                        backgroundColor: 'rgba(185, 28, 28, 0.09)',
                        borderColor: 'rgba(185, 28, 28, 0.35)',
                        color: '#B91C1C',
                      }}
                    >
                      {calibration.interlockReason[locale]}
                    </div>
                  )}
                </div>
              )}

              {inspectorTab === 'spectrum' && (
                <SpectralChromophoreLab
                  locale={locale}
                  fitzpatrick={deferredFitzpatrick}
                  wavelengthNm={wavelengthNm}
                  calibration={deferredCalibration}
                  onSelectWavelength={handleSelectWavelength}
                />
              )}

              {inspectorTab === 'roadmap' && (
                <CollagenWeekScrubber
                  locale={locale}
                  roadmapWeek={roadmapWeek}
                  fitzpatrick={deferredFitzpatrick}
                  onChangeWeek={setRoadmapWeek}
                  onJumpToFullRoadmap={onStartDiagnostic}
                />
              )}

              {inspectorTab === 'compare' && (
                <ProtocolComparatorDrawer
                  locale={locale}
                  currency={currency}
                  fitzpatrick={deferredFitzpatrick}
                  roadmapWeek={deferredRoadmapWeek}
                  activeWavelengthNm={wavelengthNm}
                  onSelectWavelength={handleSelectWavelength}
                  onExportJson={handleExportJson}
                  onPrintPlan={onPrintPlan}
                />
              )}

              {suiteLockedCode && (
                <div
                  className="rounded-lg border p-2 font-mono-tech text-[10px]"
                  style={{
                    backgroundColor: 'rgba(5, 150, 105, 0.08)',
                    borderColor: 'rgba(5, 150, 105, 0.32)',
                    color: '#047857',
                  }}
                >
                  HTTP 201 · {suiteLockedCode} ({calibration.calibrationCode})
                </div>
              )}

              {exportStamp && (
                <div
                  className="rounded-lg border p-2 font-mono-tech text-[10px]"
                  style={{
                    backgroundColor: 'var(--accent-soft)',
                    borderColor: 'var(--accent)',
                    color: 'var(--accent-strong)',
                  }}
                >
                  JSON · {exportStamp}.json
                </div>
              )}
            </div>

            {/* Pinned Primary Action Footer */}
            <div className="p-2.5 border-t swiss-hairline flex gap-1.5 shrink-0">
              {calibration.interlockBlocked ? (
                <button
                  type="button"
                  data-testid="btn-auto-calibrate"
                  onClick={handleAutoCalibrate}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-full px-3 py-2 text-[10.5px] font-bold uppercase tracking-wide cursor-pointer"
                  style={{ backgroundColor: '#B45309', color: '#FAF8F4' }}
                >
                  <ShieldCheckIcon className="h-3.5 w-3.5 shrink-0" />
                  <span>{locale === 'vi' ? 'Hiệu Chuẩn An Toàn' : 'Auto-Calibrate'}</span>
                </button>
              ) : (
                <button
                  type="button"
                  data-testid="btn-fire-pulse"
                  onClick={handleFirePulse}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-full px-3 py-2 text-[10.5px] font-bold uppercase tracking-wide btn-primary cursor-pointer"
                >
                  <LaserBeamIcon className="h-3.5 w-3.5 shrink-0" />
                  <span>{locale === 'vi' ? 'Bắn Xung Laser' : 'Fire Pulse'}</span>
                </button>
              )}

              <button
                type="button"
                data-testid="btn-lock-suite"
                onClick={handleLockSuite}
                className="inline-flex items-center justify-center gap-1 rounded-full px-3 py-2 text-[10.5px] font-semibold btn-secondary cursor-pointer whitespace-nowrap"
              >
                <LockSlotIcon className="h-3.5 w-3.5 shrink-0" />
                <span>409</span>
              </button>
            </div>
          </aside>
        )}
      </div>
    </section>
  );
}
