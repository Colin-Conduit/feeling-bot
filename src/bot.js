import * as THREE from 'three';
import { FEELINGS, BASE_FEELING, mergeDeep, resolveFeeling, blendFeelings, findFeeling } from './feelings.js';
import { defaultParams, coerceParam, isParam } from './params.js';
import { CONFIG_VERSION, normalizeConfig, feelingFromConfig, changedParams } from './config.js';
import * as S from './shaders.js';

// Head units: the head is 2 tall. See feelings.js.
const SPACING = 0.045; // distance between the bumps of the dot grid
const HEAD_W = 0.72; // half head width at "Head width 1×"
const BALL_R = 0.535; // ball radius at "Ball size 0.7×"
const BALL_C = new THREE.Vector3(0, -0.1, 0);
const PIVOT_Y = -0.85; // where the neck holds the head
const FEELING_SECONDS = 0.75;
// Morph spring: about 1.1 s to settle, a touch of overshoot, keeps its
// velocity when the target flips mid-way (Space pressed twice quickly).
const MORPH_STIFFNESS = 10;
const MORPH_DAMPING = 2 * Math.sqrt(MORPH_STIFFNESS) * 0.82;
// Coming back from the ball, the body draws in once the head is mostly re-formed.
const REVEAL_START = 0.6; // morph progress below which the draw-in starts
const REVEAL_SECONDS = 0.85;
const RETRACT_SECONDS = 0.35; // pulled back up if Space is pressed mid draw-in
const EYE_MARGIN = 1.9; // eye quad size relative to the eye, room for the glow

// Neck and shoulders, as [y, half width, half depth] from the chin down.
const PROFILE = [
  [0.15, 0.38, 0.36], // hidden inside the head; keeps the neck joined while it sinks
  [-0.35, 0.4, 0.38],
  [-1.0, 0.41, 0.39],
  [-1.25, 0.42, 0.4],
  [-1.4, 0.47, 0.44],
  [-1.55, 0.62, 0.5],
  [-1.75, 0.92, 0.57],
  [-1.95, 1.27, 0.63],
  [-2.15, 1.6, 0.67],
  [-2.35, 1.83, 0.7],
  [-2.6, 1.95, 0.72],
  [-3.0, 2.0, 0.72],
  [-3.6, 2.02, 0.72],
  [-4.2, 2.03, 0.72],
];
const BODY_TOP = 0.15;
const BODY_BOTTOM = -4.2;

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smoother = (t) => t * t * t * (t * (t * 6 - 15) + 10);
const damp = (cur, target, rate, dt) => cur + (target - cur) * (1 - Math.exp(-rate * dt));

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}

/** Half width, half depth and squareness of the body at height y. */
function profileAt(y) {
  const P = PROFILE;
  let i = 0;
  while (i < P.length - 2 && y < P[i + 1][0]) i++;
  const a = P[Math.max(0, i - 1)];
  const b = P[i];
  const c = P[i + 1];
  const d = P[Math.min(P.length - 1, i + 2)];
  const t = clamp((y - b[0]) / (c[0] - b[0]), 0, 1);
  const w = catmull(a[1], b[1], c[1], d[1], t);
  const z = catmull(a[2], b[2], c[2], d[2], t);
  const sq = 2 + 0.7 * clamp((-y - 1.4) / 1.0, 0, 1);
  return [w, z, sq];
}

/** A point on the body surface. theta 0 faces the camera. */
function bodyPoint(theta, y) {
  const [w, z, sq] = profileAt(y);
  const s = Math.sin(theta);
  const c = Math.cos(theta);
  const e = 2 / sq;
  // The neck sits behind the chin; it comes forward as it meets the shoulders.
  const back = -0.17 * (1 - clamp((-y - 1.15) / 0.55, 0, 1));
  const depth = z * (1 - 0.22 * (1 - clamp((-y - 1.15) / 0.55, 0, 1)));
  return [w * Math.sign(s) * Math.abs(s) ** e, y, back + depth * Math.sign(c) * Math.abs(c) ** e];
}

function bodyNormal(theta, y) {
  const p = bodyPoint(theta, y);
  const a = bodyPoint(theta + 0.002, y);
  const b = bodyPoint(theta, y - 0.002);
  const u = [a[0] - p[0], a[1] - p[1], a[2] - p[2]];
  const v = [b[0] - p[0], b[1] - p[1], b[2] - p[2]];
  let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const back = -0.17 * (1 - clamp((-y - 1.15) / 0.55, 0, 1));
  if (n[0] * p[0] + n[2] * (p[2] - back) < 0) n = n.map((x) => -x);
  const l = Math.hypot(...n) || 1;
  return n.map((x) => x / l);
}

// Deterministic random so every bot looks the same.
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Points for the accents: every kind gets the same number of slots. */
function accentGeometry() {
  const n = S.ACCENT_KINDS * S.ACCENT_PER_KIND;
  const kind = new Float32Array(n);
  const idx = new Float32Array(n);
  const seed = new Float32Array(n * 4);
  const r = rng(7);
  for (let i = 0; i < n; i++) {
    kind[i] = Math.floor(i / S.ACCENT_PER_KIND);
    idx[i] = (i % S.ACCENT_PER_KIND) / S.ACCENT_PER_KIND;
    for (let j = 0; j < 4; j++) seed[i * 4 + j] = r();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute('aKind', new THREE.BufferAttribute(kind, 1));
  g.setAttribute('aIdx', new THREE.BufferAttribute(idx, 1));
  g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
  return g;
}

/** A unit cone: base ring at y=0 (radius 1), tip at y=1. */
function coneGeometry(segments = 6) {
  const pos = [];
  for (let i = 0; i < segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    pos.push(Math.cos(a), 0, Math.sin(a));
  }
  pos.push(0, 1, 0);
  const idx = [];
  for (let i = 0; i < segments; i++) idx.push(i, (i + 1) % segments, segments);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}

function instanced(cone, attrs, count) {
  const g = new THREE.InstancedBufferGeometry();
  g.index = cone.index;
  g.setAttribute('position', cone.getAttribute('position'));
  for (const [name, [data, size]] of Object.entries(attrs)) g.setAttribute(name, new THREE.InstancedBufferAttribute(data, size));
  g.instanceCount = count;
  return g;
}

function headSpikeGeometry(cone) {
  const rand = rng(7);
  const dirs = [];
  const step = SPACING / 0.82;
  let row = 0;
  for (let phi = -Math.PI / 2 + step / 2; phi < Math.PI / 2; phi += step, row++) {
    const n = Math.max(1, Math.round((2 * Math.PI * Math.cos(phi)) / step));
    for (let j = 0; j < n; j++) {
      const th = (2 * Math.PI * (j + (row % 2) * 0.5)) / n;
      dirs.push(Math.cos(phi) * Math.sin(th), Math.sin(phi), Math.cos(phi) * Math.cos(th));
    }
  }
  const count = dirs.length / 3;
  const r = new Float32Array(count * 4).map(() => rand());
  return instanced(cone, { aDir: [new Float32Array(dirs), 3], aRand: [r, 4] }, count);
}

function bodySurfaceGeometry() {
  const rows = 170;
  const cols = 144;
  const pos = [];
  const nor = [];
  for (let i = 0; i <= rows; i++) {
    const y = BODY_TOP + (BODY_BOTTOM - BODY_TOP) * (i / rows);
    for (let j = 0; j <= cols; j++) {
      const th = (j / cols) * Math.PI * 2;
      pos.push(...bodyPoint(th, y));
      nor.push(...bodyNormal(th, y));
    }
  }
  const idx = [];
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < cols; j++) {
      const a = i * (cols + 1) + j;
      const b = a + cols + 1;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}

function bodySpikeGeometry(cone) {
  const rand = rng(11);
  const pos = [];
  const nor = [];
  // Rows evenly spaced along the outline, so sloping shoulders get as many as the neck.
  let y = BODY_TOP - SPACING * 0.5;
  let row = 0;
  while (y > BODY_BOTTOM) {
    const N = 360;
    const ring = [];
    let per = 0;
    for (let k = 0; k <= N; k++) {
      const p = bodyPoint((k / N) * Math.PI * 2, y);
      if (k) per += Math.hypot(p[0] - ring[k - 1][0], p[2] - ring[k - 1][2]);
      ring.push(p);
    }
    const count = Math.max(8, Math.round(per / SPACING));
    const phase = rand(); // random start per row, so the grid never lines up into moire
    let acc = 0;
    let k = 0;
    for (let j = 0; j < count; j++) {
      const target = ((j + phase) / count) * per;
      while (k < N && acc + Math.hypot(ring[k + 1][0] - ring[k][0], ring[k + 1][2] - ring[k][2]) < target) {
        acc += Math.hypot(ring[k + 1][0] - ring[k][0], ring[k + 1][2] - ring[k][2]);
        k++;
      }
      const seg = Math.hypot(ring[k + 1][0] - ring[k][0], ring[k + 1][2] - ring[k][2]) || 1;
      const th = ((k + clamp((target - acc) / seg, 0, 1)) / N) * Math.PI * 2;
      pos.push(...bodyPoint(th, y));
      nor.push(...bodyNormal(th, y));
    }
    const [w] = profileAt(y);
    const [w2] = profileAt(y - 0.01);
    const slope = Math.abs(w2 - w) / 0.01;
    y -= SPACING / Math.sqrt(1 + slope * slope);
    row++;
  }
  const count = pos.length / 3;
  const r = new Float32Array(count * 4).map(() => rand());
  return instanced(cone, { aPos: [new Float32Array(pos), 3], aNormal: [new Float32Array(nor), 3], aRand: [r, 4] }, count);
}

function makeUniforms() {
  const v3 = () => ({ value: new THREE.Vector3() });
  const v4 = () => ({ value: new THREE.Vector4() });
  return {
    uTime: { value: 0 },
    uMorph: { value: 0 },
    uJelly: { value: 0 },
    uHeadSize: { value: new THREE.Vector2(HEAD_W, 1) },
    uBallR: { value: BALL_R },
    uBallC: { value: BALL_C.clone() },
    uFlow: { value: 0 },
    uBase: v3(),
    uLayerColor: { value: [0, 1, 2, 3].map(() => new THREE.Vector3()) },
    uLayerA: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) },
    uLayerBias: { value: [0, 1, 2, 3].map(() => new THREE.Vector3()) },
    uBandColor: v3(),
    uBand: v4(),
    uBandB: v4(),
    uTone: v4(),
    uSpacing: { value: SPACING },
    uFuzz: v4(),
    uBallSpikes: v4(),
    uFlicker: { value: 0 },
    uMotion: v4(),
    uCrown: v4(),
    uCrownLean: { value: 0 },
    uJaw: v4(),
    uEyeL: v3(),
    uEyeR: v3(),
    uEyeHole: { value: new THREE.Vector2(1, 1) },
    uNeck: v4(),
    uShoulder: v4(),
    uBodyShape: { value: new THREE.Vector4(1, 1, -2.6, -3.45) },
    uBodyAlpha: { value: 1 },
    uBodyReveal: { value: new THREE.Vector2(-100, 0.7) },
  };
}

/**
 * Create a bot inside `container` (any block element; the canvas fills it).
 *
 * @param {HTMLElement} container
 * @param {object} [options]
 * @param {string|number} [options.feeling] starting feeling (id, name or index)
 * @param {boolean} [options.thinking] start as the small ball
 * @param {object} [options.params] starting parameter values (see params.js)
 * @param {object[]} [options.feelings] replace the built-in feelings
 * @param {'page'|'portrait'} [options.framing] 'page' puts the head right of centre
 *   with room for a title (the demo); 'portrait' centres it.
 * @param {string|null} [options.background] canvas colour, null for transparent
 * @param {boolean} [options.trackWindowPointer] follow the pointer anywhere on the page (default true)
 */
export function createFeelingBot(container, options = {}) {
  if (!container) throw new Error('feeling-bot: createFeelingBot needs a container element');

  const listeners = new Map();
  const emit = (name, detail) => (listeners.get(name) || []).forEach((fn) => fn(detail));

  // Options share their shape with a config, so check them the same way.
  const start = normalizeConfig({ feelings: options.feelings, feeling: options.feeling, params: options.params });
  // `sources` keeps each feeling as it would be written in a config: a
  // built-in id, or the (checked) definition.
  const sources = (start.feelings || FEELINGS.map((f) => f.id)).slice();
  const feelings = sources.map((s) => resolveFeeling(feelingFromConfig(s)));
  let index = Math.max(0, findFeeling(feelings, start.feeling ?? 0));
  let fromState = feelings[index];
  let blendT = 1;
  let state = feelings[index];

  const params = defaultParams();
  Object.assign(params, start.params);

  let thinking = !!options.thinking;
  let morph = thinking ? 1 : 0;
  let morphVel = 0;
  // 'sink': the body slides down out of view (going to the ball, as in the
  // recording). 'grow': it draws itself back in from the chin down (coming
  // back). The mode only flips while the body is fully shown or fully hidden,
  // so reversing mid-way never jumps.
  let bodyMode = thinking ? 'grow' : 'sink';
  let reveal = thinking ? 0 : 1; // how far the 'grow' draw-in has got, 0..1
  const motionQuery = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  const reducedMotion = () => options.reducedMotion ?? !!motionQuery?.matches;
  const framing = options.framing || 'portrait';

  // --- three.js setup -------------------------------------------------------
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
  } catch (err) {
    const msg = document.createElement('p');
    msg.textContent = 'This bot needs WebGL, which this browser has turned off.';
    msg.style.cssText = 'font: 14px system-ui, sans-serif; color: #666; padding: 16px';
    container.appendChild(msg);
    throw err;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(options.background ? new THREE.Color(options.background) : 0x000000, options.background ? 1 : 0);
  const canvas = renderer.domElement;
  canvas.style.cssText = 'display:block;width:100%;height:100%;';
  canvas.setAttribute('aria-hidden', 'true');
  container.appendChild(canvas);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(18, 1, 0.1, 200);
  const U = makeUniforms();

  const mat = (src, extra = {}) =>
    new THREE.ShaderMaterial({ uniforms: U, vertexShader: src.vertex, fragmentShader: src.fragment, ...extra });

  const cone = coneGeometry(6);
  const rig = new THREE.Group();
  const body = new THREE.Group();
  const pivot = new THREE.Group();
  const head = new THREE.Group();
  scene.add(rig);
  rig.add(body, pivot);
  pivot.add(head);

  const mesh = (geo, m, order) => {
    const o = new THREE.Mesh(geo, m);
    o.frustumCulled = false;
    o.renderOrder = order;
    return o;
  };
  const bodyFade = { transparent: true, depthWrite: true };
  body.add(mesh(bodySurfaceGeometry(), mat(S.bodySurface, bodyFade), 0));
  body.add(mesh(bodySpikeGeometry(cone), mat(S.bodySpikes, bodyFade), 1));
  head.add(mesh(new THREE.SphereGeometry(1, 180, 130), mat(S.headSurface), 2));
  head.add(mesh(headSpikeGeometry(cone), mat(S.headSpikes), 3));

  // Accents: a point cloud around the head (see shaders.js).
  const accentU = {
    uAccA: { value: new THREE.Vector4() },
    uAccB: { value: new THREE.Vector4(0, 0, 0, 1) },
    uAccC: { value: new THREE.Vector4(0, 1, 1, 1) },
    uAccColor: { value: new THREE.Color() },
    uAccColor2: { value: new THREE.Color() },
  };
  const accentPoints = new THREE.Points(
    accentGeometry(),
    new THREE.ShaderMaterial({ uniforms: accentU, vertexShader: S.accents.vertex, fragmentShader: S.accents.fragment, transparent: true, depthWrite: false }),
  );
  accentPoints.frustumCulled = false;
  accentPoints.renderOrder = 6;
  scene.add(accentPoints);
  const accentCentre = new THREE.Vector3();

  const eyes = [-1, 1].map((side) => {
    const m = new THREE.ShaderMaterial({
      uniforms: {
        ...U,
        uEyeDir: { value: new THREE.Vector3(0, 0, 1) },
        uEyeAng: { value: new THREE.Vector2(0.1, 0.1) },
        uMargin: { value: EYE_MARGIN },
        uSide: { value: side },
        uShapeA: { value: new THREE.Vector4() },
        uShapeB: { value: new THREE.Vector4() },
      },
      vertexShader: S.eye.vertex,
      fragmentShader: S.eye.fragment,
      transparent: true,
      depthWrite: false,
    });
    const e = mesh(new THREE.PlaneGeometry(2, 2, 22, 22), m, 10);
    head.add(e);
    return { side, mesh: e, u: m.uniforms };
  });

  // Small round lobes that hang under the chin (Deflated).
  const BEADS = [[-0.24, 0.86], [0, 1], [0.24, 0.86]];
  const beads = BEADS.map(([x, s]) => {
    const m = mesh(new THREE.SphereGeometry(1, 28, 20), mat(S.bead), 4);
    m.userData = { x, s };
    head.add(m);
    return m;
  });

  // --- layout ---------------------------------------------------------------
  let width = 1;
  let height = 1;
  let inset = 0;
  let insetTarget = 0;
  const layout = { headX: 0, headY: 0, unit: 1, scale: 1, width: 1, height: 1, inset: 0, compact: false };

  function computeLayout() {
    const W = width;
    const H = height;
    const area = Math.max(1, W - inset);
    let unit;
    let hx;
    let hy;
    let compact = false;
    if (framing === 'page' && area >= 760) {
      const s = Math.min(H / 1080, area / 1000);
      unit = 177 * s;
      hx = area / 2 + 160 * s;
      hy = H * 0.372;
      layout.scale = s;
    } else if (framing === 'page') {
      compact = true;
      unit = Math.min(H / 7, area / 4.6);
      hx = area / 2;
      hy = H * 0.55;
      layout.scale = unit / 177;
    } else {
      unit = Math.min(H / 5.2, area / 4.4);
      hx = area / 2;
      hy = H * 0.4;
      layout.scale = unit / 177;
    }
    Object.assign(layout, { headX: hx, headY: hy, unit, width: W, height: H, inset, compact });
    const dist = H / 2 / unit / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const cx = -(hx - W / 2) / unit;
    const cy = (hy - H / 2) / unit;
    camera.aspect = W / H;
    camera.position.set(cx, cy, dist);
    camera.lookAt(cx, cy, 0);
    camera.near = Math.max(0.1, dist - 20);
    camera.far = dist + 20;
    camera.updateProjectionMatrix();
  }

  function resize() {
    const r = container.getBoundingClientRect();
    width = Math.max(1, Math.round(r.width));
    height = Math.max(1, Math.round(r.height));
    renderer.setSize(width, height, false);
    computeLayout();
    emit('layout', { ...layout });
  }
  const ro = new ResizeObserver(resize);
  ro.observe(container);
  resize();

  // --- pointer --------------------------------------------------------------
  const pointer = { x: 0, y: 0, active: false };
  const onPointer = (e) => {
    const r = container.getBoundingClientRect();
    pointer.x = e.clientX - r.left;
    pointer.y = e.clientY - r.top;
    pointer.active = true;
  };
  const pointerTarget = options.trackWindowPointer === false ? container : window;
  pointerTarget.addEventListener('pointermove', onPointer, { passive: true });

  // --- animation state ------------------------------------------------------
  const rand = rng(Date.now() & 0xffff);
  let time = 0;
  let flow = 3.7;
  let spin = 0;
  let yaw = 0;
  let pitch = 0;
  let nextBlink = 1.5 + rand() * 2;
  let blinkStart = -10;
  let doubleBlink = false;
  let last = performance.now();
  let raf = 0;
  let destroyed = false;
  // Called after every rendered frame (snapshots and recordings hook in here).
  const afterRender = new Set();
  const finite = (v, lo, hi, fallback) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : fallback;
  };
  let timeScale = finite(options.timeScale ?? 1, 0, 10, 1);
  let contextLost = false;
  let motionClock = 0;
  let accentClock = 0;
  let paused = false;
  // A 0..1 "loudness" from outside (a microphone, speech, a chat stream). It
  // livens the spikes, accents and bounce without touching the parameters.
  let energyTarget = 0;
  let energy = 0;
  const pending = new Set(); // cleanup for snapshots and recordings in flight

  const tmp = new THREE.Vector3();

  function applyFeeling(F, dt) {
    const C = F.colors;
    U.uBase.value.fromArray(C.base);
    C.layers.forEach((l, i) => {
      U.uLayerColor.value[i].fromArray(l.color);
      U.uLayerA.value[i].set(l.scale, l.threshold, l.softness, l.speed);
      U.uLayerBias.value[i].fromArray(l.bias);
    });
    U.uBandColor.value.fromArray(C.band.color);
    U.uBand.value.set(C.band.amount, C.band.level, C.band.width, C.band.wave);
    tmp.fromArray(C.band.direction);
    U.uBandB.value.set(tmp.x, tmp.y, tmp.z, C.band.scale);
    U.uTone.value.set(C.saturation, C.wash, C.dots, C.shade);

    const Sp = F.spikes;
    U.uFuzz.value.set(Sp.fuzz, Sp.jitter, Sp.ball, params.bodySpikes);
    U.uFlicker.value = Sp.flicker;
    const calmer = reducedMotion() ? 0.3 : 1;
    const M = Sp.motion;
    motionClock += dt * M.speed * calmer;
    const sm = params.spikeMotion * calmer;
    const live = energy * calmer;
    U.uMotion.value.set(M.wave * sm * (1 + live), (M.pulse + 0.25 * live) * sm, (M.bristle + 0.3 * live) * sm, motionClock);

    // Accents
    const A = F.accents;
    accentClock += dt * A.speed * (reducedMotion() ? 0.4 : 1) * (1 + energy);
    accentU.uAccA.value.set(A.orbit, A.sparkle, A.rings, A.rise);
    accentU.uAccB.value.set(A.fall, A.burst, A.halo, A.size);
    const e = U.uMorph.value;
    const ballScale = Math.max(0.5, U.uBallR.value * 1.1);
    const pixelScale = (canvas.height * 0.5) / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    accentU.uAccC.value.set(accentClock, 1 + (ballScale - 1) * e, params.accents, pixelScale);
    accentU.uAccColor.value.setRGB(A.color[0], A.color[1], A.color[2]);
    accentU.uAccColor2.value.setRGB(A.color2[0], A.color2[1], A.color2[2]);
    accentCentre.set(0, BALL_C.y * e, 0);
    head.updateWorldMatrix(true, false);
    head.localToWorld(accentCentre);
    accentPoints.position.copy(accentCentre);
    accentPoints.visible = params.accents > 0;
    U.uCrown.value.set(Sp.crown.length, Sp.crown.density, Sp.crown.spread, Sp.crown.thickness);
    U.uCrownLean.value = Sp.crown.lean;
    U.uJaw.value.set(Sp.jaw.length, Sp.jaw.density, Sp.jaw.thickness, Sp.jaw.lean);
    U.uNeck.value.set(Sp.neck.length, Sp.neck.density, Sp.neck.thickness, 0);
    U.uShoulder.value.set(Sp.shoulders.length, Sp.shoulders.density, Sp.shoulders.thickness, 0);

    // Eyes
    const E = F.eyes;
    const hw = HEAD_W * params.headWidth * 0.975;
    const hh = params.headHeight;
    let hole = 0;
    for (const eye of eyes) {
      const mult = eye.side < 0 ? E.left : E.right;
      const spread = 1 + 0.22 * U.uMorph.value;
      const ex = ((eye.side * E.x + E.gazeX) / hw) * spread;
      const ey = ((E.y + E.gazeY) / hh) * (1 - 0.5 * U.uMorph.value);
      const ez = Math.sqrt(Math.max(0.05, 1 - ex * ex - ey * ey));
      eye.u.uEyeDir.value.set(ex, ey, ez).normalize();
      const grow = 1 + 0.4 * U.uMorph.value; // the ball keeps big eyes
      const ax = ((E.width * mult) / hw) * grow;
      const ay = ((E.height * mult) / hh) * grow;
      eye.u.uEyeAng.value.set(ax, ay);
      hole = Math.max(hole, ax, ay);
      (eye.side < 0 ? U.uEyeL : U.uEyeR).value.copy(eye.u.uEyeDir.value);
    }
    U.uEyeHole.value.set(Math.cos(hole * 1.55), Math.cos(hole * 1.05));

    // Blink
    let open = 1;
    if (params.blink) {
      if (time > nextBlink) {
        blinkStart = time;
        doubleBlink = rand() < 0.2;
        nextBlink = time + 2.6 + rand() * 3.2;
      }
      const bt = (time - blinkStart) / 0.17;
      if (bt >= 0 && bt < 1) open = 1 - Math.sin(Math.PI * bt);
      else if (doubleBlink && bt >= 1.6 && bt < 2.6) open = 1 - Math.sin(Math.PI * (bt - 1.6));
    }
    for (const eye of eyes) {
      eye.u.uShapeA.value.set(E.tilt, E.lid, E.lidSlope, E.lower);
      eye.u.uShapeB.value.set(E.lowerSlope, E.smile, open, E.glow);
    }
    void dt;
  }

  function frame(now) {
    if (destroyed || contextLost) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)) * timeScale;
    last = now;
    if (!paused) step(dt);
    renderer.render(scene, camera);
    for (const fn of [...afterRender]) fn();
  }

  // F-03: when the browser takes the GPU away (tab in background, too many
  // contexts, driver reset), stop drawing and pick up again when it returns.
  const onContextLost = (e) => {
    e.preventDefault();
    contextLost = true;
    cancelAnimationFrame(raf);
    emit('contextlost', true);
  };
  const onContextRestored = () => {
    contextLost = false;
    last = performance.now();
    raf = requestAnimationFrame(frame);
    emit('contextlost', false);
  };
  canvas.addEventListener('webglcontextlost', onContextLost);
  canvas.addEventListener('webglcontextrestored', onContextRestored);

  function step(dt) {
    time += dt;
    flow += dt * params.colourFlow * (reducedMotion() ? 0.3 : 1);
    spin += dt * params.spins * 1.4 * (reducedMotion() ? 0.3 : 1);

    // Feeling blend
    if (blendT < 1) {
      blendT = Math.min(1, blendT + dt / FEELING_SECONDS);
      state = blendFeelings(fromState, feelings[index], smoother(blendT));
    }
    const F = state;

    // Morph: a damped spring in small substeps, so reversing keeps momentum.
    const target = thinking ? 1 : 0;
    const wasMorphing = morph > 0.02;
    if (reducedMotion()) {
      morph = damp(morph, target, 10, dt);
      morphVel = 0;
    } else {
      for (let n = Math.min(120, Math.ceil(dt * 240)), h = dt / Math.max(1, n), k = 0; k < n; k++) {
        morphVel += (MORPH_STIFFNESS * (target - morph) - MORPH_DAMPING * morphVel) * h;
        morph += morphVel * h;
      }
    }
    if (Math.abs(target - morph) < 1e-4 && Math.abs(morphVel) < 1e-3) {
      morph = target;
      morphVel = 0;
    }
    // As in the recording: the body slides away first (progress 0..0.5), then
    // the head spins a full turn while it squashes into the ball (0.3..1).
    // Going back plays the same path in reverse.
    const m01 = clamp(morph, 0, 1);
    const headPhase = clamp((m01 - 0.3) / 0.7, 0, 1);
    const e = smoother(headPhase);
    const calm = reducedMotion() ? 0 : 1;
    const jelly = Math.sin(Math.PI * headPhase) * calm;
    const turn = -Math.PI * 2 * smoother(headPhase) * calm;
    // A quick blink once the head is back.
    if (wasMorphing && morph <= 0.02 && !thinking && params.blink) nextBlink = time + 0.12;

    // Layout easing (panel opening and closing)
    if (Math.abs(inset - insetTarget) > 0.5) {
      inset = damp(inset, insetTarget, 9, dt);
      computeLayout();
      emit('layout', { ...layout });
    } else if (inset !== insetTarget) {
      inset = insetTarget;
      computeLayout();
      emit('layout', { ...layout });
    }

    // Pointer follow
    let yawT = 0;
    let pitchT = 0;
    if (params.followPointer && pointer.active && !reducedMotion()) {
      yawT = clamp(((pointer.x - layout.headX) / Math.max(400, width)) * 1.1, -0.5, 0.5);
      pitchT = clamp(((pointer.y - layout.headY) / Math.max(300, height)) * 0.9, -0.3, 0.35);
    }
    yaw = damp(yaw, yawT, 3.5, dt);
    pitch = damp(pitch, pitchT, 3.5, dt);

    const P = reducedMotion() ? { ...F.pose, sway: 0, wobble: 0, tremble: 0, bounce: 0 } : F.pose;
    const sw = Math.sin(time * P.swaySpeed * Math.PI * 2);
    const sw2 = Math.sin(time * P.swaySpeed * Math.PI * 1.37 + 1.3);
    const wob = P.wobble * Math.sin(time * 3.1) * (0.6 + 0.4 * Math.sin(time * 0.9));
    const trem = P.tremble * (Math.sin(time * 37) + Math.sin(time * 23.3));
    energy = damp(energy, energyTarget, energyTarget > energy ? 18 : 6, dt);
    const bounce = P.bounce * Math.abs(Math.sin(time * Math.PI * 1.6)) + (reducedMotion() ? 0 : 0.035 * energy);
    const breathe = 0.008 * Math.sin(time * 1.3);
    const jellyRoll = 0.3 * jelly * Math.sin(time * 5.2);
    const jellyPitch = 0.15 * jelly * Math.sin(time * 4.1 + 1);
    const human = 1 - e;

    pivot.position.y = PIVOT_Y + (BALL_C.y - PIVOT_Y) * e;
    pivot.rotation.order = 'YXZ';
    pivot.rotation.y = P.yaw * human + yaw + sw2 * P.sway * 0.8 + turn;
    pivot.rotation.x = P.pitch * human + pitch + sw * P.sway * 0.4 + jellyPitch;
    pivot.rotation.z = P.roll * human + sw * P.sway * 0.6 + wob + trem + jellyRoll;
    head.position.y = -pivot.position.y + P.lift * human + bounce + breathe + e * 0.03 * Math.sin(time * 1.7);

    if (bodyMode === 'grow' && m01 <= 0 && reveal >= 1) bodyMode = 'sink';
    else if (bodyMode === 'sink' && m01 >= 0.5) {
      bodyMode = 'grow';
      reveal = 0;
    }
    body.rotation.y = yaw * 0.22;
    if (bodyMode === 'sink') {
      // Going to the ball: the body slides down and fades out.
      const sink = smoother(clamp(m01 / 0.5, 0, 1));
      body.position.y = -6 * sink + P.lift * 0.25 * human;
      body.visible = sink < 0.999;
      U.uBodyAlpha.value = 1 - smoother(clamp((sink - 0.06) / 0.3, 0, 1));
      U.uBodyReveal.value.set(-100, 0.7);
    } else {
      // Coming back: once the head has mostly re-formed, the neck and then the
      // shoulders draw in from the chin down while the body eases up into place.
      // Timed rather than tied to the spring, which is fastest exactly here.
      if (!thinking && m01 < REVEAL_START) reveal = Math.min(1, reveal + dt / REVEAL_SECONDS);
      else if (thinking) reveal = Math.max(0, reveal - dt / RETRACT_SECONDS);
      const g = reveal;
      const wipe = smoother(g);
      body.position.y = -0.55 * (1 - g) ** 3 + P.lift * 0.25 * human;
      body.visible = g > 0;
      U.uBodyAlpha.value = 1;
      U.uBodyReveal.value.set(0.9 + (-3.5 - 0.9) * wipe, 0.7);
    }

    U.uTime.value = time;
    U.uMorph.value = e;
    U.uJelly.value = jelly;
    U.uFlow.value = flow;
    U.uHeadSize.value.set(HEAD_W * params.headWidth, params.headHeight);
    U.uBallR.value = (BALL_R * params.ballSize) / 0.7;
    U.uBallSpikes.value.set(params.spikeSize, params.spikeHeight, params.waveLength, spin);
    U.uBodyShape.value.set(params.neckWidth, params.shoulderWidth, -2.6, -3.45);

    applyFeeling(F, dt);

    const beadAmt = F.spikes.beads * (1 - smoother(clamp(m01 / 0.3, 0, 1)));
    const hw = HEAD_W * params.headWidth;
    for (const b of beads) {
      const r = 0.12 * b.userData.s * beadAmt;
      b.visible = r > 0.002;
      b.scale.set(r * 1.05, r, r * 0.9);
      b.position.set(b.userData.x * hw * 0.9, -0.97 * params.headHeight - r * 0.4 + 0.01 * Math.sin(time * 1.4 + b.userData.x * 9), 0.36 - Math.abs(b.userData.x) * 0.25);
    }
  }

  raf = requestAnimationFrame(frame);

  // --- public API -----------------------------------------------------------
  function setFeeling(key) {
    const i = findFeeling(feelings, key);
    if (i < 0) throw new Error(`feeling-bot: no feeling "${key}"`);
    if (i === index && blendT >= 1) return api;
    fromState = state;
    index = i;
    blendT = 0;
    emit('feeling', { index: i, id: feelings[i].id, name: feelings[i].name });
    return api;
  }

  function setThinking(on) {
    const v = !!on;
    if (v === thinking) return api;
    thinking = v;
    emit('thinking', v);
    return api;
  }

  function set(key, value) {
    if (key === 'feeling') return setFeeling(value);
    if (key === 'thinking') return setThinking(value === true || value === 'true' || value === '');
    const v = coerceParam(key, value);
    if (params[key] === v) return api;
    params[key] = v;
    emit('param', { key, value: v });
    return api;
  }

  /** Composite the current frame over a solid background into a 2D canvas. */
  function compose(ctx, background, overlay) {
    const c = ctx.canvas;
    ctx.save();
    if (background) {
      ctx.fillStyle = background;
      ctx.fillRect(0, 0, c.width, c.height);
    } else ctx.clearRect(0, 0, c.width, c.height);
    ctx.drawImage(canvas, 0, 0, c.width, c.height);
    ctx.restore();
    if (overlay) overlay(ctx, c.width, c.height, { ...layout, pixelRatio: c.width / width });
  }

  function makeCanvas() {
    const c = document.createElement('canvas');
    c.width = canvas.width;
    c.height = canvas.height;
    return c;
  }

  const api = {
    get canvas() {
      return canvas;
    },
    get feeling() {
      return { index, id: feelings[index].id, name: feelings[index].name };
    },
    get feelings() {
      return feelings.map((f, i) => ({ index: i, id: f.id, name: f.name }));
    },
    get thinking() {
      return thinking;
    },
    get params() {
      return { ...params };
    },
    get layout() {
      return { ...layout };
    },
    /** Stop the clock (the bot keeps drawing). Use advance() to step it, for frame-exact captures. */
    get paused() {
      return paused;
    },
    set paused(v) {
      paused = !!v;
    },
    /** Move the animation forward by `seconds`, in 1/60 s steps. */
    advance(seconds) {
      const n = Math.round(finite(seconds, 0, 300, 0) * 60);
      for (let i = 0; i < n; i++) step(1 / 60);
      return api;
    },
    /** Slow motion (0.25) or fast forward (2). 1 is real time. */
    get timeScale() {
      return timeScale;
    },
    set timeScale(v) {
      timeScale = finite(v, 0, 10, timeScale);
    },
    setFeeling,
    next() {
      return setFeeling((index + 1) % feelings.length);
    },
    prev() {
      return setFeeling((index - 1 + feelings.length) % feelings.length);
    },
    setThinking,
    toggleThinking() {
      return setThinking(!thinking);
    },
    set,
    get(key) {
      if (key === 'feeling') return feelings[index].name;
      if (key === 'thinking') return thinking;
      return isParam(key) ? params[key] : undefined;
    },
    /** A 0..1 level from outside (mic, speech, typing). It decays on its own only if you set it back to 0. */
    get energy() {
      return energyTarget;
    },
    setEnergy(v) {
      energyTarget = finite(v, 0, 1, 0);
      return api;
    },
    /**
     * The full definition of a feeling (every field, hex colours), as you
     * would pass to addFeeling. Defaults to the current feeling. Null if missing.
     */
    feelingDef(key = index) {
      const i = findFeeling(feelings, key);
      if (i < 0) return null;
      const def = feelingFromConfig(sources[i]);
      const full = mergeDeep(BASE_FEELING, def);
      full.id = def.id;
      full.name = def.name;
      return full;
    },
    /** Remove a feeling. The last one cannot be removed. */
    removeFeeling(key) {
      const i = findFeeling(feelings, key);
      if (i < 0 || feelings.length < 2) return api;
      feelings.splice(i, 1);
      sources.splice(i, 1);
      const wasCurrent = i === index;
      if (i < index || index >= feelings.length) index = Math.max(0, index - 1);
      emit('feelings', api.feelings);
      if (wasCurrent) {
        fromState = state;
        blendT = 0;
        emit('feeling', api.feeling);
      }
      return api;
    },
    /** Add a feeling (same shape as the entries in feelings.js). */
    addFeeling(def, at = feelings.length) {
      const src = typeof def === 'string' ? def.trim().toLowerCase() : feelingFromConfig(def);
      const f = resolveFeeling(feelingFromConfig(src));
      const existing = findFeeling(feelings, f.id);
      if (existing >= 0) {
        feelings[existing] = f;
        sources[existing] = src;
        if (existing === index) {
          fromState = state;
          blendT = 0;
        }
      } else {
        if (feelings.length >= 64) throw new Error('feeling-bot: at most 64 feelings');
        const i = clamp(Math.round(Number(at) || 0), 0, feelings.length);
        feelings.splice(i, 0, f);
        sources.splice(i, 0, src);
        if (i <= index) index++;
      }
      emit('feelings', api.feelings);
      return api;
    },
    /**
     * Everything needed to rebuild this bot elsewhere, as plain JSON:
     * { version, feeling, thinking, params (only changed ones), feelings? }.
     * `feelings` is left out while the list is the built-in ten.
     */
    toConfig() {
      const cfg = { version: CONFIG_VERSION, feeling: feelings[index].id, thinking, params: changedParams(params) };
      const builtIn = sources.length === FEELINGS.length && sources.every((s, i) => s === FEELINGS[i].id);
      if (!builtIn) cfg.feelings = sources.map((s) => (typeof s === 'string' ? s : structuredClone(s)));
      return cfg;
    },
    /** Load a config (object or JSON text). Throws, changing nothing, if it is not valid. */
    applyConfig(input) {
      const c = normalizeConfig(input);
      // No `feelings` means the built-in ten (toConfig leaves them out).
      const wanted = c.feelings ? c.feelings.slice() : FEELINGS.map((f) => f.id);
      const same = wanted.length === sources.length && wanted.every((s, i) => JSON.stringify(s) === JSON.stringify(sources[i]));
      const nextSources = same ? null : wanted;
      const nextFeelings = nextSources ? nextSources.map((s) => resolveFeeling(feelingFromConfig(s))) : null;
      if (c.feeling != null && findFeeling(nextFeelings || feelings, c.feeling) < 0) {
        throw new Error(`feeling-bot: the config has no feeling "${c.feeling}"`);
      }
      if (nextSources) {
        sources.splice(0, sources.length, ...nextSources);
        feelings.splice(0, feelings.length, ...nextFeelings);
        index = Math.min(index, feelings.length - 1);
        emit('feelings', api.feelings);
      }
      const p = { ...defaultParams(), ...c.params };
      for (const [k, v] of Object.entries(p)) set(k, v);
      const want = c.feeling != null ? findFeeling(feelings, c.feeling) : -1;
      if (want >= 0) setFeeling(want);
      else if (nextSources) {
        fromState = state;
        blendT = 0;
        emit('feeling', api.feeling);
      }
      if (c.thinking !== undefined) setThinking(c.thinking);
      return api;
    },
    /**
     * A PNG sprite sheet with one cell per feeling (head form), for docs,
     * design tools or games. Pauses the bot while it works, then restores it.
     */
    async sheet({ size = 512, columns = 5, background = null, ids } = {}) {
      if (ids != null && !Array.isArray(ids)) throw new Error('feeling-bot: "ids" must be a list');
      const list = ids ? ids.slice(0, 64).map((k) => findFeeling(feelings, k)).filter((i) => i >= 0) : feelings.map((_, i) => i);
      if (!list.length) throw new Error('feeling-bot: no feelings to draw');
      const cols = clamp(Math.round(finite(columns, 1, 64, 5)), 1, list.length);
      const rows = Math.ceil(list.length / cols);
      // Keep the sheet within 8192 px on each side.
      const cell = Math.min(Math.round(finite(size, 64, 2048, 512)), Math.floor(8192 / cols), Math.floor(8192 / rows));
      const out = document.createElement('canvas');
      out.width = cell * cols;
      out.height = cell * rows;
      const ctx = out.getContext('2d');
      if (!ctx) throw new Error('feeling-bot: the sheet is too large for this browser');
      if (background) {
        ctx.fillStyle = background;
        ctx.fillRect(0, 0, out.width, out.height);
      }
      const keep = { index, thinking, paused, morph, morphVel, blendT, fromState, state, bodyMode, reveal };
      paused = true;
      try {
        thinking = false;
        morph = 0;
        morphVel = 0;
        bodyMode = 'sink';
        reveal = 1;
        for (let n = 0; n < list.length; n++) {
          index = list[n];
          state = feelings[index];
          blendT = 1;
          api.advance(0.5);
          const png = await api.snapshot({ background: null });
          const img = await createImageBitmap(png);
          const pr = canvas.width / width;
          const L = layout;
          const side = L.unit * 4.9 * pr;
          const sx = L.headX * pr - side / 2;
          const sy = (L.headY - L.unit * 1.7) * pr;
          ctx.drawImage(img, sx, sy, side, side, (n % cols) * cell, Math.floor(n / cols) * cell, cell, cell);
          img.close?.();
        }
      } finally {
        ({ index, thinking, paused, morph, morphVel, blendT, fromState, state, bodyMode, reveal } = keep);
      }
      return new Promise((resolve, reject) => out.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('feeling-bot: sheet failed'))), 'image/png'));
    },
    /** Reserve space on the right (in CSS px), for example for a panel. */
    setInset(px) {
      insetTarget = finite(px, 0, 10000, 0);
      return api;
    },
    on(name, fn) {
      if (!listeners.has(name)) listeners.set(name, []);
      listeners.get(name).push(fn);
      return () => api.off(name, fn);
    },
    off(name, fn) {
      const l = listeners.get(name);
      if (l) listeners.set(name, l.filter((f) => f !== fn));
      return api;
    },
    /** A PNG of the current frame. */
    snapshot({ background = '#ffffff', overlay = null, type = 'image/png' } = {}) {
      return new Promise((resolve, reject) => {
        const hook = () => {
          afterRender.delete(hook);
          pending.delete(cancel);
          const c = makeCanvas();
          compose(c.getContext('2d'), background, overlay);
          c.toBlob((b) => (b ? resolve(b) : reject(new Error('feeling-bot: snapshot failed'))), type);
        };
        const cancel = () => {
          afterRender.delete(hook);
          reject(new Error('feeling-bot: destroyed before the snapshot was taken'));
        };
        pending.add(cancel);
        afterRender.add(hook);
      });
    },
    /** Record a clip of the bot (WebM, or MP4 where the browser can). */
    record({ seconds = 5, background = '#ffffff', overlay = null, fps = 60, mimeType } = {}) {
      seconds = finite(seconds, 0.1, 60, 5);
      fps = Math.round(finite(fps, 1, 60, 60));
      if (typeof MediaRecorder === 'undefined') return Promise.reject(new Error('feeling-bot: this browser cannot record video'));
      const types = mimeType ? [mimeType] : ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];
      const type = types.find((t) => MediaRecorder.isTypeSupported(t));
      if (!type) return Promise.reject(new Error('feeling-bot: no supported video format'));
      const c = makeCanvas();
      const ctx = c.getContext('2d');
      compose(ctx, background, overlay);
      const stream = c.captureStream(fps);
      let rec;
      try {
        rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 8_000_000 });
      } catch (err) {
        stream.getTracks().forEach((t) => t.stop());
        return Promise.reject(err);
      }
      const chunks = [];
      rec.ondataavailable = (ev) => ev.data.size && chunks.push(ev.data);
      const hook = () => compose(ctx, background, overlay);
      afterRender.add(hook);
      emit('recording', true);
      return new Promise((resolve, reject) => {
        let timer = 0;
        let failure = null;
        const finish = () => {
          clearTimeout(timer);
          pending.delete(abort);
          afterRender.delete(hook);
          stream.getTracks().forEach((t) => t.stop());
          if (!destroyed) emit('recording', false);
        };
        const abort = () => {
          failure = new Error('feeling-bot: destroyed while recording');
          if (rec.state !== 'inactive') rec.stop();
          else {
            finish();
            reject(failure);
          }
        };
        rec.onstop = () => {
          finish();
          if (failure) reject(failure);
          else resolve(new Blob(chunks, { type: type.split(';')[0] }));
        };
        rec.onerror = (ev) => {
          failure = ev?.error || new Error('feeling-bot: recording failed');
          if (rec.state !== 'inactive') rec.stop();
          else {
            finish();
            reject(failure);
          }
        };
        pending.add(abort);
        rec.start(250);
        timer = setTimeout(() => rec.state !== 'inactive' && rec.stop(), seconds * 1000);
      });
    },
    destroy() {
      destroyed = true;
      for (const fn of [...pending]) fn();
      pending.clear();
      cancelAnimationFrame(raf);
      afterRender.clear();
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
      ro.disconnect();
      pointerTarget.removeEventListener('pointermove', onPointer);
      scene.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) o.material.dispose();
      });
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
      listeners.clear();
    },
  };
  return api;
}
