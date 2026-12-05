import * as THREE from 'three';
import type { DisposableRegistry } from './proceduralPbrFoundry';

// ---------------------------------------------------------------------------
// 1. SubsurfaceDermalTissueGLSL
// Burley wrap-diffuse + GGX micro-pore specular + view-dependent Beer-Lambert
// hemoglobin/melanin depth transmittance + live 532/755/1064nm laser thermal
// pulse & -18C DCD cryogen frost ring + sliding OCT cutaway clip plane.
// ---------------------------------------------------------------------------

export const SUBSURFACE_DERMAL_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldPos;
  varying vec3 vLocalPos;
  varying vec3 vWorldNormal;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    vLocalPos = position;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

export const SUBSURFACE_DERMAL_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform vec3 uKeyLightDir;
  uniform vec3 uKeyLightColor;
  uniform vec3 uAmbientColor;
  uniform vec3 uEpidermisColor;
  uniform vec3 uPapillaryColor;
  uniform vec3 uReticularColor;
  uniform vec3 uSubcutisColor;
  uniform vec3 uLaserHitPos;
  uniform vec3 uBeamColor;
  uniform float uWavelengthNm;
  uniform float uPenetrationNorm;
  uniform float uPulseEnergy;
  uniform float uCryoActive;
  uniform float uFitzpatrickMelanin;
  uniform float uCutDepthY;
  uniform float uCutEnabled;
  uniform float uXrayMode;
  uniform float uDarkroomMode;
  uniform float uCollagenBoost;

  varying vec3 vWorldPos;
  varying vec3 vLocalPos;
  varying vec3 vWorldNormal;
  varying vec2 vUv;

  float hash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.5);
    return fract(p.x * p.y);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  // 2-octave fast FBM (SwiftShader 60 FPS cap)
  float fbm2(vec2 p) {
    float v = 0.0;
    v += 0.65 * vnoise(p);
    v += 0.35 * vnoise(p * 2.13 + vec2(4.1, 1.7));
    return v;
  }

  // Polygonal skin micro-sulci & pore cellular pattern
  float skinMicroRelief(vec2 p) {
    float n1 = vnoise(p * 14.0);
    float ridgeA = abs(sin((p.x * 18.0 + p.y * 10.0) + n1 * 2.4));
    float ridgeB = abs(sin((p.x * -11.0 + p.y * 19.0) - n1 * 2.1));
    return smoothstep(0.08, 0.32, min(ridgeA, ridgeB));
  }

  float ggxSpec(vec3 N, vec3 V, vec3 L, float rough) {
    vec3 H = normalize(V + L);
    float NdotH = max(dot(N, H), 0.0);
    float NdotL = max(dot(N, L), 0.0);
    float NdotV = max(dot(N, V), 0.001);
    float a = rough * rough;
    float a2 = a * a;
    float d = NdotH * NdotH * (a2 - 1.0) + 1.0;
    float D = a2 / (3.14159265 * d * d + 1e-5);
    float k = (rough + 1.0) * (rough + 1.0) * 0.125;
    float G = (NdotV / (NdotV * (1.0 - k) + k)) * (NdotL / (NdotL * (1.0 - k) + k));
    return D * G * 0.25;
  }

  void main() {
    // Sliding OCT optical section cutaway along vertical tissue axis
    if (uCutEnabled > 0.5 && vLocalPos.y > uCutDepthY) {
      discard;
    }

    vec3 N = normalize(gl_FrontFacing ? vWorldNormal : -vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 L = normalize(uKeyLightDir);

    // Normalized depth from top Stratum Corneum (+0.85) to base Subcutis (-0.85)
    float depth01 = clamp((0.85 - vLocalPos.y) / 1.70, 0.0, 1.0);
    float isTopSurface = smoothstep(0.55, 0.85, N.y);

    // Organic Dermal-Epidermal Junction (DEJ) rete-ridge wave modulation
    float reteWave = 0.028 * sin(vLocalPos.x * 7.5 + vLocalPos.z * 5.2) * cos(vLocalPos.z * 6.8 - vLocalPos.x * 4.3);
    float epiBoundary = 0.12 + reteWave;
    float papBoundary = 0.34 + reteWave * 0.8;
    float retBoundary = 0.78 + reteWave * 0.5;

    // 4-stratum histological palette blending with rich anatomical differentiation
    float tPap = smoothstep(epiBoundary - 0.018, epiBoundary + 0.024, depth01);
    float tRet = smoothstep(papBoundary - 0.032, papBoundary + 0.042, depth01);
    float tSub = smoothstep(retBoundary - 0.032, retBoundary + 0.042, depth01);

    float microGrain = fbm2(vLocalPos.xz * 4.2 + vec2(vLocalPos.y * 3.1));
    float skinCells = skinMicroRelief(vLocalPos.xz * 1.15);

    vec3 stratumCol = mix(uEpidermisColor, uPapillaryColor, tPap);
    stratumCol = mix(stratumCol, uReticularColor * (0.94 + uCollagenBoost * 0.14), tRet);
    stratumCol = mix(stratumCol, uSubcutisColor, tSub);

    // Rich cross-sectional histological detail on open front & side cutaway walls
    float sideMask = 1.0 - isTopSurface;
    float collagenWeaveA = 0.5 + 0.5 * sin((vLocalPos.x * 26.0 + vLocalPos.y * 16.0) + microGrain * 3.8);
    float collagenWeaveB = 0.5 + 0.5 * cos((vLocalPos.z * 24.0 - vLocalPos.y * 14.0) - microGrain * 3.1);
    float reticularMask = tRet * (1.0 - tSub);
    stratumCol *= mix(1.0, 0.84 + 0.28 * (collagenWeaveA * 0.6 + collagenWeaveB * 0.4), reticularMask * sideMask);

    // Subtle papillary capillary microvascular blush along upper dermis cutaway
    float papillaryMask = tPap * (1.0 - tRet);
    float capBlush = 0.5 + 0.5 * sin(vLocalPos.x * 28.0 + microGrain * 4.0);
    stratumCol = mix(stratumCol, vec3(0.84, 0.34, 0.36), papillaryMask * sideMask * capBlush * 0.28);

    // Subtle adipose lobule cellular seams in subcutis cutaway
    float lobuleCells = smoothstep(0.22, 0.72, fbm2(vec2(vLocalPos.x + vLocalPos.z, vLocalPos.y) * 9.0));
    stratumCol *= mix(1.0, 0.84 + 0.24 * lobuleCells, tSub * sideMask);

    // Basal melanin junction band along undulating DEJ rete ridges (responds to Fitzpatrick I-VI)
    float dejDist = abs(depth01 - epiBoundary);
    float dejBand = exp(-dejDist * dejDist * 1100.0);
    vec3 melaninPigment = mix(vec3(0.46, 0.26, 0.16), vec3(0.16, 0.08, 0.05), clamp(uFitzpatrickMelanin * 0.5, 0.0, 1.0));
    stratumCol = mix(stratumCol, melaninPigment, dejBand * clamp(0.28 + uFitzpatrickMelanin * 0.34, 0.28, 0.82));

    // Crisp Stratum Corneum pale translucent top lamina along cutaway rim
    float corneumBand = (1.0 - smoothstep(0.0, 0.055, depth01)) * sideMask;
    stratumCol = mix(stratumCol, uEpidermisColor * 1.12 + vec3(0.06, 0.04, 0.02), corneumBand * 0.55);

    // Surface hexagonal micro-lines & pore dimples on top epidermis
    stratumCol *= mix(1.0, 0.90 + 0.13 * skinCells, isTopSurface);

    // Perturb micro-normal gently for pores & dermal collagen texture
    vec3 microN = normalize(N + vec3(
      (microGrain - 0.5) * 0.16,
      0.0,
      (skinCells - 0.5) * 0.14 * isTopSurface
    ));

    // Burley wrap-diffuse subsurface scattering + Beer-Lambert hemoglobin transmittance
    float NdotL = dot(microN, L);
    float wrapDiffuse = clamp((NdotL + 0.45) / 1.45, 0.0, 1.0);
    float backScatter = pow(clamp(dot(V, -L) * 0.5 + 0.5, 0.0, 1.0), 2.5) * 0.32;
    float fresnel = pow(1.0 - max(dot(microN, V), 0.001), 3.2);

    // Beer-Lambert depth transmittance: crimson oxyhemoglobin glow in papillary/reticular dermis
    vec3 sssTint = mix(
      vec3(0.92, 0.34, 0.24),
      vec3(0.76, 0.24, 0.18),
      clamp(uFitzpatrickMelanin * 0.42, 0.0, 1.0)
    );
    float sssWeight = (1.0 - abs(NdotL)) * 0.38 + backScatter + fresnel * 0.22;
    vec3 sssScatter = sssTint * sssWeight * exp(-depth01 * 0.85) * (0.65 + 0.35 * (1.0 - uDarkroomMode));

    // GGX micro-pore oil-sheen specular on epidermis
    float rough = mix(0.42, 0.26, isTopSurface) - (1.0 - skinCells) * 0.05;
    float spec = ggxSpec(microN, V, L, clamp(rough, 0.16, 0.65));

    vec3 lit = stratumCol * (uAmbientColor * (0.58 + 0.42 * (0.5 + 0.5 * N.y)) + uKeyLightColor * wrapDiffuse * 0.88);
    lit += sssScatter * uKeyLightColor * 0.52;
    lit += uKeyLightColor * spec * (isTopSurface * 0.42 + 0.14);

    // Live wavelength laser thermal pulse deposition inside dermal cross-section
    vec2 radialXZ = vWorldPos.xz - uLaserHitPos.xz;
    float rDist = length(radialXZ);
    float targetY = 0.85 - uPenetrationNorm * 1.52;
    float depthFocus = exp(-pow((vLocalPos.y - targetY) * 2.8, 2.0));
    float beamEnvelope = exp(-rDist * rDist * 9.5) * smoothstep(targetY - 0.38, targetY + 0.06, vLocalPos.y);
    float pulseGlow = (0.28 + 0.72 * uPulseEnergy) * (beamEnvelope * 0.62 + exp(-rDist * rDist * 14.0) * depthFocus * 1.15);
    lit += uBeamColor * pulseGlow * (0.75 + 0.65 * uDarkroomMode);

    // -18C DCD Cryogen epidermal frost halo right on top surface
    float cryoRing = exp(-pow((rDist - 0.36) * 5.8, 2.0)) * 0.75 + exp(-rDist * rDist * 5.2) * 0.55;
    float frostCrystal = 0.65 + 0.35 * fbm2(vLocalPos.xz * 12.0 + vec2(uTime * 0.4, -uTime * 0.3));
    float cryoMask = uCryoActive * isTopSurface * cryoRing * frostCrystal;
    vec3 frostColor = vec3(0.62, 0.90, 1.00);
    lit = mix(lit, lit * 0.55 + frostColor * 0.72, clamp(cryoMask * 0.65, 0.0, 0.78));

    // OCT cutaway rim highlight along active optical slicing plane
    if (uCutEnabled > 0.5) {
      float cutEdge = 1.0 - smoothstep(0.0, 0.045, abs(uCutDepthY - vLocalPos.y));
      vec3 octGold = vec3(0.95, 0.78, 0.42);
      lit = mix(lit, octGold * 1.35, cutEdge * 0.92);
    }

    // Semi-translucent light-sheet microscopy cutaway walls so recessed biological
    // structures (melanosomes, capillaries, crisscross collagen, adipose) gleam INSIDE!
    float normalSideAlpha = mix(0.62, 1.0, isTopSurface);
    float xrayAlpha = 0.19 + fresnel * 0.42 + dejBand * 0.22;
    float alpha = mix(normalSideAlpha, xrayAlpha, uXrayMode);
    if (uXrayMode > 0.05) {
      vec3 xrayRim = mix(vec3(0.32, 0.78, 0.92), uBeamColor, 0.35);
      lit = mix(lit, lit * 0.55 + xrayRim * (0.45 + fresnel * 0.85), uXrayMode * 0.72);
    }

    gl_FragColor = vec4(lit, clamp(alpha, 0.16, 1.0));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export interface SubsurfaceDermalOptions {
  readonly epidermisHex?: string;
  readonly papillaryHex?: string;
  readonly reticularHex?: string;
  readonly subcutisHex?: string;
  readonly beamHex?: string;
}

export function createSubsurfaceDermalMaterial(
  options: SubsurfaceDermalOptions = {},
): THREE.ShaderMaterial {
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: true,
    vertexShader: SUBSURFACE_DERMAL_VERTEX_SHADER,
    fragmentShader: SUBSURFACE_DERMAL_FRAGMENT_SHADER,
    uniforms: {
      uTime: { value: 0 },
      uKeyLightDir: { value: new THREE.Vector3(0.55, 0.72, 0.42).normalize() },
      uKeyLightColor: { value: new THREE.Color('#fff4e4') },
      uAmbientColor: { value: new THREE.Color('#d8d2c8') },
      uEpidermisColor: { value: new THREE.Color(options.epidermisHex ?? '#DFB99B') },
      uPapillaryColor: { value: new THREE.Color(options.papillaryHex ?? '#D98F89') },
      uReticularColor: { value: new THREE.Color(options.reticularHex ?? '#D9B99B') },
      uSubcutisColor: { value: new THREE.Color(options.subcutisHex ?? '#DFBF72') },
      uLaserHitPos: { value: new THREE.Vector3(0, 0.85, 0) },
      uBeamColor: { value: new THREE.Color(options.beamHex ?? '#BE123C') },
      uWavelengthNm: { value: 755 },
      uPenetrationNorm: { value: 0.38 },
      uPulseEnergy: { value: 0.25 },
      uCryoActive: { value: 1.0 },
      uFitzpatrickMelanin: { value: 0.94 },
      uCutDepthY: { value: 1.0 },
      uCutEnabled: { value: 0.0 },
      uXrayMode: { value: 0.0 },
      uDarkroomMode: { value: 0.0 },
      uCollagenBoost: { value: 0.5 },
    },
  });
  mat.userData.tvtCustomShader = 'SubsurfaceDermalTissueGLSL';
  return mat;
}

// ---------------------------------------------------------------------------
// 2. LaserBeamVolumetricGLSL
// Single-pass HDR collimated picosecond beam + fractional micro-column caustic
// interference + wavelength-true chromatic core (532 / 755 / 1064 nm).
// ---------------------------------------------------------------------------

export const LASER_BEAM_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;

  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

export const LASER_BEAM_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform vec3 uBeamColor;
  uniform vec3 uCoreColor;
  uniform float uIntensity;
  uniform float uPulseFlash;
  uniform float uBlocked;

  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;

  void main() {
    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float radialCore = pow(abs(dot(N, V)), 1.65);

    // Coherent picosecond wave packets racing down the optical axis
    float wavePacket = 0.55 + 0.45 * sin(vUv.y * 34.0 + uTime * 18.0);
    float microPulse = pow(0.5 + 0.5 * sin(vUv.y * 12.0 + uTime * 28.0), 4.0);
    float endFade = smoothstep(0.0, 0.08, vUv.y) * smoothstep(1.0, 0.88, vUv.y);

    vec3 activeBeam = mix(uBeamColor, vec3(0.92, 0.18, 0.18), uBlocked * 0.75);
    vec3 coreCol = mix(activeBeam, uCoreColor, radialCore * 0.42);

    float energy = (0.72 + 0.28 * wavePacket + uPulseFlash * (0.65 + 0.45 * microPulse)) * uIntensity;
    vec3 color = coreCol * (0.95 + radialCore * 0.85) * energy;
    float alpha = clamp((radialCore * 0.82 + 0.22) * endFade * (0.68 + 0.32 * uPulseFlash) * uIntensity, 0.0, 0.92);

    gl_FragColor = vec4(color, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function createLaserBeamVolumetricMaterial(
  beamHex = '#BE123C',
  coreHex = '#FFE4EC',
): THREE.ShaderMaterial {
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    vertexShader: LASER_BEAM_VERTEX_SHADER,
    fragmentShader: LASER_BEAM_FRAGMENT_SHADER,
    uniforms: {
      uTime: { value: 0 },
      uBeamColor: { value: new THREE.Color(beamHex) },
      uCoreColor: { value: new THREE.Color(coreHex) },
      uIntensity: { value: 1.0 },
      uPulseFlash: { value: 0.25 },
      uBlocked: { value: 0.0 },
    },
  });
  mat.userData.tvtCustomShader = 'LaserBeamVolumetricGLSL';
  return mat;
}

// ---------------------------------------------------------------------------
// 3. CryogenMistGLSL
// 2-octave FBM turbulent -18C DCD cryogen vapor plume spraying onto epidermis.
// ---------------------------------------------------------------------------

export const CRYOGEN_MIST_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;

  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

export const CRYOGEN_MIST_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uActive;
  uniform float uBurst;
  uniform vec3 uMistColor;

  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;

  float hash21(vec2 p) {
    p = fract(p * vec2(234.34, 435.345));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
      mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  // 2-octave curl-advected cryogenic spray wisps
  float mistFbm2(vec2 p) {
    float v = 0.62 * vnoise(p);
    v += 0.38 * vnoise(p * 2.18 + vec2(1.9, -2.7));
    return v;
  }

  void main() {
    if (uActive < 0.02) {
      discard;
    }

    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float edgeSoft = pow(abs(dot(N, V)), 0.85);

    vec2 flowUv = vec2(vUv.x * 4.5, vUv.y * 3.0 + uTime * 2.6);
    float wisps = mistFbm2(flowUv);
    float fineMist = mistFbm2(flowUv * 1.9 - vec2(uTime * 0.9, uTime * 3.4));
    float density = smoothstep(0.24, 0.82, wisps * 0.65 + fineMist * 0.35);

    // Spray expands & feathers from nozzle apex (vUv.y = 1) to epidermis impact (vUv.y = 0)
    float coneFade = smoothstep(0.0, 0.24, vUv.y) * smoothstep(1.0, 0.72, vUv.y);
    float alpha = density * edgeSoft * coneFade * uActive * (0.42 + 0.45 * uBurst);

    vec3 col = mix(uMistColor, vec3(0.95, 0.99, 1.0), fineMist * 0.6);
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.78));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function createCryogenMistMaterial(): THREE.ShaderMaterial {
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    vertexShader: CRYOGEN_MIST_VERTEX_SHADER,
    fragmentShader: CRYOGEN_MIST_FRAGMENT_SHADER,
    uniforms: {
      uTime: { value: 0 },
      uActive: { value: 1.0 },
      uBurst: { value: 0.35 },
      uMistColor: { value: new THREE.Color('#7DD3FC') },
    },
  });
  mat.userData.tvtCustomShader = 'CryogenMistGLSL';
  return mat;
}

// ---------------------------------------------------------------------------
// 4. Procedural Dermal Micro-Relief PBR Map (Normal + Roughness + Albedo)
// ---------------------------------------------------------------------------

export interface DermalPbrMaps {
  readonly map: THREE.DataTexture;
  readonly normalMap: THREE.DataTexture;
  readonly roughnessMap: THREE.DataTexture;
  dispose(): void;
}

export function createDermalMicroReliefPbr(
  size: 256 | 512 = 256,
  registry?: DisposableRegistry,
): DermalPbrMaps {
  const albedo = new Uint8Array(new ArrayBuffer(size * size * 4));
  const normal = new Uint8Array(new ArrayBuffer(size * size * 4));
  const rough = new Uint8Array(new ArrayBuffer(size * size * 4));
  const hBuf = new Float32Array(size * size);

  const hash = (x: number, y: number): number => {
    const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    return n - Math.floor(n);
  };

  for (let y = 0; y < size; y += 1) {
    const v = y / size;
    for (let x = 0; x < size; x += 1) {
      const u = x / size;
      const cellA = Math.abs(Math.sin((u * 12 + v * 7) * Math.PI));
      const cellB = Math.abs(Math.sin((u * -8 + v * 13) * Math.PI));
      const sulci = Math.min(cellA, cellB);
      const grain = hash(Math.floor(u * 48), Math.floor(v * 48));
      const h = Math.max(0, Math.min(1, 0.38 + sulci * 0.48 + grain * 0.14));
      hBuf[y * size + x] = h;

      const idx = (y * size + x) * 4;
      const baseLum = 212 + Math.round(h * 34);
      albedo[idx] = Math.min(255, baseLum);
      albedo[idx + 1] = Math.min(255, Math.round(baseLum * 0.92));
      albedo[idx + 2] = Math.min(255, Math.round(baseLum * 0.85));
      albedo[idx + 3] = 255;

      const rVal = Math.round((0.35 + (1 - sulci) * 0.25) * 255);
      rough[idx] = rVal;
      rough[idx + 1] = rVal;
      rough[idx + 2] = rVal;
      rough[idx + 3] = 255;
    }
  }

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const ym = (y - 1 + size) % size;
      const yp = (y + 1) % size;
      const dx = (hBuf[y * size + xp] - hBuf[y * size + xm]) * 2.4;
      const dy = (hBuf[yp * size + x] - hBuf[ym * size + x]) * 2.4;
      const inv = 1 / Math.hypot(-dx, -dy, 1);
      const idx = (y * size + x) * 4;
      normal[idx] = Math.round((-dx * inv * 0.5 + 0.5) * 255);
      normal[idx + 1] = Math.round((-dy * inv * 0.5 + 0.5) * 255);
      normal[idx + 2] = Math.round((inv * 0.5 + 0.5) * 255);
      normal[idx + 3] = 255;
    }
  }

  const wrap = (buf: Uint8Array<ArrayBuffer>, cs: THREE.ColorSpace): THREE.DataTexture => {
    const tex = new THREE.DataTexture(buf, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
    tex.colorSpace = cs;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    return tex;
  };

  const map = wrap(albedo, THREE.SRGBColorSpace);
  const normalMap = wrap(normal, THREE.NoColorSpace);
  const roughnessMap = wrap(rough, THREE.NoColorSpace);
  registry?.trackMany([map, normalMap, roughnessMap]);

  return {
    map,
    normalMap,
    roughnessMap,
    dispose() {
      map.dispose();
      normalMap.dispose();
      roughnessMap.dispose();
    },
  };
}

// ---------------------------------------------------------------------------
// 5. ArchCoveBackdropGLSL
// Radial architectural gallery sconce + plaster micro-grain for the Zurich
// arch cove niche (warm sunlit alabaster in Daylight, deep obsidian-slate
// radial optical vignette in Darkroom OCT — zero flat solid-color wall).
// ---------------------------------------------------------------------------

export const ARCH_COVE_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;

  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

export const ARCH_COVE_FRAGMENT_SHADER = /* glsl */ `
  uniform float uDarkroomMode;
  uniform vec3 uBeamTint;

  varying vec2 vUv;
  varying vec3 vWorldPos;

  float archHash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  void main() {
    // Soft overhead architectural sconce radial falloff centered near arch crown
    vec2 sconceCenter = vec2(0.5, 0.72);
    vec2 d = (vUv - sconceCenter) * vec2(1.18, 0.92);
    float radialGlow = exp(-dot(d, d) * 3.1);

    // Subtle secondary horizon console bounce + outer perimeter vignette
    float lowerBounce = exp(-pow((vUv.y - 0.16) * 3.2, 2.0)) * exp(-pow((vUv.x - 0.5) * 2.2, 2.0));
    float vignette = smoothstep(1.08, 0.24, length((vUv - vec2(0.5, 0.54)) * vec2(1.32, 1.08)));

    // Fine pixel-scale plaster dithering (velvety smooth with zero macro checkerboard blocks)
    float grain = (archHash(gl_FragCoord.xy) - 0.5) * 0.008;

    // Sunlit Zurich architectural limestone-alabaster cove palette
    vec3 dayBase = vec3(0.915, 0.882, 0.822);
    vec3 dayCrown = vec3(0.996, 0.978, 0.942);
    vec3 dayHorizon = vec3(0.955, 0.918, 0.855);
    vec3 dayCol = mix(dayBase, dayCrown, radialGlow * 0.85);
    dayCol = mix(dayCol, dayHorizon, lowerBounce * 0.35);
    dayCol *= (0.90 + 0.10 * vignette);

    // Darkroom OCT museum obsidian-slate radial gallery cove (zero royal-blue wash)
    vec3 darkPerimeter = vec3(0.032, 0.044, 0.068);
    vec3 darkCrown = vec3(0.105, 0.142, 0.202);
    vec3 darkHorizon = vec3(0.115, 0.098, 0.082);
    vec3 darkCol = mix(darkPerimeter, darkCrown, radialGlow * 0.88);
    darkCol = mix(darkCol, darkHorizon, lowerBounce * 0.42);
    darkCol += uBeamTint * (radialGlow * 0.035 + lowerBounce * 0.025);
    darkCol *= (0.76 + 0.24 * vignette);

    vec3 color = mix(dayCol, darkCol, uDarkroomMode) + grain;
    gl_FragColor = vec4(max(color, vec3(0.0)), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function createArchCoveBackdropMaterial(): THREE.ShaderMaterial {
  const mat = new THREE.ShaderMaterial({
    transparent: false,
    depthWrite: true,
    side: THREE.FrontSide,
    vertexShader: ARCH_COVE_VERTEX_SHADER,
    fragmentShader: ARCH_COVE_FRAGMENT_SHADER,
    uniforms: {
      uDarkroomMode: { value: 0.0 },
      uBeamTint: { value: new THREE.Color('#BE123C') },
    },
  });
  mat.userData.tvtCustomShader = 'ArchCoveBackdropGLSL';
  return mat;
}
