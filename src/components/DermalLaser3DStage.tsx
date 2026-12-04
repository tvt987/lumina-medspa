import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  FACIAL_TREATMENT_ZONES,
  SKIN_STRATA,
  evaluateAlabasterBustPosition,
  generateCryogenMistParticles,
  generateFractionalPulseGrid,
  sampleAlabasterBustSurface,
  type CameraMode3D,
  type FacialZoneId,
  type LaserCalibrationResult,
} from '../engines/dermalLaser3dEngine';
import {
  STUDIO_EVENTS,
  clampFrameDelta,
  createFpsTelemetryTracker,
  createRafLifecycleController,
  resolveMotionScale,
  smoothExpAlpha,
} from '../engines/studioRuntime';
import type { Locale, Theme } from '../types/clinical';
import {
  AlertTriangleIcon,
  CameraOrbitIcon,
  CryoSnowflakeIcon,
  LayersIcon,
  Scan3DIcon,
  ShieldCheckIcon,
} from './Icons';

export interface DermalLaser3DStageProps {
  locale: Locale;
  theme: Theme;
  calibration: LaserCalibrationResult;
  cameraMode: CameraMode3D;
  pulseCount: number;
  pulseTriggerId: number;
  blockedFlashId: number;
  onSelectZone: (zoneId: FacialZoneId) => void;
  onChangeCameraMode: (mode: CameraMode3D) => void;
}

const BUST_OFFSET = new THREE.Vector3(-0.62, 0.08, 0.0);
const BUST_ROT_Y = 0.24;
const SLAB_OFFSET = new THREE.Vector3(1.36, -0.02, 0.16);
const SLAB_ROT_Y = -0.34;
const SLAB_W = 1.12;
const SLAB_H = 1.3;
const SLAB_D = 0.72;
const HANDPIECE_STANDOFF = 0.56;

const CAMERA_PRESETS: Record<
  CameraMode3D,
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  'clinical-orbit': {
    pos: [0.3, 0.22, 4.35],
    target: [0.24, -0.06, 0.02],
  },
  'dermal-xray': {
    pos: [2.22, 0.26, 1.98],
    target: [1.34, -0.02, 0.16],
  },
  'side-profile': {
    pos: [-3.15, 0.14, 1.38],
    target: [-0.56, 0.04, 0.04],
  },
};

/**
 * Piecewise-linear anatomical mapping from millimeter depth (0.00..2.60mm)
 * to 3D cutaway slab local Y (+0.65 top epidermis .. -0.65 deep reticular floor).
 */
function depthMmToSlabY(depthMm: number): number {
  const d = Math.max(0, Math.min(2.6, depthMm));
  if (d <= 0.18) {
    return 0.65 - (d / 0.18) * 0.15; // [+0.65 .. +0.50]
  }
  if (d <= 0.85) {
    return 0.5 - ((d - 0.18) / (0.85 - 0.18)) * 0.4; // [+0.50 .. +0.10]
  }
  return 0.1 - ((d - 0.85) / (2.6 - 0.85)) * 0.75; // [+0.10 .. -0.65]
}

function createRadialSpriteTexture(
  innerRgba: string,
  midRgba: string,
  outerRgba: string
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
    grad.addColorStop(0, innerRgba);
    grad.addColorStop(0.45, midRgba);
    grad.addColorStop(1, outerRgba);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createStudioEnvironment(
  renderer: THREE.WebGLRenderer,
  isDark: boolean
): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(isDark ? 0x1e1b18 : 0xf4eee6);

  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  const addSoftbox = (
    color: number,
    pos: [number, number, number],
    scale: [number, number, number]
  ) => {
    const mat = new THREE.MeshBasicMaterial({ color });
    const mesh = new THREE.Mesh(boxGeo, mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.scale.set(scale[0], scale[1], scale[2]);
    envScene.add(mesh);
  };

  if (isDark) {
    addSoftbox(0xfff1dc, [-6, 5, 6], [6, 5, 0.4]);
    addSoftbox(0xe6c79c, [7, 3, 4], [5, 5, 0.4]);
    addSoftbox(0xd7e3f0, [0, 8, -5], [9, 0.4, 6]);
    addSoftbox(0x3a322a, [0, -6, 0], [12, 0.4, 12]);
  } else {
    // Swiss Clinical Daylight Rose-Pearl / Alabaster softbox studio rig
    addSoftbox(0xffffff, [-6, 5.5, 6], [7, 6, 0.4]);
    addSoftbox(0xfdeee8, [7, 3.5, 5], [6, 6, 0.4]);
    addSoftbox(0xf8f0e3, [0, 8.5, -4], [10, 0.4, 7]);
    addSoftbox(0xfff9f3, [-7, 1.5, -5], [5, 5, 0.4]);
    addSoftbox(0xeae0d2, [0, -6, 0], [14, 0.4, 14]);
  }

  const envRT = pmrem.fromScene(envScene, 0.04);
  boxGeo.dispose();
  envScene.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.material instanceof THREE.Material) {
      obj.material.dispose();
    }
  });
  pmrem.dispose();
  return envRT.texture;
}

function buildSculptedAlabasterBustGeometry(): THREE.BufferGeometry {
  const segU = 96;
  const segV = 72;
  const ringStride = segU + 1;

  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= segV; iv += 1) {
    const v = 0.002 + (iv / segV) * 0.996;
    for (let iu = 0; iu <= segU; iu += 1) {
      const u = iu / segU;
      const theta = -Math.PI + u * Math.PI * 2;
      const sample = sampleAlabasterBustSurface(theta, v);
      positions.push(sample.position[0], sample.position[1], sample.position[2]);
      normals.push(sample.normal[0], sample.normal[1], sample.normal[2]);
      uvs.push(u, v);
    }
  }

  for (let iv = 0; iv < segV; iv += 1) {
    for (let iu = 0; iu < segU; iu += 1) {
      const a = iv * ringStride + iu;
      const b = a + 1;
      const c = (iv + 1) * ringStride + iu;
      const d = c + 1;
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  // Smooth flat-beveled base cap at bust plinth (v = 0.002)
  const baseCenterIdx = positions.length / 3;
  const baseSample0 = evaluateAlabasterBustPosition(0, 0.002);
  positions.push(0, baseSample0[1], -0.075);
  normals.push(0, -1, 0);
  uvs.push(0.5, 0);

  for (let iu = 0; iu < segU; iu += 1) {
    indices.push(baseCenterIdx, iu + 1, iu);
  }

  // Smooth crown cap (v = 0.998)
  const topCenterIdx = positions.length / 3;
  const topSample0 = evaluateAlabasterBustPosition(0, 0.998);
  positions.push(0, topSample0[1] + 0.004, 0);
  normals.push(0, 1, 0);
  uvs.push(0.5, 1);

  const topRowStart = segV * ringStride;
  for (let iu = 0; iu < segU; iu += 1) {
    indices.push(topCenterIdx, topRowStart + iu, topRowStart + iu + 1);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  return geometry;
}

function buildTopographicContourLine(
  samples: Array<{ theta: number; v: number }>,
  offset = 0.009
): THREE.BufferGeometry {
  const pts: THREE.Vector3[] = samples.map(({ theta, v }) => {
    const s = sampleAlabasterBustSurface(theta, v);
    return new THREE.Vector3(
      s.position[0] + s.normal[0] * offset,
      s.position[1] + s.normal[1] * offset,
      s.position[2] + s.normal[2] * offset
    );
  });
  return new THREE.BufferGeometry().setFromPoints(pts);
}

export function DermalLaser3DStage({
  locale,
  theme,
  calibration,
  cameraMode,
  pulseCount,
  pulseTriggerId,
  blockedFlashId,
  onSelectZone,
  onChangeCameraMode,
}: DermalLaser3DStageProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const stageRootRef = useRef<HTMLDivElement | null>(null);
  const [webglError, setWebglError] = useState(false);
  const [simPaused, setSimPaused] = useState(false);

  // Refs synced into the 60fps Three.js loop without restarting the WebGL context
  const calibrationRef = useRef(calibration);
  const cameraModeRef = useRef(cameraMode);
  const themeRef = useRef(theme);
  const onSelectZoneRef = useRef(onSelectZone);
  const onChangeCameraModeRef = useRef(onChangeCameraMode);
  const simPausedRef = useRef(false);
  const reducedMotionRef = useRef(false);
  const fpsTextRef = useRef<HTMLSpanElement | null>(null);
  const fpsDotRef = useRef<HTMLSpanElement | null>(null);
  const resetOrbitRef = useRef<(() => void) | null>(null);

  const pulseStateRef = useRef({
    lastPulseId: pulseTriggerId,
    pulseProgress: 1.0, // 0..1 active pulse wave; >=1 idle
    pulseWithCryogen: calibration.cryogenOn,
    lastBlockedId: blockedFlashId,
    blockedProgress: 1.0,
  });

  // DOM refs for 60fps zero-re-render projected labels
  const zoneLabelRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const slabHeaderRef = useRef<HTMLDivElement | null>(null);
  const strataLabelRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const beamDepthTagRef = useRef<HTMLDivElement | null>(null);

  const fractionalColumns = useMemo(
    () => generateFractionalPulseGrid(calibration),
    [calibration]
  );
  const fractionalColumnsRef = useRef(fractionalColumns);

  useEffect(() => {
    calibrationRef.current = calibration;
    fractionalColumnsRef.current = fractionalColumns;
  }, [calibration, fractionalColumns]);

  useEffect(() => {
    cameraModeRef.current = cameraMode;
  }, [cameraMode]);

  useEffect(() => {
    themeRef.current = theme;
  }, [theme]);

  useEffect(() => {
    onSelectZoneRef.current = onSelectZone;
  }, [onSelectZone]);

  useEffect(() => {
    onChangeCameraModeRef.current = onChangeCameraMode;
  }, [onChangeCameraMode]);

  useEffect(() => {
    simPausedRef.current = simPaused;
    if (fpsTextRef.current && simPaused) {
      fpsTextRef.current.textContent = locale === 'vi' ? 'TẠM DỪNG' : 'PAUSED';
    }
    if (fpsDotRef.current) {
      fpsDotRef.current.style.backgroundColor = simPaused ? 'var(--accent)' : 'var(--sage)';
    }
  }, [simPaused, locale]);

  useEffect(() => {
    if (pulseTriggerId > pulseStateRef.current.lastPulseId) {
      pulseStateRef.current.lastPulseId = pulseTriggerId;
      pulseStateRef.current.pulseProgress = 0;
      pulseStateRef.current.pulseWithCryogen = calibrationRef.current.cryogenOn;
    }
  }, [pulseTriggerId]);

  useEffect(() => {
    if (blockedFlashId > pulseStateRef.current.lastBlockedId) {
      pulseStateRef.current.lastBlockedId = blockedFlashId;
      pulseStateRef.current.blockedProgress = 0;
    }
  }, [blockedFlashId]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError(true);
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.touchAction = 'pan-y';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const initialDark = themeRef.current === 'dark';
    let envTexture = createStudioEnvironment(renderer, initialDark);
    scene.environment = envTexture;
    scene.background = null;

    const camera = new THREE.PerspectiveCamera(
      34,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      40
    );
    const startPreset = CAMERA_PRESETS[cameraModeRef.current];
    camera.position.set(...startPreset.pos);

    // Swiss Clinical Studio Lighting Rig (warm ivory key, blush-rose fill, pearl rim)
    const hemiLight = new THREE.HemisphereLight(0xfffbf6, 0xdfd3c3, initialDark ? 0.85 : 1.25);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff6ea, initialDark ? 1.75 : 2.05);
    keyLight.position.set(-2.6, 3.8, 4.2);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 14;
    keyLight.shadow.camera.left = -3.2;
    keyLight.shadow.camera.right = 3.2;
    keyLight.shadow.camera.top = 2.6;
    keyLight.shadow.camera.bottom = -2.6;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const roseFillLight = new THREE.DirectionalLight(0xf6dfd7, initialDark ? 0.72 : 1.0);
    roseFillLight.position.set(3.4, 1.4, 2.5);
    scene.add(roseFillLight);

    const rimLight = new THREE.DirectionalLight(0xffffff, initialDark ? 1.0 : 1.15);
    rimLight.position.set(-1.5, 2.4, -3.6);
    scene.add(rimLight);

    // Subtle studio contact shadow disc
    const shadowTex = createRadialSpriteTexture(
      'rgba(45, 34, 24, 0.22)',
      'rgba(45, 34, 24, 0.08)',
      'rgba(45, 34, 24, 0.0)'
    );
    const shadowDisc = new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, 3.4),
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
      })
    );
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.set(BUST_OFFSET.x, -1.525, BUST_OFFSET.z);
    scene.add(shadowDisc);

    // =========================================================================
    // 1. SCULPTED PEARLESCENT ALABASTER 3D FACIAL BUST + CHAMPAGNE PEDESTAL
    // =========================================================================
    const bustRoot = new THREE.Group();
    bustRoot.position.copy(BUST_OFFSET);
    bustRoot.rotation.y = BUST_ROT_Y;
    scene.add(bustRoot);

    const bustGeo = buildSculptedAlabasterBustGeometry();
    const alabasterMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#F7EFE6'),
      roughness: 0.25,
      metalness: 0.02,
      clearcoat: 0.44,
      clearcoatRoughness: 0.22,
      sheen: 0.58,
      sheenColor: new THREE.Color('#F3D6CC'),
      sheenRoughness: 0.46,
      iridescence: 0.12,
      iridescenceIOR: 1.32,
      envMapIntensity: 1.15,
    });
    const bustMesh = new THREE.Mesh(bustGeo, alabasterMat);
    bustMesh.castShadow = true;
    bustMesh.receiveShadow = true;
    bustRoot.add(bustMesh);

    // Hairline Swiss Champagne Topographic Contour Lines hugging the alabaster bust
    const contourMat = new THREE.LineBasicMaterial({
      color: 0xb7935c,
      transparent: true,
      opacity: 0.22,
    });
    const browSamples: Array<{ theta: number; v: number }> = [];
    const cheekSamples: Array<{ theta: number; v: number }> = [];
    const jawSamples: Array<{ theta: number; v: number }> = [];
    for (let i = -24; i <= 24; i += 1) {
      const th = (i / 24) * 1.12;
      browSamples.push({ theta: th, v: 0.72 + 0.015 * Math.cos(th * 2.1) });
      cheekSamples.push({ theta: th, v: 0.555 - 0.015 * Math.cos(th * 1.8) });
      jawSamples.push({ theta: th, v: 0.35 + 0.06 * Math.abs(th) });
    }
    const meridianSamples: Array<{ theta: number; v: number }> = [];
    for (let i = 0; i <= 36; i += 1) {
      meridianSamples.push({ theta: 0, v: 0.28 + (i / 36) * 0.68 });
    }
    bustRoot.add(new THREE.Line(buildTopographicContourLine(browSamples), contourMat));
    bustRoot.add(new THREE.Line(buildTopographicContourLine(cheekSamples), contourMat));
    bustRoot.add(new THREE.Line(buildTopographicContourLine(jawSamples), contourMat));
    bustRoot.add(new THREE.Line(buildTopographicContourLine(meridianSamples), contourMat));

    // Brushed Champagne Gold & Travertine Pedestal
    const champagneGoldMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#C8A770'),
      metalness: 0.84,
      roughness: 0.26,
      envMapIntensity: 1.35,
    });
    const travertineMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#EFE7DC'),
      roughness: 0.42,
      metalness: 0.04,
      clearcoat: 0.18,
    });

    const pedestalPts = [
      new THREE.Vector2(0.0, -1.6),
      new THREE.Vector2(0.92, -1.6),
      new THREE.Vector2(0.95, -1.54),
      new THREE.Vector2(0.84, -1.48),
      new THREE.Vector2(0.76, -1.42),
      new THREE.Vector2(0.68, -1.32),
      new THREE.Vector2(0.74, -1.24),
      new THREE.Vector2(0.76, -1.16),
      new THREE.Vector2(0.0, -1.16),
    ];
    const pedestalGeo = new THREE.LatheGeometry(pedestalPts, 64);
    const pedestalMesh = new THREE.Mesh(pedestalGeo, travertineMat);
    pedestalMesh.position.y = 0.02;
    pedestalMesh.receiveShadow = true;
    bustRoot.add(pedestalMesh);

    const goldRingUpper = new THREE.Mesh(
      new THREE.TorusGeometry(0.76, 0.018, 16, 64),
      champagneGoldMat
    );
    goldRingUpper.rotation.x = Math.PI / 2;
    goldRingUpper.position.y = -1.15;
    bustRoot.add(goldRingUpper);

    const goldRingLower = new THREE.Mesh(
      new THREE.TorusGeometry(0.93, 0.014, 16, 64),
      champagneGoldMat
    );
    goldRingLower.rotation.x = Math.PI / 2;
    goldRingLower.position.y = -1.52;
    bustRoot.add(goldRingLower);

    // 36 engraved radial graduation tick marks on the pedestal bevel
    const tickPositions: number[] = [];
    for (let i = 0; i < 36; i += 1) {
      const a = (i / 36) * Math.PI * 2;
      const rIn = 0.81;
      const rOut = i % 3 === 0 ? 0.9 : 0.86;
      tickPositions.push(
        Math.cos(a) * rIn,
        -1.465,
        Math.sin(a) * rIn,
        Math.cos(a) * rOut,
        -1.505,
        Math.sin(a) * rOut
      );
    }
    const tickGeo = new THREE.BufferGeometry();
    tickGeo.setAttribute('position', new THREE.Float32BufferAttribute(tickPositions, 3));
    bustRoot.add(
      new THREE.LineSegments(
        tickGeo,
        new THREE.LineBasicMaterial({ color: 0xa68248, transparent: true, opacity: 0.55 })
      )
    );

    // 5 Clickable 3D Facial Zone Beacons mounted flush on the alabaster surface
    interface ZoneVisualEntry {
      zoneId: FacialZoneId;
      group: THREE.Group;
      ringMat: THREE.MeshStandardMaterial;
      dotMat: THREE.MeshStandardMaterial;
      haloMesh: THREE.Mesh;
      haloMat: THREE.MeshBasicMaterial;
      hitMesh: THREE.Mesh;
      localPos: THREE.Vector3;
      localNormal: THREE.Vector3;
    }

    const zoneVisuals: ZoneVisualEntry[] = [];
    const hitMeshes: THREE.Object3D[] = [];
    const zAxis = new THREE.Vector3(0, 0, 1);

    for (const zone of FACIAL_TREATMENT_ZONES) {
      const localPos = new THREE.Vector3(...zone.targetPosition);
      const localNormal = new THREE.Vector3(...zone.surfaceNormal).normalize();

      const g = new THREE.Group();
      g.position.copy(localPos).addScaledVector(localNormal, 0.011);
      g.quaternion.setFromUnitVectors(zAxis, localNormal);

      const ringMat = new THREE.MeshStandardMaterial({
        color: 0xb89254,
        emissive: 0x9a7842,
        emissiveIntensity: 0.3,
        metalness: 0.72,
        roughness: 0.25,
      });
      const ringMesh = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.007, 12, 32), ringMat);
      g.add(ringMesh);

      const dotMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0xc5a268,
        emissiveIntensity: 0.65,
        roughness: 0.15,
      });
      const dotMesh = new THREE.Mesh(new THREE.SphereGeometry(0.019, 16, 16), dotMat);
      g.add(dotMesh);

      const haloMat = new THREE.MeshBasicMaterial({
        color: 0xbe123c,
        transparent: true,
        opacity: 0.0,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const haloMesh = new THREE.Mesh(new THREE.RingGeometry(0.068, 0.088, 32), haloMat);
      g.add(haloMesh);

      // Generous invisible raycast collider for direct 3D clicks on the bust
      const hitMesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.145, 12, 12),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hitMesh.userData.zoneId = zone.id;
      g.add(hitMesh);
      hitMeshes.push(hitMesh);

      bustRoot.add(g);
      zoneVisuals.push({
        zoneId: zone.id,
        group: g,
        ringMat,
        dotMat,
        haloMesh,
        haloMat,
        hitMesh,
        localPos,
        localNormal,
      });
    }

    // Active Surface Laser Impact Ripple & Thermal Glow Disc (placed at active target)
    const impactGroup = new THREE.Group();
    scene.add(impactGroup);

    const impactGlowTex = createRadialSpriteTexture(
      'rgba(255, 255, 255, 0.95)',
      'rgba(255, 255, 255, 0.35)',
      'rgba(255, 255, 255, 0.0)'
    );
    const impactGlowMat = new THREE.MeshBasicMaterial({
      map: impactGlowTex,
      color: 0xfb7185,
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const impactGlowDisc = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.26), impactGlowMat);
    impactGroup.add(impactGlowDisc);

    const impactWaveMat = new THREE.MeshBasicMaterial({
      color: 0xfb7185,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const impactWaveRing = new THREE.Mesh(new THREE.RingGeometry(0.06, 0.09, 36), impactWaveMat);
    impactGroup.add(impactWaveRing);

    const interlockShieldMat = new THREE.MeshBasicMaterial({
      color: 0xd9483b,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const interlockShieldRing = new THREE.Mesh(
      new THREE.RingGeometry(0.085, 0.135, 6),
      interlockShieldMat
    );
    impactGroup.add(interlockShieldRing);

    // =========================================================================
    // 2. ARTICULATED 3D SWISS SAPPHIRE LASER HANDPIECE + FIBER-OPTIC UMBILICAL
    // =========================================================================
    const handpieceGroup = new THREE.Group();
    scene.add(handpieceGroup);

    const ceramicMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#FAF7F2'),
      roughness: 0.2,
      metalness: 0.04,
      clearcoat: 0.65,
      clearcoatRoughness: 0.15,
    });
    const titaniumMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#B9C0C8'),
      metalness: 0.88,
      roughness: 0.22,
    });
    const sapphireTipMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#E3F1FF'),
      roughness: 0.05,
      metalness: 0.05,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      transparent: true,
      opacity: 0.74,
      envMapIntensity: 1.8,
    });
    const handpieceLedMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#E11D48'),
      emissive: new THREE.Color('#E11D48'),
      emissiveIntensity: 1.6,
      roughness: 0.18,
    });

    // Ergonomic sculpted handpiece body oriented along +Z (tip apex at z = 0 pointing toward -Z)
    const bodyProfile = [
      new THREE.Vector2(0.045, 0.11),
      new THREE.Vector2(0.068, 0.16),
      new THREE.Vector2(0.082, 0.28),
      new THREE.Vector2(0.094, 0.48),
      new THREE.Vector2(0.088, 0.72),
      new THREE.Vector2(0.068, 0.9),
      new THREE.Vector2(0.042, 0.96),
    ];
    const bodyGeo = new THREE.LatheGeometry(bodyProfile, 36);
    bodyGeo.rotateX(Math.PI / 2);
    const bodyMesh = new THREE.Mesh(bodyGeo, ceramicMat);
    bodyMesh.castShadow = true;
    handpieceGroup.add(bodyMesh);

    // Sapphire optical focusing tip (z = 0.0 .. +0.11)
    const sapphireGeo = new THREE.CylinderGeometry(0.044, 0.024, 0.115, 28);
    sapphireGeo.rotateX(Math.PI / 2);
    const sapphireMesh = new THREE.Mesh(sapphireGeo, sapphireTipMat);
    sapphireMesh.position.z = 0.055;
    handpieceGroup.add(sapphireMesh);

    // Brushed champagne gold collar rings on handpiece
    const collarA = new THREE.Mesh(
      new THREE.TorusGeometry(0.072, 0.011, 14, 36),
      champagneGoldMat
    );
    collarA.position.z = 0.19;
    handpieceGroup.add(collarA);

    const collarB = new THREE.Mesh(
      new THREE.TorusGeometry(0.092, 0.009, 14, 36),
      champagneGoldMat
    );
    collarB.position.z = 0.54;
    handpieceGroup.add(collarB);

    // Glowing Wavelength Calibration Ring
    const ledRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.086, 0.012, 16, 40),
      handpieceLedMat
    );
    ledRing.position.z = 0.34;
    handpieceGroup.add(ledRing);

    // Titanium aperture bezel & optical distance guide prongs
    const tipBezel = new THREE.Mesh(
      new THREE.TorusGeometry(0.036, 0.005, 10, 28),
      titaniumMat
    );
    tipBezel.position.z = 0.01;
    handpieceGroup.add(tipBezel);

    // Side-mounted Cryogen DCD Micro-Nozzle
    const cryoNozzle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.009, 0.012, 0.34, 14),
      titaniumMat
    );
    cryoNozzle.rotation.x = Math.PI / 2 - 0.16;
    cryoNozzle.position.set(0.052, -0.068, 0.16);
    handpieceGroup.add(cryoNozzle);

    const cryoEmitterTip = new THREE.Mesh(
      new THREE.SphereGeometry(0.013, 12, 12),
      new THREE.MeshStandardMaterial({
        color: 0xbae6fd,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.7,
        roughness: 0.2,
      })
    );
    cryoEmitterTip.position.set(0.052, -0.04, 0.01);
    handpieceGroup.add(cryoEmitterTip);

    // Laser Beam Group extending from z = 0 to -HANDPIECE_STANDOFF in local handpiece space
    const beamGroup = new THREE.Group();
    handpieceGroup.add(beamGroup);

    const guideBeamMat = new THREE.MeshBasicMaterial({
      color: 0xe11d48,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    });
    const guideBeamGeo = new THREE.CylinderGeometry(0.006, 0.022, HANDPIECE_STANDOFF, 16, 1, true);
    guideBeamGeo.rotateX(Math.PI / 2);
    const guideBeam = new THREE.Mesh(guideBeamGeo, guideBeamMat);
    guideBeam.position.z = -HANDPIECE_STANDOFF / 2;
    beamGroup.add(guideBeam);

    // Core high-intensity fractional laser pulse beams (9 micro-rays in a tight 3x3 optical bundle)
    const pulseRayMat = new THREE.MeshBasicMaterial({
      color: 0xfb7185,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const pulseCoreMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const pulseRayGeo = new THREE.CylinderGeometry(0.0032, 0.0046, HANDPIECE_STANDOFF, 8);
    pulseRayGeo.rotateX(Math.PI / 2);
    for (let r = -1; r <= 1; r += 1) {
      for (let c = -1; c <= 1; c += 1) {
        const ray = new THREE.Mesh(pulseRayGeo, r === 0 && c === 0 ? pulseCoreMat : pulseRayMat);
        ray.position.set(c * 0.014, r * 0.014, -HANDPIECE_STANDOFF / 2);
        beamGroup.add(ray);
      }
    }

    // Dynamic Cryogen Mist Particle System (72 deterministic icy-pearl sprites)
    const mistSeeds = generateCryogenMistParticles(72);
    const mistPositions = new Float32Array(mistSeeds.length * 3);
    const mistGeo = new THREE.BufferGeometry();
    mistGeo.setAttribute('position', new THREE.BufferAttribute(mistPositions, 3));
    const mistSpriteTex = createRadialSpriteTexture(
      'rgba(240, 250, 255, 0.95)',
      'rgba(186, 230, 253, 0.55)',
      'rgba(186, 230, 253, 0.0)'
    );
    const mistMat = new THREE.PointsMaterial({
      map: mistSpriteTex,
      size: 0.095,
      color: 0xe0f7ff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      sizeAttenuation: true,
    });
    const cryoMistPoints = new THREE.Points(mistGeo, mistMat);
    handpieceGroup.add(cryoMistPoints);

    // Articulated Fiber-Optic Umbilical Cable curving from rear of handpiece to upper surgical boom
    const umbilicalCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.4, 0.6, 0.2),
      new THREE.Vector3(0.8, 1.5, -0.2),
      new THREE.Vector3(1.15, 2.35, -0.75),
    ]);
    const umbilicalMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#EAE1D5'),
      roughness: 0.34,
      metalness: 0.12,
      clearcoat: 0.4,
    });
    let umbilicalMesh = new THREE.Mesh(
      new THREE.TubeGeometry(umbilicalCurve, 24, 0.024, 10, false),
      umbilicalMat
    );
    scene.add(umbilicalMesh);

    // =========================================================================
    // 3. 3D MULTI-LAYER TRANSLUCENT EPIDERMIS / DERMIS / COLLAGEN CUTAWAY SLAB
    // =========================================================================
    const slabGroup = new THREE.Group();
    slabGroup.position.copy(SLAB_OFFSET);
    slabGroup.rotation.y = SLAB_ROT_Y;
    scene.add(slabGroup);

    // Epidermis Layer (0.00 - 0.18 mm -> y in [+0.50 .. +0.65], height 0.15)
    const epidermisMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(calibrationRef.current.epidermalMelaninHex),
      roughness: 0.24,
      metalness: 0.02,
      clearcoat: 0.55,
      clearcoatRoughness: 0.18,
      transparent: true,
      opacity: 0.84,
    });
    const epidermisMesh = new THREE.Mesh(
      new THREE.BoxGeometry(SLAB_W, 0.15, SLAB_D),
      epidermisMat
    );
    epidermisMesh.position.y = 0.575;
    slabGroup.add(epidermisMesh);

    // Cryogen Frost Film atop Epidermis
    const cryoSurfaceMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#DFF6FF'),
      emissive: new THREE.Color('#7DD3FC'),
      emissiveIntensity: 0.22,
      roughness: 0.12,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    });
    const cryoSurfaceMesh = new THREE.Mesh(
      new THREE.BoxGeometry(SLAB_W + 0.008, 0.018, SLAB_D + 0.008),
      cryoSurfaceMat
    );
    cryoSurfaceMesh.position.y = 0.656;
    slabGroup.add(cryoSurfaceMesh);

    // Papillary Dermis Layer (0.18 - 0.85 mm -> y in [+0.10 .. +0.50], height 0.40)
    const papillaryMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#E8B2B5'),
      roughness: 0.18,
      metalness: 0.02,
      clearcoat: 0.72,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    });
    const papillaryMesh = new THREE.Mesh(
      new THREE.BoxGeometry(SLAB_W, 0.4, SLAB_D),
      papillaryMat
    );
    papillaryMesh.position.y = 0.3;
    slabGroup.add(papillaryMesh);

    // Basal melanin & papillary micro-pigment granules inside Papillary Dermis
    const melaninGranuleMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#8F5C3F'),
      roughness: 0.35,
      transparent: true,
      opacity: 0.45,
    });
    const granuleGeo = new THREE.SphereGeometry(0.018, 10, 10);
    for (let i = 0; i < 16; i += 1) {
      const gx = ((i % 4) - 1.5) * 0.24 + (i % 2 === 0 ? 0.03 : -0.03);
      const gz = (Math.floor(i / 4) - 1.5) * 0.14;
      const gy = 0.45 - ((i * 7) % 5) * 0.032;
      const m = new THREE.Mesh(granuleGeo, melaninGranuleMat);
      m.position.set(gx, gy, gz);
      slabGroup.add(m);
    }

    // Reticular Collagen Matrix Layer (0.85 - 2.60 mm -> y in [-0.65 .. +0.10], height 0.75)
    const reticularMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#E6D5BE'),
      roughness: 0.22,
      metalness: 0.02,
      clearcoat: 0.65,
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
    });
    const reticularMesh = new THREE.Mesh(
      new THREE.BoxGeometry(SLAB_W, 0.75, SLAB_D),
      reticularMat
    );
    reticularMesh.position.y = -0.275;
    slabGroup.add(reticularMesh);

    // Woven 3D Collagen Fiber Strands inside Reticular Matrix
    const collagenFiberMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#D4B483'),
      emissive: new THREE.Color('#B5894B'),
      emissiveIntensity: 0.28,
      roughness: 0.32,
      metalness: 0.25,
      transparent: true,
      opacity: 0.72,
    });
    for (let f = 0; f < 14; f += 1) {
      const fy = -0.56 + (f / 13) * 0.58;
      const fz = -0.25 + ((f * 5) % 7) * 0.082;
      const amp = 0.028 + (f % 3) * 0.012;
      const phase = f * 0.85;
      const strandPts: THREE.Vector3[] = [];
      for (let s = 0; s <= 12; s += 1) {
        const sx = -SLAB_W * 0.46 + (s / 12) * SLAB_W * 0.92;
        strandPts.push(
          new THREE.Vector3(
            sx,
            fy + Math.sin(s * 0.85 + phase) * amp,
            fz + Math.cos(s * 0.65 + phase) * 0.032
          )
        );
      }
      const strandCurve = new THREE.CatmullRomCurve3(strandPts);
      slabGroup.add(
        new THREE.Mesh(new THREE.TubeGeometry(strandCurve, 22, 0.0075, 6, false), collagenFiberMat)
      );
    }

    // Swiss Champagne-Gold Precision Caliper Frame around the 3D Cutaway Slab
    const slabEdges = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(SLAB_W + 0.008, SLAB_H + 0.008, SLAB_D + 0.008)),
      new THREE.LineBasicMaterial({ color: 0xb6935a, transparent: true, opacity: 0.68 })
    );
    slabGroup.add(slabEdges);

    // Stratum Boundary Hairline Dividers (0.18mm and 0.85mm)
    const addBoundaryOutline = (yPos: number) => {
      const pts = [
        new THREE.Vector3(-SLAB_W / 2, yPos, SLAB_D / 2 + 0.005),
        new THREE.Vector3(SLAB_W / 2, yPos, SLAB_D / 2 + 0.005),
        new THREE.Vector3(SLAB_W / 2, yPos, -SLAB_D / 2 - 0.005),
        new THREE.Vector3(-SLAB_W / 2, yPos, -SLAB_D / 2 - 0.005),
        new THREE.Vector3(-SLAB_W / 2, yPos, SLAB_D / 2 + 0.005),
      ];
      slabGroup.add(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(pts),
          new THREE.LineBasicMaterial({ color: 0x9a7842, transparent: true, opacity: 0.55 })
        )
      );
    };
    addBoundaryOutline(0.5); // 0.18mm boundary
    addBoundaryOutline(0.1); // 0.85mm boundary

    // Pedestal base under the 3D Skin Cutaway Slab
    const slabBase = new THREE.Mesh(
      new THREE.BoxGeometry(SLAB_W + 0.1, 0.055, SLAB_D + 0.1),
      champagneGoldMat
    );
    slabBase.position.y = -SLAB_H / 2 - 0.032;
    slabGroup.add(slabBase);

    // Live Penetration Depth Indicator Plane inside Slab
    const depthPlaneMat = new THREE.MeshBasicMaterial({
      color: 0xe11d48,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const depthPlaneMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(SLAB_W * 0.98, SLAB_D * 0.96),
      depthPlaneMat
    );
    depthPlaneMesh.rotation.x = -Math.PI / 2;
    slabGroup.add(depthPlaneMesh);

    const depthRimMat = new THREE.LineBasicMaterial({
      color: 0xe11d48,
      transparent: true,
      opacity: 0.9,
    });
    const depthRimGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-SLAB_W / 2 - 0.015, 0, SLAB_D / 2 + 0.015),
      new THREE.Vector3(SLAB_W / 2 + 0.015, 0, SLAB_D / 2 + 0.015),
      new THREE.Vector3(SLAB_W / 2 + 0.015, 0, -SLAB_D / 2 - 0.015),
      new THREE.Vector3(-SLAB_W / 2 - 0.015, 0, -SLAB_D / 2 - 0.015),
      new THREE.Vector3(-SLAB_W / 2 - 0.015, 0, SLAB_D / 2 + 0.015),
    ]);
    const depthRimLine = new THREE.Line(depthRimGeo, depthRimMat);
    slabGroup.add(depthRimLine);

    // 5x5 Fractional Thermal Micro-Columns inside the 3D Cutaway Slab (25 columns)
    interface SlabColumnEntry {
      shaft: THREE.Mesh;
      shaftMat: THREE.MeshBasicMaterial;
      tip: THREE.Mesh;
      tipMat: THREE.MeshBasicMaterial;
      u: number;
      v: number;
    }

    const slabColumns: SlabColumnEntry[] = [];
    const colShaftGeo = new THREE.CylinderGeometry(0.012, 0.008, 1.0, 10);
    const colTipGeo = new THREE.SphereGeometry(0.022, 12, 12);

    for (let row = 0; row < 5; row += 1) {
      for (let col = 0; col < 5; col += 1) {
        const u = (col - 2) / 2;
        const v = (row - 2) / 2;
        const x = u * (SLAB_W * 0.36);
        const z = v * (SLAB_D * 0.34);

        const shaftMat = new THREE.MeshBasicMaterial({
          color: 0xe11d48,
          transparent: true,
          opacity: 0.45,
          depthWrite: false,
        });
        const shaft = new THREE.Mesh(colShaftGeo, shaftMat);
        shaft.position.set(x, 0.35, z);
        slabGroup.add(shaft);

        const tipMat = new THREE.MeshBasicMaterial({
          color: 0xfb7185,
          transparent: true,
          opacity: 0.82,
          depthWrite: false,
        });
        const tip = new THREE.Mesh(colTipGeo, tipMat);
        tip.position.set(x, 0.1, z);
        slabGroup.add(tip);

        slabColumns.push({ shaft, shaftMat, tip, tipMat, u, v });
      }
    }

    // =========================================================================
    // 4. INTERACTION: RAYCAST CLICK ON 3D BUST ZONES + SMOOTH DRAG-TO-ORBIT
    // =========================================================================
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let isDragging = false;
    let dragDistance = 0;
    let prevPointerX = 0;
    let prevPointerY = 0;
    let userOrbitYaw = 0;
    let userOrbitPitch = 0;
    let lastCameraMode: CameraMode3D = cameraModeRef.current;

    const currentCamPos = new THREE.Vector3(...startPreset.pos);
    const currentCamTarget = new THREE.Vector3(...startPreset.target);
    const desiredCamPos = new THREE.Vector3();
    const desiredCamTarget = new THREE.Vector3();

    const smoothHandpiecePos = new THREE.Vector3(0.45, 0.25, 1.1);
    const smoothAimTarget = new THREE.Vector3(-0.3, 0.1, 0.6);
    const smoothAimNormal = new THREE.Vector3(0.4, 0.1, 0.9).normalize();

    const handlePointerDown = (ev: PointerEvent) => {
      isDragging = true;
      dragDistance = 0;
      prevPointerX = ev.clientX;
      prevPointerY = ev.clientY;
    };

    const handlePointerMove = (ev: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (isDragging) {
        const dx = ev.clientX - prevPointerX;
        const dy = ev.clientY - prevPointerY;
        dragDistance += Math.hypot(dx, dy);
        prevPointerX = ev.clientX;
        prevPointerY = ev.clientY;
        userOrbitYaw = Math.max(-0.92, Math.min(0.92, userOrbitYaw - dx * 0.0065));
        userOrbitPitch = Math.max(-0.34, Math.min(0.38, userOrbitPitch + dy * 0.0045));
      } else if (rect.width > 0 && rect.height > 0) {
        pointerNdc.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
        pointerNdc.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointerNdc, camera);
        const hits = raycaster.intersectObjects(hitMeshes, false);
        renderer.domElement.style.cursor = hits.length > 0 ? 'pointer' : 'grab';
      }
    };

    const handlePointerUp = (ev: PointerEvent) => {
      const wasClick = dragDistance < 6;
      isDragging = false;
      if (!wasClick) return;

      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      pointerNdc.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);

      const zoneHits = raycaster.intersectObjects(hitMeshes, false);
      if (zoneHits.length > 0) {
        const clickedZoneId = zoneHits[0].object.userData.zoneId as FacialZoneId | undefined;
        if (clickedZoneId) {
          onSelectZoneRef.current(clickedZoneId);
          return;
        }
      }

      // Clicking anywhere on the alabaster bust surface selects the nearest anatomical zone
      const bustHits = raycaster.intersectObject(bustMesh, false);
      if (bustHits.length > 0) {
        const hitWorld = bustHits[0].point;
        const hitLocal = bustRoot.worldToLocal(hitWorld.clone());
        let nearestId: FacialZoneId = FACIAL_TREATMENT_ZONES[2].id;
        let minDist = Infinity;
        for (const z of zoneVisuals) {
          const d = z.localPos.distanceTo(hitLocal);
          if (d < minDist) {
            minDist = d;
            nearestId = z.zoneId;
          }
        }
        onSelectZoneRef.current(nearestId);
      }
    };

    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);

    // ResizeObserver for crisp HiDPI sizing across desktop & 390px mobile
    const handleResize = () => {
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    handleResize();
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    // =========================================================================
    // 5. 60/120HZ DETERMINISTIC ANIMATION & ZERO-WASTE rAF LIFECYCLE LOOP
    // =========================================================================
    let rafId = 0;
    let lastTimeMs = performance.now();
    let simElapsedSec = 0;
    let activeThemeDark = initialDark;
    const lifecycle = createRafLifecycleController(!document.hidden, true);
    const fpsTracker = createFpsTelemetryTracker(500);

    const tmpWorldPos = new THREE.Vector3();
    const tmpWorldNormal = new THREE.Vector3();
    const tmpAimPos = new THREE.Vector3();
    const tmpProj = new THREE.Vector3();
    const tmpRearWorld = new THREE.Vector3();
    const tmpMid1 = new THREE.Vector3();
    const tmpMid2 = new THREE.Vector3();
    const tmpBaseOffset = new THREE.Vector3();
    const tmpSpherical = new THREE.Spherical();
    const tmpAimDir = new THREE.Vector3();
    const tmpAimBias = new THREE.Vector3(0.42, 0.14, 0.22);
    const tmpMidOffset1 = new THREE.Vector3(0.28, 0.22, 0.16);
    const tmpMidOffset2 = new THREE.Vector3(0.14, 0.32, -0.14);
    const boomAnchor = new THREE.Vector3(1.12, 2.35, -0.78);
    const beamColor = new THREE.Color();
    const glowColor = new THREE.Color();
    const melaninTargetColor = new THREE.Color();
    const normalMatrix = new THREE.Matrix3();
    let umbilicalFrameCounter = 0;

    // Respect OS prefers-reduced-motion dynamically
    const motionMql =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;
    reducedMotionRef.current = motionMql ? motionMql.matches : false;
    const handleReducedMotionChange = (ev: MediaQueryListEvent) => {
      reducedMotionRef.current = ev.matches;
    };
    motionMql?.addEventListener?.('change', handleReducedMotionChange);

    // Wire VIP Pro Studio camera reset & play/pause hotkeys
    resetOrbitRef.current = () => {
      userOrbitYaw = 0;
      userOrbitPitch = 0;
      onChangeCameraModeRef.current('clinical-orbit');
    };
    const handleStudioToggleSim = () => {
      setSimPaused((prev) => !prev);
    };
    const handleStudioResetCam = () => {
      resetOrbitRef.current?.();
    };
    window.addEventListener(STUDIO_EVENTS.toggleSim, handleStudioToggleSim);
    window.addEventListener(STUDIO_EVENTS.resetCamera, handleStudioResetCam);

    const animate = (nowMs: number) => {
      if (!lifecycle.shouldRun()) {
        rafId = 0;
        return;
      }
      rafId = window.requestAnimationFrame(animate);
      const rawFrameMs = nowMs - lastTimeMs;
      const dt = clampFrameDelta(nowMs, lastTimeMs, 0.05);
      lastTimeMs = nowMs;
      const motionScale = resolveMotionScale(reducedMotionRef.current, simPausedRef.current);
      simElapsedSec += dt * motionScale;
      const elapsedSec = simElapsedSec;

      // Throttled 500ms FPS / Frame-Time telemetry update via DOM ref (0 React re-renders)
      const fpsSnap = fpsTracker.recordFrame(rawFrameMs, nowMs);
      if (fpsSnap && fpsTextRef.current && !simPausedRef.current) {
        fpsTextRef.current.textContent = reducedMotionRef.current
          ? `${fpsSnap.label} · RM`
          : fpsSnap.label;
      }

      const cal = calibrationRef.current;
      const mode = cameraModeRef.current;
      const isDarkNow = themeRef.current === 'dark';

      // Sync environment lighting if user toggles theme
      if (isDarkNow !== activeThemeDark) {
        activeThemeDark = isDarkNow;
        envTexture.dispose();
        envTexture = createStudioEnvironment(renderer, isDarkNow);
        scene.environment = envTexture;
        hemiLight.intensity = isDarkNow ? 0.85 : 1.25;
        keyLight.intensity = isDarkNow ? 1.75 : 2.05;
        roseFillLight.intensity = isDarkNow ? 0.72 : 1.0;
      }

      // Reset user drag offset cleanly whenever user switches camera preset mode
      if (mode !== lastCameraMode) {
        lastCameraMode = mode;
        userOrbitYaw = 0;
        userOrbitPitch = 0;
      }

      // Advance fractional pulse & thermal guard block animations
      const pState = pulseStateRef.current;
      const pulseDt = simPausedRef.current ? 0 : dt;
      if (pState.pulseProgress < 1.0) {
        pState.pulseProgress = Math.min(1.0, pState.pulseProgress + pulseDt / 1.35);
      }
      if (pState.blockedProgress < 1.0) {
        pState.blockedProgress = Math.min(1.0, pState.blockedProgress + pulseDt / 1.15);
      }
      const isPulsing = pState.pulseProgress < 1.0;
      const pulseEnvelope = isPulsing ? Math.sin(pState.pulseProgress * Math.PI) : 0;
      const isBlockedFlashing = pState.blockedProgress < 1.0;
      const blockEnvelope = isBlockedFlashing
        ? Math.sin(pState.blockedProgress * Math.PI * 3) * (1 - pState.blockedProgress)
        : 0;

      // Subtle breathing turntable presence on bust (steady under reduced motion)
      const swayAmp = reducedMotionRef.current
        ? 0
        : mode === 'dermal-xray'
        ? 0.01
        : 0.045;
      bustRoot.rotation.y = BUST_ROT_Y + Math.sin(elapsedSec * 0.42) * swayAmp;

      // Update camera smoothly toward active preset + user orbit offset (frame-rate-independent)
      const preset = CAMERA_PRESETS[mode];
      desiredCamTarget.set(...preset.target);
      tmpBaseOffset.set(
        preset.pos[0] - preset.target[0],
        preset.pos[1] - preset.target[1],
        preset.pos[2] - preset.target[2]
      );
      if (userOrbitYaw !== 0 || userOrbitPitch !== 0) {
        tmpSpherical.setFromVector3(tmpBaseOffset);
        tmpSpherical.theta += userOrbitYaw;
        tmpSpherical.phi = Math.max(0.75, Math.min(2.05, tmpSpherical.phi + userOrbitPitch));
        tmpBaseOffset.setFromSpherical(tmpSpherical);
      }
      desiredCamPos.copy(desiredCamTarget).add(tmpBaseOffset);

      const camSmooth = smoothExpAlpha(6.2, dt);
      currentCamPos.lerp(desiredCamPos, camSmooth);
      currentCamTarget.lerp(desiredCamTarget, camSmooth);
      camera.position.copy(currentCamPos);
      camera.lookAt(currentCamTarget);

      // Wavelength optical colors
      beamColor.set(cal.interlockBlocked ? '#DC2626' : cal.wavelength.beamHex);
      glowColor.set(cal.interlockBlocked ? '#F59E0B' : cal.wavelength.glowHex);

      // Update 5 Facial Zone Beacons & locate active world target
      bustRoot.updateMatrixWorld(true);
      normalMatrix.getNormalMatrix(bustRoot.matrixWorld);

      for (const zv of zoneVisuals) {
        const isActive = zv.zoneId === cal.zone.id;
        if (isActive) {
          zv.ringMat.color.copy(beamColor);
          zv.ringMat.emissive.copy(glowColor);
          zv.ringMat.emissiveIntensity = 0.75 + pulseEnvelope * 1.4;
          zv.dotMat.emissive.copy(glowColor);
          zv.dotMat.emissiveIntensity = 0.9 + pulseEnvelope * 1.8;
          zv.haloMat.color.copy(glowColor);
          zv.haloMat.opacity = 0.48 + Math.sin(elapsedSec * 4.2) * 0.16 + pulseEnvelope * 0.35;
          const s = 1.0 + Math.sin(elapsedSec * 4.2) * 0.12 + pulseEnvelope * 0.35;
          zv.haloMesh.scale.set(s, s, 1);

          tmpWorldPos.copy(zv.localPos).applyMatrix4(bustRoot.matrixWorld);
          tmpWorldNormal.copy(zv.localNormal).applyMatrix3(normalMatrix).normalize();
        } else {
          zv.ringMat.color.setHex(0xb89254);
          zv.ringMat.emissive.setHex(0x8e6d3b);
          zv.ringMat.emissiveIntensity = 0.25;
          zv.dotMat.emissive.setHex(0xd4b681);
          zv.dotMat.emissiveIntensity = 0.4;
          zv.haloMat.opacity = 0.0;
        }
      }

      // Smoothly glide the articulated 3D Swiss Sapphire Laser Handpiece to target zone
      const hpSmooth = smoothExpAlpha(7.5, dt);
      smoothAimTarget.lerp(tmpWorldPos, hpSmooth);
      smoothAimNormal.lerp(tmpWorldNormal, hpSmooth).normalize();

      // Ergonomic clinical aim axis slightly angled right/upward so it never blocks face symmetry
      tmpAimDir.copy(smoothAimNormal).add(tmpAimBias).normalize();
      tmpAimPos.copy(smoothAimTarget).addScaledVector(tmpAimDir, HANDPIECE_STANDOFF);
      smoothHandpiecePos.lerp(tmpAimPos, hpSmooth);

      handpieceGroup.position.copy(smoothHandpiecePos);
      handpieceGroup.lookAt(smoothAimTarget);
      // Since lookAt points +Z toward target, rotate Y by PI so tip (-Z) points cleanly at target
      handpieceGroup.rotateY(Math.PI);

      // Update Handpiece LED Ring & Aiming / Fractional Pulse Beams
      handpieceLedMat.color.copy(beamColor);
      handpieceLedMat.emissive.copy(glowColor);
      handpieceLedMat.emissiveIntensity =
        1.15 + pulseEnvelope * 2.2 + Math.abs(blockEnvelope) * 2.5;

      guideBeamMat.color.copy(glowColor);
      guideBeamMat.opacity = cal.interlockBlocked
        ? 0.08 + Math.abs(blockEnvelope) * 0.28
        : 0.2 + Math.sin(elapsedSec * 3.5) * 0.04;

      pulseRayMat.color.copy(glowColor);
      pulseRayMat.opacity = isPulsing ? pulseEnvelope * 0.92 : 0;
      pulseCoreMat.opacity = isPulsing ? pulseEnvelope * 0.98 : 0;

      // Update Impact Glow & Concentric Pulse Wave on Bust Surface
      impactGroup.position.copy(smoothAimTarget).addScaledVector(smoothAimNormal, 0.015);
      impactGroup.quaternion.setFromUnitVectors(zAxis, smoothAimNormal);
      impactGlowMat.color.copy(glowColor);
      impactGlowMat.opacity = cal.interlockBlocked
        ? 0.12 + Math.abs(blockEnvelope) * 0.45
        : 0.22 + pulseEnvelope * 0.72;
      const gScale = 0.85 + pulseEnvelope * 0.95;
      impactGlowDisc.scale.set(gScale, gScale, 1);

      impactWaveMat.color.copy(glowColor);
      impactWaveMat.opacity = isPulsing ? (1 - pState.pulseProgress) * 0.85 : 0;
      const wScale = 0.8 + pState.pulseProgress * 2.6;
      impactWaveRing.scale.set(wScale, wScale, 1);

      interlockShieldMat.opacity = isBlockedFlashing
        ? Math.max(0, Math.abs(blockEnvelope) * 0.92)
        : cal.interlockBlocked
        ? 0.34 + Math.sin(elapsedSec * 5.2) * 0.12
        : 0;
      const shScale = 1.0 + Math.abs(blockEnvelope) * 0.35;
      interlockShieldRing.scale.set(shScale, shScale, 1);

      // Update Cryogen Mist Burst Particle System
      const posAttr = mistGeo.getAttribute('position') as THREE.BufferAttribute;
      if (isPulsing && pState.pulseWithCryogen) {
        const pt = pState.pulseProgress;
        mistMat.opacity = Math.sin(Math.min(1, pt * 1.15) * Math.PI) * 0.88;
        for (let i = 0; i < mistSeeds.length; i += 1) {
          const s = mistSeeds[i];
          const localT = Math.max(0, Math.min(1, pt * 1.35 * s.speed - s.phaseOffset * 0.25));
          const travel = localT * HANDPIECE_STANDOFF;
          const spread = localT * s.spreadRadius * 1.35;
          posAttr.setXYZ(
            i,
            0.048 * (1 - localT) + s.dirX * spread,
            -0.038 * (1 - localT) + s.dirY * spread,
            -travel
          );
        }
        posAttr.needsUpdate = true;
      } else if (cal.cryogenOn) {
        // Gentle idle chilled micro-vapor wisps around DCD nozzle
        mistMat.opacity = 0.22;
        for (let i = 0; i < mistSeeds.length; i += 1) {
          const s = mistSeeds[i];
          const cycle = (elapsedSec * 0.9 * s.speed + s.phaseOffset) % 1;
          const travel = cycle * 0.24;
          const spread = cycle * s.spreadRadius * 0.45;
          posAttr.setXYZ(
            i,
            0.05 + s.dirX * spread,
            -0.038 + s.dirY * spread,
            -travel
          );
        }
        posAttr.needsUpdate = true;
      } else {
        mistMat.opacity = 0;
      }

      // Periodically flex the fiber-optic umbilical tube smoothly every 2 frames
      umbilicalFrameCounter += 1;
      if (umbilicalFrameCounter % 2 === 0) {
        handpieceGroup.updateMatrixWorld(true);
        tmpRearWorld.set(0, 0, 0.95).applyMatrix4(handpieceGroup.matrixWorld);
        tmpMid1.lerpVectors(tmpRearWorld, boomAnchor, 0.34).add(tmpMidOffset1);
        tmpMid2.lerpVectors(tmpRearWorld, boomAnchor, 0.72).add(tmpMidOffset2);
        umbilicalCurve.points[0].copy(tmpRearWorld);
        umbilicalCurve.points[1].copy(tmpMid1);
        umbilicalCurve.points[2].copy(tmpMid2);
        umbilicalCurve.points[3].copy(boomAnchor);

        const nextGeo = new THREE.TubeGeometry(umbilicalCurve, 20, 0.022, 8, false);
        umbilicalMesh.geometry.dispose();
        umbilicalMesh.geometry = nextGeo;
      }

      // =======================================================================
      // Update 3D Translucent Multi-Layer Skin Strata Cutaway Slab
      // =======================================================================
      melaninTargetColor.set(cal.epidermalMelaninHex);
      epidermisMat.color.lerp(melaninTargetColor, smoothExpAlpha(8, dt));
      melaninGranuleMat.opacity = 0.2 + (cal.fitzpatrick / 6) * 0.65;
      cryoSurfaceMat.opacity = cal.cryogenOn
        ? 0.26 + (isPulsing && pState.pulseWithCryogen ? pulseEnvelope * 0.45 : 0)
        : 0.0;

      // Collagen fibers softly glow brighter as Collagen Remodeling Index climbs
      const remodelNorm = cal.collagenRemodelingIndex / 100;
      collagenFiberMat.emissiveIntensity = 0.18 + remodelNorm * 0.55 + pulseEnvelope * 0.65;

      // Slide Live Penetration Depth Plane smoothly
      const targetPlaneY = depthMmToSlabY(cal.penetrationDepthMm);
      depthPlaneMesh.position.y += (targetPlaneY - depthPlaneMesh.position.y) * (1 - Math.exp(-9 * dt));
      depthRimLine.position.y = depthPlaneMesh.position.y;
      depthPlaneMat.color.copy(glowColor);
      depthPlaneMat.opacity =
        (mode === 'dermal-xray' ? 0.34 : 0.22) + pulseEnvelope * 0.24;
      depthRimMat.color.copy(beamColor);

      // Update all 25 Fractional Laser Micro-Columns inside the 3D Cutaway Slab
      const cols = fractionalColumnsRef.current;
      const xrayBoost = mode === 'dermal-xray' ? 1.0 : 0.62;
      for (let i = 0; i < slabColumns.length && i < cols.length; i += 1) {
        const entry = slabColumns[i];
        const data = cols[i];
        const colTipY = depthMmToSlabY(data.depthMm);
        const colHeight = Math.max(0.08, 0.65 - colTipY);

        entry.shaft.scale.set(
          1 + pulseEnvelope * 0.45,
          colHeight,
          1 + pulseEnvelope * 0.45
        );
        entry.shaft.position.y = 0.65 - colHeight / 2;
        entry.tip.position.y = colTipY;

        // Deterministic center-outward firing wave during active pulse
        const waveLocal = isPulsing
          ? Math.max(
              0,
              Math.sin(
                Math.max(0, Math.min(1, pState.pulseProgress * 1.25 - data.phaseDelayMs / 650)) *
                  Math.PI
              )
            )
          : 0;

        entry.shaftMat.color.copy(beamColor);
        entry.shaftMat.opacity = Math.min(
          0.95,
          (0.28 + data.intensity01 * 0.26) * xrayBoost + waveLocal * 0.55
        );

        entry.tipMat.color.copy(glowColor);
        entry.tipMat.opacity = Math.min(
          1.0,
          (0.55 + data.intensity01 * 0.32) * xrayBoost + waveLocal * 0.45
        );
        const tipScale = (mode === 'dermal-xray' ? 1.15 : 0.92) + waveLocal * 0.85;
        entry.tip.scale.set(tipScale, tipScale, tipScale);
      }

      renderer.render(scene, camera);

      // =======================================================================
      // Project 3D Callouts to Crisp Swiss Hairline DOM Pins (Zero React Re-render)
      // =======================================================================
      const width = container.clientWidth;
      const height = container.clientHeight;
      const showBustPins = mode !== 'dermal-xray';

      for (const zv of zoneVisuals) {
        const el = zoneLabelRefs.current[zv.zoneId];
        if (!el) continue;
        if (!showBustPins) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          continue;
        }
        tmpProj.copy(zv.localPos).applyMatrix4(bustRoot.matrixWorld);
        // Slightly offset along normal so pin clears skin surface
        tmpWorldNormal.copy(zv.localNormal).applyMatrix3(normalMatrix).normalize();
        tmpProj.addScaledVector(tmpWorldNormal, 0.045);
        tmpProj.project(camera);

        const visible = tmpProj.z < 1 && tmpProj.x > -0.96 && tmpProj.x < 0.96 && tmpProj.y > -0.92 && tmpProj.y < 0.92;
        if (!visible) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
        } else {
          const sx = (tmpProj.x * 0.5 + 0.5) * width;
          const sy = (-tmpProj.y * 0.5 + 0.5) * height;
          el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -50%)`;
          el.style.opacity = '1';
          el.style.pointerEvents = 'auto';
        }
      }

      // Slab header callout in Clinical Orbit mode
      if (slabHeaderRef.current) {
        if (mode === 'clinical-orbit') {
          tmpProj.set(0, 0.86, 0).applyMatrix4(slabGroup.matrixWorld).project(camera);
          const sx = (tmpProj.x * 0.5 + 0.5) * width;
          const sy = (-tmpProj.y * 0.5 + 0.5) * height;
          slabHeaderRef.current.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -50%)`;
          slabHeaderRef.current.style.opacity = '1';
        } else {
          slabHeaderRef.current.style.opacity = '0';
        }
      }

      // Strata callouts in Dermal Depth X-Ray mode
      const strataAnchors: Record<string, number> = {
        epidermis: 0.575,
        'papillary-dermis': 0.3,
        'reticular-collagen': -0.275,
      };
      for (const spec of SKIN_STRATA) {
        const el = strataLabelRefs.current[spec.id];
        if (!el) continue;
        if (mode === 'dermal-xray') {
          tmpProj
            .set(-SLAB_W * 0.56, strataAnchors[spec.id], SLAB_D * 0.45)
            .applyMatrix4(slabGroup.matrixWorld)
            .project(camera);
          const sx = Math.max(88, Math.min(width - 96, (tmpProj.x * 0.5 + 0.5) * width));
          const sy = Math.max(66, Math.min(height - 32, (-tmpProj.y * 0.5 + 0.5) * height));
          el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -50%)`;
          el.style.opacity = '1';
        } else {
          el.style.opacity = '0';
        }
      }

      // Live Beam Depth Ruler Callout in Dermal Depth X-Ray mode
      if (beamDepthTagRef.current) {
        if (mode === 'dermal-xray') {
          tmpProj
            .set(SLAB_W * 0.56, depthPlaneMesh.position.y, SLAB_D * 0.48)
            .applyMatrix4(slabGroup.matrixWorld)
            .project(camera);
          const sx = Math.max(90, Math.min(width - 92, (tmpProj.x * 0.5 + 0.5) * width));
          const sy = Math.max(66, Math.min(height - 32, (-tmpProj.y * 0.5 + 0.5) * height));
          beamDepthTagRef.current.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -50%)`;
          beamDepthTagRef.current.style.opacity = '1';
        } else {
          beamDepthTagRef.current.style.opacity = '0';
        }
      }
    };

    const startLoop = () => {
      if (!lifecycle.shouldRun() || rafId !== 0) return;
      lastTimeMs = performance.now();
      fpsTracker.reset(lastTimeMs);
      rafId = window.requestAnimationFrame(animate);
    };

    const stopLoop = () => {
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      if (fpsTextRef.current && !lifecycle.shouldRun()) {
        fpsTextRef.current.textContent = 'IDLE · 0% GPU';
      }
    };

    const syncLoopState = () => {
      if (lifecycle.shouldRun()) {
        startLoop();
      } else {
        stopLoop();
      }
    };

    const handleVisibilityChange = () => {
      lifecycle.setTabVisible(!document.hidden);
      syncLoopState();
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    let intersectionObserver: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== 'undefined') {
      intersectionObserver = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          if (!entry) return;
          lifecycle.setInViewport(entry.isIntersecting);
          syncLoopState();
        },
        { threshold: 0.05 }
      );
      intersectionObserver.observe(stageRootRef.current ?? container);
    }

    syncLoopState();

    return () => {
      lifecycle.markDisposed();
      stopLoop();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      intersectionObserver?.disconnect();
      motionMql?.removeEventListener?.('change', handleReducedMotionChange);
      window.removeEventListener(STUDIO_EVENTS.toggleSim, handleStudioToggleSim);
      window.removeEventListener(STUDIO_EVENTS.resetCamera, handleStudioResetCam);
      resetOrbitRef.current = null;
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);

      envTexture.dispose();
      shadowTex.dispose();
      impactGlowTex.dispose();
      mistSpriteTex.dispose();

      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Line || obj instanceof THREE.Points) {
          obj.geometry?.dispose();
          const mat = obj.material;
          if (Array.isArray(mat)) {
            mat.forEach((m) => m.dispose());
          } else {
            mat?.dispose();
          }
        }
      });

      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const riskBadgeStyle = calibration.interlockBlocked
    ? {
        bg: 'rgba(155, 58, 46, 0.14)',
        border: 'rgba(155, 58, 46, 0.42)',
        fg: 'var(--danger)',
      }
    : calibration.erythemaRisk === 'CAUTION'
    ? {
        bg: 'rgba(154, 120, 66, 0.16)',
        border: 'rgba(154, 120, 66, 0.42)',
        fg: 'var(--accent-strong)',
      }
    : {
        bg: 'rgba(46, 91, 76, 0.14)',
        border: 'rgba(46, 91, 76, 0.36)',
        fg: 'var(--sage)',
      };

  const cameraButtons: Array<{
    id: CameraMode3D;
    label: string;
    icon: 'orbit' | 'xray' | 'profile';
  }> = [
    {
      id: 'clinical-orbit',
      label: 'CLINICAL ORBIT',
      icon: 'orbit',
    },
    {
      id: 'dermal-xray',
      label: 'DERMAL DEPTH X-RAY',
      icon: 'xray',
    },
    {
      id: 'side-profile',
      label: 'SIDE PROFILE',
      icon: 'profile',
    },
  ];

  return (
    <div
      ref={stageRootRef}
      data-testid="dermal-laser-3d-stage"
      className="relative overflow-hidden rounded-2xl border select-none"
      style={{
        borderColor: 'var(--border-strong)',
        background:
          theme === 'dark'
            ? 'radial-gradient(circle at 42% 38%, #28231E 0%, #1B1815 62%, #141210 100%)'
            : 'radial-gradient(circle at 42% 36%, #FDFBF8 0%, #F4ECE2 56%, #E9DFD2 100%)',
      }}
    >
      {/* Subtle Swiss clinical crosshair hairline grid behind 3D canvas */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.28]"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(154,120,66,0.14) 1px, transparent 1px), linear-gradient(to bottom, rgba(154,120,66,0.14) 1px, transparent 1px)',
          backgroundSize: '48px 48px',
        }}
      />

      {/* Top Floating Swiss Glass Controls (Camera Mode + Live Safety Status) */}
      <div className="relative z-20 flex flex-wrap items-center justify-between gap-2 px-3 pt-3 sm:px-4 sm:pt-3.5 pointer-events-none">
        <div
          className="pointer-events-auto inline-flex flex-wrap items-center gap-1 rounded-full border p-1 backdrop-blur-md"
          style={{
            backgroundColor: theme === 'dark' ? 'rgba(24, 22, 20, 0.82)' : 'rgba(255, 253, 250, 0.84)',
            borderColor: 'var(--border-strong)',
          }}
          role="tablist"
          aria-label={locale === 'vi' ? 'Chế độ camera 3D' : '3D Camera Modes'}
        >
          {cameraButtons.map((btn) => {
            const active = cameraMode === btn.id;
            return (
              <button
                key={btn.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`camera-mode-${btn.id}`}
                onClick={() => onChangeCameraMode(btn.id)}
                className="inline-flex items-center gap-1.5 rounded-full px-2.5 sm:px-3 py-1 font-mono-tech text-[10px] font-semibold tracking-[0.11em] uppercase transition-all cursor-pointer"
                style={{
                  backgroundColor: active ? 'var(--ink)' : 'transparent',
                  color: active ? 'var(--bg)' : 'var(--ink-secondary)',
                }}
              >
                {btn.icon === 'orbit' && <CameraOrbitIcon className="h-3.5 w-3.5 shrink-0" />}
                {btn.icon === 'xray' && <LayersIcon className="h-3.5 w-3.5 shrink-0" />}
                {btn.icon === 'profile' && <Scan3DIcon className="h-3.5 w-3.5 shrink-0" />}
                <span>{btn.label}</span>
              </button>
            );
          })}
        </div>

        {/* Top-Right Status Pill + Wave 9 Live FPS / Frame-Time Telemetry Pill */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 sm:gap-2">
          <div
            data-testid="stage-fps-pill"
            className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 backdrop-blur-md font-mono-tech text-[10px] font-semibold tracking-[0.08em]"
            style={{
              backgroundColor: theme === 'dark' ? 'rgba(24, 22, 20, 0.84)' : 'rgba(255, 253, 250, 0.88)',
              borderColor: 'var(--border-strong)',
              color: 'var(--ink-secondary)',
            }}
            title={locale === 'vi' ? 'Nhấn Space để tạm dừng · R để đặt lại góc quay' : 'Space: Pause/Play · R: Reset Camera'}
          >
            <span
              ref={fpsDotRef}
              className="h-1.5 w-1.5 rounded-full shrink-0"
              style={{ backgroundColor: simPaused ? 'var(--accent)' : 'var(--sage)' }}
            />
            <span ref={fpsTextRef}>60 FPS · 16.7ms</span>
            <button
              type="button"
              data-testid="stage-toggle-sim"
              onClick={() => setSimPaused((p) => !p)}
              aria-label={simPaused ? 'Resume 3D simulation' : 'Pause 3D simulation'}
              className="ml-0.5 rounded px-1 py-0.2 border text-[9px] uppercase cursor-pointer transition-colors"
              style={{
                borderColor: 'var(--border)',
                color: 'var(--ink)',
              }}
            >
              {simPaused ? (locale === 'vi' ? 'Chạy' : 'Play') : (locale === 'vi' ? 'Dừng' : 'Pause')}
            </button>
            <button
              type="button"
              data-testid="stage-reset-camera"
              onClick={() => resetOrbitRef.current?.()}
              aria-label={locale === 'vi' ? 'Đặt lại camera 3D (R)' : 'Reset 3D camera (R)'}
              className="rounded px-1 py-0.2 border text-[9px] uppercase cursor-pointer transition-colors"
              style={{
                borderColor: 'var(--border)',
                color: 'var(--accent-strong)',
              }}
            >
              R
            </button>
          </div>

          <div
            data-testid="erythema-risk-badge"
            className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 backdrop-blur-md font-mono-tech text-[10px] font-semibold tracking-[0.12em] uppercase"
            style={{
              backgroundColor: riskBadgeStyle.bg,
              borderColor: riskBadgeStyle.border,
              color: riskBadgeStyle.fg,
            }}
          >
            {calibration.interlockBlocked ? (
              <AlertTriangleIcon className="h-3.5 w-3.5 shrink-0" />
            ) : (
              <ShieldCheckIcon className="h-3.5 w-3.5 shrink-0" />
            )}
            <span>{calibration.erythemaRisk}</span>
          </div>

          <div
            className="hidden sm:inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 backdrop-blur-md font-mono-tech text-[10px] font-medium tracking-[0.1em]"
            style={{
              backgroundColor: theme === 'dark' ? 'rgba(24, 22, 20, 0.78)' : 'rgba(255, 253, 250, 0.82)',
              borderColor: 'var(--border)',
              color: 'var(--ink-secondary)',
            }}
          >
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{ backgroundColor: calibration.wavelength.beamHex }}
            />
            <span>
              {calibration.wavelength.code} · {pulseCount}{' '}
              {locale === 'vi' ? 'XUNG' : 'PULSES'}
            </span>
          </div>
        </div>
      </div>

      {/* Primary 60fps Three.js PBR WebGL Canvas */}
      <div className="relative h-[340px] sm:h-[430px] lg:h-[480px] w-full">
        {webglError ? (
          <div className="flex h-full w-full flex-col items-center justify-center p-6 text-center">
            <Scan3DIcon className="h-10 w-10 mb-3" style={{ color: 'var(--accent-strong)' }} />
            <div className="font-serif-display text-2xl font-medium">
              {locale === 'vi'
                ? 'Khung Mô Phỏng Laser 3D Swiss Alabaster'
                : 'Swiss Alabaster 3D Dermal Calibration Stage'}
            </div>
            <p className="mt-2 max-w-md text-xs" style={{ color: 'var(--ink-secondary)' }}>
              {locale === 'vi'
                ? 'Trình duyệt hiện chưa bật WebGL. Bảng tính quang sinh học Fitzpatrick I–VI & bước sóng laser bên cạnh vẫn hoạt động chính xác 100%.'
                : 'WebGL context is disabled in this browser. All Fitzpatrick I–VI photobiology & fluence calibration metrics remain fully operational.'}
            </p>
          </div>
        ) : (
          <div ref={containerRef} className="h-full w-full" />
        )}

        {/* Projected 3D Clickable Facial Zone Pins (Z1..Z5) */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden z-10">
          {FACIAL_TREATMENT_ZONES.map((zone) => {
            const isActive = zone.id === calibration.zone.id;
            return (
              <button
                key={zone.id}
                ref={(el) => {
                  zoneLabelRefs.current[zone.id] = el;
                }}
                type="button"
                data-testid={`bust-pin-${zone.code.toLowerCase()}`}
                onClick={() => onSelectZone(zone.id)}
                className="absolute top-0 left-0 inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono-tech text-[10px] font-semibold tracking-[0.08em] shadow-sm transition-colors cursor-pointer backdrop-blur-md"
                style={{
                  opacity: 0,
                  backgroundColor: isActive
                    ? calibration.interlockBlocked
                      ? 'rgba(155, 58, 46, 0.92)'
                      : calibration.wavelength.beamHex
                    : theme === 'dark'
                    ? 'rgba(28, 24, 21, 0.84)'
                    : 'rgba(255, 252, 247, 0.88)',
                  borderColor: isActive
                    ? 'rgba(255, 255, 255, 0.65)'
                    : 'var(--border-strong)',
                  color: isActive ? '#FAF8F4' : 'var(--ink)',
                }}
                title={zone.label[locale]}
              >
                <span>{zone.code}</span>
                {isActive && (
                  <span className="hidden sm:inline max-w-[92px] truncate font-normal opacity-95">
                    {zone.shortLabel[locale].replace(/^Z\d\s*/, '')}
                  </span>
                )}
              </button>
            );
          })}

          {/* Projected Label Above 3D Multi-Layer Skin Slab (Clinical Orbit) */}
          <div
            ref={slabHeaderRef}
            className="absolute top-0 left-0 rounded-full border px-2.5 py-0.5 backdrop-blur-md font-mono-tech text-[9.5px] uppercase tracking-[0.14em] whitespace-nowrap transition-opacity"
            style={{
              opacity: 0,
              backgroundColor: theme === 'dark' ? 'rgba(24, 22, 20, 0.84)' : 'rgba(255, 252, 247, 0.86)',
              borderColor: 'var(--border-strong)',
              color: 'var(--accent-strong)',
            }}
          >
            {locale === 'vi' ? 'MÔ PHỎNG 3 TẦNG DA · 2.6mm' : '3D SKIN STRATA · 0–2.6mm'}
          </div>

          {/* Projected Anatomical Strata Callouts (Dermal Depth X-Ray Mode) */}
          {SKIN_STRATA.map((stratum) => (
            <div
              key={stratum.id}
              ref={(el) => {
                strataLabelRefs.current[stratum.id] = el;
              }}
              className="absolute top-0 left-0 rounded-xl border px-2.5 py-1.5 backdrop-blur-md shadow-sm transition-opacity max-w-[190px]"
              style={{
                opacity: 0,
                backgroundColor:
                  theme === 'dark' ? 'rgba(22, 20, 18, 0.88)' : 'rgba(255, 253, 249, 0.9)',
                borderColor:
                  calibration.targetStratum === stratum.id
                    ? calibration.wavelength.beamHex
                    : 'var(--border-strong)',
              }}
            >
              <div className="flex items-center gap-1.5">
                <span
                  className="h-2 w-2 rounded-full shrink-0"
                  style={{
                    backgroundColor:
                      stratum.id === 'epidermis'
                        ? calibration.epidermalMelaninHex
                        : stratum.tintHex,
                    border: '1px solid rgba(27,24,21,0.2)',
                  }}
                />
                <span className="font-mono-tech text-[9.5px] font-semibold uppercase tracking-[0.1em] truncate">
                  {stratum.label[locale]}
                </span>
              </div>
              <div
                className="font-mono-tech text-[9px] mt-0.5"
                style={{ color: 'var(--ink-muted)' }}
              >
                {stratum.minDepthMm.toFixed(2)}–{stratum.maxDepthMm.toFixed(2)} mm
              </div>
            </div>
          ))}

          {/* Projected Live Beam Penetration Depth Ruler Callout (X-Ray Mode) */}
          <div
            ref={beamDepthTagRef}
            className="absolute top-0 left-0 rounded-xl border px-2.5 py-1.5 backdrop-blur-md shadow-md transition-opacity whitespace-nowrap"
            style={{
              opacity: 0,
              backgroundColor: calibration.interlockBlocked
                ? 'rgba(155, 58, 46, 0.94)'
                : calibration.wavelength.beamHex,
              borderColor: 'rgba(255, 255, 255, 0.55)',
              color: '#FAF8F4',
            }}
          >
            <div className="font-mono-tech text-[9px] uppercase tracking-[0.14em] opacity-85">
              {locale === 'vi' ? 'ĐỘ SÂU TIA LASER' : 'BEAM PENETRATION'}
            </div>
            <div className="font-mono-tech text-xs font-bold">
              {calibration.penetrationDepthMm.toFixed(2)} mm · {calibration.peakDermalTempC}°C
            </div>
          </div>
        </div>

        {/* Bottom-Left Subtle Interactive Hint & Cryogen Indicator inside Stage Corner */}
        <div className="pointer-events-none absolute bottom-2.5 left-3 right-3 z-20 flex flex-wrap items-center justify-between gap-2">
          <div
            className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 backdrop-blur-md font-mono-tech text-[9.5px] tracking-[0.1em] uppercase"
            style={{
              backgroundColor: theme === 'dark' ? 'rgba(24, 22, 20, 0.78)' : 'rgba(255, 253, 250, 0.82)',
              borderColor: 'var(--border)',
              color: 'var(--ink-muted)',
            }}
          >
            <span>
              {cameraMode === 'dermal-xray'
                ? locale === 'vi'
                  ? '5×5 CỘT VI NHIỆT PHÂN ĐOẠN · FITZPATRICK ' + calibration.fitzpatrickRoman
                  : '5×5 FRACTIONAL COLUMNS · FITZPATRICK ' + calibration.fitzpatrickRoman
                : locale === 'vi'
                ? 'CHẠM VÙNG Z1–Z5 HOẶC KÉO XOAY 3D'
                : 'CLICK Z1–Z5 ON BUST OR DRAG TO ORBIT'}
            </span>
          </div>

          <div
            className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 backdrop-blur-md font-mono-tech text-[9.5px] font-semibold tracking-[0.1em] uppercase"
            style={{
              backgroundColor: calibration.cryogenOn
                ? 'rgba(14, 116, 144, 0.14)'
                : theme === 'dark'
                ? 'rgba(24, 22, 20, 0.78)'
                : 'rgba(255, 253, 250, 0.82)',
              borderColor: calibration.cryogenOn
                ? 'rgba(14, 116, 144, 0.38)'
                : 'var(--border)',
              color: calibration.cryogenOn ? '#0E7490' : 'var(--ink-muted)',
            }}
          >
            <CryoSnowflakeIcon className="h-3 w-3 shrink-0" />
            <span>
              {calibration.cryogenOn
                ? 'CRYOGEN DCD -18°C ON'
                : locale === 'vi'
                ? 'CRYOGEN TẮT (0°C)'
                : 'CRYOGEN OFF (0°C)'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default DermalLaser3DStage;
