import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  HISTOLOGICAL_STRATA_42MM,
  generateFractionalPulseGrid,
  type CameraMode3D,
  type FractionalMicroColumn,
  type HistologicalStratumId,
  type LaserCalibrationResult,
} from '../engines/dermalLaser3dEngine';
import {
  MEDSPA_ACTIVITY_PHASES,
  advanceMedspaDirector,
  createMedspaDirectorState,
  getActivityPhaseSpec,
  selectMedspaActivityPhase,
  toggleMedspaAutoCycle,
  type MedspaActivityPhaseId,
  type MedspaDirectorState,
} from '../engines/medspaActivityDirector';
import {
  createMedspaAudioFoley,
  type MedspaAudioFoleyController,
} from '../engines/medspaAudioFoley';
import {
  MEDSPA_GUIDED_TOUR_STOPS,
  advanceMedspaGuidedTour,
  cancelMedspaGuidedTour,
  createMedspaGuidedTourState,
  evaluateMedspaGuidedTour,
  getMedspaTourStop,
  jumpMedspaGuidedTourStop,
  startMedspaGuidedTour,
  type GuidedCameraPose,
  type MedspaGuidedTourState,
} from '../engines/medspaGuidedTour';
import {
  STUDIO_EVENTS,
  createFpsTelemetryTracker,
  resolveMotionScale,
} from '../engines/studioRuntime';
import {
  AtelierSoftboxPMREM,
  HoverCalloutManager,
  ObsidianLabPMREM,
  StudioStageRuntime,
  createArchCoveBackdropMaterial,
  createArchitecturalWoodPbr,
  createBrushedMetalPbr,
  createCryogenMistMaterial,
  createDermalMicroReliefPbr,
  createItalianTravertinePbr,
  createLaserBeamVolumetricMaterial,
  createLivingMedspaActors,
  createOpticalBreadboardPbr,
  createSectionCutawayMaterial,
  createSubsurfaceDermalMaterial,
  dampValue,
  updateSectionCutawayUniforms,
  type CalloutAnchor,
  type ProjectedCalloutPin,
} from '../graphics';
import type { Locale, Theme } from '../types/clinical';
import {
  AlertTriangleIcon,
  ChevronRightIcon,
  CompassTourIcon,
  RefreshClockIcon,
  ShieldCheckIcon,
  VolumeOffIcon,
  VolumeOnIcon,
} from './Icons';

export interface DermalLaser3DStageProps {
  locale: Locale;
  theme: Theme;
  calibration: LaserCalibrationResult;
  cameraMode: CameraMode3D;
  octSliceMm: number;
  octCutawayEnabled: boolean;
  roadmapWeek: number;
  selectedStratum: HistologicalStratumId;
  pulseCount: number;
  pulseTriggerId: number;
  blockedFlashId: number;
  onSelectStratum: (stratum: HistologicalStratumId) => void;
}

// 4.2mm Histological Dermal Cross-Section world dimensions (centered in Leica OCT stage)
const BLOCK_W = 2.28;
const BLOCK_H = 1.7;
const BLOCK_D = 1.56;
const BLOCK_CENTER_Y = 0.08;
const BLOCK_TOP_Y = BLOCK_CENTER_Y + BLOCK_H * 0.5; // +0.93
const HISTOLOGY_TOTAL_MM = 4.2;

function depthMmToBlockLocalY(depthMm: number): number {
  const clamped = Math.max(0, Math.min(HISTOLOGY_TOTAL_MM, depthMm));
  return BLOCK_H * 0.5 - (clamped / HISTOLOGY_TOTAL_MM) * BLOCK_H;
}

function depthMmToWorldY(depthMm: number): number {
  return BLOCK_CENTER_Y + depthMmToBlockLocalY(depthMm);
}

const CAMERA_PRESETS: Readonly<
  Record<
    CameraMode3D,
    {
      readonly yaw: number;
      readonly pitch: number;
      readonly radius: number;
      readonly target: readonly [number, number, number];
    }
  >
> = {
  'clinical-orbit': {
    yaw: 0.16,
    pitch: 0.19,
    radius: 8.6,
    target: [0.36, 0.24, -0.06],
  },
  'dermal-xray': {
    yaw: 0.24,
    pitch: 0.26,
    radius: 4.55,
    target: [0.02, 0.14, 0.02],
  },
  'side-profile': {
    yaw: 1.06,
    pitch: 0.18,
    radius: 5.75,
    target: [0.18, 0.52, -0.05],
  },
  'collagen-xray': {
    yaw: -0.38,
    pitch: 0.22,
    radius: 4.95,
    target: [0.0, 0.14, 0.0],
  },
};

function seededRand(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

function zoneToSurfaceOffsetXZ(zoneCode: string): readonly [number, number] {
  switch (zoneCode) {
    case 'Z1':
      return [-0.32, -0.14];
    case 'Z2':
      return [-0.14, 0.22];
    case 'Z3':
      return [0.02, 0.04];
    case 'Z4':
      return [0.24, 0.18];
    case 'Z5':
      return [0.34, -0.16];
    default:
      return [0, 0];
  }
}

/**
 * Builds sculpted organic histological dermal matrix geometry with micro-sulci
 * skin surface relief and hair-follicle dimples on the Stratum Corneum top face.
 */
function buildSculptedDermalBlockGeometry(): THREE.BoxGeometry {
  const geo = new THREE.BoxGeometry(BLOCK_W, BLOCK_H, BLOCK_D, 22, 12, 16);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);

    if (y > BLOCK_H * 0.5 - 0.02) {
      const waveA = Math.sin(x * 5.2 + z * 3.8) * 0.015;
      const waveB = Math.cos(z * 6.4 - x * 4.1) * 0.012;
      const poreA = Math.exp(-((x - 0.42) ** 2 + (z - 0.24) ** 2) * 38.0) * -0.028;
      const poreB = Math.exp(-((x + 0.51) ** 2 + (z + 0.19) ** 2) * 42.0) * -0.025;
      const poreC = Math.exp(-((x - 0.08) ** 2 + (z + 0.36) ** 2) * 40.0) * -0.022;
      pos.setY(i, y + waveA + waveB + poreA + poreB + poreC);
    } else if (Math.abs(z) > BLOCK_D * 0.5 - 0.02 || Math.abs(x) > BLOCK_W * 0.5 - 0.02) {
      const edgeMicro = Math.sin(y * 12.0 + x * 4.5 + z * 4.5) * 0.004;
      pos.setX(i, x + Math.sign(x) * edgeMicro);
    }
  }

  geo.computeVertexNormals();
  return geo;
}

/**
 * Re-projects world-scale triplanar box UVs onto ExtrudeGeometry so brushed-metal
 * and Jura-limestone PBR maps render silky grain with zero stretched side stripes.
 */
function normalizeBoxUVs(geo: THREE.BufferGeometry, tileScale = 0.45): void {
  geo.computeVertexNormals();
  const pos = geo.attributes.position;
  const norm = geo.attributes.normal;
  const uv = geo.attributes.uv;
  if (!pos || !norm || !uv) return;

  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ax = Math.abs(norm.getX(i));
    const ay = Math.abs(norm.getY(i));
    const az = Math.abs(norm.getZ(i));

    if (ax >= ay && ax >= az) {
      uv.setXY(i, z * tileScale, y * tileScale);
    } else if (ay >= ax && ay >= az) {
      uv.setXY(i, x * tileScale, z * tileScale);
    } else {
      uv.setXY(i, x * tileScale, y * tileScale);
    }
  }
  uv.needsUpdate = true;
}

/**
 * Builds an open-front U-shaped rear optical backrest cradle rendered via
 * SectionCutawayGLSL so ALL 5 living histological strata on the front & sides remain
 * 100% visible while sliding OCT slices reveal crisp poché + champagne-gold cut rim.
 */
function buildCutawaySpecimenCasingGeometry(): THREE.ExtrudeGeometry {
  const outerW = BLOCK_W * 0.5 + 0.075;
  const innerW = BLOCK_W * 0.5 + 0.014;
  // Positive Y in 2D shape maps cleanly to NEGATIVE Z (REAR) after rotateX(-PI/2)!
  const backOuterY = BLOCK_D * 0.5 + 0.075;
  const backInnerY = BLOCK_D * 0.5 + 0.014;
  const wingFrontY = BLOCK_D * 0.24;

  const shape = new THREE.Shape();
  shape.moveTo(-outerW, wingFrontY);
  shape.lineTo(-outerW, backOuterY);
  shape.lineTo(outerW, backOuterY);
  shape.lineTo(outerW, wingFrontY);
  shape.lineTo(innerW, wingFrontY);
  shape.lineTo(innerW, backInnerY);
  shape.lineTo(-innerW, backInnerY);
  shape.lineTo(-innerW, wingFrontY);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: BLOCK_H + 0.04,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.016,
    bevelSegments: 2,
    curveSegments: 8,
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, -BLOCK_H * 0.5 - 0.02, 0);
  normalizeBoxUVs(geo, 0.65);
  return geo;
}

/** Builds a curved arched capillary hairpin tube for instanced papillary micro-vasculature. */
function buildCapillaryLoopGeometry(): THREE.TubeGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.056, -0.115, 0.0),
    new THREE.Vector3(-0.042, 0.036, 0.012),
    new THREE.Vector3(0.0, 0.118, 0.0),
    new THREE.Vector3(0.042, 0.036, -0.012),
    new THREE.Vector3(0.056, -0.115, 0.0),
  ]);
  return new THREE.TubeGeometry(curve, 9, 0.0095, 5, false);
}

/** Builds a recessed helical Type-I/III collagen fiber bundle for instanced reticular dermis matrix. */
function buildHelicalCollagenGeometry(): THREE.TubeGeometry {
  const pts: THREE.Vector3[] = [];
  const segs = 12;
  for (let i = 0; i <= segs; i += 1) {
    const t = i / segs;
    const x = (t - 0.5) * 1.16;
    const angle = t * Math.PI * 4.0;
    const y = Math.sin(angle) * 0.026;
    const z = Math.cos(angle) * 0.026;
    pts.push(new THREE.Vector3(x, y, z));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  return new THREE.TubeGeometry(curve, 12, 0.0145, 5, false);
}

/**
 * Builds the ergonomic curved Zeiss/Leica OCT C-Arm microscope bridge via ExtrudeGeometry.
 * Negative 2D X cantilever rotates via +PI/2 around Y into +Z (FORWARD over specimen!).
 */
function buildMicroscopeCArmGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.32, 0);
  shape.lineTo(0.32, 0);
  shape.lineTo(0.26, 0.96);
  shape.quadraticCurveTo(0.24, 2.38, -0.06, 2.75);
  shape.lineTo(-1.16, 2.75);
  shape.lineTo(-1.16, 2.34);
  shape.lineTo(-0.24, 2.34);
  shape.quadraticCurveTo(-0.08, 2.15, -0.1, 0.92);
  shape.lineTo(-0.32, 0);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.44,
    bevelEnabled: true,
    bevelThickness: 0.042,
    bevelSize: 0.036,
    bevelSegments: 3,
    curveSegments: 16,
  });
  geo.translate(0, 0, -0.22);
  geo.rotateY(Math.PI / 2);
  normalizeBoxUVs(geo, 0.42);
  return geo;
}

/** Builds the sculpted Swiss Picosecond Laser Handpiece body via LatheGeometry. */
function buildLaserHandpieceLatheGeometry(): THREE.LatheGeometry {
  const profile = [
    new THREE.Vector2(0.015, 0.0),
    new THREE.Vector2(0.068, 0.02),
    new THREE.Vector2(0.088, 0.14),
    new THREE.Vector2(0.115, 0.26),
    new THREE.Vector2(0.104, 0.31),
    new THREE.Vector2(0.128, 0.44),
    new THREE.Vector2(0.132, 0.92),
    new THREE.Vector2(0.118, 1.06),
    new THREE.Vector2(0.126, 1.18),
    new THREE.Vector2(0.095, 1.38),
    new THREE.Vector2(0.055, 1.46),
    new THREE.Vector2(0.0, 1.48),
  ];
  return new THREE.LatheGeometry(profile, 28);
}

/** Builds a chamfered sunlit alabaster consultation pedestal slab (clear side bays for Dr. Linh & diagnostic stand). */
function buildConsolePlinthGeometry(): THREE.ExtrudeGeometry {
  const w = 1.92;
  const d = 1.68;
  const r = 0.2;
  const shape = new THREE.Shape();
  shape.moveTo(-w + r, -d);
  shape.lineTo(w - r, -d);
  shape.quadraticCurveTo(w, -d, w, -d + r);
  shape.lineTo(w, d - r);
  shape.quadraticCurveTo(w, d, w - r, d);
  shape.lineTo(-w + r, d);
  shape.quadraticCurveTo(-w, d, -w, d - r);
  shape.lineTo(-w, -d + r);
  shape.quadraticCurveTo(-w, -d, -w + r, -d);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.36,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.04,
    bevelSegments: 3,
    curveSegments: 12,
  });
  geo.rotateX(-Math.PI / 2);
  normalizeBoxUVs(geo, 0.26);
  return geo;
}

/** Builds an arched alabaster architectural cove frame for the Zurich suite back wall. */
function buildArchedCoveFrameGeometry(): THREE.ExtrudeGeometry {
  const outerW = 5.4;
  const outerH = 5.2;
  const archW = 2.45;
  const archBaseH = 2.85;

  const shape = new THREE.Shape();
  shape.moveTo(-outerW, 0);
  shape.lineTo(outerW, 0);
  shape.lineTo(outerW, outerH);
  shape.lineTo(-outerW, outerH);
  shape.closePath();

  const archHole = new THREE.Path();
  archHole.moveTo(-archW, 0.15);
  archHole.lineTo(-archW, archBaseH);
  archHole.absarc(0, archBaseH, archW, Math.PI, 0, true);
  archHole.lineTo(archW, 0.15);
  archHole.closePath();
  shape.holes.push(archHole);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.28,
    bevelEnabled: true,
    bevelThickness: 0.035,
    bevelSize: 0.03,
    bevelSegments: 2,
    curveSegments: 24,
  });
  normalizeBoxUVs(geo, 0.24);
  return geo;
}

export function DermalLaser3DStage({
  locale,
  theme,
  calibration,
  cameraMode,
  octSliceMm,
  octCutawayEnabled,
  roadmapWeek,
  selectedStratum,
  pulseCount,
  pulseTriggerId,
  blockedFlashId,
  onSelectStratum,
}: DermalLaser3DStageProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [fpsLabel, setFpsLabel] = useState<string>('60 FPS · 16.7ms');
  const [simPaused, setSimPaused] = useState<boolean>(false);
  const [hoveredStratum, setHoveredStratum] = useState<HistologicalStratumId | null>(null);
  const [calloutPins, setCalloutPins] = useState<ProjectedCalloutPin[]>([]);
  const [activePhaseId, setActivePhaseId] = useState<MedspaActivityPhaseId>('skin-mapping');
  const [autoCycle, setAutoCycle] = useState<boolean>(true);
  const [tourActive, setTourActive] = useState<boolean>(false);
  const [tourStopIndex, setTourStopIndex] = useState<number>(0);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(false);

  const directorRef = useRef<MedspaDirectorState>(createMedspaDirectorState('skin-mapping', true));
  const tourRef = useRef<MedspaGuidedTourState>(createMedspaGuidedTourState(CAMERA_PRESETS['clinical-orbit']));
  const audioFoleyRef = useRef<MedspaAudioFoleyController | null>(null);
  const currentPoseGetterRef = useRef<() => GuidedCameraPose>(() => CAMERA_PRESETS['clinical-orbit']);

  const syncPhaseFromTourStop = (stopIdx: number) => {
    const stop = getMedspaTourStop(stopIdx);
    const nextDir = selectMedspaActivityPhase(directorRef.current, stop.linkedPhaseId, false);
    directorRef.current = nextDir;
    setActivePhaseId(nextDir.phaseId);
    audioFoleyRef.current?.setAmbientContext(nextDir.phaseId, stateRef.current.calibration.cryogenOn);
    audioFoleyRef.current?.playTourStopChime(stopIdx);
  };

  const handleSelectPhase = (phaseId: MedspaActivityPhaseId) => {
    const next = selectMedspaActivityPhase(directorRef.current, phaseId, true);
    directorRef.current = next;
    setActivePhaseId(next.phaseId);
    setAutoCycle(next.autoCycle);
    audioFoleyRef.current?.playPhaseTransition(phaseId);
  };

  const handleToggleAutoCycle = () => {
    const next = toggleMedspaAutoCycle(directorRef.current);
    directorRef.current = next;
    setAutoCycle(next.autoCycle);
  };

  const handleToggleTour = () => {
    if (tourRef.current.active) {
      tourRef.current = cancelMedspaGuidedTour(tourRef.current);
      setTourActive(false);
      return;
    }
    const pose = currentPoseGetterRef.current();
    const nextTour = startMedspaGuidedTour(pose, 0);
    tourRef.current = nextTour;
    setTourActive(true);
    setTourStopIndex(nextTour.stopIndex);
    syncPhaseFromTourStop(nextTour.stopIndex);
  };

  const handleJumpTourStop = (nextStopIndex: number) => {
    const pose = currentPoseGetterRef.current();
    const nextTour = jumpMedspaGuidedTourStop(tourRef.current, pose, nextStopIndex);
    tourRef.current = nextTour;
    setTourActive(true);
    setTourStopIndex(nextTour.stopIndex);
    syncPhaseFromTourStop(nextTour.stopIndex);
  };

  const handleToggleSound = () => {
    const foley = audioFoleyRef.current;
    if (!foley) return;
    const next = foley.toggle();
    foley.setAmbientContext(directorRef.current.phaseId, stateRef.current.calibration.cryogenOn);
    setSoundEnabled(next);
  };

  const activePhaseSpec = useMemo(() => getActivityPhaseSpec(activePhaseId), [activePhaseId]);
  const activeTourStop = useMemo(() => getMedspaTourStop(tourStopIndex), [tourStopIndex]);

  useEffect(() => {
    const foley = createMedspaAudioFoley({ attachGlobalLifecycle: true });
    audioFoleyRef.current = foley;
    return () => {
      foley.dispose();
      audioFoleyRef.current = null;
    };
  }, []);

  useEffect(() => {
    audioFoleyRef.current?.setPaused(simPaused);
  }, [simPaused]);

  useEffect(() => {
    audioFoleyRef.current?.setAmbientContext(activePhaseId, calibration.cryogenOn);
  }, [activePhaseId, calibration.cryogenOn]);

  const stateRef = useRef({
    theme,
    calibration,
    cameraMode,
    octSliceMm,
    octCutawayEnabled,
    roadmapWeek,
    selectedStratum,
    hoveredStratum,
    simPaused,
    pulseTriggerId,
    blockedFlashId,
    locale,
  });

  stateRef.current = {
    theme,
    calibration,
    cameraMode,
    octSliceMm,
    octCutawayEnabled,
    roadmapWeek,
    selectedStratum,
    hoveredStratum,
    simPaused,
    pulseTriggerId,
    blockedFlashId,
    locale,
  };

  const onSelectStratumRef = useRef(onSelectStratum);
  onSelectStratumRef.current = onSelectStratum;

  const activeStratumSpec = useMemo(
    () =>
      HISTOLOGICAL_STRATA_42MM.find((s) => s.id === selectedStratum) ??
      HISTOLOGICAL_STRATA_42MM[3],
    [selectedStratum],
  );

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;

    const reducedMotionQuery =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;
    let reducedMotion = reducedMotionQuery?.matches ?? false;
    const handleMotionPref = (ev: MediaQueryListEvent) => {
      reducedMotion = ev.matches;
    };
    reducedMotionQuery?.addEventListener?.('change', handleMotionPref);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(stateRef.current.theme === 'dark' ? '#0A0F18' : '#EFE8DC');

    const camera = new THREE.PerspectiveCamera(38, 16 / 10, 0.1, 60);
    const initialPreset = CAMERA_PRESETS[stateRef.current.cameraMode];
    camera.position.set(
      initialPreset.target[0] + Math.sin(initialPreset.yaw) * Math.cos(initialPreset.pitch) * initialPreset.radius,
      initialPreset.target[1] + Math.sin(initialPreset.pitch) * initialPreset.radius,
      initialPreset.target[2] + Math.cos(initialPreset.yaw) * Math.cos(initialPreset.pitch) * initialPreset.radius,
    );
    camera.lookAt(initialPreset.target[0], initialPreset.target[1], initialPreset.target[2]);

    const runtime = new StudioStageRuntime({
      container,
      scene,
      camera,
      hasRaycast: true,
      enablePostBloomOnHighGpu: false,
      antialias: true,
      alpha: false,
      swiftshaderMinFrameIntervalMs: 320,
      swiftshaderMaxDpr: 0.85,
    });
    const { renderer, registry, scratch, tierProfile } = runtime;
    const isSwiftShader = tierProfile.tier === 'balanced-swiftshader';
    const maxDesktopDpr = Math.min(window.devicePixelRatio || 1, 2);
    if (!isSwiftShader) {
      renderer.setPixelRatio(maxDesktopDpr);
    }

    const daylightPmrem = new AtelierSoftboxPMREM(renderer);
    const darkroomPmrem = new ObsidianLabPMREM(renderer);
    registry.trackMany([daylightPmrem, darkroomPmrem]);
    if (stateRef.current.theme === 'dark') {
      darkroomPmrem.applyToScene(scene, 1.04);
    } else {
      daylightPmrem.applyToScene(scene, 1.08);
    }

    // Strict #245 Lighting Rig: 1 Key DirectionalLight + 1 HemisphereLight (0 extra PointLights)
    const hemiLight = new THREE.HemisphereLight('#FFF8EE', '#8E7D6A', 1.18);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#FFF3E0', 2.45);
    keyLight.position.set(4.8, 7.6, 5.8);
    keyLight.castShadow = true;
    const shadowSize = isSwiftShader ? 512 : Math.min(1024, tierProfile.shadowMapSize);
    keyLight.shadow.mapSize.set(shadowSize, shadowSize);
    keyLight.shadow.camera.near = 1.0;
    keyLight.shadow.camera.far = 24.0;
    keyLight.shadow.camera.left = -5.2;
    keyLight.shadow.camera.right = 5.2;
    keyLight.shadow.camera.top = 5.2;
    keyLight.shadow.camera.bottom = -3.8;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.025;
    scene.add(keyLight);

    // -----------------------------------------------------------------------
    // Procedural PBR Material Foundry (7 procedural PBR stacks, 0 clearcoat)
    // -----------------------------------------------------------------------
    const pbrSize: 256 | 512 = isSwiftShader ? 256 : 512;
    const travertinePbr = createItalianTravertinePbr({
      size: pbrSize,
      seed: 108,
      repeatX: 2.2,
      repeatY: 2.2,
      normalStrength: 0.48,
      registry,
    });
    const champagnePbr = createBrushedMetalPbr({
      size: pbrSize,
      preset: 'champagne-gold',
      seed: 304,
      registry,
    });
    const titaniumPbr = createBrushedMetalPbr({
      size: pbrSize,
      preset: 'brushed-titanium',
      seed: 311,
      registry,
    });
    const obsidianPbr = createBrushedMetalPbr({
      size: pbrSize,
      preset: 'anodized-obsidian',
      seed: 319,
      registry,
    });
    const walnutPbr = createArchitecturalWoodPbr({
      size: pbrSize,
      preset: 'walnut-slat',
      seed: 612,
      planks: 10,
      registry,
    });
    const breadboardPbr = createOpticalBreadboardPbr({
      size: pbrSize,
      holesPerTile: 8,
      seed: 709,
      repeatX: 2,
      repeatY: 2,
      registry,
    });
    const dermalReliefPbr = createDermalMicroReliefPbr(256, registry);

    const travertineMat = registry.track(
      new THREE.MeshStandardMaterial({
        map: travertinePbr.map,
        normalMap: travertinePbr.normalMap,
        normalScale: new THREE.Vector2(0.22, 0.22),
        roughnessMap: travertinePbr.roughnessMap,
        roughness: 0.74,
        metalness: 0.04,
        color: new THREE.Color('#F3ECE0'),
      }),
    );
    const consoleLimestoneMat = registry.track(
      new THREE.MeshStandardMaterial({
        map: travertinePbr.map,
        normalMap: travertinePbr.normalMap,
        normalScale: new THREE.Vector2(0.22, 0.22),
        roughnessMap: travertinePbr.roughnessMap,
        roughness: 0.58,
        metalness: 0.05,
        color: new THREE.Color('#ECE3D4'),
      }),
    );
    const champagneMat = registry.track(
      new THREE.MeshStandardMaterial({
        map: champagnePbr.map,
        normalMap: champagnePbr.normalMap,
        normalScale: new THREE.Vector2(0.16, 0.16),
        roughnessMap: champagnePbr.roughnessMap,
        metalnessMap: champagnePbr.metalnessMap,
        roughness: 0.24,
        metalness: 0.92,
      }),
    );
    const titaniumMat = registry.track(
      new THREE.MeshStandardMaterial({
        map: titaniumPbr.map,
        normalMap: titaniumPbr.normalMap,
        normalScale: new THREE.Vector2(0.16, 0.16),
        roughnessMap: titaniumPbr.roughnessMap,
        metalnessMap: titaniumPbr.metalnessMap,
        roughness: 0.28,
        metalness: 0.9,
      }),
    );
    const obsidianMat = registry.track(
      new THREE.MeshStandardMaterial({
        map: obsidianPbr.map,
        normalMap: obsidianPbr.normalMap,
        normalScale: new THREE.Vector2(0.16, 0.16),
        roughnessMap: obsidianPbr.roughnessMap,
        metalnessMap: obsidianPbr.metalnessMap,
        roughness: 0.36,
        metalness: 0.84,
      }),
    );
    const walnutMat = registry.track(
      new THREE.MeshStandardMaterial({
        map: walnutPbr.map,
        normalMap: walnutPbr.normalMap,
        normalScale: new THREE.Vector2(0.26, 0.26),
        roughnessMap: walnutPbr.roughnessMap,
        roughness: 0.54,
        metalness: 0.06,
      }),
    );
    const breadboardMat = registry.track(
      new THREE.MeshStandardMaterial({
        map: breadboardPbr.map,
        normalMap: breadboardPbr.normalMap,
        normalScale: new THREE.Vector2(0.25, 0.25),
        roughnessMap: breadboardPbr.roughnessMap,
        metalnessMap: breadboardPbr.metalnessMap,
        roughness: 0.42,
        metalness: 0.78,
      }),
    );
    // Custom Shader #5: ArchCoveBackdropGLSL radial gallery sconce (zero flat blue wall in darkroom!)
    const archCoveMat = registry.track(createArchCoveBackdropMaterial());
    archCoveMat.uniforms.uDarkroomMode.value = stateRef.current.theme === 'dark' ? 1.0 : 0.0;
    (archCoveMat.uniforms.uBeamTint.value as THREE.Color).set(
      stateRef.current.calibration.wavelength.beamHex,
    );

    const vitrineBackMat = registry.track(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(stateRef.current.theme === 'dark' ? '#131B29' : '#F6EFE2'),
        emissive: new THREE.Color(stateRef.current.theme === 'dark' ? '#1B2738' : '#FFE8C4'),
        emissiveIntensity: stateRef.current.theme === 'dark' ? 0.28 : 0.42,
        roughness: 0.85,
        metalness: 0.0,
      }),
    );
    const smokedGlassMat = registry.track(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#384656'),
        roughness: 0.14,
        metalness: 0.32,
        transparent: true,
        opacity: 0.24,
      }),
    );
    const sapphireLensMat = registry.track(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#B5DCFF'),
        emissive: new THREE.Color('#3B82F6'),
        emissiveIntensity: 0.48,
        roughness: 0.08,
        metalness: 0.22,
        transparent: true,
        opacity: 0.82,
      }),
    );

    // -----------------------------------------------------------------------
    // 1. Sunlit Zurich Architectural Dermatology Suite Enclosure
    // -----------------------------------------------------------------------
    const suiteGroup = new THREE.Group();
    scene.add(suiteGroup);

    const floorGeo = registry.track(new THREE.PlaneGeometry(26, 22));
    const floorMesh = new THREE.Mesh(floorGeo, travertineMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.y = -1.68;
    floorMesh.receiveShadow = true;
    suiteGroup.add(floorMesh);

    const plinthGeo = registry.track(buildConsolePlinthGeometry());
    const plinthMesh = new THREE.Mesh(plinthGeo, consoleLimestoneMat);
    plinthMesh.position.set(-0.04, -1.24, -0.06);
    plinthMesh.receiveShadow = true;
    plinthMesh.castShadow = true;
    suiteGroup.add(plinthMesh);

    const pedestalGeo = registry.track(new THREE.BoxGeometry(3.38, 0.48, 2.76));
    const pedestalMesh = new THREE.Mesh(pedestalGeo, obsidianMat);
    pedestalMesh.position.set(-0.04, -1.46, -0.08);
    pedestalMesh.receiveShadow = true;
    suiteGroup.add(pedestalMesh);

    const trimGeo = registry.track(new THREE.BoxGeometry(3.56, 0.036, 0.05));
    const trimMesh = new THREE.Mesh(trimGeo, champagneMat);
    trimMesh.position.set(-0.04, -1.03, 1.63);
    suiteGroup.add(trimMesh);

    const breadboardGeo = registry.track(new THREE.BoxGeometry(3.36, 0.04, 2.58));
    const breadboardMesh = new THREE.Mesh(breadboardGeo, breadboardMat);
    breadboardMesh.position.set(-0.04, -0.85, -0.06);
    breadboardMesh.receiveShadow = true;
    suiteGroup.add(breadboardMesh);

    const archWallGeo = registry.track(buildArchedCoveFrameGeometry());
    const archWallMesh = new THREE.Mesh(archWallGeo, travertineMat);
    archWallMesh.position.set(0, -1.68, -2.55);
    archWallMesh.receiveShadow = true;
    suiteGroup.add(archWallMesh);

    const nicheGeo = registry.track(new THREE.PlaneGeometry(6.0, 5.4));
    const nicheMesh = new THREE.Mesh(nicheGeo, archCoveMat);
    nicheMesh.position.set(0, 0.95, -2.86);
    suiteGroup.add(nicheMesh);

    const archTrimGeo = registry.track(
      new THREE.TorusGeometry(2.48, 0.038, 10, 40, Math.PI),
    );
    const archTrimMesh = new THREE.Mesh(archTrimGeo, champagneMat);
    archTrimMesh.position.set(0, 1.17, -2.25);
    suiteGroup.add(archTrimMesh);

    // Instanced Fluted Jura-Limestone Pilasters (24 flutes = 1 draw call)
    const fluteGeo = registry.track(new THREE.CylinderGeometry(0.068, 0.068, 5.1, 10));
    const fluteMesh = new THREE.InstancedMesh(fluteGeo, travertineMat, 24);
    fluteMesh.receiveShadow = true;
    for (let i = 0; i < 12; i += 1) {
      scratch.mat4A.makeTranslation(-4.45 + i * 0.155, 0.85, -2.26);
      fluteMesh.setMatrixAt(i, scratch.mat4A);
      scratch.mat4A.makeTranslation(2.65 + i * 0.155, 0.85, -2.26);
      fluteMesh.setMatrixAt(12 + i, scratch.mat4A);
    }
    fluteMesh.instanceMatrix.needsUpdate = true;
    suiteGroup.add(fluteMesh);

    // Instanced Swiss Walnut Acoustic Wall Screen (Right architectural bay = 1 draw call)
    const slatGeo = registry.track(new THREE.BoxGeometry(0.07, 4.75, 0.16));
    const slatMesh = new THREE.InstancedMesh(slatGeo, walnutMat, 14);
    slatMesh.castShadow = true;
    slatMesh.receiveShadow = true;
    for (let i = 0; i < 14; i += 1) {
      const ang = -0.32;
      scratch.quatA.setFromAxisAngle(scratch.vec3B.set(0, 1, 0), ang);
      scratch.vec3A.set(3.25 + i * 0.155 * Math.cos(ang), 0.72, -1.78 + i * 0.155 * Math.sin(ang));
      scratch.vec3C.set(1, 1, 1);
      scratch.mat4A.compose(scratch.vec3A, scratch.quatA, scratch.vec3C);
      slatMesh.setMatrixAt(i, scratch.mat4A);
    }
    slatMesh.instanceMatrix.needsUpdate = true;
    suiteGroup.add(slatMesh);

    // Smoked-Glass Wavelength Lens-Cartridge Vitrine (Left architectural bay)
    const vitrineGroup = new THREE.Group();
    vitrineGroup.position.set(-2.92, 0.35, -1.35);
    vitrineGroup.rotation.y = 0.42;
    suiteGroup.add(vitrineGroup);

    const vitrineOuterGeo = registry.track(new THREE.BoxGeometry(1.24, 2.02, 0.42));
    const vitrineOuter = new THREE.Mesh(vitrineOuterGeo, obsidianMat);
    vitrineOuter.position.z = -0.15;
    vitrineOuter.castShadow = true;
    vitrineGroup.add(vitrineOuter);

    // Warm backlit interior plate so the 3 wavelength cartridges pop cleanly through smoked glass
    const vitrineInnerGeo = registry.track(new THREE.PlaneGeometry(1.08, 1.86));
    const vitrineInner = new THREE.Mesh(vitrineInnerGeo, vitrineBackMat);
    vitrineInner.position.z = 0.065;
    vitrineGroup.add(vitrineInner);

    const vitrineDoorGeo = registry.track(new THREE.BoxGeometry(1.14, 1.9, 0.025));
    const vitrineDoor = new THREE.Mesh(vitrineDoorGeo, smokedGlassMat);
    vitrineDoor.position.z = 0.24;
    vitrineGroup.add(vitrineDoor);

    const cartridgeWavelengths = [
      { wl: 532, y: 0.56, hex: '#10B981' },
      { wl: 755, y: 0.0, hex: '#E11D48' },
      { wl: 1064, y: -0.56, hex: '#D97706' },
    ] as const;
    const cartridgeCoreMats = new Map<number, THREE.MeshStandardMaterial>();
    const cartridgeBodyGeo = registry.track(new THREE.CylinderGeometry(0.115, 0.115, 0.52, 18));
    const cartridgeCoreGeo = registry.track(new THREE.CylinderGeometry(0.076, 0.076, 0.28, 16));
    const shelfGeo = registry.track(new THREE.BoxGeometry(1.06, 0.026, 0.28));

    for (const item of cartridgeWavelengths) {
      const shelf = new THREE.Mesh(shelfGeo, champagneMat);
      shelf.position.set(0, item.y - 0.16, 0.12);
      vitrineGroup.add(shelf);

      const barrel = new THREE.Mesh(cartridgeBodyGeo, titaniumMat);
      barrel.rotation.z = Math.PI / 2;
      barrel.position.set(0, item.y, 0.12);
      vitrineGroup.add(barrel);

      const coreMat = registry.track(
        new THREE.MeshStandardMaterial({
          color: new THREE.Color(item.hex),
          emissive: new THREE.Color(item.hex),
          emissiveIntensity: item.wl === 755 ? 1.65 : 0.6,
          roughness: 0.16,
          metalness: 0.1,
        }),
      );
      cartridgeCoreMats.set(item.wl, coreMat);
      const core = new THREE.Mesh(cartridgeCoreGeo, coreMat);
      core.rotation.z = Math.PI / 2;
      core.position.set(0, item.y, 0.17);
      vitrineGroup.add(core);
    }

    // -----------------------------------------------------------------------
    // 2. Brushed Champagne-Titanium Zeiss/Leica OCT Microscope Plinth
    // -----------------------------------------------------------------------
    const microscopeGroup = new THREE.Group();
    scene.add(microscopeGroup);

    const baseProfile = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(1.58, 0.0),
      new THREE.Vector2(1.62, 0.04),
      new THREE.Vector2(1.52, 0.12),
      new THREE.Vector2(1.36, 0.15),
      new THREE.Vector2(1.32, 0.2),
      new THREE.Vector2(0.0, 0.2),
    ];
    const microscopeBaseGeo = registry.track(new THREE.LatheGeometry(baseProfile, 40));
    const microscopeBase = new THREE.Mesh(microscopeBaseGeo, titaniumMat);
    microscopeBase.position.set(0, -0.84, -0.05);
    microscopeBase.scale.set(0.88, 1.0, 0.84);
    microscopeBase.castShadow = true;
    microscopeBase.receiveShadow = true;
    microscopeGroup.add(microscopeBase);

    const stageDeckGeo = registry.track(new THREE.BoxGeometry(2.68, 0.11, 1.98));
    const stageDeck = new THREE.Mesh(stageDeckGeo, obsidianMat);
    stageDeck.position.set(0, -0.78, 0);
    stageDeck.castShadow = true;
    stageDeck.receiveShadow = true;
    microscopeGroup.add(stageDeck);

    // 4 low-profile champagne-gold corner specimen retention clips (open front view!)
    const clipGeo = registry.track(new THREE.BoxGeometry(0.16, 0.14, 0.16));
    const clipInst = new THREE.InstancedMesh(clipGeo, champagneMat, 4);
    const clipCorners = [
      [-BLOCK_W * 0.5 - 0.04, -0.72, BLOCK_D * 0.5 + 0.04],
      [BLOCK_W * 0.5 + 0.04, -0.72, BLOCK_D * 0.5 + 0.04],
      [-BLOCK_W * 0.5 - 0.04, -0.72, -BLOCK_D * 0.5 - 0.04],
      [BLOCK_W * 0.5 + 0.04, -0.72, -BLOCK_D * 0.5 - 0.04],
    ] as const;
    for (let i = 0; i < 4; i += 1) {
      scratch.mat4A.makeTranslation(clipCorners[i][0], clipCorners[i][1], clipCorners[i][2]);
      clipInst.setMatrixAt(i, scratch.mat4A);
    }
    clipInst.instanceMatrix.needsUpdate = true;
    microscopeGroup.add(clipInst);

    // Knurled champagne-gold XYZ micrometer vernier drums
    const drumGeo = registry.track(new THREE.CylinderGeometry(0.11, 0.11, 0.34, 24));
    const drumX = new THREE.Mesh(drumGeo, champagneMat);
    drumX.rotation.z = Math.PI / 2;
    drumX.position.set(-1.52, -0.77, 0.38);
    drumX.castShadow = true;
    microscopeGroup.add(drumX);

    const drumZ = new THREE.Mesh(drumGeo, champagneMat);
    drumZ.rotation.x = Math.PI / 2;
    drumZ.position.set(-0.88, -0.77, 1.16);
    drumZ.castShadow = true;
    microscopeGroup.add(drumZ);

    // Swept Curved Zeiss/Leica Titanium C-Arm Optical Bridge (cantilevers FORWARD over specimen!)
    const cArmGeo = registry.track(buildMicroscopeCArmGeometry());
    const cArmMesh = new THREE.Mesh(cArmGeo, titaniumMat);
    cArmMesh.position.set(0, -0.84, -1.18);
    cArmMesh.castShadow = true;
    cArmMesh.receiveShadow = true;
    microscopeGroup.add(cArmMesh);

    // Overhead OCT Confocal Objective Turret + Champagne Flange (bolted flush under C-Arm head!)
    const OCT_HEAD_X = 0.0;
    const OCT_HEAD_Z = -0.28;

    const turretFlangeGeo = registry.track(new THREE.CylinderGeometry(0.3, 0.28, 0.09, 28));
    const turretFlange = new THREE.Mesh(turretFlangeGeo, champagneMat);
    turretFlange.position.set(OCT_HEAD_X, 1.48, OCT_HEAD_Z);
    microscopeGroup.add(turretFlange);

    const turretGeo = registry.track(new THREE.CylinderGeometry(0.25, 0.2, 0.28, 28));
    const turretMesh = new THREE.Mesh(turretGeo, obsidianMat);
    turretMesh.position.set(OCT_HEAD_X, 1.32, OCT_HEAD_Z);
    turretMesh.castShadow = true;
    microscopeGroup.add(turretMesh);

    const objLensGeo = registry.track(new THREE.CylinderGeometry(0.11, 0.08, 0.18, 24));
    const objLens = new THREE.Mesh(objLensGeo, champagneMat);
    objLens.position.set(OCT_HEAD_X, 1.11, OCT_HEAD_Z);
    microscopeGroup.add(objLens);

    const octRingGeo = registry.track(new THREE.TorusGeometry(0.135, 0.015, 10, 32));
    const octRingMat = registry.track(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#DDF5FF'),
        emissive: new THREE.Color('#7DD3FC'),
        emissiveIntensity: 1.35,
        roughness: 0.2,
        metalness: 0.1,
      }),
    );
    const octRing = new THREE.Mesh(octRingGeo, octRingMat);
    octRing.rotation.x = Math.PI / 2;
    octRing.position.set(OCT_HEAD_X, 1.03, OCT_HEAD_Z);
    microscopeGroup.add(octRing);

    // Graduated 0.0mm - 4.2mm Optical Depth Scale Ruler Ticks (InstancedMesh = 1 draw call)
    const tickGeo = registry.track(new THREE.BoxGeometry(0.14, 0.016, 0.025));
    const tickMesh = new THREE.InstancedMesh(tickGeo, champagneMat, 9);
    for (let i = 0; i < 9; i += 1) {
      const mm = i * 0.5;
      const wy = depthMmToWorldY(mm);
      const isMajor = i % 2 === 0;
      scratch.vec3A.set(-BLOCK_W * 0.5 - 0.16, wy, BLOCK_D * 0.5 + 0.05);
      scratch.quatA.identity();
      scratch.vec3C.set(isMajor ? 1.25 : 0.72, 1, 1);
      scratch.mat4A.compose(scratch.vec3A, scratch.quatA, scratch.vec3C);
      tickMesh.setMatrixAt(i, scratch.mat4A);
    }
    tickMesh.instanceMatrix.needsUpdate = true;
    microscopeGroup.add(tickMesh);

    const scaleMastGeo = registry.track(new THREE.CylinderGeometry(0.014, 0.014, BLOCK_H + 0.14, 10));
    const scaleMast = new THREE.Mesh(scaleMastGeo, obsidianMat);
    scaleMast.position.set(-BLOCK_W * 0.5 - 0.24, BLOCK_CENTER_Y, BLOCK_D * 0.5 + 0.05);
    microscopeGroup.add(scaleMast);

    // -----------------------------------------------------------------------
    // 3. Museum-Grade 4.2mm Open Living Histological Dermal Cross-Section Twin
    // -----------------------------------------------------------------------
    const dermalGroup = new THREE.Group();
    dermalGroup.position.set(0, BLOCK_CENTER_Y, 0);
    scene.add(dermalGroup);

    // Custom Shader #1: SubsurfaceDermalTissueGLSL (optical light-sheet cutaway!)
    const dermalBlockGeo = registry.track(buildSculptedDermalBlockGeometry());
    const subsurfaceMat = registry.track(
      createSubsurfaceDermalMaterial({
        epidermisHex: stateRef.current.calibration.epidermalMelaninHex,
        beamHex: stateRef.current.calibration.wavelength.beamHex,
      }),
    );
    const dermalBlockMesh = new THREE.Mesh(dermalBlockGeo, subsurfaceMat);
    dermalBlockMesh.castShadow = true;
    dermalBlockMesh.receiveShadow = true;
    dermalBlockMesh.renderOrder = 2;
    dermalGroup.add(dermalBlockMesh);

    // Custom Shader #2: SectionCutawayGLSL open-front rear cradle backrest
    const casingGeo = registry.track(buildCutawaySpecimenCasingGeometry());
    const sectionCutMat = registry.track(
      createSectionCutawayMaterial({
        baseColorHex: '#C7BDAE',
        pocheColorHex: '#252320',
        rimColorHex: '#E4BC6E',
        rimWidth: 0.085,
        cutHeight: BLOCK_TOP_Y + 0.2,
        cutEnabled: false,
      }),
    );
    const casingMesh = new THREE.Mesh(casingGeo, sectionCutMat);
    casingMesh.castShadow = true;
    casingMesh.receiveShadow = true;
    dermalGroup.add(casingMesh);

    // Precision Champagne-Gold Optical Biopsy Corner Rails (frames specimen cleanly!)
    const cornerRailGeo = registry.track(new THREE.BoxGeometry(0.022, BLOCK_H + 0.02, 0.022));
    const cornerRailInst = new THREE.InstancedMesh(cornerRailGeo, champagneMat, 4);
    const railCorners = [
      [-BLOCK_W * 0.5 - 0.008, 0, BLOCK_D * 0.5 + 0.008],
      [BLOCK_W * 0.5 + 0.008, 0, BLOCK_D * 0.5 + 0.008],
      [-BLOCK_W * 0.5 - 0.008, 0, -BLOCK_D * 0.5 - 0.008],
      [BLOCK_W * 0.5 + 0.008, 0, -BLOCK_D * 0.5 - 0.008],
    ] as const;
    for (let i = 0; i < 4; i += 1) {
      scratch.mat4A.makeTranslation(railCorners[i][0], railCorners[i][1], railCorners[i][2]);
      cornerRailInst.setMatrixAt(i, scratch.mat4A);
    }
    cornerRailInst.instanceMatrix.needsUpdate = true;
    dermalGroup.add(cornerRailInst);

    const trayTrimGeo = registry.track(new THREE.BoxGeometry(BLOCK_W + 0.05, 0.032, 0.032));
    const trayTrimFront = new THREE.Mesh(trayTrimGeo, champagneMat);
    trayTrimFront.position.set(0, -BLOCK_H * 0.5 - 0.008, BLOCK_D * 0.5 + 0.008);
    dermalGroup.add(trayTrimFront);

    // Illuminated OCT Optical Scan Plane Sheet
    const octScanGeo = registry.track(new THREE.PlaneGeometry(BLOCK_W + 0.26, BLOCK_D + 0.26));
    const octScanMat = registry.track(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color('#F59E0B'),
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    const octScanPlane = new THREE.Mesh(octScanGeo, octScanMat);
    octScanPlane.rotation.x = -Math.PI / 2;
    octScanPlane.visible = false;
    dermalGroup.add(octScanPlane);

    // 3A. Basal Melanosome Granules (120 smooth beads recessed strictly INSIDE dermal volume)
    const MELANOSOME_COUNT = 120;
    const melanoGeo = registry.track(new THREE.SphereGeometry(0.018, 7, 5));
    const melanoMat = registry.track(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#6F4226'),
        normalMap: dermalReliefPbr.normalMap,
        roughnessMap: dermalReliefPbr.roughnessMap,
        roughness: 0.42,
        metalness: 0.08,
      }),
    );
    const melanoInst = new THREE.InstancedMesh(melanoGeo, melanoMat, MELANOSOME_COUNT);
    const melanoData: Array<{ x: number; y: number; z: number; s: number }> = [];
    for (let i = 0; i < MELANOSOME_COUNT; i += 1) {
      let rx: number;
      let rz: number;
      if (i < 44) {
        rx = -BLOCK_W * 0.43 + (i / 43) * BLOCK_W * 0.86;
        rz = BLOCK_D * 0.42 - seededRand(i * 7.3) * 0.14;
      } else if (i < 72) {
        rx = BLOCK_W * 0.43 - seededRand(i * 6.1) * 0.14;
        rz = -BLOCK_D * 0.38 + ((i - 44) / 27) * BLOCK_D * 0.78;
      } else {
        rx = (seededRand(i * 3.1 + 1) - 0.5) * (BLOCK_W * 0.84);
        rz = (seededRand(i * 5.7 + 2) - 0.5) * (BLOCK_D * 0.8);
      }
      const reteWave = 0.025 * Math.sin(rx * 7.5 + rz * 5.2) * Math.cos(rz * 6.8 - rx * 4.3);
      const ry = depthMmToBlockLocalY(0.42 + reteWave * 1.3 + (seededRand(i * 11.1) - 0.5) * 0.06);
      const sc = 0.82 + seededRand(i * 13.7) * 0.46;
      melanoData.push({ x: rx, y: ry, z: rz, s: sc });
    }
    dermalGroup.add(melanoInst);

    // 3B. Papillary Dermis Microvascular Capillary Loops (38 slender arched loops recessed inside)
    const CAPILLARY_COUNT = 38;
    const capGeo = registry.track(buildCapillaryLoopGeometry());
    const capMat = registry.track(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#D12C40'),
        emissive: new THREE.Color('#8A1C2E'),
        emissiveIntensity: 0.36,
        roughness: 0.32,
        metalness: 0.08,
      }),
    );
    const capInst = new THREE.InstancedMesh(capGeo, capMat, CAPILLARY_COUNT);
    const capData: Array<{ x: number; y: number; z: number; rotY: number; scale: number }> = [];
    for (let i = 0; i < CAPILLARY_COUNT; i += 1) {
      let x: number;
      let z: number;
      let rotY: number;
      if (i < 13) {
        x = -BLOCK_W * 0.4 + (i / 12) * BLOCK_W * 0.8;
        z = BLOCK_D * 0.4 - seededRand(i * 5.1) * 0.08;
        rotY = (seededRand(i * 29.3) - 0.5) * 0.38;
      } else if (i < 21) {
        x = BLOCK_W * 0.4 - seededRand(i * 4.7) * 0.08;
        z = -BLOCK_D * 0.34 + ((i - 13) / 7) * BLOCK_D * 0.7;
        rotY = Math.PI * 0.5 + (seededRand(i * 29.3) - 0.5) * 0.38;
      } else {
        x = (seededRand(i * 17.3 + 4) - 0.5) * (BLOCK_W * 0.78);
        z = (seededRand(i * 19.7 + 9) - 0.5) * (BLOCK_D * 0.74);
        rotY = seededRand(i * 29.3) * Math.PI;
      }
      const y = depthMmToBlockLocalY(0.86 + (seededRand(i * 23.1) - 0.5) * 0.18);
      const scale = 0.84 + seededRand(i * 31.1) * 0.3;
      capData.push({ x, y, z, rotY, scale });
    }
    dermalGroup.add(capInst);

    // 3C. Reticular Dermis Woven Helical Type-I/III Collagen Matrix (64 recessed crisscross bundles)
    const COLLAGEN_COUNT = 64;
    const collagenGeo = registry.track(buildHelicalCollagenGeometry());
    const collagenMat = registry.track(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#F3E4C8'),
        emissive: new THREE.Color('#967342'),
        emissiveIntensity: 0.2,
        normalMap: dermalReliefPbr.normalMap,
        roughness: 0.3,
        metalness: 0.12,
      }),
    );
    const collagenInst = new THREE.InstancedMesh(collagenGeo, collagenMat, COLLAGEN_COUNT);
    const collagenData: Array<{
      x: number;
      y: number;
      z: number;
      rotY: number;
      rotZ: number;
      lenScale: number;
    }> = [];
    const HALF_FIBER = 0.58;
    for (let i = 0; i < COLLAGEN_COUNT; i += 1) {
      const layerRow = Math.floor(i / 8);
      const idxInRow = i % 8;
      const depthMm = 1.28 + layerRow * 0.235 + (seededRand(i * 37.1) - 0.5) * 0.08;
      const y = depthMmToBlockLocalY(depthMm);

      // Rich organic 3D crisscross weave alternating warp/weft angles (-50deg .. +50deg)
      const baseAngle =
        idxInRow % 2 === 0
          ? 0.22 + seededRand(i * 41.3) * 0.64
          : -(0.22 + seededRand(i * 41.3) * 0.64);
      const rotY = baseAngle * (layerRow % 2 === 0 ? 1 : -1);
      const rotZ = (seededRand(i * 43.7) - 0.5) * 0.24;
      const lenScale = 0.72 + seededRand(i * 47.9) * 0.32;

      // Mathematically clamp center so ZERO fiber tips ever protrude through cutaway walls!
      const halfSpan = HALF_FIBER * lenScale;
      const maxX = Math.max(0.05, BLOCK_W * 0.44 - halfSpan * Math.abs(Math.cos(rotY)));
      const maxZ = Math.max(0.05, BLOCK_D * 0.42 - halfSpan * Math.abs(Math.sin(rotY)));
      const x = (seededRand(i * 53.3 + 2) * 2 - 1) * maxX;
      const z =
        idxInRow < 2
          ? maxZ * (0.65 + seededRand(i * 59.1) * 0.35)
          : (seededRand(i * 67.7 + 5) * 2 - 1) * maxZ;

      collagenData.push({ x, y, z, rotY, rotZ, lenScale });
    }
    dermalGroup.add(collagenInst);

    // 3D. Subcutis Adipose Lobule Cushion (42 smooth spherical lobules nestled strictly inside)
    const SUBCUTIS_COUNT = 42;
    const adiposeGeo = registry.track(new THREE.SphereGeometry(0.086, 10, 7));
    const adiposeMat = registry.track(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#E6C16C'),
        emissive: new THREE.Color('#6E5118'),
        emissiveIntensity: 0.14,
        roughness: 0.4,
        metalness: 0.04,
      }),
    );
    const adiposeInst = new THREE.InstancedMesh(adiposeGeo, adiposeMat, SUBCUTIS_COUNT);
    const adiposeData: Array<{ x: number; y: number; z: number; sc: number }> = [];
    for (let i = 0; i < SUBCUTIS_COUNT; i += 1) {
      let x: number;
      let z: number;
      if (i < 12) {
        x = -BLOCK_W * 0.4 + (i / 11) * BLOCK_W * 0.8;
        z = BLOCK_D * 0.37 - seededRand(i * 19.3) * 0.08;
      } else if (i < 20) {
        x = BLOCK_W * 0.4 - seededRand(i * 17.7) * 0.08;
        z = -BLOCK_D * 0.34 + ((i - 12) / 7) * BLOCK_D * 0.68;
      } else {
        const subIdx = i - 20;
        const row = Math.floor(subIdx / 6);
        const col = subIdx % 6;
        x = -BLOCK_W * 0.37 + (col / 5) * (BLOCK_W * 0.74);
        z = -BLOCK_D * 0.32 + (row / 3.5) * (BLOCK_D * 0.64);
      }
      const y = depthMmToBlockLocalY(3.48 + seededRand(i * 57.7) * 0.44);
      const sc = 0.82 + seededRand(i * 61.9) * 0.28;
      adiposeData.push({ x, y, z, sc });
    }
    dermalGroup.add(adiposeInst);

    // Unified dirty-checked biological instance clipper (zero floating structures above OCT cut!)
    const updateAllStrataInstancing = (
      week: number,
      cutYLocal: number,
      cutEnabled: boolean,
    ) => {
      const zAxis = scratch.vec3B.set(0, 0, 1);
      const yAxis = scratch.vec3D.set(0, 1, 0);

      for (let i = 0; i < MELANOSOME_COUNT; i += 1) {
        const m = melanoData[i];
        const clipped = cutEnabled && m.y > cutYLocal - 0.02;
        const sc = clipped ? 0.0001 : m.s;
        scratch.vec3A.set(m.x, m.y, m.z);
        scratch.quatA.identity();
        scratch.vec3C.set(sc, sc * 0.86, sc);
        scratch.mat4A.compose(scratch.vec3A, scratch.quatA, scratch.vec3C);
        melanoInst.setMatrixAt(i, scratch.mat4A);
      }
      melanoInst.instanceMatrix.needsUpdate = true;

      for (let i = 0; i < CAPILLARY_COUNT; i += 1) {
        const c = capData[i];
        const clipped = cutEnabled && c.y + 0.12 * c.scale > cutYLocal;
        const sc = clipped ? 0.0001 : c.scale;
        scratch.vec3A.set(c.x, c.y, c.z);
        scratch.quatA.setFromAxisAngle(yAxis, c.rotY);
        scratch.vec3C.set(sc, sc, sc);
        scratch.mat4A.compose(scratch.vec3A, scratch.quatA, scratch.vec3C);
        capInst.setMatrixAt(i, scratch.mat4A);
      }
      capInst.instanceMatrix.needsUpdate = true;

      const weekRatio = Math.max(0, Math.min(1, week / 12));
      const radialThickness = 0.76 + weekRatio * 0.56;
      for (let i = 0; i < COLLAGEN_COUNT; i += 1) {
        const c = collagenData[i];
        const clipped = cutEnabled && c.y > cutYLocal - 0.02;
        const sc = clipped ? 0.0001 : radialThickness;
        const yTight = c.y + (weekRatio - 0.5) * 0.022;
        scratch.vec3A.set(c.x, yTight, c.z);
        scratch.quatA.setFromAxisAngle(yAxis, c.rotY);
        scratch.mat4B.makeRotationAxis(zAxis, c.rotZ);
        scratch.vec3C.set(clipped ? 0.0001 : c.lenScale, sc, sc);
        scratch.mat4A.compose(scratch.vec3A, scratch.quatA, scratch.vec3C);
        scratch.mat4A.multiply(scratch.mat4B);
        collagenInst.setMatrixAt(i, scratch.mat4A);
      }
      collagenInst.instanceMatrix.needsUpdate = true;

      for (let i = 0; i < SUBCUTIS_COUNT; i += 1) {
        const a = adiposeData[i];
        const clipped = cutEnabled && a.y > cutYLocal - 0.05;
        const sc = clipped ? 0.0001 : a.sc;
        scratch.vec3A.set(a.x, a.y, a.z);
        scratch.quatA.identity();
        scratch.vec3C.set(sc * 1.12, sc * 0.84, sc);
        scratch.mat4A.compose(scratch.vec3A, scratch.quatA, scratch.vec3C);
        adiposeInst.setMatrixAt(i, scratch.mat4A);
      }
      adiposeInst.instanceMatrix.needsUpdate = true;

      // Trim the 4 vertical biopsy corner rails cleanly flush with active OCT slice plane
      const railTop = cutEnabled ? Math.min(BLOCK_H * 0.5 + 0.01, cutYLocal) : BLOCK_H * 0.5 + 0.01;
      const railBot = -BLOCK_H * 0.5 - 0.01;
      const railScaleY = Math.max(0.05, (railTop - railBot) / (BLOCK_H + 0.02));
      const railMidY = (railTop + railBot) * 0.5;
      for (let i = 0; i < 4; i += 1) {
        scratch.vec3A.set(railCorners[i][0], railMidY, railCorners[i][2]);
        scratch.quatA.identity();
        scratch.vec3C.set(1, railScaleY, 1);
        scratch.mat4A.compose(scratch.vec3A, scratch.quatA, scratch.vec3C);
        cornerRailInst.setMatrixAt(i, scratch.mat4A);
      }
      cornerRailInst.instanceMatrix.needsUpdate = true;
    };
    updateAllStrataInstancing(stateRef.current.roadmapWeek, 2.0, false);

    // 3E. Invisible 3D Raycast Hit-Boxes for Direct Histological Stratum Picking (4 strata)
    const raycastTargets: THREE.Mesh[] = [];
    const hitBoxMat = registry.track(
      new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0,
        depthWrite: false,
        colorWrite: false,
      }),
    );
    const stratumBands: Array<{
      id: HistologicalStratumId;
      minMm: number;
      maxMm: number;
    }> = [
      { id: 'epidermis', minMm: 0.0, maxMm: 0.45 },
      { id: 'papillary-dermis', minMm: 0.45, maxMm: 1.2 },
      { id: 'reticular-collagen', minMm: 1.2, maxMm: 3.25 },
      { id: 'subcutis', minMm: 3.25, maxMm: 4.2 },
    ];
    for (const band of stratumBands) {
      const yTop = depthMmToBlockLocalY(band.minMm);
      const yBot = depthMmToBlockLocalY(band.maxMm);
      const h = Math.max(0.14, yTop - yBot);
      const geo = registry.track(new THREE.BoxGeometry(BLOCK_W + 0.14, h, BLOCK_D + 0.14));
      const box = new THREE.Mesh(geo, hitBoxMat);
      box.position.y = (yTop + yBot) * 0.5;
      box.userData.stratumId = band.id;
      dermalGroup.add(box);
      raycastTargets.push(box);
    }

    // -----------------------------------------------------------------------
    // 3F. Wave 18 Living World Actors (Dr. Linh, Diagnostic Stand & Scan/Cryo/Glow FX)
    // -----------------------------------------------------------------------
    const livingActors = createLivingMedspaActors({
      registry,
      champagneMat,
      titaniumMat,
      obsidianMat,
      dermalTopY: BLOCK_TOP_Y,
      dermalBlockW: BLOCK_W,
      dermalBlockD: BLOCK_D,
      floorY: -1.68,
      isSwiftShader,
    });
    scene.add(livingActors.root);

    // -----------------------------------------------------------------------
    // 4. Mechanically Anchored Pearl & Rose-Gold Swiss Picosecond Laser Gantry + Handpiece + Beams
    // -----------------------------------------------------------------------
    const handpieceAssembly = new THREE.Group();
    scene.add(handpieceAssembly);

    // Bolted console stanchion pedestal + shoulder + upper boom + elbow counterweight
    const GANTRY_SHOULDER_X = 1.56;
    const GANTRY_SHOULDER_Y = 2.28;
    const GANTRY_SHOULDER_Z = -0.96;
    const GANTRY_ELBOW_X = 1.16;
    const GANTRY_ELBOW_Y = 2.44;
    const GANTRY_ELBOW_Z = -0.26;

    const gantryBaseGeo = registry.track(new THREE.CylinderGeometry(0.22, 0.25, 0.1, 24));
    const gantryBaseMesh = new THREE.Mesh(gantryBaseGeo, obsidianMat);
    gantryBaseMesh.position.set(GANTRY_SHOULDER_X, -0.81, GANTRY_SHOULDER_Z);
    gantryBaseMesh.castShadow = true;
    gantryBaseMesh.receiveShadow = true;
    suiteGroup.add(gantryBaseMesh);

    const gantryCollarGeo = registry.track(new THREE.CylinderGeometry(0.105, 0.112, 0.14, 20));
    const gantryBaseCollar = new THREE.Mesh(gantryCollarGeo, livingActors.roseGoldMat);
    gantryBaseCollar.position.set(GANTRY_SHOULDER_X, -0.71, GANTRY_SHOULDER_Z);
    suiteGroup.add(gantryBaseCollar);

    const stanchionH = GANTRY_SHOULDER_Y - -0.84;
    const stanchionGeo = registry.track(new THREE.CylinderGeometry(0.068, 0.084, stanchionH, 18));
    const stanchionMesh = new THREE.Mesh(stanchionGeo, livingActors.pearlMat);
    stanchionMesh.position.set(
      GANTRY_SHOULDER_X,
      -0.84 + stanchionH * 0.5,
      GANTRY_SHOULDER_Z,
    );
    stanchionMesh.castShadow = true;
    suiteGroup.add(stanchionMesh);

    const shoulderJointGeo = registry.track(new THREE.SphereGeometry(0.115, 16, 12));
    const shoulderJoint = new THREE.Mesh(shoulderJointGeo, livingActors.roseGoldMat);
    shoulderJoint.position.set(GANTRY_SHOULDER_X, GANTRY_SHOULDER_Y, GANTRY_SHOULDER_Z);
    shoulderJoint.castShadow = true;
    suiteGroup.add(shoulderJoint);

    const upperBoomVec = new THREE.Vector3(
      GANTRY_ELBOW_X - GANTRY_SHOULDER_X,
      GANTRY_ELBOW_Y - GANTRY_SHOULDER_Y,
      GANTRY_ELBOW_Z - GANTRY_SHOULDER_Z,
    );
    const upperBoomLen = upperBoomVec.length();
    const upperBoomGeo = registry.track(
      new THREE.CylinderGeometry(0.048, 0.056, upperBoomLen, 14),
    );
    const upperBoomMesh = new THREE.Mesh(upperBoomGeo, livingActors.pearlMat);
    upperBoomMesh.position.set(
      (GANTRY_SHOULDER_X + GANTRY_ELBOW_X) * 0.5,
      (GANTRY_SHOULDER_Y + GANTRY_ELBOW_Y) * 0.5,
      (GANTRY_SHOULDER_Z + GANTRY_ELBOW_Z) * 0.5,
    );
    upperBoomMesh.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      upperBoomVec.clone().normalize(),
    );
    upperBoomMesh.castShadow = true;
    suiteGroup.add(upperBoomMesh);

    const elbowJointGeo = registry.track(new THREE.SphereGeometry(0.096, 16, 12));
    const elbowJoint = new THREE.Mesh(elbowJointGeo, livingActors.roseGoldMat);
    elbowJoint.position.set(GANTRY_ELBOW_X, GANTRY_ELBOW_Y, GANTRY_ELBOW_Z);
    elbowJoint.castShadow = true;
    suiteGroup.add(elbowJoint);

    // Dynamic articulated forearm strut + wrist gimbal knuckle (zero-alloc updated in rAF!)
    const forearmGeo = registry.track(new THREE.CylinderGeometry(0.036, 0.042, 1.0, 14));
    const forearmStrut = new THREE.Mesh(forearmGeo, livingActors.roseGoldMat);
    forearmStrut.castShadow = true;
    handpieceAssembly.add(forearmStrut);

    const wristGimbalGeo = registry.track(new THREE.SphereGeometry(0.072, 14, 10));
    const wristGimbal = new THREE.Mesh(wristGimbalGeo, livingActors.pearlMat);
    wristGimbal.castShadow = true;
    handpieceAssembly.add(wristGimbal);

    const handpiecePivot = new THREE.Group();
    handpieceAssembly.add(handpiecePivot);

    const hpGeo = registry.track(buildLaserHandpieceLatheGeometry());
    const hpMesh = new THREE.Mesh(hpGeo, livingActors.pearlMat);
    hpMesh.castShadow = true;
    handpiecePivot.add(hpMesh);

    const gripCollarGeo = registry.track(new THREE.CylinderGeometry(0.138, 0.135, 0.34, 24));
    const gripCollar = new THREE.Mesh(gripCollarGeo, livingActors.roseGoldMat);
    gripCollar.position.y = 0.66;
    handpiecePivot.add(gripCollar);

    const wlRingGeo = registry.track(new THREE.TorusGeometry(0.13, 0.018, 10, 28));
    const wlRingMat = registry.track(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(stateRef.current.calibration.wavelength.beamHex),
        emissive: new THREE.Color(stateRef.current.calibration.wavelength.beamHex),
        emissiveIntensity: 1.9,
        roughness: 0.2,
        metalness: 0.1,
      }),
    );
    const wlRing = new THREE.Mesh(wlRingGeo, wlRingMat);
    wlRing.rotation.x = Math.PI / 2;
    wlRing.position.y = 1.06;
    handpiecePivot.add(wlRing);

    const sapLensGeo = registry.track(
      new THREE.SphereGeometry(0.064, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
    );
    const sapLens = new THREE.Mesh(sapLensGeo, sapphireLensMat);
    sapLens.rotation.x = Math.PI;
    sapLens.position.y = 0.035;
    handpiecePivot.add(sapLens);

    const nozzleGeo = registry.track(new THREE.CylinderGeometry(0.018, 0.026, 0.24, 12));
    const nozzleMesh = new THREE.Mesh(nozzleGeo, champagneMat);
    nozzleMesh.position.set(0.145, 0.14, 0.02);
    nozzleMesh.rotation.z = 0.38;
    handpiecePivot.add(nozzleMesh);

    // Custom Shader #3: LaserBeamVolumetricGLSL primary collimated beam + 5x5 fractional array
    const beamConeGeo = registry.track(new THREE.CylinderGeometry(0.032, 0.068, 1.0, 18, 1, true));
    const beamShaderMat = registry.track(
      createLaserBeamVolumetricMaterial(
        stateRef.current.calibration.wavelength.beamHex,
        '#FFF5F7',
      ),
    );
    const primaryBeamMesh = new THREE.Mesh(beamConeGeo, beamShaderMat);
    scene.add(primaryBeamMesh);

    const FRAC_COUNT = 25;
    const fracBeamGeo = registry.track(new THREE.CylinderGeometry(0.013, 0.009, 1.0, 8, 1, true));
    const fracBeamMat = registry.track(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(stateRef.current.calibration.wavelength.beamHex),
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    const fracBeamInst = new THREE.InstancedMesh(fracBeamGeo, fracBeamMat, FRAC_COUNT);
    dermalGroup.add(fracBeamInst);

    const reticleGeo = registry.track(new THREE.RingGeometry(0.14, 0.19, 32));
    reticleGeo.rotateX(-Math.PI / 2);
    const reticleMat = registry.track(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(stateRef.current.calibration.wavelength.beamHex),
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    const reticleMesh = new THREE.Mesh(reticleGeo, reticleMat);
    reticleMesh.position.set(0, BLOCK_TOP_Y + 0.024, 0);
    scene.add(reticleMesh);

    // Custom Shader #4: CryogenMistGLSL -18C DCD cryogenic spray cone
    const cryoConeGeo = registry.track(new THREE.CylinderGeometry(0.022, 0.36, 0.92, 22, 1, true));
    const cryoMistMat = registry.track(createCryogenMistMaterial());
    const cryoMistMesh = new THREE.Mesh(cryoConeGeo, cryoMistMat);
    scene.add(cryoMistMesh);

    // -----------------------------------------------------------------------
    // Camera Orbit, Pointer Picking & Hover-Only Callout Projection
    // -----------------------------------------------------------------------
    const calloutManager = new HoverCalloutManager();
    const fpsTracker = createFpsTelemetryTracker(500);

    const orbit = {
      yaw: initialPreset.yaw,
      pitch: initialPreset.pitch,
      radius: initialPreset.radius,
      targetYaw: initialPreset.yaw,
      targetPitch: initialPreset.pitch,
      targetRadius: initialPreset.radius,
      targetX: initialPreset.target[0],
      targetY: initialPreset.target[1],
      targetZ: initialPreset.target[2],
      curX: initialPreset.target[0],
      curY: initialPreset.target[1],
      curZ: initialPreset.target[2],
      dragging: false,
      dragMoved: false,
      lastClientX: 0,
      lastClientY: 0,
    };

    currentPoseGetterRef.current = (): GuidedCameraPose => ({
      yaw: orbit.yaw,
      pitch: orbit.pitch,
      radius: orbit.radius,
      target: [orbit.curX, orbit.curY, orbit.curZ],
    });

    const cancelActiveTour = () => {
      if (!tourRef.current.active) return;
      tourRef.current = cancelMedspaGuidedTour(tourRef.current);
      setTourActive(false);
    };

    let lastCameraMode = stateRef.current.cameraMode;
    let lastTheme: Theme | null = null;
    let lastWeek = stateRef.current.roadmapWeek;
    let lastCutSig = '';
    let lastCalSig = '';
    let cachedPulseGrid: FractionalMicroColumn[] = generateFractionalPulseGrid(
      stateRef.current.calibration,
    );
    let lastPulseId = stateRef.current.pulseTriggerId;
    let lastBlockedId = stateRef.current.blockedFlashId;
    let pulseFlash = 0.42;
    let recoilOffset = 0;
    let calloutAccum = 0;
    let lastReportedPhaseId: MedspaActivityPhaseId = directorRef.current.phaseId;
    let lastReportedTourStopIdx = tourRef.current.stopIndex;
    let lastTourWallMs = performance.now();
    let smoothSweepX = 0;
    let smoothSweepZ = 0;
    let smoothLiftY = 0.16;

    const canvas = renderer.domElement;
    canvas.style.cursor = 'grab';
    canvas.style.touchAction = 'none';

    const raycastAtClient = (clientX: number, clientY: number): HistologicalStratumId | null => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      scratch.vec2A.set(
        ((clientX - rect.left) / rect.width) * 2 - 1,
        -((clientY - rect.top) / rect.height) * 2 + 1,
      );
      scratch.raycaster.setFromCamera(scratch.vec2A, camera);
      const hits = scratch.raycaster.intersectObjects(raycastTargets, false);
      if (hits.length > 0) {
        return (hits[0].object.userData.stratumId as HistologicalStratumId) ?? null;
      }
      return null;
    };

    const handlePointerDown = (ev: PointerEvent) => {
      orbit.dragging = true;
      orbit.dragMoved = false;
      orbit.lastClientX = ev.clientX;
      orbit.lastClientY = ev.clientY;
      canvas.style.cursor = 'grabbing';
      canvas.setPointerCapture?.(ev.pointerId);
    };

    let lastHoverRaycastMs = 0;
    const handlePointerMove = (ev: PointerEvent) => {
      if (orbit.dragging) {
        const dx = ev.clientX - orbit.lastClientX;
        const dy = ev.clientY - orbit.lastClientY;
        if (Math.hypot(dx, dy) > 3) {
          orbit.dragMoved = true;
          cancelActiveTour();
        }
        orbit.lastClientX = ev.clientX;
        orbit.lastClientY = ev.clientY;
        orbit.targetYaw -= dx * 0.0065;
        orbit.targetPitch = Math.max(-0.08, Math.min(1.12, orbit.targetPitch + dy * 0.0055));
      } else {
        const _nowH = performance.now();
        if (_nowH - lastHoverRaycastMs < 45) return;
        lastHoverRaycastMs = _nowH;
        const hit = raycastAtClient(ev.clientX, ev.clientY);
        canvas.style.cursor = hit ? 'pointer' : 'grab';
        if (hit !== stateRef.current.hoveredStratum) {
          setHoveredStratum(hit);
        }
      }
    };

    const handlePointerUp = (ev: PointerEvent) => {
      const wasDrag = orbit.dragMoved;
      orbit.dragging = false;
      canvas.style.cursor = 'grab';
      canvas.releasePointerCapture?.(ev.pointerId);
      if (!wasDrag) {
        const hit = raycastAtClient(ev.clientX, ev.clientY);
        if (hit) {
          onSelectStratumRef.current(hit);
        }
      }
    };

    const handleWheel = (ev: WheelEvent) => {
      if (!(ev.ctrlKey || ev.metaKey || ev.altKey)) return;
      ev.preventDefault();
      cancelActiveTour();
      orbit.targetRadius = Math.max(2.9, Math.min(9.2, orbit.targetRadius + ev.deltaY * 0.003));
    };

    canvas.addEventListener('pointerdown', handlePointerDown);
    canvas.addEventListener('pointermove', handlePointerMove, { passive: true });
    canvas.addEventListener('pointerup', handlePointerUp);
    canvas.addEventListener('pointercancel', handlePointerUp);
    canvas.addEventListener('wheel', handleWheel, { passive: false });

    const handleToggleSim = () => setSimPaused((p) => !p);
    const handleResetCam = () => {
      cancelActiveTour();
      const p = CAMERA_PRESETS[stateRef.current.cameraMode];
      orbit.targetYaw = p.yaw;
      orbit.targetPitch = p.pitch;
      orbit.targetRadius = p.radius;
      orbit.targetX = p.target[0];
      orbit.targetY = p.target[1];
      orbit.targetZ = p.target[2];
    };
    window.addEventListener(STUDIO_EVENTS.toggleSim, handleToggleSim);
    window.addEventListener(STUDIO_EVENTS.resetCamera, handleResetCam);

    const calloutAnchors: CalloutAnchor[] = [
      {
        id: 'epidermis',
        worldPos: [0.58, depthMmToWorldY(0.22), BLOCK_D * 0.5],
        title: 'Epidermis · DEJ',
        subtitle: '0.00–0.32mm · Melanosomes',
        badge: '532nm',
        widthPx: 224,
      },
      {
        id: 'papillary-dermis',
        worldPos: [0.64, depthMmToWorldY(0.78), BLOCK_D * 0.5],
        title: 'Papillary Dermis',
        subtitle: '0.32–1.10mm · HbO2 Loops',
        badge: '755nm',
        widthPx: 224,
      },
      {
        id: 'reticular-collagen',
        worldPos: [0.68, depthMmToWorldY(2.05), BLOCK_D * 0.5],
        title: 'Reticular Collagen',
        subtitle: '1.10–3.20mm · Type I/III',
        badge: '1064nm',
        widthPx: 224,
      },
      {
        id: 'subcutis',
        worldPos: [0.56, depthMmToWorldY(3.65), BLOCK_D * 0.5],
        title: 'Subcutis Adipose',
        subtitle: '3.20–4.20mm · Cushion',
        badge: 'OCT',
        widthPx: 224,
      },
    ];

    // -----------------------------------------------------------------------
    // Zero-Allocation rAF Simulation Loop via StudioStageRuntime
    // -----------------------------------------------------------------------
    runtime.start((dt, elapsedSec) => {
      const s = stateRef.current;
      const motionScale = resolveMotionScale(reducedMotion, s.simPaused);
      const effDt = dt * motionScale;
      const nowWallMs = performance.now();
      const rawWallSec = Math.max(0, (nowWallMs - lastTourWallMs) * 0.001);
      lastTourWallMs = nowWallMs;

      // Sync Dual Suite Lighting (Sunlit Zurich vs Darkroom OCT)
      if (s.theme !== lastTheme) {
        lastTheme = s.theme;
        const dark = s.theme === 'dark';
        if (dark) {
          darkroomPmrem.applyToScene(scene, 1.04);
          (scene.background as THREE.Color).set('#090D16');
          keyLight.color.set('#CFE2FF');
          keyLight.intensity = 1.62;
          hemiLight.color.set('#223452');
          hemiLight.groundColor.set('#0B0F17');
          hemiLight.intensity = 0.76;
          archCoveMat.uniforms.uDarkroomMode.value = 1.0;
          vitrineBackMat.color.set('#131B29');
          vitrineBackMat.emissive.set('#1B2738');
          vitrineBackMat.emissiveIntensity = 0.28;
          travertineMat.color.set('#2B3340');
          consoleLimestoneMat.color.set('#222833');
          subsurfaceMat.uniforms.uDarkroomMode.value = 1.0;
          subsurfaceMat.uniforms.uAmbientColor.value.set('#3A4D6B');
        } else {
          daylightPmrem.applyToScene(scene, 1.08);
          (scene.background as THREE.Color).set('#EFE8DC');
          keyLight.color.set('#FFF3E0');
          keyLight.intensity = 2.45;
          hemiLight.color.set('#FFF8EE');
          hemiLight.groundColor.set('#8E7D6A');
          hemiLight.intensity = 1.18;
          archCoveMat.uniforms.uDarkroomMode.value = 0.0;
          vitrineBackMat.color.set('#F6EFE2');
          vitrineBackMat.emissive.set('#FFE8C4');
          vitrineBackMat.emissiveIntensity = 0.42;
          travertineMat.color.set('#F3ECE0');
          consoleLimestoneMat.color.set('#ECE3D4');
          subsurfaceMat.uniforms.uDarkroomMode.value = 0.0;
          subsurfaceMat.uniforms.uAmbientColor.value.set('#D8D2C8');
        }
        runtime.invalidateShadows();
      }

      if (s.cameraMode !== lastCameraMode) {
        lastCameraMode = s.cameraMode;
        cancelActiveTour();
        const p = CAMERA_PRESETS[s.cameraMode];
        orbit.targetYaw = p.yaw;
        orbit.targetPitch = p.pitch;
        orbit.targetRadius = p.radius;
        orbit.targetX = p.target[0];
        orbit.targetY = p.target[1];
        orbit.targetZ = p.target[2];
      }

      if (s.pulseTriggerId !== lastPulseId) {
        lastPulseId = s.pulseTriggerId;
        pulseFlash = 1.0;
        recoilOffset = 0.085;
        audioFoleyRef.current?.playLaserPulse({
          wavelengthNm: s.calibration.wavelength.wavelengthNm,
          fluenceJcm2: s.calibration.fluenceJcm2,
          blocked: false,
          cryogenOn: s.calibration.cryogenOn,
        });
      }
      if (s.blockedFlashId !== lastBlockedId) {
        lastBlockedId = s.blockedFlashId;
        pulseFlash = 0.85;
        audioFoleyRef.current?.playLaserPulse({
          wavelengthNm: s.calibration.wavelength.wavelengthNm,
          fluenceJcm2: s.calibration.fluenceJcm2,
          blocked: true,
          cryogenOn: s.calibration.cryogenOn,
        });
      }
      pulseFlash = dampValue(pulseFlash, 0.28, 3.6, dt);
      recoilOffset = dampValue(recoilOffset, 0, 8.5, dt);

      // Wave 19F: 4-Stop Guided Cinematic Camera Tour (C2 quintic smoothstep spherical/target glide)
      if (tourRef.current.active && !s.simPaused) {
        const tourStepDt = isSwiftShader ? Math.min(0.4, rawWallSec) : dt;
        tourRef.current = advanceMedspaGuidedTour(tourRef.current, tourStepDt);
        const evaluated = evaluateMedspaGuidedTour(tourRef.current);
        const { pose, stop } = evaluated;
        orbit.yaw = pose.yaw;
        orbit.targetYaw = pose.yaw;
        orbit.pitch = pose.pitch;
        orbit.targetPitch = pose.pitch;
        orbit.radius = pose.radius;
        orbit.targetRadius = pose.radius;
        orbit.curX = pose.target[0];
        orbit.targetX = pose.target[0];
        orbit.curY = pose.target[1];
        orbit.targetY = pose.target[1];
        orbit.curZ = pose.target[2];
        orbit.targetZ = pose.target[2];

        if (tourRef.current.stopIndex !== lastReportedTourStopIdx) {
          lastReportedTourStopIdx = tourRef.current.stopIndex;
          setTourStopIndex(tourRef.current.stopIndex);
          directorRef.current = selectMedspaActivityPhase(
            directorRef.current,
            stop.linkedPhaseId,
            false,
          );
          if (directorRef.current.phaseId !== lastReportedPhaseId) {
            lastReportedPhaseId = directorRef.current.phaseId;
            setActivePhaseId(directorRef.current.phaseId);
          }
          audioFoleyRef.current?.setAmbientContext(
            directorRef.current.phaseId,
            s.calibration.cryogenOn,
          );
          audioFoleyRef.current?.playTourStopChime(tourRef.current.stopIndex);
        }
      } else {
        orbit.yaw = dampValue(orbit.yaw, orbit.targetYaw, 6.2, dt);
        orbit.pitch = dampValue(orbit.pitch, orbit.targetPitch, 6.2, dt);
        orbit.radius = dampValue(orbit.radius, orbit.targetRadius, 6.2, dt);
        orbit.curX = dampValue(orbit.curX, orbit.targetX, 6.2, dt);
        orbit.curY = dampValue(orbit.curY, orbit.targetY, 6.2, dt);
        orbit.curZ = dampValue(orbit.curZ, orbit.targetZ, 6.2, dt);
      }

      const cosP = Math.cos(orbit.pitch);
      camera.position.set(
        orbit.curX + Math.sin(orbit.yaw) * cosP * orbit.radius,
        orbit.curY + Math.sin(orbit.pitch) * orbit.radius,
        orbit.curZ + Math.cos(orbit.yaw) * cosP * orbit.radius,
      );
      camera.lookAt(orbit.curX, orbit.curY, orbit.curZ);

      // Dirty-checked OCT cutaway & 12-week collagen remodeling matrix update
      const cutLocalY = depthMmToBlockLocalY(s.octSliceMm);
      const cutWorldY = depthMmToWorldY(s.octSliceMm);
      const cutSig = `${s.octCutawayEnabled}:${s.octSliceMm.toFixed(2)}:${s.roadmapWeek}`;
      if (cutSig !== lastCutSig || s.roadmapWeek !== lastWeek) {
        lastCutSig = cutSig;
        lastWeek = s.roadmapWeek;
        updateSectionCutawayUniforms(sectionCutMat, cutWorldY, s.octCutawayEnabled);
        subsurfaceMat.uniforms.uCutEnabled.value = s.octCutawayEnabled ? 1.0 : 0.0;
        subsurfaceMat.uniforms.uCutDepthY.value = cutLocalY;
        octScanPlane.visible = s.octCutawayEnabled;
        octScanPlane.position.y = cutLocalY;
        updateAllStrataInstancing(s.roadmapWeek, cutLocalY, s.octCutawayEnabled);
        runtime.invalidateShadows();
      }

      // Dirty-checked fractional beam grid (zero per-frame JS array allocations!)
      const calSig = `${s.calibration.calibrationCode}:${s.calibration.fluenceJcm2}:${s.calibration.interlockBlocked}`;
      if (calSig !== lastCalSig) {
        lastCalSig = calSig;
        cachedPulseGrid = generateFractionalPulseGrid(s.calibration);
      }

      for (const [wl, mat] of cartridgeCoreMats.entries()) {
        mat.emissiveIntensity = wl === s.calibration.wavelength.wavelengthNm ? 1.95 : 0.45;
      }

      // Wave 18 Living World Activity Director (zero 60Hz React state churn)
      if (!s.simPaused && effDt > 0 && !tourRef.current.active) {
        directorRef.current = advanceMedspaDirector(directorRef.current, effDt);
      }
      const director = directorRef.current;
      if (director.phaseId !== lastReportedPhaseId) {
        lastReportedPhaseId = director.phaseId;
        setActivePhaseId(director.phaseId);
        audioFoleyRef.current?.playPhaseTransition(director.phaseId);
      }
      const phaseSpec = getActivityPhaseSpec(director.phaseId);
      const phaseProgress01 = Math.min(1, director.phaseElapsedSec / phaseSpec.durationSec);
      const isPicoPhase = director.phaseId === 'pico-laser';
      const isCryoPhase = director.phaseId === 'cryo-sooth';
      const isGlowPhase = director.phaseId === 'glow-finish';
      const isMapPhase = director.phaseId === 'skin-mapping';

      const targetSweepX =
        Math.sin(elapsedSec * 1.9 * motionScale) * phaseSpec.rigTargets.handpieceSweepAmpX;
      const targetSweepZ =
        Math.cos(elapsedSec * 1.45 * motionScale) * phaseSpec.rigTargets.handpieceSweepAmpZ;
      smoothSweepX = dampValue(smoothSweepX, targetSweepX, 5.2, dt);
      smoothSweepZ = dampValue(smoothSweepZ, targetSweepZ, 5.2, dt);
      smoothLiftY = dampValue(smoothLiftY, phaseSpec.rigTargets.handpieceLiftY, 4.4, dt);

      // Aim articulated pearl & rose-gold Swiss laser handpiece at live zone sweep target
      const [baseSpotX, baseSpotZ] = zoneToSurfaceOffsetXZ(s.calibration.zone.code);
      const spotX = Math.max(-0.56, Math.min(0.56, baseSpotX + smoothSweepX));
      const spotZ = Math.max(-0.36, Math.min(0.36, baseSpotZ + smoothSweepZ));
      const hitWorldY = s.octCutawayEnabled ? Math.min(BLOCK_TOP_Y, cutWorldY) : BLOCK_TOP_Y;
      const tipX = spotX + 0.54;
      const tipY = hitWorldY + 0.62 + smoothLiftY + recoilOffset;
      const tipZ = spotZ + 0.1;

      handpiecePivot.position.set(tipX, tipY, tipZ);
      handpiecePivot.scale.setScalar(0.76);
      scratch.vec3A.set(spotX, hitWorldY, spotZ);
      scratch.vec3B.set(tipX, tipY, tipZ).sub(scratch.vec3A).normalize();
      scratch.quatA.setFromUnitVectors(scratch.vec3C.set(0, 1, 0), scratch.vec3B);
      handpiecePivot.quaternion.copy(scratch.quatA);

      // Zero-alloc articulated wrist gimbal + forearm strut connecting elbow directly to handpiece tail!
      const tailX = tipX + scratch.vec3B.x * 1.079;
      const tailY = tipY + scratch.vec3B.y * 1.079;
      const tailZ = tipZ + scratch.vec3B.z * 1.079;
      wristGimbal.position.set(tailX, tailY, tailZ);
      scratch.vec3D.set(GANTRY_ELBOW_X - tailX, GANTRY_ELBOW_Y - tailY, GANTRY_ELBOW_Z - tailZ);
      const forearmLen = Math.max(0.08, scratch.vec3D.length());
      scratch.vec3D.multiplyScalar(1 / forearmLen);
      forearmStrut.position.set(
        (GANTRY_ELBOW_X + tailX) * 0.5,
        (GANTRY_ELBOW_Y + tailY) * 0.5,
        (GANTRY_ELBOW_Z + tailZ) * 0.5,
      );
      scratch.quatA.setFromUnitVectors(scratch.vec3C.set(0, 1, 0), scratch.vec3D);
      forearmStrut.quaternion.copy(scratch.quatA);
      forearmStrut.scale.set(1, forearmLen, 1);

      const beamLen = scratch.vec3D.set(tipX - spotX, tipY - hitWorldY, tipZ - spotZ).length();
      primaryBeamMesh.position.set((tipX + spotX) * 0.5, (tipY + hitWorldY) * 0.5, (tipZ + spotZ) * 0.5);
      primaryBeamMesh.quaternion.copy(handpiecePivot.quaternion);
      primaryBeamMesh.scale.set(1, Math.max(0.15, beamLen), 1);
      primaryBeamMesh.visible = !isGlowPhase;

      const phasePulseWave = isPicoPhase
        ? 0.45 + 0.45 * Math.pow(0.5 + 0.5 * Math.sin(elapsedSec * 6.4 * motionScale), 3)
        : isMapPhase
        ? 0.2
        : 0.12;
      const effectivePulseFlash = Math.min(1.0, Math.max(pulseFlash, phasePulseWave));
      const beamHex = isPicoPhase
        ? '#F59E0B'
        : isMapPhase
        ? '#22D3EE'
        : isCryoPhase
        ? '#38BDF8'
        : s.calibration.wavelength.beamHex;
      wlRingMat.color.set(beamHex);
      wlRingMat.emissive.set(beamHex);
      (archCoveMat.uniforms.uBeamTint.value as THREE.Color).set(
        isGlowPhase ? '#E4BC6E' : beamHex,
      );
      beamShaderMat.uniforms.uTime.value = elapsedSec;
      (beamShaderMat.uniforms.uBeamColor.value as THREE.Color).set(beamHex);
      beamShaderMat.uniforms.uPulseFlash.value = effectivePulseFlash;
      beamShaderMat.uniforms.uBlocked.value = s.calibration.interlockBlocked ? 1.0 : 0.0;
      reticleMat.color.set(s.calibration.interlockBlocked ? '#DC2626' : beamHex);
      reticleMesh.position.set(spotX, hitWorldY + 0.022, spotZ);
      const reticleScale = 0.94 + Math.sin(elapsedSec * 4.2) * 0.06 + effectivePulseFlash * 0.16;
      reticleMesh.scale.set(reticleScale, 1, reticleScale);

      fracBeamMat.color.set(beamHex);
      fracBeamMat.opacity =
        isGlowPhase
          ? 0.12
          : (s.calibration.interlockBlocked ? 0.28 : isPicoPhase ? 0.78 : 0.46) +
            effectivePulseFlash * 0.24;
      const penFactor = Math.min(1, s.calibration.diffusionDepthMm / HISTOLOGY_TOTAL_MM);
      const topLocalY = s.octCutawayEnabled ? Math.min(BLOCK_H * 0.5, cutLocalY) : BLOCK_H * 0.5;
      for (let i = 0; i < FRAC_COUNT; i += 1) {
        const col = cachedPulseGrid[i];
        const colDepthWorld = Math.max(0.14, (col.depthMm / HISTOLOGY_TOTAL_MM) * BLOCK_H * 1.15);
        const cx = spotX + col.u * 0.24;
        const cz = spotZ + col.v * 0.24;
        const cy = topLocalY - colDepthWorld * 0.5;
        scratch.vec3A.set(cx, cy, cz);
        scratch.quatA.identity();
        scratch.vec3C.set(
          0.88 + effectivePulseFlash * 0.52,
          colDepthWorld,
          0.88 + effectivePulseFlash * 0.52,
        );
        scratch.mat4A.compose(scratch.vec3A, scratch.quatA, scratch.vec3C);
        fracBeamInst.setMatrixAt(i, scratch.mat4A);
      }
      fracBeamInst.instanceMatrix.needsUpdate = true;

      const cryoEnabledNow = s.calibration.cryogenOn || isCryoPhase;
      const cryoActive = isCryoPhase ? 1.0 : s.calibration.cryogenOn ? 0.65 : 0.0;
      cryoMistMesh.visible = cryoEnabledNow;
      if (cryoEnabledNow) {
        const nozX = tipX + 0.15;
        const nozY = tipY + 0.04;
        const nozZ = tipZ + 0.04;
        const cLen = scratch.vec3D.set(nozX - spotX, nozY - hitWorldY, nozZ - spotZ).length();
        cryoMistMesh.position.set((nozX + spotX) * 0.5, (nozY + hitWorldY) * 0.5, (nozZ + spotZ) * 0.5);
        scratch.vec3B.set(nozX - spotX, nozY - hitWorldY, nozZ - spotZ).normalize();
        scratch.quatA.setFromUnitVectors(scratch.vec3C.set(0, 1, 0), scratch.vec3B);
        cryoMistMesh.quaternion.copy(scratch.quatA);
        cryoMistMesh.scale.set(1, Math.max(0.2, cLen), 1);
      }
      cryoMistMat.uniforms.uTime.value = elapsedSec;
      cryoMistMat.uniforms.uActive.value = cryoActive;
      cryoMistMat.uniforms.uBurst.value = isCryoPhase ? 0.92 : effectivePulseFlash;

      // Update Dr. Linh, Illuminated Clinic Diagnostic Stand & Dermal Scan/Cryo/Glow FX
      livingActors.update({
        dt: effDt > 0 ? effDt : dt,
        elapsedSec,
        motionScale,
        phaseId: director.phaseId,
        phaseProgress01,
        fitzpatrick: s.calibration.fitzpatrick,
        roadmapWeek: s.roadmapWeek,
        isDarkTheme: s.theme === 'dark',
        pulseFlash: effectivePulseFlash,
        scratch,
      });

      const isXray = s.cameraMode === 'dermal-xray' || s.cameraMode === 'collagen-xray';
      const targetXray = isXray ? 1.0 : 0.0;
      subsurfaceMat.uniforms.uTime.value = elapsedSec;
      (subsurfaceMat.uniforms.uEpidermisColor.value as THREE.Color).set(s.calibration.epidermalMelaninHex);
      (subsurfaceMat.uniforms.uLaserHitPos.value as THREE.Vector3).set(spotX, hitWorldY, spotZ);
      (subsurfaceMat.uniforms.uBeamColor.value as THREE.Color).set(beamHex);
      subsurfaceMat.uniforms.uWavelengthNm.value = s.calibration.wavelength.wavelengthNm;
      subsurfaceMat.uniforms.uPenetrationNorm.value = Math.max(0.16, Math.min(0.88, penFactor * 1.25));
      subsurfaceMat.uniforms.uPulseEnergy.value = effectivePulseFlash;
      subsurfaceMat.uniforms.uCryoActive.value = cryoActive;
      subsurfaceMat.uniforms.uFitzpatrickMelanin.value = 0.45 + (s.calibration.fitzpatrick - 1) * 0.34;
      subsurfaceMat.uniforms.uCollagenBoost.value = Math.min(
        1.0,
        s.roadmapWeek / 12 + (isGlowPhase ? 0.22 : 0),
      );
      subsurfaceMat.uniforms.uXrayMode.value = dampValue(
        subsurfaceMat.uniforms.uXrayMode.value as number,
        targetXray,
        6.5,
        dt,
      );
      subsurfaceMat.depthWrite = (subsurfaceMat.uniforms.uXrayMode.value as number) < 0.35;

      melanoMat.color.set(
        s.calibration.fitzpatrick >= 5
          ? '#2C180E'
          : s.calibration.fitzpatrick >= 3
          ? '#5E361E'
          : '#8E6244',
      );

      capMat.emissiveIntensity = 0.28 + 0.14 * Math.sin(elapsedSec * 3.8 * motionScale + 0.4) + pulseFlash * 0.22;
      collagenMat.emissiveIntensity =
        0.14 + (s.roadmapWeek / 12) * 0.2 + (s.calibration.wavelength.wavelengthNm === 1064 ? pulseFlash * 0.28 : 0);

      const frameWorkMs = isSwiftShader
        ? Math.max(16.6, runtime.lastRenderWorkMs)
        : Math.max(dt * 1000, 16.6);
      const snap = fpsTracker.recordFrame(frameWorkMs, performance.now());
      if (snap) {
        setFpsLabel((prev) => (prev === snap.label ? prev : snap.label));
      }

      // Pure hover-only callout projection (leaves hero view 100% unobstructed)
      calloutAccum += Math.max(effDt, dt);
      if (calloutAccum >= 0.15) {
        calloutAccum = 0;
        if (!s.hoveredStratum) {
          setCalloutPins((prev) => (prev.length === 0 ? prev : []));
        } else {
          const w = container.clientWidth || 1000;
          const h = container.clientHeight || 640;
          const pins = calloutManager.projectVisiblePins(
            calloutAnchors,
            {
              hoveredId: s.hoveredStratum,
              selectedId: null,
            },
            camera,
            w,
            h,
            16,
          );
          setCalloutPins(pins);
        }
      }
    });

    runtime.renderSingleFrame(0.016);

    return () => {
      reducedMotionQuery?.removeEventListener?.('change', handleMotionPref);
      canvas.removeEventListener('pointerdown', handlePointerDown);
      canvas.removeEventListener('pointermove', handlePointerMove);
      canvas.removeEventListener('pointerup', handlePointerUp);
      canvas.removeEventListener('pointercancel', handlePointerUp);
      canvas.removeEventListener('wheel', handleWheel);
      window.removeEventListener(STUDIO_EVENTS.toggleSim, handleToggleSim);
      window.removeEventListener(STUDIO_EVENTS.resetCamera, handleResetCam);
      runtime.dispose();
    };
  }, []);

  const riskBadgeStyle =
    calibration.erythemaRisk === 'THERMAL GUARD BLOCK'
      ? {
          backgroundColor: 'rgba(185, 28, 28, 0.9)',
          color: '#FFFFFF',
          borderColor: 'rgba(248, 113, 113, 0.7)',
        }
      : calibration.erythemaRisk === 'CAUTION'
      ? {
          backgroundColor: 'rgba(180, 83, 9, 0.9)',
          color: '#FFFFFF',
          borderColor: 'rgba(251, 191, 36, 0.7)',
        }
      : {
          backgroundColor: 'rgba(6, 95, 70, 0.9)',
          color: '#FFFFFF',
          borderColor: 'rgba(52, 211, 153, 0.65)',
        };

  return (
    <div className="relative h-full w-full overflow-hidden select-none">
      <div
        ref={containerRef}
        data-testid="dermal-3d-canvas-host"
        className="absolute inset-0 h-full w-full"
        aria-label={
          locale === 'vi'
            ? 'Mô hình 3D mô học lát cắt da 4.2mm & Laser Picosecond Thụy Sĩ'
            : 'Interactive 3D 4.2mm Living Histological Dermal Cross-Section & Swiss Picosecond Laser Twin'
        }
      />

      {/* Top High-Contrast Frosted Telemetry Pill */}
      <div className="pointer-events-none absolute top-2.5 left-2.5 right-2.5 flex flex-wrap items-center justify-between gap-1.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            data-testid="stage-risk-badge"
            className="font-mono-tech inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.1em] shadow-sm"
            style={riskBadgeStyle}
          >
            {calibration.interlockBlocked ? (
              <AlertTriangleIcon className="h-3 w-3 shrink-0" />
            ) : (
              <ShieldCheckIcon className="h-3 w-3 shrink-0" />
            )}
            <span>{calibration.erythemaRisk}</span>
          </span>

          <span
            className="font-mono-tech inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-medium tracking-wide"
            style={{
              backgroundColor: 'rgba(15, 23, 42, 0.86)',
              borderColor: 'rgba(255, 255, 255, 0.16)',
              color: '#F8FAFC',
            }}
          >
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: calibration.wavelength.beamHex }}
            />
            <span>{calibration.wavelength.code}</span>
            <span className="hidden sm:inline opacity-45">|</span>
            <span className="hidden sm:inline">δ {calibration.diffusionDepthMm.toFixed(2)}mm</span>
            <span className="hidden sm:inline opacity-45">|</span>
            <span className="hidden sm:inline">
              Ω {calibration.arrheniusOmegaEpi < 0.001 ? '<0.001' : calibration.arrheniusOmegaEpi.toFixed(2)}
            </span>
          </span>

          <span
            data-testid="stage-lighting-badge"
            className="font-mono-tech hidden md:inline-flex items-center rounded-full border px-2.5 py-1 text-[10px] font-medium tracking-wide"
            style={{
              backgroundColor:
                theme === 'dark' ? 'rgba(15, 23, 42, 0.9)' : 'rgba(250, 248, 244, 0.9)',
              borderColor:
                theme === 'dark' ? 'rgba(148, 163, 184, 0.34)' : 'rgba(125, 94, 46, 0.32)',
              color: theme === 'dark' ? '#E2E8F0' : '#2E261B',
            }}
          >
            {locale === 'vi'
              ? theme === 'dark'
                ? 'Tối OCT'
                : 'Nắng Zürich'
              : theme === 'dark'
              ? 'Darkroom OCT'
              : 'Zurich Sun'}
          </span>

          {octCutawayEnabled && (
            <span
              className="font-mono-tech inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-semibold"
              style={{
                backgroundColor: 'rgba(125, 94, 46, 0.92)',
                borderColor: 'rgba(234, 179, 8, 0.6)',
                color: '#FAF8F4',
              }}
            >
              OCT SLICE {octSliceMm.toFixed(1)}mm
            </span>
          )}
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            data-testid="btn-guided-tour"
            aria-pressed={tourActive}
            onClick={handleToggleTour}
            className="font-mono-tech inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[9.5px] sm:text-[10px] font-semibold tracking-wide transition-colors cursor-pointer whitespace-nowrap shadow-sm"
            style={{
              backgroundColor: tourActive
                ? 'rgba(154, 120, 66, 0.94)'
                : 'rgba(15, 23, 42, 0.88)',
              borderColor: tourActive
                ? 'rgba(253, 230, 138, 0.85)'
                : 'rgba(214, 178, 103, 0.45)',
              color: '#FAF8F4',
            }}
          >
            <CompassTourIcon className="h-3 w-3 shrink-0" />
            <span>
              {tourActive
                ? `Tour ${activeTourStop.badge}/04`
                : locale === 'vi'
                ? 'Tour 3D'
                : 'Tour'}
            </span>
          </button>

          {tourActive && (
            <button
              type="button"
              data-testid="btn-guided-tour-next"
              onClick={() => handleJumpTourStop((tourStopIndex + 1) % MEDSPA_GUIDED_TOUR_STOPS.length)}
              aria-label={locale === 'vi' ? 'Điểm tham quan tiếp theo' : 'Next guided tour viewpoint'}
              className="font-mono-tech inline-flex h-6 w-6 items-center justify-center rounded-full border transition-colors cursor-pointer shadow-sm"
              style={{
                backgroundColor: 'rgba(15, 23, 42, 0.88)',
                borderColor: 'rgba(214, 178, 103, 0.55)',
                color: '#FDE68A',
              }}
            >
              <ChevronRightIcon className="h-3.5 w-3.5 shrink-0" />
            </button>
          )}

          <button
            type="button"
            data-testid="btn-sound-toggle"
            aria-pressed={soundEnabled}
            onClick={handleToggleSound}
            className="font-mono-tech inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[9.5px] sm:text-[10px] font-semibold tracking-wide transition-colors cursor-pointer whitespace-nowrap shadow-sm"
            style={{
              backgroundColor: soundEnabled
                ? 'rgba(6, 95, 70, 0.92)'
                : 'rgba(15, 23, 42, 0.88)',
              borderColor: soundEnabled
                ? 'rgba(52, 211, 153, 0.7)'
                : 'rgba(255, 255, 255, 0.2)',
              color: '#F8FAFC',
            }}
          >
            {soundEnabled ? (
              <VolumeOnIcon className="h-3 w-3 shrink-0" />
            ) : (
              <VolumeOffIcon className="h-3 w-3 shrink-0" />
            )}
            <span>
              {locale === 'vi'
                ? soundEnabled
                  ? 'Âm Thanh: BẬT'
                  : 'Âm Thanh: TẮT'
                : soundEnabled
                ? 'Sound: ON'
                : 'Sound: OFF'}
            </span>
          </button>

          <span
            className="hidden xl:inline-flex font-mono-tech rounded-full border px-2.5 py-1 text-[10px] font-medium whitespace-nowrap"
            style={{
              backgroundColor: 'rgba(15, 23, 42, 0.86)',
              borderColor: 'rgba(255, 255, 255, 0.16)',
              color: '#F8FAFC',
            }}
          >
            {locale === 'vi' ? 'Tuần' : 'Week'} {roadmapWeek}/12 · {pulseCount}{' '}
            {locale === 'vi' ? 'xung' : 'pulses'}
          </span>

          <span
            data-testid="stage-fps-pill"
            className="hidden sm:inline-flex font-mono-tech rounded-full border px-2.5 py-1 text-[10px] font-semibold whitespace-nowrap"
            style={{
              backgroundColor: 'rgba(15, 23, 42, 0.86)',
              borderColor: 'rgba(255, 255, 255, 0.16)',
              color: '#E2E8F0',
            }}
          >
            {simPaused ? 'PAUSED' : fpsLabel}
          </span>
        </div>
      </div>

      {/* Hover-Only Precision Callout Pin */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {calloutPins.slice(0, 1).map((pin) => (
          <div
            key={pin.id}
            className="absolute rounded-xl border px-2.5 py-1.5 shadow-lg"
            style={{
              transform: `translate3d(${Math.round(pin.cardX)}px, ${Math.round(pin.cardY)}px, 0)`,
              width: `${pin.widthPx}px`,
              backgroundColor: 'rgba(15, 23, 42, 0.9)',
              borderColor: 'rgba(214, 178, 103, 0.65)',
              color: '#F8FAFC',
            }}
          >
            <div className="flex items-center justify-between gap-1.5">
              <span className="font-mono-tech text-[10px] font-bold tracking-wide truncate">
                {pin.title}
              </span>
              {pin.badge && (
                <span
                  className="font-mono-tech rounded px-1 py-0.5 text-[9px] font-semibold"
                  style={{ backgroundColor: 'rgba(214, 178, 103, 0.22)', color: '#FDE68A' }}
                >
                  {pin.badge}
                </span>
              )}
            </div>
            {pin.subtitle && (
              <div className="font-mono-tech text-[9.5px] opacity-80 truncate mt-0.5">
                {pin.subtitle}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Bottom HUD: Guided Tour Stop Readout / Stratum Readout + Compact Clinic Living Treatment Bar */}
      <div className="pointer-events-none absolute bottom-2.5 left-2.5 right-2.5 flex flex-wrap items-end justify-between gap-2">
        {tourActive ? (
          <div
            data-testid="guided-tour-banner"
            className="pointer-events-auto hidden md:flex flex-col gap-1 rounded-xl border px-2.5 py-1.5 shadow-lg max-w-[360px]"
            style={{
              backgroundColor: 'rgba(15, 23, 42, 0.9)',
              borderColor: 'rgba(214, 178, 103, 0.58)',
              color: '#F8FAFC',
            }}
          >
            <div className="flex items-center justify-between gap-2 font-mono-tech text-[9.5px]">
              <span className="font-bold truncate" style={{ color: '#FDE68A' }}>
                {activeTourStop.title[locale]}
              </span>
              <div className="flex items-center gap-1 shrink-0">
                {MEDSPA_GUIDED_TOUR_STOPS.map((stop) => {
                  const isCurrent = stop.index === tourStopIndex;
                  return (
                    <button
                      key={stop.id}
                      type="button"
                      data-testid={`btn-tour-stop-${stop.badge}`}
                      onClick={() => handleJumpTourStop(stop.index)}
                      aria-label={stop.title[locale]}
                      className="rounded px-1 py-0.5 text-[8.5px] font-bold cursor-pointer transition-colors"
                      style={{
                        backgroundColor: isCurrent
                          ? '#D99B38'
                          : 'rgba(148, 163, 184, 0.2)',
                        color: isCurrent ? '#0F172A' : '#CBD5E1',
                      }}
                    >
                      {stop.badge}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="text-[10px] leading-snug opacity-80 truncate">
              {activeTourStop.caption[locale]}
            </div>
          </div>
        ) : (
          <div
            className="hidden md:flex font-mono-tech items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[10px]"
            style={{
              backgroundColor: 'rgba(15, 23, 42, 0.86)',
              borderColor: 'rgba(255, 255, 255, 0.16)',
              color: '#F8FAFC',
            }}
          >
            <span className="opacity-70">{locale === 'vi' ? 'Tầng:' : 'Stratum:'}</span>
            <strong style={{ color: '#FDE68A' }}>{activeStratumSpec.label[locale]}</strong>
            <span className="opacity-65">
              ({activeStratumSpec.minDepthMm.toFixed(1)}–{activeStratumSpec.maxDepthMm.toFixed(1)}mm)
            </span>
          </div>
        )}

        {/* Clinic Living Treatment Bar (4 clickable choreography phases + Auto-Cycle toggle) */}
        <div
          data-testid="clinic-living-treatment-bar"
          className="pointer-events-auto max-w-full rounded-xl border px-2 py-1.5 shadow-lg"
          style={{
            backgroundColor:
              theme === 'dark' ? 'rgba(15, 23, 42, 0.9)' : 'rgba(250, 248, 244, 0.92)',
            borderColor:
              theme === 'dark' ? 'rgba(217, 165, 141, 0.4)' : 'rgba(154, 120, 66, 0.38)',
            color: theme === 'dark' ? '#F8FAFC' : '#1B1815',
          }}
        >
          <div className="hidden sm:flex items-center justify-between gap-3 px-1 pb-1 mb-1 border-b" style={{ borderColor: theme === 'dark' ? 'rgba(255,255,255,0.1)' : 'rgba(27,24,21,0.1)' }}>
            <div className="flex items-center gap-1.5 min-w-0 font-mono-tech text-[9.5px]">
              <span
                className="h-2 w-2 rounded-full shrink-0"
                style={{ backgroundColor: activePhaseSpec.accentHex }}
              />
              <span className="font-bold uppercase tracking-[0.08em] shrink-0" style={{ color: theme === 'dark' ? '#E4C894' : '#7D5E2E' }}>
                {locale === 'vi' ? 'BS. LINH LIVE' : 'DR. LINH LIVE'}
              </span>
              <span className="opacity-75 truncate">{activePhaseSpec.actorStatus[locale]}</span>
            </div>
            <span className="font-mono-tech text-[9px] font-semibold uppercase tracking-wider opacity-65 shrink-0">
              {activePhaseSpec.code}
            </span>
          </div>

          <div
            className="flex flex-wrap items-center gap-1"
            role="group"
            aria-label={locale === 'vi' ? 'Chu trình điều trị trực tiếp' : 'Clinic Living Treatment Phases'}
          >
            {MEDSPA_ACTIVITY_PHASES.map((phase) => {
              const isActive = phase.id === activePhaseId;
              return (
                <button
                  key={phase.id}
                  type="button"
                  data-testid={`btn-phase-${phase.id}`}
                  aria-pressed={isActive}
                  onClick={() => handleSelectPhase(phase.id)}
                  className="inline-flex items-center gap-1 rounded-full border px-2 py-1 font-mono-tech text-[9.5px] sm:text-[10px] font-semibold transition-colors cursor-pointer whitespace-nowrap"
                  style={{
                    backgroundColor: isActive
                      ? theme === 'dark'
                        ? 'rgba(217, 165, 141, 0.24)'
                        : '#1B1815'
                      : theme === 'dark'
                      ? 'rgba(30, 41, 59, 0.72)'
                      : 'rgba(255, 255, 255, 0.82)',
                    borderColor: isActive
                      ? phase.accentHex
                      : theme === 'dark'
                      ? 'rgba(148, 163, 184, 0.28)'
                      : 'rgba(27, 24, 21, 0.16)',
                    color: isActive
                      ? theme === 'dark'
                        ? '#F8FAFC'
                        : '#FAF8F4'
                      : theme === 'dark'
                      ? '#CBD5E1'
                      : '#3A342E',
                  }}
                >
                  <span
                    className="h-1.5 w-1.5 rounded-full shrink-0"
                    style={{ backgroundColor: phase.accentHex }}
                  />
                  <span>{phase.label[locale]}</span>
                </button>
              );
            })}

            <button
              type="button"
              data-testid="btn-phase-autocycle"
              aria-pressed={autoCycle}
              onClick={handleToggleAutoCycle}
              className="inline-flex items-center gap-1 rounded-full border px-2 py-1 font-mono-tech text-[9.5px] sm:text-[10px] font-semibold transition-colors cursor-pointer whitespace-nowrap"
              style={{
                backgroundColor: autoCycle
                  ? theme === 'dark'
                    ? 'rgba(14, 165, 233, 0.2)'
                    : 'rgba(154, 120, 66, 0.16)'
                  : 'transparent',
                borderColor: autoCycle
                  ? theme === 'dark'
                    ? 'rgba(56, 189, 248, 0.55)'
                    : 'rgba(125, 94, 46, 0.52)'
                  : theme === 'dark'
                  ? 'rgba(148, 163, 184, 0.28)'
                  : 'rgba(27, 24, 21, 0.18)',
                color: autoCycle
                  ? theme === 'dark'
                    ? '#7DD3FC'
                    : '#7D5E2E'
                  : theme === 'dark'
                  ? '#94A3B8'
                  : '#6C635A',
              }}
            >
              <RefreshClockIcon className="h-3 w-3 shrink-0" />
              <span>{locale === 'vi' ? 'Tự Động' : 'Auto'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default DermalLaser3DStage;
