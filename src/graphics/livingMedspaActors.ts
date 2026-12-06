import * as THREE from 'three';
import {
  computePhaseTelemetrySnapshot,
  getActivityPhaseSpec,
  type MedspaActivityPhaseId,
} from '../engines/medspaActivityDirector';
import type { DisposableRegistry } from './proceduralPbrFoundry';
import { dampValue, type StageScratchPool } from './studioStageRuntime';

export interface LivingMedspaActorsOptions {
  readonly registry: DisposableRegistry;
  readonly champagneMat: THREE.MeshStandardMaterial;
  readonly titaniumMat: THREE.MeshStandardMaterial;
  readonly obsidianMat: THREE.MeshStandardMaterial;
  readonly dermalTopY: number;
  readonly dermalBlockW: number;
  readonly dermalBlockD: number;
  readonly floorY: number;
  readonly isSwiftShader?: boolean;
}

export interface LivingMedspaUpdateParams {
  readonly dt: number;
  readonly elapsedSec: number;
  readonly motionScale: number;
  readonly phaseId: MedspaActivityPhaseId;
  readonly phaseProgress01: number;
  readonly fitzpatrick: number;
  readonly roadmapWeek: number;
  readonly isDarkTheme: boolean;
  readonly pulseFlash: number;
  readonly scratch: StageScratchPool;
}

export interface LivingMedspaActorsHandle {
  readonly root: THREE.Group;
  readonly pearlMat: THREE.MeshStandardMaterial;
  readonly roseGoldMat: THREE.MeshStandardMaterial;
  update(params: LivingMedspaUpdateParams): void;
}

function createFractionalGridTexture(registry: DisposableRegistry): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 256, 256);

    // Subtle glowing radial wash inside optical target field
    const rad = ctx.createRadialGradient(128, 128, 12, 128, 128, 118);
    rad.addColorStop(0, 'rgba(255, 255, 255, 0.30)');
    rad.addColorStop(0.72, 'rgba(255, 255, 255, 0.10)');
    rad.addColorStop(1, 'rgba(255, 255, 255, 0.0)');
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, 256, 256);

    // Crisp fractional laser scanning lattice
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 2;
    const step = 32;
    for (let i = step; i < 256; i += step) {
      ctx.beginPath();
      ctx.moveTo(18, i);
      ctx.lineTo(238, i);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(i, 18);
      ctx.lineTo(i, 238);
      ctx.stroke();
    }

    // Precision fractional micro-beam nodes
    for (let y = step; y < 256; y += step) {
      for (let x = step; x < 256; x += step) {
        const dx = (x - 128) / 112;
        const dy = (y - 128) / 112;
        const dist = Math.hypot(dx, dy);
        if (dist <= 0.94) {
          ctx.fillStyle = `rgba(255, 255, 255, ${(1 - dist * 0.45).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(x, y, 4.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Outer calibrated optical ring + corner brackets
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.96)';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(128, 128, 108, 0, Math.PI * 2);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return registry.track(tex);
}

interface DiagnosticCanvasHandle {
  readonly texture: THREE.CanvasTexture;
  draw(
    phaseId: MedspaActivityPhaseId,
    fitzpatrick: number,
    roadmapWeek: number,
    phaseProgress01: number,
    isDarkTheme: boolean,
  ): void;
}

function createDiagnosticDisplayCanvas(registry: DisposableRegistry): DiagnosticCanvasHandle {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 320;
  const ctx = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  registry.track(texture);

  const draw = (
    phaseId: MedspaActivityPhaseId,
    fitzpatrick: number,
    roadmapWeek: number,
    phaseProgress01: number,
    isDarkTheme: boolean,
  ) => {
    if (!ctx) return;
    const spec = getActivityPhaseSpec(phaseId);
    const snap = computePhaseTelemetrySnapshot(phaseId, fitzpatrick, roadmapWeek, phaseProgress01);

    const grad = ctx.createLinearGradient(0, 0, 0, 320);
    if (isDarkTheme) {
      grad.addColorStop(0, '#0B1324');
      grad.addColorStop(1, '#111A2E');
    } else {
      grad.addColorStop(0, '#121B2D');
      grad.addColorStop(1, '#1B263B');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 320);

    // Rose-gold glass telemetry perimeter frame
    ctx.strokeStyle = 'rgba(231, 183, 159, 0.65)';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(6, 6, 244, 308);

    // Header band
    ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.fillRect(12, 12, 232, 32);

    ctx.fillStyle = spec.accentHex;
    ctx.beginPath();
    ctx.arc(23, 28, 4.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#F8FAFC';
    ctx.font = '700 11px system-ui, sans-serif';
    ctx.fillText('LUMINA AI DERMAL', 33, 26);
    ctx.fillStyle = 'rgba(226, 232, 240, 0.74)';
    ctx.font = '600 7.5px monospace';
    ctx.fillText('DR. LINH · ZURICH OCT', 33, 38);

    // Active phase code badge
    ctx.fillStyle = spec.accentHex;
    ctx.fillRect(184, 18, 54, 18);
    ctx.fillStyle = '#090D16';
    ctx.font = '800 8.5px monospace';
    ctx.fillText(snap.phaseCode, 191, 30);

    // Central hydration radial radar
    const cx = 128;
    const cy = 112;
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
    ctx.lineWidth = 1.2;
    for (const r of [46, 33, 20]) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    const startAng = -Math.PI * 0.5 + phaseProgress01 * Math.PI * 2;
    ctx.strokeStyle = spec.beamAccentHex;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, 40, startAng, startAng + Math.PI * 1.25);
    ctx.stroke();

    ctx.fillStyle = `${spec.accentHex}33`;
    ctx.beginPath();
    ctx.arc(cx, cy, 26, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#F8FAFC';
    ctx.textAlign = 'center';
    ctx.font = '800 17px monospace';
    ctx.fillText(`${snap.hydrationPct}%`, cx, cy + 4);
    ctx.fillStyle = '#CBD5E1';
    ctx.font = '600 7.5px monospace';
    ctx.fillText('HYDRATION', cx, cy + 16);
    ctx.textAlign = 'left';

    const drawMetricBar = (
      x: number,
      y: number,
      w: number,
      label: string,
      valueText: string,
      fillRatio: number,
      barColor: string,
    ) => {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
      ctx.fillRect(x, y, w, 32);
      ctx.fillStyle = '#94A3B8';
      ctx.font = '600 7.2px monospace';
      ctx.fillText(label, x + 7, y + 12);

      ctx.fillStyle = '#F8FAFC';
      ctx.textAlign = 'right';
      ctx.font = '700 11px monospace';
      ctx.fillText(valueText, x + w - 7, y + 13);
      ctx.textAlign = 'left';

      ctx.fillStyle = 'rgba(148, 163, 184, 0.22)';
      ctx.fillRect(x + 7, y + 21, w - 14, 5);
      ctx.fillStyle = barColor;
      ctx.fillRect(x + 7, y + 21, Math.max(8, (w - 14) * Math.min(1, fillRatio)), 5);
    };

    drawMetricBar(
      14,
      172,
      228,
      'MELANIN INDEX · FITZ',
      `MI ${snap.melaninIndex}`,
      snap.melaninIndex / 90,
      '#EAB308',
    );
    drawMetricBar(
      14,
      210,
      110,
      'TEMP',
      `${snap.surfaceTempC.toFixed(1)}C`,
      Math.max(0.15, (snap.surfaceTempC - 12) / 36),
      phaseId === 'cryo-sooth' ? '#38BDF8' : '#F59E0B',
    );
    drawMetricBar(
      132,
      210,
      110,
      'COLLAGEN',
      `+${snap.collagenRenewalPct}%`,
      snap.collagenRenewalPct / 100,
      '#E4BC6E',
    );

    // Bottom live optical waveform panel
    ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.fillRect(14, 249, 228, 53);
    ctx.strokeStyle = spec.beamAccentHex;
    ctx.lineWidth = 2;
    ctx.beginPath();
    const freq = spec.telemetryBase.scanFrequencyHz;
    for (let px = 0; px <= 212; px += 6) {
      const t = px / 212;
      const wave =
        Math.sin(t * Math.PI * 4 * freq + phaseProgress01 * Math.PI * 4) * 10 +
        Math.cos(t * Math.PI * 9 - phaseProgress01 * Math.PI * 2) * 4;
      const sx = 22 + px;
      const sy = 278 + wave;
      if (px === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.stroke();

    ctx.fillStyle = '#CBD5E1';
    ctx.font = '600 7.5px monospace';
    ctx.fillText(`PHASE ${spec.stepNumber}/4 · ${spec.label.en.toUpperCase()}`, 22, 261);

    texture.needsUpdate = true;
  };

  return { texture, draw };
}

/**
 * Builds the Wave 18 Living World cast inside the Zurich Aesthetic Dermatology Suite:
 * 1. Dr. Linh (sculpted expressive 3D Chief Aesthetic Dermatologist on Swiss ergonomic saddle stool)
 * 2. Illuminated Clinic Diagnostic Stand (floating translucent hydration & melanin-index telemetry)
 * 3. Glowing Dermal Scan Ring, Cyan/Gold Fractional Laser Grid, Cryo-Cooling Mist Rings & Champagne Glow Aura
 *
 * Strictly ZERO PointLights, ZERO clearcoat, ZERO rAF allocations, and 100% DisposableRegistry cleanup.
 */
export function createLivingMedspaActors(
  options: LivingMedspaActorsOptions,
): LivingMedspaActorsHandle {
  const {
    registry,
    champagneMat,
    titaniumMat,
    obsidianMat,
    dermalTopY,
    dermalBlockW,
    dermalBlockD,
    floorY,
    isSwiftShader = false,
  } = options;

  const root = new THREE.Group();
  root.name = 'living-medspa-world';

  // -------------------------------------------------------------------------
  // Shared Luxury Clinical & Character Materials (0 PointLights, 0 clearcoat)
  // -------------------------------------------------------------------------
  const pearlMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#F8F5EE'),
      roughness: 0.26,
      metalness: 0.14,
    }),
  );
  const roseGoldMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#E8B9A1'),
      emissive: new THREE.Color('#3D2014'),
      emissiveIntensity: 0.08,
      roughness: 0.24,
      metalness: 0.72,
    }),
  );
  const ivoryCoatMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#F7F3EB'),
      roughness: 0.54,
      metalness: 0.02,
    }),
  );
  const sageTunicMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#6F9485'),
      roughness: 0.62,
      metalness: 0.02,
    }),
  );
  const trousersMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#2B3644'),
      roughness: 0.6,
      metalness: 0.04,
    }),
  );
  const loaferMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#ECE5D9'),
      roughness: 0.42,
      metalness: 0.06,
    }),
  );
  const skinMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#F5CEB4'),
      emissive: new THREE.Color('#422112'),
      emissiveIntensity: 0.14,
      roughness: 0.48,
      metalness: 0.02,
    }),
  );
  const blushMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#E88F80'),
      roughness: 0.6,
      metalness: 0.0,
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
    }),
  );
  const hairMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#261914'),
      emissive: new THREE.Color('#140B08'),
      emissiveIntensity: 0.08,
      roughness: 0.34,
      metalness: 0.12,
    }),
  );
  const scleraMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#FFFFFF'),
      emissive: new THREE.Color('#FFFFFF'),
      emissiveIntensity: 0.24,
      roughness: 0.14,
      metalness: 0.0,
    }),
  );
  const irisMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#2C1A12'),
      roughness: 0.18,
      metalness: 0.04,
    }),
  );
  const pupilMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color('#090707'),
    }),
  );
  const catchlightMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color('#FFFFFF'),
    }),
  );
  const lipMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#CC6A6F'),
      emissive: new THREE.Color('#5E1D23'),
      emissiveIntensity: 0.14,
      roughness: 0.34,
      metalness: 0.02,
    }),
  );
  const smileTeethMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color('#FFF8F2'),
    }),
  );
  const eyewearLensMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#7DD3FC'),
      emissive: new THREE.Color('#38BDF8'),
      emissiveIntensity: 0.14,
      roughness: 0.12,
      metalness: 0.14,
      transparent: true,
      opacity: 0.18,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const stylusTipMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#22D3EE'),
      emissive: new THREE.Color('#22D3EE'),
      emissiveIntensity: 1.6,
      roughness: 0.2,
      metalness: 0.1,
    }),
  );

  // -------------------------------------------------------------------------
  // 1. 3D Chief Aesthetic Dermatologist ("Dr. Linh") + Swiss Ergonomic Stool
  // Positioned cleanly beside right side of sunlit alabaster pedestal (zero clipping!)
  // -------------------------------------------------------------------------
  const drLinhRoot = new THREE.Group();
  drLinhRoot.name = 'dr-linh-specialist';
  drLinhRoot.position.set(2.18, floorY, 0.3);
  drLinhRoot.rotation.y = -0.34;
  root.add(drLinhRoot);

  // 1A. Swiss Ergonomic Clinical Drafting Saddle Stool (grounded on floor y = 0)
  const stoolGroup = new THREE.Group();
  drLinhRoot.add(stoolGroup);

  const hubGeo = registry.track(new THREE.CylinderGeometry(0.08, 0.11, 0.14, 16));
  const stoolHub = new THREE.Mesh(hubGeo, roseGoldMat);
  stoolHub.position.y = 0.11;
  stoolHub.castShadow = true;
  stoolGroup.add(stoolHub);

  // Single instanced 5-star base spokes + casters (low draw calls!)
  const legSpokeGeo = registry.track(new THREE.BoxGeometry(0.036, 0.028, 0.34));
  const spokeInst = new THREE.InstancedMesh(legSpokeGeo, titaniumMat, 5);
  const casterGeo = registry.track(new THREE.CylinderGeometry(0.032, 0.032, 0.034, 10));
  casterGeo.rotateZ(Math.PI / 2);
  const casterInst = new THREE.InstancedMesh(casterGeo, obsidianMat, 5);
  const tmpPos = new THREE.Vector3();
  const tmpQuat = new THREE.Quaternion();
  const tmpScale = new THREE.Vector3(1, 1, 1);
  const tmpMat = new THREE.Matrix4();
  const yUp = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < 5; i += 1) {
    const ang = (i / 5) * Math.PI * 2;
    tmpPos.set(Math.sin(ang) * 0.16, 0.075, Math.cos(ang) * 0.16);
    tmpQuat.setFromAxisAngle(yUp, ang);
    tmpMat.compose(tmpPos, tmpQuat, tmpScale);
    spokeInst.setMatrixAt(i, tmpMat);

    tmpPos.set(Math.sin(ang) * 0.3, 0.032, Math.cos(ang) * 0.3);
    tmpMat.compose(tmpPos, tmpQuat, tmpScale);
    casterInst.setMatrixAt(i, tmpMat);
  }
  spokeInst.instanceMatrix.needsUpdate = true;
  casterInst.instanceMatrix.needsUpdate = true;
  stoolGroup.add(spokeInst, casterInst);

  const pistonGeo = registry.track(new THREE.CylinderGeometry(0.044, 0.056, 1.38, 16));
  const stoolPiston = new THREE.Mesh(pistonGeo, titaniumMat);
  stoolPiston.position.y = 0.82;
  stoolGroup.add(stoolPiston);

  const footRingGeo = registry.track(new THREE.TorusGeometry(0.24, 0.015, 8, 24));
  const stoolFootRing = new THREE.Mesh(footRingGeo, roseGoldMat);
  stoolFootRing.rotation.x = Math.PI / 2;
  stoolFootRing.position.y = 0.68;
  stoolGroup.add(stoolFootRing);

  const seatGeo = registry.track(new THREE.CylinderGeometry(0.24, 0.21, 0.11, 20));
  const stoolSeat = new THREE.Mesh(seatGeo, pearlMat);
  stoolSeat.position.set(0, 1.54, 0.02);
  stoolSeat.scale.set(1.12, 1.0, 0.96);
  stoolSeat.castShadow = true;
  stoolSeat.receiveShadow = true;
  stoolGroup.add(stoolSeat);

  const seatTrimGeo = registry.track(new THREE.TorusGeometry(0.235, 0.014, 8, 24));
  const seatTrim = new THREE.Mesh(seatTrimGeo, roseGoldMat);
  seatTrim.rotation.x = Math.PI / 2;
  seatTrim.scale.set(1.12, 0.96, 1.0);
  seatTrim.position.set(0, 1.5, 0.02);
  stoolGroup.add(seatTrim);

  const backrestStemGeo = registry.track(new THREE.CylinderGeometry(0.022, 0.024, 0.38, 10));
  const backrestStem = new THREE.Mesh(backrestStemGeo, roseGoldMat);
  backrestStem.position.set(0, 1.66, -0.22);
  backrestStem.rotation.x = -0.24;
  stoolGroup.add(backrestStem);

  const lumbarPadGeo = registry.track(new THREE.BoxGeometry(0.36, 0.17, 0.07));
  const lumbarPad = new THREE.Mesh(lumbarPadGeo, pearlMat);
  lumbarPad.position.set(0, 1.84, -0.26);
  stoolGroup.add(lumbarPad);

  // 1B. Dr. Linh Seated Lower Body (seamless continuous TubeGeometry tailored trousers + ivory loafers)
  const pelvisGeo = registry.track(new THREE.SphereGeometry(0.165, 16, 12));
  const pelvisMesh = new THREE.Mesh(pelvisGeo, trousersMat);
  pelvisMesh.position.set(0, 1.62, 0.01);
  pelvisMesh.scale.set(1.04, 0.62, 0.74);
  drLinhRoot.add(pelvisMesh);

  const shoeGeo = registry.track(new THREE.CapsuleGeometry(0.044, 0.11, 6, 10));
  for (const side of [-1, 1] as const) {
    const legCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.1, 1.62, 0.05),
      new THREE.Vector3(side * 0.108, 1.5, 0.2),
      new THREE.Vector3(side * 0.112, 1.36, 0.31),
      new THREE.Vector3(side * 0.112, 1.06, 0.27),
      new THREE.Vector3(side * 0.112, 0.77, 0.235),
    ]);
    const legGeo = registry.track(new THREE.TubeGeometry(legCurve, 18, 0.06, 10, false));
    const legMesh = new THREE.Mesh(legGeo, trousersMat);
    drLinhRoot.add(legMesh);

    const shoe = new THREE.Mesh(shoeGeo, loaferMat);
    shoe.rotation.x = Math.PI / 2;
    shoe.position.set(side * 0.112, 0.725, 0.245);
    shoe.scale.set(1.05, 1.0, 0.72);
    drLinhRoot.add(shoe);
  }

  // 1C. Articulated Torso Pivot (sculpted A-line tailored ivory medical coat over sage-champagne tunic)
  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, 1.72, 0.02);
  drLinhRoot.add(torsoPivot);

  // Sculpted Sage-Champagne Clinic Tunic (visible gracefully through tailored open V-neck!)
  const tunicProfile = [
    new THREE.Vector2(0.162, -0.04),
    new THREE.Vector2(0.136, 0.22),
    new THREE.Vector2(0.168, 0.48),
    new THREE.Vector2(0.162, 0.64),
    new THREE.Vector2(0.095, 0.7),
  ];
  const tunicGeo = registry.track(new THREE.LatheGeometry(tunicProfile, 22));
  const tunicMesh = new THREE.Mesh(tunicGeo, sageTunicMat);
  tunicMesh.scale.set(1.16, 1.0, 0.78);
  tunicMesh.castShadow = true;
  torsoPivot.add(tunicMesh);

  // Flowing Tailored Ivory Medical Coat shell (phiStart=0.22*PI..1.78*PI leaves front +Z open over sage tunic!)
  const coatProfile = [
    new THREE.Vector2(0.245, -0.3),
    new THREE.Vector2(0.195, -0.04),
    new THREE.Vector2(0.16, 0.24),
    new THREE.Vector2(0.19, 0.5),
    new THREE.Vector2(0.184, 0.68),
    new THREE.Vector2(0.114, 0.72),
  ];
  const coatGeo = registry.track(
    new THREE.LatheGeometry(coatProfile, 24, Math.PI * 0.16, Math.PI * 1.68),
  );
  const coatMesh = new THREE.Mesh(coatGeo, ivoryCoatMat);
  coatMesh.scale.set(1.18, 1.0, 0.88);
  coatMesh.castShadow = true;
  torsoPivot.add(coatMesh);

  // Soft contoured peaked coat lapels + rose-gold waist tab + Clinic ID badge
  const lapelGeo = registry.track(new THREE.BoxGeometry(0.058, 0.28, 0.026));
  for (const side of [-1, 1] as const) {
    const lapel = new THREE.Mesh(lapelGeo, ivoryCoatMat);
    lapel.position.set(side * 0.092, 0.54, 0.125);
    lapel.rotation.z = side * 0.24;
    lapel.rotation.y = side * -0.18;
    torsoPivot.add(lapel);
  }

  const beltClaspGeo = registry.track(new THREE.BoxGeometry(0.064, 0.036, 0.024));
  const beltClasp = new THREE.Mesh(beltClaspGeo, roseGoldMat);
  beltClasp.position.set(0.088, 0.16, 0.132);
  torsoPivot.add(beltClasp);

  const badgeGeo = registry.track(new THREE.BoxGeometry(0.068, 0.086, 0.012));
  const idBadge = new THREE.Mesh(badgeGeo, pearlMat);
  idBadge.position.set(0.124, 0.44, 0.14);
  idBadge.rotation.y = -0.22;
  torsoPivot.add(idBadge);

  const badgeTrimGeo = registry.track(new THREE.BoxGeometry(0.072, 0.02, 0.015));
  const badgeTrim = new THREE.Mesh(badgeTrimGeo, roseGoldMat);
  badgeTrim.position.set(0.124, 0.478, 0.142);
  badgeTrim.rotation.y = -0.22;
  torsoPivot.add(badgeTrim);

  // Sculpted tailored shoulder yoke + Pearl & Rose-Gold Clinical Stethoscope
  const shoulderYokeGeo = registry.track(new THREE.CapsuleGeometry(0.074, 0.35, 8, 12));
  const shoulderYoke = new THREE.Mesh(shoulderYokeGeo, ivoryCoatMat);
  shoulderYoke.rotation.z = Math.PI / 2;
  shoulderYoke.position.set(0, 0.67, -0.006);
  torsoPivot.add(shoulderYoke);

  const stethCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.1, 0.42, 0.138),
    new THREE.Vector3(-0.105, 0.67, 0.085),
    new THREE.Vector3(0.0, 0.72, -0.095),
    new THREE.Vector3(0.105, 0.67, 0.085),
    new THREE.Vector3(0.092, 0.48, 0.136),
  ]);
  const stethTubeGeo = registry.track(new THREE.TubeGeometry(stethCurve, 16, 0.01, 8, false));
  const stethTube = new THREE.Mesh(stethTubeGeo, obsidianMat);
  torsoPivot.add(stethTube);

  const stethBellGeo = registry.track(new THREE.CylinderGeometry(0.027, 0.027, 0.014, 14));
  const stethBell = new THREE.Mesh(stethBellGeo, roseGoldMat);
  stethBell.rotation.x = Math.PI / 2;
  stethBell.position.set(-0.1, 0.4, 0.148);
  torsoPivot.add(stethBell);

  // Graceful slender neck
  const neckGeo = registry.track(new THREE.CylinderGeometry(0.048, 0.058, 0.18, 14));
  const neckMesh = new THREE.Mesh(neckGeo, skinMat);
  neckMesh.position.set(0, 0.77, 0.01);
  torsoPivot.add(neckMesh);

  // 1D. Sculpted Expressive Head ("Dr. Linh") — 100% OPEN BRIGHT FACE + CHIC HAIRLINE!
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.85, 0.015);
  torsoPivot.add(headPivot);

  const craniumGeo = registry.track(new THREE.SphereGeometry(0.165, 22, 16));
  const craniumMesh = new THREE.Mesh(craniumGeo, skinMat);
  craniumMesh.position.set(0, 0.165, 0);
  craniumMesh.scale.set(0.94, 1.07, 0.96);
  craniumMesh.castShadow = true;
  headPivot.add(craniumMesh);

  const jawGeo = registry.track(new THREE.SphereGeometry(0.096, 12, 10));
  const jawMesh = new THREE.Mesh(jawGeo, skinMat);
  jawMesh.position.set(0, 0.062, 0.036);
  jawMesh.scale.set(0.82, 0.72, 0.78);
  headPivot.add(jawMesh);

  // Delicate ears + rose-gold stud earrings
  const earGeo = registry.track(new THREE.SphereGeometry(0.03, 10, 8));
  const earringGeo = registry.track(new THREE.SphereGeometry(0.012, 8, 8));
  for (const side of [-1, 1] as const) {
    const ear = new THREE.Mesh(earGeo, skinMat);
    ear.position.set(side * 0.152, 0.155, -0.01);
    ear.scale.set(0.45, 1.05, 0.65);
    headPivot.add(ear);

    const stud = new THREE.Mesh(earringGeo, roseGoldMat);
    stud.position.set(side * 0.156, 0.126, 0.0);
    headPivot.add(stud);
  }

  // Soft warm cheek blush highlights
  const cheekGeo = registry.track(new THREE.SphereGeometry(0.03, 10, 8));
  for (const side of [-1, 1] as const) {
    const cheek = new THREE.Mesh(cheekGeo, blushMat);
    cheek.position.set(side * 0.078, 0.132, 0.128);
    cheek.scale.set(1.15, 0.72, 0.35);
    headPivot.add(cheek);
  }

  // Distinct 3D Eyes (white sclera + dark espresso iris + pupil + bright white catchlight + lash arc)
  const eyeGroups: THREE.Group[] = [];
  const scleraGeo = registry.track(new THREE.SphereGeometry(0.026, 12, 10));
  const irisGeo = registry.track(new THREE.SphereGeometry(0.0165, 10, 8));
  const pupilGeo = registry.track(new THREE.SphereGeometry(0.0095, 8, 8));
  const catchlightGeo = registry.track(new THREE.SphereGeometry(0.0056, 8, 6));
  const lashGeo = registry.track(new THREE.TorusGeometry(0.027, 0.0042, 6, 12, Math.PI * 0.78));
  const browGeo = registry.track(new THREE.TorusGeometry(0.039, 0.0056, 6, 12, Math.PI * 0.56));

  for (const side of [-1, 1] as const) {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(side * 0.055, 0.178, 0.141);
    headPivot.add(eyeGroup);
    eyeGroups.push(eyeGroup);

    const sclera = new THREE.Mesh(scleraGeo, scleraMat);
    sclera.scale.set(1.1, 0.94, 0.56);
    eyeGroup.add(sclera);

    const iris = new THREE.Mesh(irisGeo, irisMat);
    iris.position.set(0, 0, 0.013);
    iris.scale.set(1.0, 1.0, 0.44);
    eyeGroup.add(iris);

    const pupil = new THREE.Mesh(pupilGeo, pupilMat);
    pupil.position.set(0, 0, 0.017);
    eyeGroup.add(pupil);

    const catchlight = new THREE.Mesh(catchlightGeo, catchlightMat);
    catchlight.position.set(0.006, 0.006, 0.021);
    eyeGroup.add(catchlight);

    const lash = new THREE.Mesh(lashGeo, hairMat);
    lash.position.set(0, 0.003, 0.009);
    lash.rotation.z = Math.PI * 0.11;
    eyeGroup.add(lash);

    // Arched expressive eyebrows cleanly above each eye
    const brow = new THREE.Mesh(browGeo, hairMat);
    brow.position.set(side * 0.055, 0.21, 0.141);
    brow.rotation.z = Math.PI * 0.22 + side * -0.08;
    headPivot.add(brow);
  }

  // Delicate sculpted nose
  const noseGeo = registry.track(new THREE.CapsuleGeometry(0.01, 0.024, 4, 8));
  const noseMesh = new THREE.Mesh(noseGeo, skinMat);
  noseMesh.position.set(0, 0.144, 0.159);
  noseMesh.rotation.x = -0.2;
  headPivot.add(noseMesh);

  // Open warm upturned smiling mouth (verified U-arc!)
  const smileGeo = registry.track(new THREE.TorusGeometry(0.033, 0.008, 8, 14, Math.PI * 0.78));
  const smileMesh = new THREE.Mesh(smileGeo, lipMat);
  smileMesh.position.set(0, 0.106, 0.143);
  smileMesh.rotation.z = Math.PI * 1.11;
  headPivot.add(smileMesh);

  const smileGlintGeo = registry.track(new THREE.BoxGeometry(0.032, 0.0075, 0.006));
  const smileGlint = new THREE.Mesh(smileGlintGeo, smileTeethMat);
  smileGlint.position.set(0, 0.094, 0.142);
  headPivot.add(smileGlint);

  // Tinted clinical laser-protection eyewear perched cleanly with ultra-clear lenses
  const glassesGroup = new THREE.Group();
  glassesGroup.position.set(0, 0.178, 0.171);
  headPivot.add(glassesGroup);

  const frameRimGeo = registry.track(new THREE.TorusGeometry(0.041, 0.0036, 6, 18));
  const lensGeo = registry.track(new THREE.CircleGeometry(0.039, 16));
  const templeGeo = registry.track(new THREE.CylinderGeometry(0.0026, 0.0026, 0.175, 6));
  for (const side of [-1, 1] as const) {
    const rim = new THREE.Mesh(frameRimGeo, roseGoldMat);
    rim.position.set(side * 0.055, 0, 0);
    rim.scale.set(1.14, 0.84, 1.0);
    glassesGroup.add(rim);

    const lens = new THREE.Mesh(lensGeo, eyewearLensMat);
    lens.position.set(side * 0.055, 0, -0.001);
    lens.scale.set(1.12, 0.82, 1.0);
    glassesGroup.add(lens);

    const temple = new THREE.Mesh(templeGeo, roseGoldMat);
    temple.rotation.x = Math.PI / 2;
    temple.position.set(side * 0.102, 0.003, -0.088);
    temple.rotation.y = side * -0.18;
    glassesGroup.add(temple);
  }
  const bridgeGeo = registry.track(new THREE.CylinderGeometry(0.003, 0.003, 0.024, 6));
  const noseBridge = new THREE.Mesh(bridgeGeo, roseGoldMat);
  noseBridge.rotation.z = Math.PI / 2;
  noseBridge.position.set(0, 0.006, 0.002);
  glassesGroup.add(noseBridge);

  // Back-tilted chic sleek crown cap + smooth contoured hairline + visible over-shoulder high ponytail!
  // (thetaLength <= 0.49*PI and tilted cleanly backward so forehead/eyes/smile remain 100% open!)
  const hairCrownGeo = registry.track(
    new THREE.SphereGeometry(0.178, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.49),
  );
  const hairCrown = new THREE.Mesh(hairCrownGeo, hairMat);
  hairCrown.position.set(0, 0.184, -0.024);
  hairCrown.rotation.x = -0.52;
  headPivot.add(hairCrown);

  const hairBackGeo = registry.track(
    new THREE.SphereGeometry(0.176, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.48),
  );
  const hairBack = new THREE.Mesh(hairBackGeo, hairMat);
  hairBack.position.set(0, 0.155, -0.052);
  hairBack.rotation.x = -1.78;
  headPivot.add(hairBack);

  const sideLockGeo = registry.track(new THREE.CapsuleGeometry(0.036, 0.135, 6, 10));
  for (const side of [-1, 1] as const) {
    const lock = new THREE.Mesh(sideLockGeo, hairMat);
    lock.position.set(side * 0.146, 0.184, -0.014);
    lock.rotation.x = 0.24;
    lock.rotation.z = side * -0.14;
    headPivot.add(lock);
  }

  // Rose-gold hair clasp + sleek glossy ponytail curving gracefully over/behind her right shoulder
  const hairClaspGeo = registry.track(new THREE.TorusGeometry(0.036, 0.011, 8, 14));
  const hairClasp = new THREE.Mesh(hairClaspGeo, roseGoldMat);
  hairClasp.position.set(0.045, 0.235, -0.19);
  hairClasp.rotation.x = 0.42;
  hairClasp.rotation.y = 0.3;
  headPivot.add(hairClasp);

  const ponytailPivot = new THREE.Group();
  ponytailPivot.position.set(0.048, 0.232, -0.195);
  headPivot.add(ponytailPivot);

  const ponyCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.09, -0.04, -0.065),
    new THREE.Vector3(0.155, -0.16, -0.08),
    new THREE.Vector3(0.14, -0.32, -0.035),
  ]);
  const ponyGeo = registry.track(new THREE.TubeGeometry(ponyCurve, 14, 0.044, 10, false));
  const ponyMesh = new THREE.Mesh(ponyGeo, hairMat);
  ponytailPivot.add(ponyMesh);

  const ponyTipGeo = registry.track(new THREE.ConeGeometry(0.04, 0.12, 10));
  const ponyTip = new THREE.Mesh(ponyTipGeo, hairMat);
  ponyTip.position.set(0.136, -0.365, -0.025);
  ponyTip.rotation.x = Math.PI + 0.14;
  ponytailPivot.add(ponyTip);

  // 1E. Articulated Left Arm (operates & guides Pico-Laser Handpiece / precision stylus)
  const upperArmGeo = registry.track(new THREE.CapsuleGeometry(0.05, 0.28, 8, 12));
  const forearmGeo = registry.track(new THREE.CapsuleGeometry(0.042, 0.26, 8, 12));
  const cuffGeo = registry.track(new THREE.CylinderGeometry(0.046, 0.044, 0.044, 14));
  const palmGeo = registry.track(new THREE.BoxGeometry(0.052, 0.08, 0.032));
  const thumbGeo = registry.track(new THREE.CapsuleGeometry(0.012, 0.03, 4, 6));

  const leftShoulderPivot = new THREE.Group();
  leftShoulderPivot.position.set(-0.22, 0.65, 0.01);
  torsoPivot.add(leftShoulderPivot);

  const leftUpperArm = new THREE.Mesh(upperArmGeo, ivoryCoatMat);
  leftUpperArm.position.set(0, -0.17, 0);
  leftShoulderPivot.add(leftUpperArm);

  const leftElbowPivot = new THREE.Group();
  leftElbowPivot.position.set(0, -0.34, 0);
  leftShoulderPivot.add(leftElbowPivot);

  const leftForearm = new THREE.Mesh(forearmGeo, ivoryCoatMat);
  leftForearm.position.set(0, -0.15, 0);
  leftElbowPivot.add(leftForearm);

  const leftCuff = new THREE.Mesh(cuffGeo, roseGoldMat);
  leftCuff.position.set(0, -0.285, 0);
  leftElbowPivot.add(leftCuff);

  const leftHand = new THREE.Group();
  leftHand.position.set(0, -0.34, 0.01);
  leftElbowPivot.add(leftHand);

  const leftPalm = new THREE.Mesh(palmGeo, skinMat);
  leftHand.add(leftPalm);
  const leftThumb = new THREE.Mesh(thumbGeo, skinMat);
  leftThumb.position.set(0.03, 0.005, 0.014);
  leftThumb.rotation.z = -0.5;
  leftHand.add(leftThumb);

  // Precision Pearl-and-Rose-Gold Clinical Laser Control Stylus held in Dr. Linh's left hand
  const stylusBodyGeo = registry.track(new THREE.CylinderGeometry(0.014, 0.022, 0.34, 12));
  const stylusBody = new THREE.Mesh(stylusBodyGeo, pearlMat);
  stylusBody.position.set(-0.02, -0.06, 0.12);
  stylusBody.rotation.x = Math.PI * 0.44;
  stylusBody.rotation.z = 0.22;
  leftHand.add(stylusBody);

  const stylusRingGeo = registry.track(new THREE.TorusGeometry(0.02, 0.006, 8, 14));
  const stylusRing = new THREE.Mesh(stylusRingGeo, stylusTipMat);
  stylusRing.position.set(-0.056, -0.09, 0.27);
  leftHand.add(stylusRing);

  // 1F. Articulated Right Arm (gestures toward Illuminated Clinic Diagnostic Stand)
  const rightShoulderPivot = new THREE.Group();
  rightShoulderPivot.position.set(0.22, 0.65, 0.01);
  torsoPivot.add(rightShoulderPivot);

  const rightUpperArm = new THREE.Mesh(upperArmGeo, ivoryCoatMat);
  rightUpperArm.position.set(0, -0.17, 0);
  rightShoulderPivot.add(rightUpperArm);

  const rightElbowPivot = new THREE.Group();
  rightElbowPivot.position.set(0, -0.34, 0);
  rightShoulderPivot.add(rightElbowPivot);

  const rightForearm = new THREE.Mesh(forearmGeo, ivoryCoatMat);
  rightForearm.position.set(0, -0.15, 0);
  rightElbowPivot.add(rightForearm);

  const rightCuff = new THREE.Mesh(cuffGeo, roseGoldMat);
  rightCuff.position.set(0, -0.285, 0);
  rightElbowPivot.add(rightCuff);

  const rightHand = new THREE.Group();
  rightHand.position.set(0, -0.34, 0.01);
  rightElbowPivot.add(rightHand);

  const rightPalm = new THREE.Mesh(palmGeo, skinMat);
  rightHand.add(rightPalm);
  const rightThumb = new THREE.Mesh(thumbGeo, skinMat);
  rightThumb.position.set(-0.03, 0.005, 0.014);
  rightThumb.rotation.z = 0.5;
  rightHand.add(rightThumb);

  // -------------------------------------------------------------------------
  // 2. Illuminated Clinic Diagnostic Stand (right beside Dr. Linh!)
  // -------------------------------------------------------------------------
  const diagnosticStandGroup = new THREE.Group();
  diagnosticStandGroup.name = 'clinic-diagnostic-stand';
  diagnosticStandGroup.position.set(3.22, floorY, -0.24);
  diagnosticStandGroup.rotation.y = -0.5;
  root.add(diagnosticStandGroup);

  const standBaseGeo = registry.track(new THREE.CylinderGeometry(0.29, 0.34, 0.08, 22));
  const standBase = new THREE.Mesh(standBaseGeo, obsidianMat);
  standBase.position.y = 0.04;
  standBase.castShadow = true;
  standBase.receiveShadow = true;
  diagnosticStandGroup.add(standBase);

  const standBaseRingGeo = registry.track(new THREE.TorusGeometry(0.31, 0.014, 8, 24));
  const standBaseRing = new THREE.Mesh(standBaseRingGeo, roseGoldMat);
  standBaseRing.rotation.x = Math.PI / 2;
  standBaseRing.position.y = 0.075;
  diagnosticStandGroup.add(standBaseRing);

  const standColumnGeo = registry.track(new THREE.CylinderGeometry(0.034, 0.044, 2.02, 14));
  const standColumn = new THREE.Mesh(standColumnGeo, roseGoldMat);
  standColumn.position.y = 1.08;
  standColumn.castShadow = true;
  diagnosticStandGroup.add(standColumn);

  const standDisplayGroup = new THREE.Group();
  standDisplayGroup.position.set(0, 2.74, 0.02);
  standDisplayGroup.rotation.x = -0.05;
  diagnosticStandGroup.add(standDisplayGroup);

  const bezelGeo = registry.track(new THREE.BoxGeometry(1.16, 1.44, 0.048));
  const standBezel = new THREE.Mesh(bezelGeo, obsidianMat);
  standBezel.castShadow = true;
  standDisplayGroup.add(standBezel);

  const frameStripMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#22D3EE'),
      emissive: new THREE.Color('#06B6D4'),
      emissiveIntensity: 1.4,
      roughness: 0.2,
      metalness: 0.1,
    }),
  );
  const sideBarGeo = registry.track(new THREE.BoxGeometry(0.024, 1.38, 0.056));
  for (const side of [-1, 1] as const) {
    const bar = new THREE.Mesh(sideBarGeo, frameStripMat);
    bar.position.set(side * 0.585, 0, 0);
    standDisplayGroup.add(bar);
  }
  const topTrimGeo = registry.track(new THREE.BoxGeometry(1.19, 0.028, 0.058));
  const topTrim = new THREE.Mesh(topTrimGeo, roseGoldMat);
  topTrim.position.y = 0.725;
  standDisplayGroup.add(topTrim);
  const botTrim = new THREE.Mesh(topTrimGeo, roseGoldMat);
  botTrim.position.y = -0.725;
  standDisplayGroup.add(botTrim);

  const diagCanvas = createDiagnosticDisplayCanvas(registry);
  diagCanvas.draw('skin-mapping', 3, 6, 0.15, false);
  const diagScreenGeo = registry.track(new THREE.PlaneGeometry(1.06, 1.34));
  const diagScreenMat = registry.track(
    new THREE.MeshBasicMaterial({
      map: diagCanvas.texture,
      transparent: true,
      opacity: 0.95,
    }),
  );
  const diagScreenMesh = new THREE.Mesh(diagScreenGeo, diagScreenMat);
  diagScreenMesh.position.z = 0.028;
  standDisplayGroup.add(diagScreenMesh);

  // Live zero-cost rotating 3D optical radar arc hovering flush in front of the glass display
  const standRadarGeo = registry.track(new THREE.TorusGeometry(0.185, 0.008, 6, 28, Math.PI * 1.15));
  const standRadarMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color('#22D3EE'),
      transparent: true,
      opacity: 0.9,
    }),
  );
  const standRadarArc = new THREE.Mesh(standRadarGeo, standRadarMat);
  standRadarArc.position.set(0, 0.2, 0.036);
  standDisplayGroup.add(standRadarArc);

  // -------------------------------------------------------------------------
  // 3. Glowing Dermal Scan Ring + Cyan/Gold Fractional Laser Grid + Cryo & Glow FX
  // -------------------------------------------------------------------------
  const dermalFxGroup = new THREE.Group();
  dermalFxGroup.name = 'dermal-living-fx';
  dermalFxGroup.position.set(0, dermalTopY, 0);
  root.add(dermalFxGroup);

  // 3A. Concentric Glowing Dermal Scan Ring + 4 Instanced Optical Emitter Pods
  const scanRingGroup = new THREE.Group();
  scanRingGroup.position.y = 0.16;
  dermalFxGroup.add(scanRingGroup);

  const outerScanRingGeo = registry.track(new THREE.TorusGeometry(0.94, 0.02, 10, 44));
  const outerScanRingMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#06B6D4'),
      emissive: new THREE.Color('#06B6D4'),
      emissiveIntensity: 1.65,
      roughness: 0.16,
      metalness: 0.12,
      transparent: true,
      opacity: 0.94,
    }),
  );
  const outerScanRing = new THREE.Mesh(outerScanRingGeo, outerScanRingMat);
  outerScanRing.rotation.x = Math.PI / 2;
  scanRingGroup.add(outerScanRing);

  const innerScanRingGeo = registry.track(new THREE.TorusGeometry(0.82, 0.009, 8, 40));
  const innerScanRing = new THREE.Mesh(innerScanRingGeo, champagneMat);
  innerScanRing.rotation.x = Math.PI / 2;
  scanRingGroup.add(innerScanRing);

  const podGeo = registry.track(new THREE.BoxGeometry(0.078, 0.042, 0.048));
  const podInst = new THREE.InstancedMesh(podGeo, pearlMat, 4);
  const podAngles = [0, Math.PI * 0.5, Math.PI, Math.PI * 1.5];
  for (let i = 0; i < 4; i += 1) {
    const a = podAngles[i];
    tmpPos.set(Math.cos(a) * 0.94, 0, Math.sin(a) * 0.94);
    tmpQuat.setFromAxisAngle(yUp, -a);
    tmpMat.compose(tmpPos, tmpQuat, tmpScale);
    podInst.setMatrixAt(i, tmpMat);
  }
  podInst.instanceMatrix.needsUpdate = true;
  scanRingGroup.add(podInst);

  // 3B. High-Contrast Cyan/Gold Fractional Laser Scanning Grid over Dermal Surface
  const fracGridTex = createFractionalGridTexture(registry);
  const fracGridGeo = registry.track(
    new THREE.PlaneGeometry(dermalBlockW * 0.84, dermalBlockD * 0.84),
  );
  fracGridGeo.rotateX(-Math.PI / 2);
  const fracGridMat = registry.track(
    new THREE.MeshBasicMaterial({
      map: fracGridTex,
      color: new THREE.Color('#06B6D4'),
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const fracGridMesh = new THREE.Mesh(fracGridGeo, fracGridMat);
  fracGridMesh.position.y = 0.048;
  dermalFxGroup.add(fracGridMesh);

  // Sweeping Laser Scan Bar across dermal topography
  const scanBarGeo = registry.track(new THREE.PlaneGeometry(dermalBlockW * 0.84, 0.08));
  scanBarGeo.rotateX(-Math.PI / 2);
  const scanBarMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color('#06B6D4'),
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const scanBarMesh = new THREE.Mesh(scanBarGeo, scanBarMat);
  scanBarMesh.position.y = 0.056;
  dermalFxGroup.add(scanBarMesh);

  // 3C. Soothing Cryo-Cooling Concentric Aqua Frost Mist Rings (Phase 3)
  const cryoRingGeo = registry.track(new THREE.TorusGeometry(0.68, 0.024, 8, 36));
  const cryoRings: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; offset: number }> = [];
  for (let i = 0; i < 3; i += 1) {
    const mat = registry.track(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(i === 0 ? '#0EA5E9' : '#38BDF8'),
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
      }),
    );
    const mesh = new THREE.Mesh(cryoRingGeo, mat);
    mesh.rotation.x = Math.PI / 2;
    mesh.position.y = 0.05 + i * 0.12;
    mesh.visible = false;
    dermalFxGroup.add(mesh);
    cryoRings.push({ mesh, mat, offset: i / 3 });
  }

  // 3D. Warm Champagne Collagen-Renewal Aura & 28 Rising Photon Motes (Phase 4)
  const glowVeilGeo = registry.track(new THREE.CylinderGeometry(0.96, 1.06, 0.62, 28, 1, true));
  const glowVeilMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color('#E4BC6E'),
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const glowVeilMesh = new THREE.Mesh(glowVeilGeo, glowVeilMat);
  glowVeilMesh.position.y = 0.28;
  glowVeilMesh.visible = false;
  dermalFxGroup.add(glowVeilMesh);

  const MOTE_COUNT = 28;
  const moteGeo = registry.track(new THREE.SphereGeometry(0.024, 8, 6));
  const moteMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color('#FDE68A'),
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    }),
  );
  const moteInst = new THREE.InstancedMesh(moteGeo, moteMat, MOTE_COUNT);
  moteInst.visible = false;
  dermalFxGroup.add(moteInst);

  const moteSeeds: Array<{ angle: number; radius: number; speed: number; phase: number }> = [];
  for (let i = 0; i < MOTE_COUNT; i += 1) {
    moteSeeds.push({
      angle: (i / MOTE_COUNT) * Math.PI * 2 + (i % 3) * 0.45,
      radius: 0.26 + ((i * 37) % 100) / 140,
      speed: 0.24 + ((i * 19) % 10) * 0.032,
      phase: (i * 0.37) % 1,
    });
  }

  // Smooth damped animation state (zero allocations in rAF!)
  const rig = {
    headYaw: 0.16,
    headPitch: -0.05,
    torsoLean: 0.04,
    leftArmRaise: 0.36,
    leftArmReach: 0.42,
    leftElbowBend: 0.68,
    rightArmRaise: 0.62,
    rightArmGesture: 0.72,
    rightElbowBend: 0.42,
    scanIntensity: 1.0,
    laserIntensity: 0.15,
    cryoIntensity: 0.08,
    glowIntensity: 0.06,
  };

  let lastDiagSig = '';

  const update = ({
    dt,
    elapsedSec,
    motionScale,
    phaseId,
    phaseProgress01,
    fitzpatrick,
    roadmapWeek,
    isDarkTheme,
    pulseFlash,
    scratch,
  }: LivingMedspaUpdateParams) => {
    const safeDt = Math.max(0, Math.min(0.05, dt));
    const spec = getActivityPhaseSpec(phaseId);
    const t = spec.rigTargets;

    // 1. Framerate-independent damped actor rig transitions
    const dampSpeed = 5.2;
    rig.headYaw = dampValue(rig.headYaw, t.headYaw, dampSpeed, safeDt);
    rig.headPitch = dampValue(rig.headPitch, t.headPitch, dampSpeed, safeDt);
    rig.torsoLean = dampValue(rig.torsoLean, t.torsoLean, dampSpeed, safeDt);
    rig.leftArmRaise = dampValue(rig.leftArmRaise, t.leftArmRaise, dampSpeed, safeDt);
    rig.leftArmReach = dampValue(rig.leftArmReach, t.leftArmReach, dampSpeed, safeDt);
    rig.leftElbowBend = dampValue(rig.leftElbowBend, t.leftElbowBend, dampSpeed, safeDt);
    rig.rightArmRaise = dampValue(rig.rightArmRaise, t.rightArmRaise, dampSpeed, safeDt);
    rig.rightArmGesture = dampValue(rig.rightArmGesture, t.rightArmGesture, dampSpeed, safeDt);
    rig.rightElbowBend = dampValue(rig.rightElbowBend, t.rightElbowBend, dampSpeed, safeDt);
    rig.scanIntensity = dampValue(rig.scanIntensity, t.scanRingIntensity, 4.6, safeDt);
    rig.laserIntensity = dampValue(rig.laserIntensity, t.laserSweepIntensity, 4.6, safeDt);
    rig.cryoIntensity = dampValue(rig.cryoIntensity, t.cryoHaloIntensity, 4.6, safeDt);
    rig.glowIntensity = dampValue(rig.glowIntensity, t.glowAuraIntensity, 4.6, safeDt);

    const breath = Math.sin(elapsedSec * 1.85 * motionScale) * 0.012;
    const microNod = Math.sin(elapsedSec * 1.15 * motionScale) * 0.032;
    const microSweep = Math.sin(elapsedSec * 2.4 * motionScale);

    // 2. Animate Dr. Linh (breathing, expressive gaze, gentle blink, operating laser & gesturing!)
    torsoPivot.position.y = 1.72 + breath;
    torsoPivot.rotation.x = rig.torsoLean + breath * 0.6;
    torsoPivot.rotation.z = -rig.torsoLean * 0.35;

    headPivot.rotation.y = rig.headYaw + Math.sin(elapsedSec * 0.85 * motionScale) * 0.055;
    headPivot.rotation.x = rig.headPitch + microNod;
    headPivot.rotation.z = Math.sin(elapsedSec * 0.65 * motionScale) * 0.022;

    const blinkCycle = (elapsedSec * motionScale) % 4.4;
    const blinkScaleY =
      blinkCycle > 4.22 && blinkCycle < 4.38
        ? Math.max(0.14, Math.abs(Math.cos(((blinkCycle - 4.22) / 0.16) * Math.PI)))
        : 1.0;
    for (let i = 0; i < eyeGroups.length; i += 1) {
      eyeGroups[i].scale.y = blinkScaleY;
    }

    ponytailPivot.rotation.z = -headPivot.rotation.y * 0.32 + Math.sin(elapsedSec * 1.7 * motionScale) * 0.038;
    ponytailPivot.rotation.x = 0.05 + Math.abs(microNod) * 0.45;

    // Camera-left arm naturally bent at elbow, guiding precision laser stylus toward dermal care zone
    leftShoulderPivot.rotation.x = -0.42 - rig.leftArmRaise * 0.62 + microSweep * 0.05 * rig.laserIntensity;
    leftShoulderPivot.rotation.z = -0.14 - rig.leftArmReach * 0.22;
    leftShoulderPivot.rotation.y = -0.12 - rig.leftArmReach * 0.16;
    leftElbowPivot.rotation.x = -0.78 - rig.leftElbowBend * 0.56;
    leftElbowPivot.rotation.z = -0.14 + microSweep * 0.05 * rig.laserIntensity;

    // Camera-right arm naturally bent at elbow, presenting Illuminated Clinic Diagnostic Stand
    const gestureWave = Math.sin(elapsedSec * 2.1 * motionScale) * 0.06 * rig.rightArmGesture;
    rightShoulderPivot.rotation.x = -0.28 - rig.rightArmRaise * 0.54 + gestureWave;
    rightShoulderPivot.rotation.z = 0.14 + rig.rightArmGesture * 0.24;
    rightShoulderPivot.rotation.y = 0.14 + rig.rightArmGesture * 0.18;
    rightElbowPivot.rotation.x = -0.76 - rig.rightElbowBend * 0.62 + gestureWave * 0.5;
    rightElbowPivot.rotation.z = 0.16;

    // Accentuate stylus & diagnostic stand accent strips + rotating 3D radar arc
    scratch.colorA.set(spec.accentHex);
    stylusTipMat.color.copy(scratch.colorA);
    stylusTipMat.emissive.copy(scratch.colorA);
    stylusTipMat.emissiveIntensity = 1.0 + rig.laserIntensity * 1.2 + pulseFlash * 0.6;

    frameStripMat.color.copy(scratch.colorA);
    frameStripMat.emissive.copy(scratch.colorA);
    frameStripMat.emissiveIntensity = 0.95 + 0.45 * Math.sin(elapsedSec * 2.8 * motionScale);

    standRadarMat.color.set(spec.beamAccentHex);
    standRadarArc.rotation.z = -elapsedSec * (1.2 + rig.laserIntensity * 1.4) * motionScale;

    standDisplayGroup.position.y = 2.74 + Math.sin(elapsedSec * 1.4 * motionScale) * 0.016;

    // On SwiftShader, only redraw CanvasTexture on discrete phase/parameter change (zero upload stall!)
    const progBucket = isSwiftShader ? 0 : Math.floor(phaseProgress01 * 4);
    const diagSig = `${phaseId}:${fitzpatrick}:${roadmapWeek}:${isDarkTheme ? 1 : 0}:${progBucket}`;
    if (diagSig !== lastDiagSig) {
      lastDiagSig = diagSig;
      diagCanvas.draw(
        phaseId,
        fitzpatrick,
        roadmapWeek,
        isSwiftShader ? 0.5 : phaseProgress01,
        isDarkTheme,
      );
    }

    // 3. Glowing Dermal Scan Ring & High-Contrast Cyan/Gold Fractional Laser Grid
    const ringActivity = Math.max(rig.scanIntensity, rig.laserIntensity * 0.85);
    scanRingGroup.visible = ringActivity > 0.04;
    if (scanRingGroup.visible) {
      const scanWave = 0.5 + 0.5 * Math.sin(elapsedSec * 1.75 * motionScale);
      scanRingGroup.position.y =
        0.08 + scanWave * 0.26 * rig.scanIntensity + rig.laserIntensity * 0.14;
      scanRingGroup.rotation.y = elapsedSec * (0.35 + rig.laserIntensity * 0.45) * motionScale;
      outerScanRingMat.color.copy(scratch.colorA);
      outerScanRingMat.emissive.copy(scratch.colorA);
      outerScanRingMat.emissiveIntensity = 1.25 + ringActivity * 0.95 + pulseFlash * 0.45;
      outerScanRingMat.opacity = Math.min(0.96, 0.35 + ringActivity * 0.62);
    }

    const gridActivity = Math.max(rig.scanIntensity * 0.85, rig.laserIntensity);
    fracGridMesh.visible = gridActivity > 0.05;
    if (fracGridMesh.visible) {
      fracGridMat.color.copy(scratch.colorA);
      fracGridMat.opacity =
        (0.36 + gridActivity * 0.52) * (0.88 + 0.12 * Math.sin(elapsedSec * 4.2 * motionScale));
      fracGridMesh.position.x = Math.sin(elapsedSec * 1.6 * motionScale) * 0.08 * rig.laserIntensity;
    }

    scanBarMesh.visible = gridActivity > 0.05;
    if (scanBarMesh.visible) {
      scanBarMat.color.copy(scratch.colorA);
      scanBarMat.opacity = 0.42 + gridActivity * 0.48;
      scanBarMesh.position.z =
        Math.sin(elapsedSec * (1.8 + rig.laserIntensity * 1.4) * motionScale) * (dermalBlockD * 0.36);
    }

    // 4. Soothing Cryo-Cooling Concentric Aqua Frost Mist Rings (Phase 3)
    const cryoActive = rig.cryoIntensity > 0.05;
    for (let i = 0; i < cryoRings.length; i += 1) {
      const r = cryoRings[i];
      r.mesh.visible = cryoActive;
      if (cryoActive) {
        const cycle = ((elapsedSec * 0.42 * motionScale) + r.offset) % 1;
        const radiusScale = 0.42 + cycle * 1.12;
        r.mesh.scale.set(radiusScale, radiusScale, 1);
        r.mesh.position.y = 0.04 + cycle * 0.52;
        r.mat.opacity = Math.sin(cycle * Math.PI) * 0.72 * rig.cryoIntensity;
      }
    }

    // 5. Warm Champagne Collagen-Renewal Aura & Rising Photon Motes (Phase 4)
    const glowActive = rig.glowIntensity > 0.05;
    glowVeilMesh.visible = glowActive;
    moteInst.visible = glowActive;
    if (glowActive) {
      glowVeilMat.opacity =
        (0.18 + 0.08 * Math.sin(elapsedSec * 2.4 * motionScale)) * rig.glowIntensity;
      glowVeilMesh.rotation.y = elapsedSec * 0.28 * motionScale;

      for (let i = 0; i < MOTE_COUNT; i += 1) {
        const seed = moteSeeds[i];
        const lift = ((elapsedSec * seed.speed * motionScale) + seed.phase) % 1;
        const ang = seed.angle + elapsedSec * 0.25 * motionScale;
        const r = seed.radius * (0.9 + 0.14 * Math.sin(lift * Math.PI));
        const sc = Math.sin(lift * Math.PI) * (0.65 + rig.glowIntensity * 0.6);
        scratch.vec3A.set(Math.cos(ang) * r, 0.04 + lift * 0.92, Math.sin(ang) * r * 0.72);
        scratch.quatA.identity();
        scratch.vec3C.setScalar(Math.max(0.0001, sc));
        scratch.mat4A.compose(scratch.vec3A, scratch.quatA, scratch.vec3C);
        moteInst.setMatrixAt(i, scratch.mat4A);
      }
      moteInst.instanceMatrix.needsUpdate = true;
    }
  };

  return {
    root,
    pearlMat,
    roseGoldMat,
    update,
  };
}
