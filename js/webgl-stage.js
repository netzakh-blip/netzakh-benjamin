import * as THREE from '../vendor/three.module.min.js';

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const smoothstep = (edge0, edge1, x) => {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
};

const FOG_COLOR = 0x060605;
const FOG_DENSITY = 0.032;
const BRASS_COLOR = 0xa98b54;
const BONE_COLOR = 0xd6cec0;

const STATIONS = [
  {
    file: 'gate-foreground.webp',
    type: 'cutout',
    z: -1.5,
    w: 16.5,
    h: 9.28,
    y: 0.0,
    sway: 0.0,
    mobileLockDist: 5.0
  },
  {
    file: 'sanctuary.webp',
    type: 'flank',
    z: -12.0,
    w: 21.0,
    h: 11.81,
    y: 0.0,
    maxOpacity: 0.62,
    blackCut: 0.035,
    mobileLockDist: 9.5
  },
  {
    file: 'netzakh-seal-medallion.webp',
    type: 'seal',
    z: -21.5,
    w: 4.4,
    h: 4.4,
    y: 0.35,
    maxOpacity: 0.68,
    sway: 0.12
  },
  {
    file: 'stage-olive.webp',
    type: 'flank',
    z: -25.0,
    w: 22.0,
    h: 9.42,
    y: 0.0,
    maxOpacity: 0.85,
    blackCut: 0.035,
    mobileLockDist: 9.5
  },
  {
    file: 'midground-shards.webp',
    type: 'cutout',
    z: -34.0,
    w: 15.2,
    h: 8.55,
    y: 0.15,
    sway: 0.18,
    mobileLockDist: 9.5
  },
  {
    file: 'sphere.webp',
    type: 'emblem',
    z: -41.5,
    w: 10.2,
    h: 5.74,
    y: 0.45,
    blackCut: 0.03,
    feather: 0.72
  },
  {
    file: 'deep-colonnade.webp',
    type: 'cutout',
    z: -51.0,
    w: 15.8,
    h: 8.88,
    y: 0.0,
    sway: 0.0,
    mobileLockDist: 9.5
  },
  {
    file: 'tree.webp',
    type: 'emblem',
    z: -59.5,
    w: 10.6,
    h: 5.96,
    y: 0.45,
    blackCut: 0.03,
    feather: 0.74
  },
  {
    file: 'study.webp',
    type: 'emblem',
    z: -77.0,
    w: 10.4,
    h: 5.85,
    y: 0.45,
    blackCut: 0.03,
    feather: 0.72
  },
  {
    file: 'midground-shards.webp',
    type: 'cutout',
    z: -85.5,
    w: 15.4,
    h: 8.66,
    y: 0.10,
    sway: 0.14,
    mobileLockDist: 9.5
  },
  {
    file: 'stage-cosmos.webp',
    type: 'flank',
    z: -93.5,
    w: 22.0,
    h: 9.42,
    y: 0.0,
    maxOpacity: 0.85,
    blackCut: 0.035,
    mobileLockDist: 9.5
  },
  {
    file: 'stage-books.webp',
    type: 'flank',
    z: -109.0,
    w: 22.0,
    h: 9.42,
    y: 0.0,
    maxOpacity: 0.85,
    blackCut: 0.035,
    mobileLockDist: 9.5
  },
  {
    file: 'deep-colonnade.webp',
    type: 'cutout',
    z: -115.5,
    w: 16.0,
    h: 9.00,
    y: 0.0,
    sway: 0.0,
    mobileLockDist: 9.5
  },
  {
    file: 'arch.webp',
    type: 'emblem',
    z: -122.5,
    w: 10.8,
    h: 6.08,
    y: 0.40,
    blackCut: 0.03,
    feather: 0.76
  }
];

const FLANK_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying float vFogDepth;
  varying vec2 vScreenPos;

  void main() {
    vUv = uv;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    vFogDepth = -mvPosition.z;
    vec4 clipPos = projectionMatrix * mvPosition;
    vScreenPos = clipPos.xy / max(0.0001, clipPos.w);
    gl_Position = clipPos;
  }
`;

const FLANK_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uOpacity;
  uniform float uBlackCut;
  uniform vec3 uFogColor;
  uniform float uFogDensity;
  uniform vec2 uPointer;
  uniform float uTime;

  varying vec2 vUv;
  varying float vFogDepth;
  varying vec2 vScreenPos;

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  void main() {
    vec4 tex = texture2D(uMap, vUv);
    float luma = dot(tex.rgb, vec3(0.299, 0.587, 0.114));
    float keyAlpha = smoothstep(uBlackCut, uBlackCut + 0.085, luma);
    float edgeY = 1.0 - smoothstep(0.90, 1.0, abs(vUv.y * 2.0 - 1.0));
    float alpha = tex.a * keyAlpha * edgeY * uOpacity;

    if (alpha <= 0.002) discard;

    float spotDist = length(vScreenPos - uPointer);
    float spotlight = exp(-spotDist * spotDist * 1.45);
    vec3 brassTint = mix(vec3(0.94, 0.92, 0.89), vec3(1.12, 1.04, 0.88), spotlight);
    vec3 litRgb = tex.rgb * brassTint * (0.90 + 0.22 * spotlight);

    float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * vFogDepth * vFogDepth);
    vec3 color = mix(litRgb, uFogColor, clamp(fogFactor, 0.0, 1.0));

    float grain = (hash12(gl_FragCoord.xy + fract(uTime) * 19.37) - 0.5) * 0.022;
    color = clamp(color + grain * (1.0 - fogFactor * 0.45), 0.0, 1.0);
    gl_FragColor = vec4(color, alpha);
  }
`;

const EMBLEM_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying float vFogDepth;
  varying vec2 vScreenPos;

  void main() {
    vUv = uv;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    vFogDepth = -mvPosition.z;
    vec4 clipPos = projectionMatrix * mvPosition;
    vScreenPos = clipPos.xy / max(0.0001, clipPos.w);
    gl_Position = clipPos;
  }
`;

const VOLUMETRIC_RAY_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const VOLUMETRIC_RAY_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform vec3 uColor;
  uniform float uOpacity;
  varying vec2 vUv;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p *= 2.04;
      a *= 0.5;
    }
    return v;
  }

  void main() {
    float beam = smoothstep(0.0, 0.45, vUv.x) * smoothstep(1.0, 0.55, vUv.x);
    float verticalFade = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.18, vUv.y);
    float wisps = fbm(vec2(vUv.x * 3.8 + uTime * 0.04, vUv.y * 2.4 - uTime * 0.07));
    float alpha = beam * verticalFade * (0.45 + 0.55 * wisps) * uOpacity;
    if (alpha <= 0.001) discard;
    gl_FragColor = vec4(uColor, alpha);
  }
`;

const EMBLEM_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uOpacity;
  uniform float uBlackCut;
  uniform float uFeather;
  uniform vec3 uFogColor;
  uniform float uFogDensity;
  uniform vec2 uPointer;
  uniform float uTime;

  varying vec2 vUv;
  varying float vFogDepth;
  varying vec2 vScreenPos;

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  void main() {
    vec4 tex = texture2D(uMap, vUv);
    float luma = dot(tex.rgb, vec3(0.299, 0.587, 0.114));
    float keyAlpha = smoothstep(uBlackCut, uBlackCut + 0.08, luma);

    vec2 centered = (vUv - 0.5) * 2.0;
    float radialDist = length(centered);
    float radialFade = 1.0 - smoothstep(uFeather, 1.0, radialDist);

    float alpha = tex.a * keyAlpha * radialFade * uOpacity;
    if (alpha <= 0.002) discard;

    float spotDist = length(vScreenPos - uPointer);
    float spotlight = exp(-spotDist * spotDist * 1.35);
    vec3 brassTint = mix(vec3(0.95, 0.93, 0.90), vec3(1.14, 1.05, 0.89), spotlight);
    vec3 litRgb = tex.rgb * brassTint * (0.92 + 0.24 * spotlight);

    float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * vFogDepth * vFogDepth);
    vec3 color = mix(litRgb, uFogColor, clamp(fogFactor, 0.0, 1.0));

    float grain = (hash12(gl_FragCoord.xy + fract(uTime) * 19.37) - 0.5) * 0.022;
    color = clamp(color + grain * (1.0 - fogFactor * 0.45), 0.0, 1.0);
    gl_FragColor = vec4(color, alpha);
  }
`;

function createWingGeometry(width, height, uMin, uMax) {
  const geo = new THREE.PlaneGeometry(width, height);
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i += 1) {
    const u = uv.getX(i);
    uv.setX(i, uMin + u * (uMax - uMin));
  }
  uv.needsUpdate = true;
  return geo;
}

function createSoftParticleTexture() {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
    grad.addColorStop(0.4, 'rgba(255, 255, 255, 0.55)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSealGlowTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const c = size / 2;
    const grad = ctx.createRadialGradient(c, c, c * 0.25, c, c, c);
    grad.addColorStop(0, 'rgba(169, 139, 84, 0.12)');
    grad.addColorStop(0.56, 'rgba(205, 176, 121, 0.42)');
    grad.addColorStop(0.76, 'rgba(169, 139, 84, 0.18)');
    grad.addColorStop(1, 'rgba(169, 139, 84, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createAstrolabeRing(radius, tickCount, zPos, phase) {
  const group = new THREE.Group();
  group.position.set(0, 0, zPos);

  const ringGeo = new THREE.RingGeometry(radius - 0.018, radius + 0.018, 96);
  const ringMat = new THREE.MeshBasicMaterial({
    color: BRASS_COLOR,
    transparent: true,
    opacity: 0.24,
    side: THREE.DoubleSide,
    depthWrite: false,
    fog: true
  });
  const ringMesh = new THREE.Mesh(ringGeo, ringMat);

  const innerRadius = radius * 0.86;
  const innerGeo = new THREE.RingGeometry(innerRadius - 0.012, innerRadius + 0.012, 84);
  const innerMat = new THREE.MeshBasicMaterial({
    color: BRASS_COLOR,
    transparent: true,
    opacity: 0.16,
    side: THREE.DoubleSide,
    depthWrite: false,
    fog: true
  });
  const innerMesh = new THREE.Mesh(innerGeo, innerMat);

  const positions = [];
  for (let i = 0; i < tickCount; i += 1) {
    const theta = (i / tickCount) * Math.PI * 2;
    const isMajor = i % 4 === 0;
    const r0 = radius - (isMajor ? 0.28 : 0.13);
    const r1 = radius + (isMajor ? 0.18 : 0.07);
    positions.push(
      Math.cos(theta) * r0, Math.sin(theta) * r0, 0,
      Math.cos(theta) * r1, Math.sin(theta) * r1, 0
    );
  }
  const tickGeo = new THREE.BufferGeometry();
  tickGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  const tickMat = new THREE.LineBasicMaterial({
    color: BRASS_COLOR,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
    fog: true
  });
  const ticks = new THREE.LineSegments(tickGeo, tickMat);

  group.add(ringMesh, innerMesh, ticks);

  return {
    group,
    z: zPos,
    phase,
    speed: (phase % 2 === 0 ? 1 : -1) * (0.045 + (phase % 3) * 0.018),
    materials: [ringMat, innerMat, tickMat],
    geometries: [ringGeo, innerGeo, tickGeo]
  };
}

export function createWebGLStage(canvas, options = {}) {
  if (!canvas) {
    throw new Error('WebGL stage requires a valid canvas element.');
  }

  const assetBase = options.assetBase || './assets/';
  const onContextLost = typeof options.onContextLost === 'function' ? options.onContextLost : null;
  const onTextureLoad = typeof options.onTextureLoad === 'function' ? options.onTextureLoad : null;

  const ctxAttrs = {
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance'
  };
  const gl = canvas.getContext('webgl2', ctxAttrs) || canvas.getContext('webgl', ctxAttrs);
  if (!gl) {
    throw new Error('WebGL context unavailable');
  }

  const renderer = new THREE.WebGLRenderer({
    canvas,
    context: gl,
    ...ctxAttrs
  });
  renderer.setClearColor(FOG_COLOR, 1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setPixelRatio(Math.min(1.6, window.devicePixelRatio || 1));

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(FOG_COLOR);
  scene.fog = new THREE.FogExp2(FOG_COLOR, FOG_DENSITY);

  let width = canvas.clientWidth || window.innerWidth || 1440;
  let height = canvas.clientHeight || window.innerHeight || 900;
  let aspect = width / Math.max(1, height);
  let isNarrow = width <= 768 || aspect < 1.0;

  const camera = new THREE.PerspectiveCamera(isNarrow ? 54 : 46, aspect, 0.1, 180);
  camera.position.set(0, 0, 3.5);

  const fogColorVec = new THREE.Color(FOG_COLOR);
  const pointerUniform = new THREE.Vector2(0.0, 0.0);
  const coarsePointerQuery = window.matchMedia('(pointer: coarse)');
  const textureLoader = new THREE.TextureLoader();
  const textureCache = new Map();
  const disposableGeometries = [];
  const disposableMaterials = [];
  const disposableTextures = [];

  function loadTexture(file) {
    if (textureCache.has(file)) {
      return textureCache.get(file);
    }
    const url = `${assetBase}${file}`;
    const tex = textureLoader.load(
      url,
      () => {
        if (onTextureLoad) onTextureLoad();
      },
      undefined,
      () => {
        // Graceful no-op on asset load failure so no uncaught error surfaces
      }
    );
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    textureCache.set(file, tex);
    disposableTextures.push(tex);
    return tex;
  }

  const sealGlowTexture = createSealGlowTexture();
  disposableTextures.push(sealGlowTexture);

  const planes = STATIONS.map((cfg) => {
    const map = loadTexture(cfg.file);

    if (cfg.type === 'cutout') {
      const mat = new THREE.MeshBasicMaterial({
        map,
        transparent: true,
        opacity: 1.0,
        depthWrite: false,
        fog: true
      });
      disposableMaterials.push(mat);

      const group = new THREE.Group();
      group.position.set(0, cfg.y, cfg.z);

      const desktopGeo = new THREE.PlaneGeometry(cfg.w, cfg.h);
      const desktopMesh = new THREE.Mesh(desktopGeo, mat);

      // Dual-Wing UV-Crop Mode for narrow/portrait viewports (uv.x: 0..0.24 & 0.76..1.0)
      const wingAspect = (0.24 * cfg.w) / cfg.h;
      const leftWingGeo = createWingGeometry(wingAspect, 1.0, 0.0, 0.24);
      const rightWingGeo = createWingGeometry(wingAspect, 1.0, 0.76, 1.0);
      const leftWingMesh = new THREE.Mesh(leftWingGeo, mat);
      const rightWingMesh = new THREE.Mesh(rightWingGeo, mat);

      disposableGeometries.push(desktopGeo, leftWingGeo, rightWingGeo);
      group.add(desktopMesh, leftWingMesh, rightWingMesh);
      scene.add(group);

      return {
        cfg,
        mat,
        mesh: group,
        desktopMesh,
        leftWingMesh,
        rightWingMesh,
        wingAspect,
        baseScale: 1.0,
        baseX: 0,
        baseY: cfg.y
      };
    }

    if (cfg.type === 'flank') {
      const mat = new THREE.ShaderMaterial({
        uniforms: {
          uMap: { value: map },
          uOpacity: { value: 0.0 },
          uBlackCut: { value: cfg.blackCut ?? 0.035 },
          uFogColor: { value: fogColorVec },
          uFogDensity: { value: FOG_DENSITY },
          uPointer: { value: pointerUniform },
          uTime: { value: 0.0 }
        },
        vertexShader: FLANK_VERTEX_SHADER,
        fragmentShader: FLANK_FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false
      });
      disposableMaterials.push(mat);

      const group = new THREE.Group();
      group.position.set(0, cfg.y, cfg.z);

      const desktopGeo = new THREE.PlaneGeometry(cfg.w, cfg.h);
      const desktopMesh = new THREE.Mesh(desktopGeo, mat);

      const wingAspect = (0.24 * cfg.w) / cfg.h;
      const leftWingGeo = createWingGeometry(wingAspect, 1.0, 0.0, 0.24);
      const rightWingGeo = createWingGeometry(wingAspect, 1.0, 0.76, 1.0);
      const leftWingMesh = new THREE.Mesh(leftWingGeo, mat);
      const rightWingMesh = new THREE.Mesh(rightWingGeo, mat);

      disposableGeometries.push(desktopGeo, leftWingGeo, rightWingGeo);
      group.add(desktopMesh, leftWingMesh, rightWingMesh);
      scene.add(group);

      return {
        cfg,
        mat,
        mesh: group,
        desktopMesh,
        leftWingMesh,
        rightWingMesh,
        wingAspect,
        baseScale: 1.0,
        baseX: 0,
        baseY: cfg.y
      };
    }

    if (cfg.type === 'seal') {
      const mat = new THREE.MeshBasicMaterial({
        map,
        color: 0xc8ab70,
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
        fog: true
      });
      const glowMat = new THREE.MeshBasicMaterial({
        map: sealGlowTexture,
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false
      });
      disposableMaterials.push(mat, glowMat);

      const group = new THREE.Group();
      group.position.set(0, cfg.y, cfg.z);

      const sealGeo = new THREE.PlaneGeometry(cfg.w, cfg.h);
      const sealMesh = new THREE.Mesh(sealGeo, mat);

      const glowGeo = new THREE.PlaneGeometry(cfg.w * 1.48, cfg.h * 1.48);
      const glowMesh = new THREE.Mesh(glowGeo, glowMat);
      glowMesh.position.z = -0.14;

      disposableGeometries.push(sealGeo, glowGeo);
      group.add(glowMesh, sealMesh);
      scene.add(group);

      return {
        cfg,
        mat,
        glowMat,
        mesh: group,
        baseScale: 1.0,
        baseX: 0,
        baseY: cfg.y
      };
    }

    // type === 'emblem'
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: map },
        uOpacity: { value: 0.0 },
        uBlackCut: { value: cfg.blackCut ?? 0.03 },
        uFeather: { value: cfg.feather ?? 0.72 },
        uFogColor: { value: fogColorVec },
        uFogDensity: { value: FOG_DENSITY },
        uPointer: { value: pointerUniform },
        uTime: { value: 0.0 }
      },
      vertexShader: EMBLEM_VERTEX_SHADER,
      fragmentShader: EMBLEM_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false
    });
    disposableMaterials.push(mat);

    const geo = new THREE.PlaneGeometry(cfg.w, cfg.h);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(0, cfg.y, cfg.z);
    disposableGeometries.push(geo);
    scene.add(mesh);

    return {
      cfg,
      mat,
      mesh,
      baseScale: 1.0,
      baseX: 0,
      baseY: cfg.y
    };
  });

  // 8 rotating tarnished-brass astrolabe tick rings along the Z-corridor
  const ringConfigs = [
    { radius: 5.4, ticks: 48, z: -7.5 },
    { radius: 6.2, ticks: 60, z: -21.5 },
    { radius: 5.8, ticks: 52, z: -37.0 },
    { radius: 6.4, ticks: 64, z: -53.5 },
    { radius: 5.9, ticks: 48, z: -68.5 },
    { radius: 6.5, ticks: 60, z: -84.0 },
    { radius: 6.0, ticks: 56, z: -101.0 },
    { radius: 6.6, ticks: 64, z: -118.0 }
  ];
  const astrolabeRings = ringConfigs.map((rc, index) => {
    const ring = createAstrolabeRing(rc.radius, rc.ticks, rc.z, index);
    scene.add(ring.group);
    disposableGeometries.push(...ring.geometries);
    disposableMaterials.push(...ring.materials);
    return ring;
  });

  // 260 ambient brass/bone dust motes across z = 4 .. -135
  const MOTE_COUNT = 260;
  const moteBasePositions = new Float32Array(MOTE_COUNT * 3);
  const moteLivePositions = new Float32Array(MOTE_COUNT * 3);
  const moteColors = new Float32Array(MOTE_COUNT * 3);
  const brassCol = new THREE.Color(BRASS_COLOR);
  const boneCol = new THREE.Color(BONE_COLOR);

  for (let i = 0; i < MOTE_COUNT; i += 1) {
    const idx = i * 3;
    // Deterministic golden-angle spread so motes never clump awkwardly
    const angle = i * 2.399963229728653;
    const radius = 1.6 + ((i * 37) % 100) / 100 * 8.2;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius * 0.65;
    const z = 4.0 - (i / (MOTE_COUNT - 1)) * 139.0;

    moteBasePositions[idx] = x;
    moteBasePositions[idx + 1] = y;
    moteBasePositions[idx + 2] = z;

    moteLivePositions[idx] = x;
    moteLivePositions[idx + 1] = y;
    moteLivePositions[idx + 2] = z;

    const mixT = (i % 5) / 4;
    const col = brassCol.clone().lerp(boneCol, mixT * 0.65);
    moteColors[idx] = col.r;
    moteColors[idx + 1] = col.g;
    moteColors[idx + 2] = col.b;
  }

  const moteGeo = new THREE.BufferGeometry();
  const motePosAttr = new THREE.BufferAttribute(moteLivePositions, 3);
  moteGeo.setAttribute('position', motePosAttr);
  moteGeo.setAttribute('color', new THREE.BufferAttribute(moteColors, 3));

  const moteTexture = createSoftParticleTexture();
  const moteMat = new THREE.PointsMaterial({
    size: 0.11,
    map: moteTexture,
    vertexColors: true,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: true
  });
  const motes = new THREE.Points(moteGeo, moteMat);
  scene.add(motes);
  disposableGeometries.push(moteGeo);
  disposableMaterials.push(moteMat);
  disposableTextures.push(moteTexture);

  // Volumetric moonlight / sanctuary mist shafts along the Z-corridor
  const volumetricShafts = [];
  const shaftZPositions = [-14.0, -44.0, -74.0, -104.0];
  const shaftGeo = new THREE.PlaneGeometry(14.0, 12.0);
  disposableGeometries.push(shaftGeo);

  shaftZPositions.forEach((sz, idx) => {
    const shaftMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uColor: { value: new THREE.Color(idx % 2 === 0 ? BRASS_COLOR : 0x6f847c) },
        uOpacity: { value: 0.0 }
      },
      vertexShader: VOLUMETRIC_RAY_VERTEX_SHADER,
      fragmentShader: VOLUMETRIC_RAY_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    const shaftMesh = new THREE.Mesh(shaftGeo, shaftMat);
    shaftMesh.position.set(idx % 2 === 0 ? -1.4 : 1.4, 0.8, sz);
    shaftMesh.rotation.z = idx % 2 === 0 ? -0.22 : 0.22;
    scene.add(shaftMesh);
    disposableMaterials.push(shaftMat);
    volumetricShafts.push({ mesh: shaftMesh, mat: shaftMat, z: sz, idx });
  });

  let disposed = false;
  let contextLost = false;
  let currentCameraZ = 3.5;
  let baseFov = 46;
  let currentFov = 46;

  function applyResponsiveLayout() {
    isNarrow = width <= 768 || aspect < 1.0;
    const portraitMode = aspect < 1.0;
    baseFov = isNarrow ? 54 : 46;
    currentFov = baseFov;
    camera.fov = baseFov;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();

    const halfFovRad = THREE.MathUtils.degToRad(camera.fov * 0.5);
    const tanHalfFov = Math.tan(halfFovRad);

    for (const p of planes) {
      if (p.cfg.type === 'cutout' || p.cfg.type === 'flank') {
        p.desktopMesh.visible = !portraitMode;
        p.leftWingMesh.visible = portraitMode;
        p.rightWingMesh.visible = portraitMode;
        p.baseY = p.cfg.y;
        p.baseScale = 1.0;
      } else if (p.cfg.type === 'seal' || p.cfg.type === 'emblem') {
        if (isNarrow || portraitMode) {
          const nominalDist = p.cfg.type === 'seal' ? 8.5 : 9.7;
          const visibleWidth = 2.0 * tanHalfFov * nominalDist * aspect;
          p.baseScale = Math.min(1.0, (visibleWidth * 0.88) / p.cfg.w);
          p.baseX = 0;
          p.baseY = p.cfg.type === 'seal' ? 1.85 : 1.55;
        } else {
          p.baseScale = 1.0;
          p.baseX = p.cfg.type === 'seal' ? 1.9 : 0;
          p.baseY = p.cfg.type === 'seal' ? 0.35 : p.cfg.y;
        }
        p.mesh.scale.setScalar(p.baseScale);
        p.mesh.position.x = p.baseX;
        p.mesh.position.y = p.baseY;
      }
    }
  }

  function resize(nextWidth, nextHeight) {
    if (disposed || contextLost) return;
    width = Math.max(1, nextWidth || window.innerWidth || 1440);
    height = Math.max(1, nextHeight || window.innerHeight || 900);
    aspect = width / height;

    renderer.setPixelRatio(Math.min(1.6, window.devicePixelRatio || 1));
    renderer.setSize(width, height, false);
    applyResponsiveLayout();
  }

  function handleContextLost(event) {
    event.preventDefault();
    contextLost = true;
    if (onContextLost) {
      onContextLost(event);
    }
  }

  canvas.addEventListener('webglcontextlost', handleContextLost, false);

  // Initial sizing
  resize(width, height);

  function render(progress = 0, pointerX = 0, pointerY = 0, time = 0, velocity = 0) {
    if (disposed || contextLost) return;

    const pNorm = clamp(progress, 0, 1);
    const elapsed = Number.isFinite(time) ? time : 0;
    const isCoarse = coarsePointerQuery.matches;
    const px = isCoarse ? 0 : clamp(pointerX || 0, -1, 1);
    const py = isCoarse ? 0 : clamp(pointerY || 0, -1, 1);
    const vel = clamp(Number.isFinite(velocity) ? velocity : 0, -3.5, 3.5);

    pointerUniform.set(px, -py);

    const camZ = 3.5 - pNorm * 118.0 - vel * 0.14;
    currentCameraZ = camZ;

    const swayAmtX = isNarrow ? 0.14 : 0.36;
    const swayAmtY = isNarrow ? 0.09 : 0.22;
    camera.position.x = px * swayAmtX + Math.sin(elapsed * 0.22) * 0.06;
    camera.position.y = -py * swayAmtY + Math.cos(elapsed * 0.18) * 0.04;
    camera.position.z = camZ;
    camera.lookAt(
      camera.position.x * 0.25,
      camera.position.y * 0.25 - vel * 0.18,
      camZ - 12.0
    );
    if (!isNarrow) {
      camera.rotation.z += -px * 0.014;
    }

    const targetFov = baseFov + Math.min(Math.abs(vel) * 0.75, 2.2);
    if (Math.abs(targetFov - currentFov) > 0.03) {
      currentFov += (targetFov - currentFov) * 0.12;
      camera.fov = currentFov;
      camera.updateProjectionMatrix();
    }

    const portraitMode = aspect < 1.0;
    const tanHalfFov = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));

    for (const p of planes) {
      const dist = camZ - p.cfg.z; // Positive while ahead of camera

      if (p.cfg.type === 'cutout') {
        const nearClip = smoothstep(0.15, 2.4, dist);
        const farClip = 1.0 - smoothstep(22, 36, dist);
        p.mat.opacity = clamp(nearClip * farClip, 0, 1);

        if (p.cfg.sway) {
          p.mesh.position.y = p.baseY + Math.sin(elapsed * 0.75) * p.cfg.sway;
          p.mesh.rotation.z = Math.sin(elapsed * 0.4) * 0.015;
        }
      } else if (p.cfg.type === 'seal') {
        const nearFade = smoothstep(2.2, 6.0, dist);
        const farFade = 1.0 - smoothstep(13, 25, dist);
        const opacity = clamp(nearFade * farFade, 0, 1) * (p.cfg.maxOpacity ?? 0.68);
        p.mat.opacity = opacity;
        if (p.glowMat) {
          p.glowMat.opacity = opacity * 0.28;
        }
        p.mesh.position.x = p.baseX;
        p.mesh.position.y = p.baseY + Math.sin(elapsed * 0.8) * (p.cfg.sway || 0.12);
        p.mesh.rotation.z = Math.sin(elapsed * 0.35) * 0.06;
        const pulse = 1.0 + Math.sin(elapsed * 1.1) * 0.025;
        p.mesh.scale.setScalar(p.baseScale * pulse);
      } else if (p.cfg.type === 'flank') {
        const nearFade = smoothstep(1.2, 4.5, dist);
        const farFade = 1.0 - smoothstep(18, 34, dist);
        p.mat.uniforms.uOpacity.value = clamp(nearFade * farFade, 0, 1) * (p.cfg.maxOpacity ?? 0.85);
        p.mat.uniforms.uTime.value = elapsed;
      } else {
        // Central emblems bloom into focus ahead of the camera, then dissolve cleanly before collision
        const farFade = 1.0 - smoothstep(14, 28, dist);
        const nearFade = smoothstep(2.6, 6.8, dist);
        p.mat.uniforms.uOpacity.value = clamp(farFade * nearFade, 0, 1);
        p.mat.uniforms.uTime.value = elapsed;
        p.mesh.position.x = p.baseX;
        p.mesh.position.y = p.baseY;
        p.mesh.scale.setScalar(p.baseScale);
      }

      // Dual-Wing positioning & full-height frustum scaling on portrait viewports (aspect < 1.0)
      if (portraitMode && (p.cfg.type === 'cutout' || p.cfg.type === 'flank')) {
        const effDist = Math.max(dist, p.cfg.mobileLockDist || 9.5);
        const visibleHalfH = tanHalfFov * effDist;
        const visibleHalfW = visibleHalfH * aspect;
        const wingH = visibleHalfH * 2.16; // >= 108% viewport height: zero top/bottom horizontal edge exposure
        const wingW = wingH * p.wingAspect;

        p.leftWingMesh.scale.set(wingH, wingH, 1);
        p.rightWingMesh.scale.set(wingH, wingH, 1);

        const edgeAnchorX = Math.max(
          visibleHalfW * 0.80 + wingW * 0.16,
          wingW * 0.5 + visibleHalfW * 0.18
        );
        p.leftWingMesh.position.x = -edgeAnchorX;
        p.rightWingMesh.position.x = edgeAnchorX;
      }
    }

    // Animate 8 brass astrolabe tick rings
    for (const ring of astrolabeRings) {
      const dist = camZ - ring.z;
      const nearFade = smoothstep(0.6, 4.5, dist);
      const farFade = 1.0 - smoothstep(20, 40, dist);
      const ringAlpha = clamp(nearFade * farFade, 0, 1);

      ring.group.rotation.z = elapsed * ring.speed + pNorm * (ring.phase % 2 === 0 ? 1.8 : -1.8);
      ring.group.position.x = -px * 0.18;
      ring.group.position.y = (isNarrow ? 0.85 : 0.0) + py * 0.12;
      ring.materials[0].opacity = 0.24 * ringAlpha;
      ring.materials[1].opacity = 0.16 * ringAlpha;
      ring.materials[2].opacity = 0.24 * ringAlpha;
    }

    // Subtle organic drift on 260 brass/bone dust motes
    for (let i = 0; i < MOTE_COUNT; i += 1) {
      const idx = i * 3;
      const bx = moteBasePositions[idx];
      const by = moteBasePositions[idx + 1];
      moteLivePositions[idx] = bx + Math.sin(elapsed * 0.35 + i * 0.7) * 0.14;
      moteLivePositions[idx + 1] = by + Math.cos(elapsed * 0.28 + i * 0.5) * 0.16;
    }
    motePosAttr.needsUpdate = true;

    for (const shaft of volumetricShafts) {
      const dist = camZ - shaft.z;
      const nearFade = smoothstep(1.5, 6.5, dist);
      const farFade = 1.0 - smoothstep(18.0, 34.0, dist);
      shaft.mat.uniforms.uTime.value = elapsed + shaft.idx * 7.3;
      shaft.mat.uniforms.uOpacity.value = clamp(nearFade * farFade, 0, 1) * (isNarrow ? 0.065 : 0.11);
    }

    renderer.render(scene, camera);
  }

  function getCameraZ() {
    return currentCameraZ;
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    canvas.removeEventListener('webglcontextlost', handleContextLost, false);

    for (const geo of disposableGeometries) {
      geo.dispose();
    }
    for (const mat of disposableMaterials) {
      mat.dispose();
    }
    for (const tex of disposableTextures) {
      tex.dispose();
    }
    renderer.dispose();
  }

  return {
    resize,
    render,
    dispose,
    getCameraZ
  };
}
