/**
 * NETZAKH.SPACE — CINEMATIC 2.5D/3D MULTIPLANE ENGINE (netzakh-engine.js)
 *
 * Open-Source Stack Unified on a Single Deterministic Clock:
 *  - Three.js r170 (WebGL2 Renderer + CatmullRomCurve3 Camera Spline + Procedural 3D Sculptures)
 *  - Three.js Post-Processing (EffectComposer + RenderPass + UnrealBloomPass + Custom Archival ShaderPass)
 *  - Lenis Smooth Scroll + GSAP 3 ScrollTrigger (synced cleanly via gsap.ticker with lagSmoothing(0))
 *  - Custom GLSL Shaders (Luma-Keyed Plates, Volumetric God-Rays, GPU Curl-Turbulence Dust)
 *  - Damped Harmonic Spring Physics (Censers, Balance Scales, Camera Gimbal)
 *  - Opt-in Web Audio API Harmonic Sanctuary Drone (zero-click exponential envelopes)
 */

import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { NETZAKH_CONFIG } from "./netzakh-config.js";

gsap.registerPlugin(ScrollTrigger);

/* =========================================================================
   1. DETERMINISTIC DAMPED HARMONIC SPRING (2nd-order ODE)
   ========================================================================= */
class Spring1D {
  constructor(initial = 0, stiffness = 42, damping = 8.5) {
    this.value = initial;
    this.target = initial;
    this.velocity = 0;
    this.stiffness = stiffness;
    this.damping = damping;
  }
  step(dt) {
    const safeDt = Math.min(dt, 0.05);
    const force = (this.target - this.value) * this.stiffness;
    const damp = -this.velocity * this.damping;
    this.velocity += (force + damp) * safeDt;
    this.value += this.velocity * safeDt;
    return this.value;
  }
}

/* =========================================================================
   2. OPT-IN WEB AUDIO SANCTUARY SYNTHESIZER (Zero External Audio Files Needed)
   ========================================================================= */
class SanctuaryAudio {
  constructor(cfg) {
    this.cfg = cfg;
    this.ctx = null;
    this.master = null;
    this.filter = null;
    this.isPlaying = false;
  }

  init() {
    if (this.ctx) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AudioCtx();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.0001;

    this.filter = this.ctx.createBiquadFilter();
    this.filter.type = "lowpass";
    this.filter.frequency.value = 340;
    this.filter.Q.value = 1.4;

    // Gentle stereo delay feedback for stone-chamber ambience
    const delay = this.ctx.createDelay(1.0);
    delay.delayTime.value = 0.42;
    const fb = this.ctx.createGain();
    fb.gain.value = 0.34;
    delay.connect(fb);
    fb.connect(delay);

    this.filter.connect(this.master);
    this.filter.connect(delay);
    delay.connect(this.master);
    this.master.connect(this.ctx.destination);

    // Three warm detuned harmonics (Root D2, Fifth A2, High Fifth D3)
    const ratios = [1.0, 1.498, 2.004, 2.996];
    const gains = [0.42, 0.28, 0.16, 0.09];
    ratios.forEach((ratio, idx) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = idx % 2 === 0 ? "triangle" : "sine";
      osc.frequency.value = this.cfg.baseFrequencyHz * ratio;
      g.gain.value = gains[idx];
      osc.connect(g);
      g.connect(this.filter);
      osc.start();
    });
  }

  toggle() {
    this.init();
    if (this.ctx.state === "suspended") this.ctx.resume();
    const now = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setValueAtTime(Math.max(this.master.gain.value, 0.0001), now);

    if (!this.isPlaying) {
      this.master.gain.exponentialRampToValueAtTime(this.cfg.masterVolume, now + 1.4);
      this.isPlaying = true;
    } else {
      this.master.gain.exponentialRampToValueAtTime(0.0001, now + 0.9);
      this.isPlaying = false;
    }
    return this.isPlaying;
  }

  modulateByDepth(progress, velocity) {
    if (!this.isPlaying || !this.filter || !this.ctx) return;
    const targetFreq = 260 + progress * 240 + Math.min(Math.abs(velocity) * 2.5, 220);
    this.filter.frequency.setTargetAtTime(targetFreq, this.ctx.currentTime, 0.18);
  }
}

/* =========================================================================
   3. PROCEDURAL CANVAS TEXTURE GENERATORS (Fallback When Custom WebP Is Null)
   ========================================================================= */
function createProceduralGateTexture(mode = "arch") {
  const w = 1600, h = 900;
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const ctx = c.getContext("2d");
  ctx.clearRect(0, 0, w, h);

  // Weathered dark basalt gradient
  const stoneGrad = ctx.createLinearGradient(0, 0, 0, h);
  stoneGrad.addColorStop(0, "#1d1b18");
  stoneGrad.addColorStop(0.55, "#151412");
  stoneGrad.addColorStop(1, "#0b0a09");

  ctx.fillStyle = stoneGrad;
  if (mode === "arch") {
    ctx.beginPath();
    ctx.rect(0, 0, w, h);
    ctx.arc(w / 2, h * 0.72, h * 0.56, Math.PI, 0, false);
    ctx.lineTo(w / 2 + h * 0.56, h);
    ctx.lineTo(w / 2 - h * 0.56, h);
    ctx.closePath();
    ctx.fill("evenodd");

    // Engraved brass arch trim
    ctx.strokeStyle = "rgba(176, 145, 88, 0.58)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(w / 2, h * 0.72, h * 0.575, Math.PI * 1.04, -Math.PI * 0.04, false);
    ctx.stroke();

    // Bronze keystone with crisp Hebrew נצח
    ctx.fillStyle = "#2b2419";
    ctx.strokeStyle = "#b09158";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(w / 2 - 72, 22);
    ctx.lineTo(w / 2 + 72, 22);
    ctx.lineTo(w / 2 + 54, 142);
    ctx.lineTo(w / 2 - 54, 142);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#d4b474";
    ctx.font = '500 62px "Frank Ruhl Libre", serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("נצח", w / 2, 84);
  } else {
    // Twin inner colonnade pillars with wide open center
    ctx.fillRect(0, 0, 260, h);
    ctx.fillRect(w - 260, 0, 260, h);
    ctx.fillRect(0, 0, 410, 140);
    ctx.fillRect(w - 410, 0, 410, 140);

    // Subtle brass Kabbalistic inlays on both pillars
    ctx.strokeStyle = "rgba(176, 145, 88, 0.36)";
    ctx.lineWidth = 2;
    [130, w - 130].forEach((cx) => {
      ctx.beginPath();
      ctx.arc(cx, 320, 62, 0, Math.PI * 2);
      ctx.moveTo(cx, 220); ctx.lineTo(cx, 660);
      ctx.stroke();
    });
  }

  // Subtle carved stone joints + root tendrils
  ctx.strokeStyle = "rgba(83, 112, 103, 0.25)";
  ctx.lineWidth = 2;
  for (let y = 120; y < h; y += 95) {
    ctx.beginPath();
    ctx.moveTo(0, y); ctx.lineTo(240, y);
    ctx.moveTo(w - 240, y); ctx.lineTo(w, y);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/* =========================================================================
   4. PROCEDURAL 3D ARCHIVAL SCULPTURES (Rendered When Custom WebP Is Null)
   ========================================================================= */
function buildBrassMaterials() {
  return {
    brass: new THREE.MeshStandardMaterial({
      color: 0xb09158, metalness: 0.78, roughness: 0.38,
    }),
    verdigris: new THREE.MeshStandardMaterial({
      color: 0x4b685f, metalness: 0.55, roughness: 0.58,
    }),
    ember: new THREE.MeshBasicMaterial({
      color: 0xefb866, transparent: true, opacity: 0.92,
    }),
    lineBrass: new THREE.LineBasicMaterial({
      color: 0xb09158, transparent: true, opacity: 0.45,
    }),
    lineVerdigris: new THREE.LineBasicMaterial({
      color: 0x537067, transparent: true, opacity: 0.35,
    }),
  };
}

function buildArmillarySculpture(mats) {
  const group = new THREE.Group();
  const rings = [
    { r: 2.35, t: 0.045, rx: 0.3, ry: 0.1 },
    { r: 2.02, t: 0.036, rx: 1.1, ry: 0.6 },
    { r: 1.68, t: 0.032, rx: -0.7, ry: 1.2 },
    { r: 1.32, t: 0.025, rx: 0.4, ry: -0.9 },
  ];
  group.userData.rings = rings.map((cfg, i) => {
    const m = new THREE.Mesh(
      new THREE.TorusGeometry(cfg.r, cfg.t, 16, 96),
      i % 2 === 0 ? mats.brass : mats.verdigris
    );
    m.rotation.set(cfg.rx, cfg.ry, 0);
    group.add(m);
    return m;
  });
  // Eclipsed dark core + golden corona
  const core = new THREE.Mesh(
    new THREE.SphereGeometry(0.46, 32, 32),
    new THREE.MeshStandardMaterial({ color: 0x0b0a09, metalness: 0.4, roughness: 0.7 })
  );
  const corona = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.02, 12, 64), mats.ember);
  group.add(core, corona);
  return group;
}

function buildEtzChaimSculpture(mats) {
  const group = new THREE.Group();
  const nodes = [
    [0, 2.3, 0], [-1.05, 1.55, 0], [1.05, 1.55, 0],
    [-1.05, 0.55, 0], [1.05, 0.55, 0], [0, 0.0, 0],
    [-1.05, -0.75, 0], [1.05, -0.75, 0], // Index 7 = Netzakh (lower right)
    [0, -1.35, 0], [0, -2.25, 0],
  ];
  const edges = [
    [0,1],[0,2],[1,2],[1,3],[2,4],[3,4],[1,5],[2,5],[3,5],[4,5],
    [3,6],[4,7],[5,6],[5,7],[6,7],[5,8],[6,8],[7,8],[6,9],[7,9],[8,9],[0,5],
  ];

  // Outer brass astrolabe halo
  group.add(new THREE.Mesh(new THREE.TorusGeometry(2.65, 0.022, 12, 96), mats.brass));

  // Connecting Sefirot paths
  const linePts = [];
  edges.forEach(([a, b]) => {
    linePts.push(new THREE.Vector3(...nodes[a]), new THREE.Vector3(...nodes[b]));
  });
  const lineGeo = new THREE.BufferGeometry().setFromPoints(linePts);
  group.add(new THREE.LineSegments(lineGeo, mats.lineBrass));

  // 10 Sefirot rings (7th Sephirah = Netzakh glows in candlelit ochre)
  nodes.forEach((pos, idx) => {
    const isNetzakh = idx === 7;
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(isNetzakh ? 0.34 : 0.24, isNetzakh ? 0.045 : 0.028, 14, 48),
      isNetzakh ? mats.ember : mats.brass
    );
    ring.position.set(...pos);
    group.add(ring);
    if (isNetzakh) {
      const glow = new THREE.PointLight(0xd9a24e, 2.8, 7.5);
      glow.position.set(pos[0], pos[1], 0.6);
      group.add(glow);
      group.userData.netzakhGlow = glow;
    }
  });
  return group;
}

function buildScalesSculpture(mats) {
  const group = new THREE.Group();
  group.add(new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.024, 12, 96), mats.verdigris));

  const beamGroup = new THREE.Group();
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 3.2, 16), mats.brass);
  beam.rotation.z = Math.PI / 2;
  beamGroup.add(beam);

  [-1.45, 1.45].forEach((x) => {
    const pan = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.32, 0.14, 24), mats.brass);
    pan.position.set(x, -1.05, 0);
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.05, 8), mats.verdigris);
    chain.position.set(x, -0.52, 0);
    beamGroup.add(pan, chain);
  });

  group.add(beamGroup);
  group.userData.beam = beamGroup;
  return group;
}

/* =========================================================================
   5. INLINE GLSL SHADERS (Matches assets/shaders/*.glsl)
   ========================================================================= */
const ARCHIVAL_POST_SHADER = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uGrainAmount: { value: NETZAKH_CONFIG.postProcessing.grainAmount },
    uVignetteStrength: { value: NETZAKH_CONFIG.postProcessing.vignetteStrength },
    uAberration: { value: NETZAKH_CONFIG.postProcessing.chromaticAberration },
    uWarmth: { value: NETZAKH_CONFIG.postProcessing.warmth },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uGrainAmount;
    uniform float uVignetteStrength;
    uniform float uAberration;
    uniform float uWarmth;
    varying vec2 vUv;

    float hash12(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    void main() {
      vec2 centered = vUv - 0.5;
      float dist = length(centered);
      vec2 offset = centered * uAberration * dist * dist;

      float r = texture2D(tDiffuse, vUv + offset).r;
      float g = texture2D(tDiffuse, vUv).g;
      float b = texture2D(tDiffuse, vUv - offset).b;
      vec3 col = vec3(r, g, b);

      float luma = dot(col, vec3(0.299, 0.587, 0.114));
      vec3 warmTint = vec3(1.0 + uWarmth * 0.08, 1.0 + uWarmth * 0.02, 1.0 - uWarmth * 0.06);
      col = mix(col, col * warmTint, smoothstep(0.03, 0.55, luma));

      float grain = (hash12(vUv * vec2(1280.0, 720.0) + fract(uTime * 17.13)) - 0.5) * uGrainAmount;
      col += grain * (0.35 + 0.65 * luma);

      float vig = smoothstep(1.18, 0.34, dist * (1.0 + uVignetteStrength));
      col *= mix(1.0 - uVignetteStrength * 0.62, 1.0, vig);

      gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
    }
  `,
};

const LUMA_PLATE_VERT = `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;

const LUMA_PLATE_FRAG = `
  uniform sampler2D uMap;
  uniform float uOpacity;
  uniform float uBlackCut;
  uniform float uFeather;
  varying vec2 vUv;
  void main() {
    vec4 tex = texture2D(uMap, vUv);
    float peak = max(tex.r, max(tex.g, tex.b));
    float lumaAlpha = smoothstep(uBlackCut, uBlackCut + 0.15, peak);
    vec2 centered = (vUv - 0.5) * 2.0;
    float dist = length(centered * vec2(0.94, 1.06));
    float edgeMask = 1.0 - smoothstep(uFeather, 1.0, dist);
    float alpha = lumaAlpha * edgeMask * uOpacity;
    if (alpha < 0.008) discard;
    gl_FragColor = vec4(tex.rgb, alpha);
  }
`;

const VOLUMETRIC_RAY_FRAG = `
  uniform float uTime;
  uniform vec3 uColor;
  uniform float uOpacity;
  varying vec2 vUv;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
  float noise(vec2 p) {
    vec2 i = floor(p); vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i+vec2(1.,0.)), f.x),
               mix(hash(i+vec2(0.,1.)), hash(i+vec2(1.,1.)), f.x), f.y);
  }
  float fbm(vec2 p) {
    float v = 0.0; float a = 0.5;
    for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.04; a *= 0.5; }
    return v;
  }
  void main() {
    float beam = smoothstep(0.0, 0.45, vUv.x) * smoothstep(1.0, 0.55, vUv.x);
    float vFade = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.18, vUv.y);
    float wisps = fbm(vec2(vUv.x * 3.6 + uTime * 0.04, vUv.y * 2.3 - uTime * 0.07));
    gl_FragColor = vec4(uColor, beam * vFade * (0.45 + 0.55 * wisps) * uOpacity);
  }
`;

const CURL_PARTICLES_VERT = `
  uniform float uTime;
  uniform float uVelocity;
  uniform float uPixelRatio;
  attribute float aScale;
  attribute float aPhase;
  attribute vec3 aColor;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    vColor = aColor;
    vec3 pos = position;
    float t = uTime * 0.35 + aPhase;
    pos.x += sin(t * 1.1 + pos.z * 0.14) * 0.42;
    pos.y += cos(t * 0.85 + pos.x * 0.2) * 0.35;
    pos.z += clamp(uVelocity * 0.025, -1.6, 1.6) * (0.5 + aScale);
    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPos;
    float flicker = 0.45 + 0.55 * sin(uTime * 1.6 + aPhase * 3.1);
    float depthFade = smoothstep(-78.0, -30.0, mvPos.z) * smoothstep(-0.8, -4.5, mvPos.z);
    vAlpha = flicker * depthFade * 0.72;
    gl_PointSize = clamp((aScale * 26.0 * uPixelRatio) / max(-mvPos.z, 1.0), 1.0, 14.0);
  }
`;

const CURL_PARTICLES_FRAG = `
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float soft = smoothstep(0.5, 0.08, d);
    if (soft * vAlpha < 0.01) discard;
    gl_FragColor = vec4(vColor, soft * vAlpha);
  }
`;

/* =========================================================================
   6. MAIN ENGINE INITIALIZATION & UNIFIED LENIS + GSAP + THREE.JS TICKER
   ========================================================================= */
export function initNetzakhEngine(userOverrides = {}) {
  const cfg = structuredClone(NETZAKH_CONFIG);
  Object.assign(cfg, userOverrides);

  const canvas = document.getElementById("webgl-stage");
  const runway = document.getElementById("tunnel-runway");
  const preloader = document.getElementById("preloader");
  const loaderPct = document.getElementById("loader-pct");
  const loaderBar = document.getElementById("loader-bar");
  const readingBar = document.getElementById("reading-progress");
  const depthZEl = document.getElementById("hud-depth-z");
  const depthVelEl = document.getElementById("hud-depth-vel");
  const waypointCards = Array.from(document.querySelectorAll(".waypoint-card"));
  const depthDots = Array.from(document.querySelectorAll(".depth-dot"));

  const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  let isCalm = reducedMotionQuery.matches || cfg.quality === "calm";

  // --- Lenis Smooth Scroll synced directly into GSAP Ticker (zero jitter!) ---
  const lenis = new Lenis({
    lerp: isCalm ? 1 : cfg.motion.lenisLerp,
    wheelMultiplier: cfg.motion.wheelMultiplier,
    smoothWheel: !isCalm,
  });

  lenis.on("scroll", ScrollTrigger.update);
  gsap.ticker.lagSmoothing(0);

  // --- Three.js Scene, Fog, Camera & Post-Processing Composer ---
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x060605);
  scene.fog = new THREE.FogExp2(0x060605, 0.042);

  const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.1, 140);
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: cfg.quality === "cinematic",
    powerPreference: "high-performance",
  });
  const getDPR = () => Math.min(window.devicePixelRatio || 1, cfg.quality === "cinematic" ? 2 : 1.35);
  renderer.setPixelRatio(getDPR());
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  // Post-Processing Pipeline (EffectComposer -> Render -> Bloom -> Archival Grain/Vignette -> Output)
  const composer = new EffectComposer(renderer);
  const renderPass = new RenderPass(scene, camera);
  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(window.innerWidth, window.innerHeight),
    cfg.postProcessing.bloomStrength,
    cfg.postProcessing.bloomRadius,
    cfg.postProcessing.bloomThreshold
  );
  const archivalPass = new ShaderPass(ARCHIVAL_POST_SHADER);
  const outputPass = new OutputPass();
  composer.addPass(renderPass);
  composer.addPass(bloomPass);
  composer.addPass(archivalPass);
  composer.addPass(outputPass);

  // Warm candlelit chiaroscuro lighting
  scene.add(new THREE.AmbientLight(0x3a342a, 0.9));
  const keyLight = new THREE.DirectionalLight(0xe0be82, 1.55);
  keyLight.position.set(4, 8, 10);
  scene.add(keyLight);
  const rimLight = new THREE.DirectionalLight(0x5b7f75, 0.85);
  rimLight.position.set(-6, -3, -12);
  scene.add(rimLight);

  // 3D Catmull-Rom Spline Camera Path
  const spline = new THREE.CatmullRomCurve3(
    cfg.splinePoints.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
    false,
    "catmullrom",
    0.45
  );

  // Loading Manager for Seamless Preloader Gate
  const manager = new THREE.LoadingManager();
  let loadedFinished = false;
  const finishLoader = () => {
    if (loadedFinished) return;
    loadedFinished = true;
    if (loaderPct) loaderPct.textContent = "100%";
    if (loaderBar) loaderBar.style.width = "100%";
    setTimeout(() => preloader && preloader.classList.add("is-ready"), 220);
  };
  manager.onProgress = (_url, l, t) => {
    const pct = Math.round((l / Math.max(1, t)) * 100);
    if (loaderPct) loaderPct.textContent = `${pct}%`;
    if (loaderBar) loaderBar.style.width = `${pct}%`;
  };
  manager.onLoad = finishLoader;
  const texLoader = new THREE.TextureLoader(manager);

  const mats = buildBrassMaterials();
  const dynamicPlates = [];
  const sculptures = [];

  // Helper: mount either custom uploaded/repo WebP or procedural 3D sculpture/cutout
  const mountCutout = (url, fallbackMode, z, w, h) => {
    const tex = url ? texLoader.load(url) : createProceduralGateTexture(fallbackMode);
    if (url) tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.MeshBasicMaterial({
      map: tex, transparent: true, opacity: 1, depthWrite: false, fog: true,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    mesh.position.set(0, 0.1, z);
    scene.add(mesh);
    dynamicPlates.push({ mesh, mat, z, type: "cutout" });
  };

  const mountStation = (url, fallbackBuilder, z, y = 0.55) => {
    if (url) {
      const tex = texLoader.load(url);
      tex.colorSpace = THREE.SRGBColorSpace;
      const mat = new THREE.ShaderMaterial({
        uniforms: {
          uMap: { value: tex },
          uOpacity: { value: 1.0 },
          uBlackCut: { value: 0.03 },
          uFeather: { value: 0.74 },
        },
        vertexShader: LUMA_PLATE_VERT,
        fragmentShader: LUMA_PLATE_FRAG,
        transparent: true,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(10.2, 5.74), mat);
      mesh.position.set(0, y, z);
      scene.add(mesh);
      dynamicPlates.push({ mesh, mat, z, type: "emblem" });
    } else {
      const obj = fallbackBuilder(mats);
      obj.position.set(0, y, z);
      scene.add(obj);
      sculptures.push({ obj, z });
    }
  };

  // Assemble the Interleaved 2.5D/3D Sanctuary Corridor
  mountCutout(cfg.assets.gateForeground, "arch", -1.2, 16.5, 9.28);
  mountStation(cfg.assets.emblemKashrut, buildArmillarySculpture, -15.5, 0.5);
  if (cfg.assets.midgroundShards) {
    mountCutout(cfg.assets.midgroundShards, "colonnade", -24.0, 15.2, 8.55);
  }
  mountStation(cfg.assets.emblemChuppah, buildEtzChaimSculpture, -31.5, 0.45);
  mountCutout(cfg.assets.deepColonnade, "colonnade", -40.5, 16.0, 9.0);
  mountStation(cfg.assets.emblemNetzakhTree, buildEtzChaimSculpture, -49.0, 0.45);
  mountStation(cfg.assets.emblemTzedek, buildScalesSculpture, -63.0, 0.4);

  // Volumetric God-Ray Moonlight Shafts
  const rayUniforms = {
    uTime: { value: 0 },
    uColor: { value: new THREE.Color(0x9fb3b5) },
    uOpacity: { value: 0.14 },
  };
  const rayMat = new THREE.ShaderMaterial({
    uniforms: rayUniforms,
    vertexShader: LUMA_PLATE_VERT,
    fragmentShader: VOLUMETRIC_RAY_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  [-9, -27, -45].forEach((rz, idx) => {
    const ray = new THREE.Mesh(new THREE.PlaneGeometry(10, 16), rayMat);
    ray.position.set(idx % 2 === 0 ? -1.4 : 1.6, 2.2, rz);
    ray.rotation.z = idx % 2 === 0 ? -0.32 : 0.28;
    scene.add(ray);
  });

  // Procedural 3D Brass Astrolabe Rings Spaced Along the Corridor
  const astrolabeRings = [-8, -22, -36, -54].map((z, i) => {
    const r = 4.9 + (i % 2) * 1.1;
    const pts = [];
    for (let s = 0; s <= 96; s++) {
      const a = (s / 96) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0));
    }
    const loop = new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(pts),
      i % 2 === 0 ? mats.lineBrass : mats.lineVerdigris
    );
    loop.position.set(0, 0.25, z);
    scene.add(loop);
    return loop;
  });

  // 950-Particle GPU Curl-Turbulence Dust & Ember Field
  const pCount = cfg.quality === "cinematic" ? 950 : 420;
  const pPos = new Float32Array(pCount * 3);
  const pScale = new Float32Array(pCount);
  const pPhase = new Float32Array(pCount);
  const pCol = new Float32Array(pCount * 3);
  const cWarm = new THREE.Color(0xcfa45a);
  const cCool = new THREE.Color(0x88a2a6);

  for (let i = 0; i < pCount; i++) {
    pPos[i * 3 + 0] = (Math.random() - 0.5) * 26;
    pPos[i * 3 + 1] = (Math.random() - 0.5) * 15;
    pPos[i * 3 + 2] = 7 - Math.random() * 78;
    pScale[i] = 0.4 + Math.random() * 1.3;
    pPhase[i] = Math.random() * Math.PI * 2;
    const c = Math.random() > 0.45 ? cWarm : cCool;
    pCol[i * 3 + 0] = c.r;
    pCol[i * 3 + 1] = c.g;
    pCol[i * 3 + 2] = c.b;
  }

  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
  pGeo.setAttribute("aScale", new THREE.BufferAttribute(pScale, 1));
  pGeo.setAttribute("aPhase", new THREE.BufferAttribute(pPhase, 1));
  pGeo.setAttribute("aColor", new THREE.BufferAttribute(pCol, 3));

  const particleUniforms = {
    uTime: { value: 0 },
    uVelocity: { value: 0 },
    uPixelRatio: { value: getDPR() },
  };
  const dustPoints = new THREE.Points(
    pGeo,
    new THREE.ShaderMaterial({
      uniforms: particleUniforms,
      vertexShader: CURL_PARTICLES_VERT,
      fragmentShader: CURL_PARTICLES_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  scene.add(dustPoints);

  // If no external textures were queued, release preloader smoothly
  setTimeout(finishLoader, 450);

  // Harmonic Springs for Gimbal & Depth Progress
  const springX = new Spring1D(0, cfg.motion.springStiffness, cfg.motion.springDamping);
  const springY = new Spring1D(0, cfg.motion.springStiffness, cfg.motion.springDamping);
  const audio = new SanctuaryAudio(cfg.audio);

  window.addEventListener("pointermove", (e) => {
    if (isCalm) return;
    springX.target = (e.clientX / window.innerWidth - 0.5) * 2;
    springY.target = (e.clientY / window.innerHeight - 0.5) * 2;
  }, { passive: true });

  // Scroll Progress Driven by GSAP ScrollTrigger on #tunnel-runway
  const state = { tunnelP: 0, pageP: 0, velocity: 0 };

  ScrollTrigger.create({
    trigger: runway,
    start: "top top",
    end: "bottom bottom",
    scrub: true,
    onUpdate: (self) => {
      state.tunnelP = self.progress;
      state.velocity = self.getVelocity() / 1000;
    },
  });

  // Clickable Depth Rail Navigation
  depthDots.forEach((btn) => {
    btn.addEventListener("click", () => {
      const targetP = parseFloat(btn.dataset.target || "0");
      if (targetP >= 1) {
        const archive = document.getElementById("archive-index");
        if (archive) lenis.scrollTo(archive, { duration: 1.4 });
      } else {
        const y = runway.offsetTop + targetP * (runway.offsetHeight - window.innerHeight);
        lenis.scrollTo(y, { duration: 1.35 });
      }
    });
  });

  // Resize Handling
  const handleResize = () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(getDPR());
    renderer.setSize(w, h);
    composer.setSize(w, h);
    particleUniforms.uPixelRatio.value = getDPR();
  };
  window.addEventListener("resize", handleResize, { passive: true });

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const smoothstep = (e0, e1, x) => {
    const t = clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
  };

  let lastTime = performance.now();

  // Unified Render Tick Bound to GSAP Ticker
  gsap.ticker.add((timeSec) => {
    const now = performance.now();
    const dt = (now - lastTime) / 1000;
    lastTime = now;

    lenis.raf(timeSec * 1000);

    const maxPageScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    state.pageP = clamp(window.scrollY / maxPageScroll, 0, 1);
    if (readingBar) readingBar.style.width = `${(state.pageP * 100).toFixed(2)}%`;

    // Fade WebGL canvas gracefully into a subtle atmospheric backdrop once past the tunnel
    const exitFade = 1.0 - smoothstep(0.94, 1.0, state.tunnelP) * 0.84;
    canvas.style.opacity = exitFade.toFixed(3);

    // Step harmonic springs
    const gx = isCalm ? 0 : springX.step(dt);
    const gy = isCalm ? 0 : springY.step(dt);

    // Sample Catmull-Rom 3D Spline + LookAhead Target
    const p = clamp(state.tunnelP, 0, 0.999);
    const camPos = spline.getPointAt(p);
    const lookPos = spline.getPointAt(Math.min(0.9999, p + 0.06));

    camera.position.set(
      camPos.x + gx * 0.65,
      camPos.y - gy * 0.38,
      camPos.z
    );
    camera.lookAt(
      lookPos.x + gx * 0.2,
      lookPos.y - gy * 0.18,
      lookPos.z - 6.0
    );

    // Subtle flight banking & velocity-reactive FOV breathing
    if (!isCalm) {
      const bank = clamp((lookPos.x - camPos.x) * cfg.motion.cameraBanking * 2.2 - gx * cfg.motion.pointerGimbal, -0.08, 0.08);
      camera.rotation.z += bank;
      const targetFov = 48 + Math.min(Math.abs(state.velocity) * 2.2, 5.5);
      camera.fov += (targetFov - camera.fov) * 0.08;
      camera.updateProjectionMatrix();
    }

    // Update Uniforms
    rayUniforms.uTime.value = timeSec;
    particleUniforms.uTime.value = timeSec;
    particleUniforms.uVelocity.value += (state.velocity - particleUniforms.uVelocity.value) * 0.08;
    archivalPass.uniforms.uTime.value = timeSec;

    // Update Depth Plates & Cutouts
    for (const item of dynamicPlates) {
      const dist = camera.position.z - item.z;
      if (item.type === "cutout") {
        item.mat.opacity = clamp(smoothstep(0.2, 2.5, dist) * (1 - smoothstep(24, 38, dist)), 0, 1);
      } else {
        item.mat.uniforms.uOpacity.value = clamp(smoothstep(2.6, 6.5, dist) * (1 - smoothstep(14, 28, dist)), 0, 1);
      }
    }

    // Animate Procedural 3D Sculptures
    for (const sc of sculptures) {
      if (sc.obj.userData.rings) {
        sc.obj.userData.rings.forEach((ring, i) => {
          ring.rotation.x += dt * (i % 2 === 0 ? 0.14 : -0.11);
          ring.rotation.y += dt * (0.09 + i * 0.03);
        });
      }
      if (sc.obj.userData.netzakhGlow) {
        sc.obj.userData.netzakhGlow.intensity = 2.4 + Math.sin(timeSec * 2.3) * 0.65;
      }
      if (sc.obj.userData.beam) {
        sc.obj.userData.beam.rotation.z = Math.sin(timeSec * 0.85) * 0.075 + clamp(state.velocity * 0.03, -0.12, 0.12);
      }
    }

    astrolabeRings.forEach((loop, idx) => {
      loop.rotation.z = (idx % 2 === 0 ? 1 : -1) * (timeSec * 0.045 + p * 1.8);
    });

    // Synchronize HUD Telemetry & HTML Waypoints
    if (depthZEl) depthZEl.textContent = `Z ${Math.abs(camera.position.z - 7.5).toFixed(1).padStart(4, "0")}m`;
    if (depthVelEl) depthVelEl.textContent = `VEL ${Math.abs(state.velocity).toFixed(2)}`;

    let activeDot = 0;
    waypointCards.forEach((card, idx) => {
      const s = parseFloat(card.dataset.start);
      const pk = parseFloat(card.dataset.peak);
      const e = parseFloat(card.dataset.end);
      const fadeIn = smoothstep(s, pk, state.tunnelP);
      const fadeOut = 1.0 - smoothstep(pk + 0.04, e, state.tunnelP);
      const op = clamp(fadeIn * fadeOut, 0, 1);
      const yOff = (1 - fadeIn) * 26 - (1 - fadeOut) * 22;

      card.style.opacity = op.toFixed(4);
      card.style.transform = `translate3d(0, ${yOff.toFixed(2)}px, 0)`;
      card.classList.toggle("is-active", op > 0.5);
      if (op > 0.45) activeDot = idx;
    });
    if (state.tunnelP > 0.96) activeDot = depthDots.length - 1;
    depthDots.forEach((d, i) => d.classList.toggle("is-active", i === activeDot));

    audio.modulateByDepth(state.tunnelP, state.velocity);

    // Render Through Post-Processing Composer (or Direct Renderer in Balanced/Calm Mode)
    if (cfg.postProcessing.enabled && !isCalm) {
      composer.render();
    } else {
      renderer.render(scene, camera);
    }
  });

  // Expose Clean Public API for Director Studio Drawer & External Controls
  return {
    cfg,
    lenis,
    toggleAudio: () => audio.toggle(),
    setTheme: (themeName) => {
      cfg.theme = themeName;
      document.documentElement.dataset.theme = themeName;
    },
    setCalmMode: (calm) => {
      isCalm = calm;
      document.documentElement.classList.toggle("is-calm", calm);
    },
    setPostParam: (key, val) => {
      if (key === "bloomStrength") bloomPass.strength = val;
      if (key === "grainAmount") archivalPass.uniforms.uGrainAmount.value = val;
      if (key === "vignetteStrength") archivalPass.uniforms.uVignetteStrength.value = val;
      if (key === "fogDensity") scene.fog.density = val;
      if (key === "postEnabled") cfg.postProcessing.enabled = val;
    },
    exportConfigJSON: () => JSON.stringify(cfg, null, 2),
  };
}
