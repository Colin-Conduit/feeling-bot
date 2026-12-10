// GLSL for the bot. Everything that moves (the head-to-ball morph, jelly
// wobble, spikes, eyes) is computed on the GPU from a few uniforms, so the
// surface, its spikes and the eyes always agree on where the skin is.

const COMMON = /* glsl */ `
// smoothstep that also works when edge0 > edge1 (GLSL leaves that undefined).
float fbSs(float a, float b, float x) {
  float d = b - a;
  if (abs(d) < 1e-5) return step(a, x);
  float t = clamp((x - a) / d, 0.0, 1.0);
  return t * t * (3.0 - 2.0 * t);
}
`;

const NOISE = /* glsl */ `
vec3 fbGrad(vec3 p) {
  p = vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)), dot(p, vec3(113.5, 271.9, 124.6)));
  return fract(sin(p) * 43758.5453) * 2.0 - 1.0;
}
// Smooth gradient noise, roughly -0.7..0.7.
float fbNoise(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  vec3 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  float a = dot(fbGrad(i), f);
  float b = dot(fbGrad(i + vec3(1, 0, 0)), f - vec3(1, 0, 0));
  float c = dot(fbGrad(i + vec3(0, 1, 0)), f - vec3(0, 1, 0));
  float d = dot(fbGrad(i + vec3(1, 1, 0)), f - vec3(1, 1, 0));
  float e = dot(fbGrad(i + vec3(0, 0, 1)), f - vec3(0, 0, 1));
  float g = dot(fbGrad(i + vec3(1, 0, 1)), f - vec3(1, 0, 1));
  float h = dot(fbGrad(i + vec3(0, 1, 1)), f - vec3(0, 1, 1));
  float k = dot(fbGrad(i + vec3(1, 1, 1)), f - vec3(1, 1, 1));
  return mix(mix(mix(a, b, u.x), mix(c, d, u.x), u.y), mix(mix(e, g, u.x), mix(h, k, u.x), u.y), u.z);
}
`;

const PALETTE = /* glsl */ `
uniform float uFlow;
uniform vec3 uBase;
uniform vec3 uLayerColor[4];
uniform vec4 uLayerA[4];   // scale, threshold, softness, speed
uniform vec3 uLayerBias[4];
uniform vec3 uBandColor;
uniform vec4 uBand;        // amount, level, width, wave
uniform vec4 uBandB;       // direction xyz, scale
uniform vec4 uTone;        // saturation, wash, dots, shade

vec3 fbPalette(vec3 p) {
  vec3 c = uBase;
  for (int i = 0; i < 4; i++) {
    vec4 a = uLayerA[i];
    float fi = float(i);
    vec3 q = p * a.x * 0.72 + vec3(fi * 7.31, fi * 3.17, fi * 5.13)
      + vec3(uFlow * a.w * 0.6, uFlow * a.w, -uFlow * a.w * 0.4);
    float n = 1.25 * fbNoise(q) + 0.2 * fbNoise(q * 2.03 + 11.0);
    float v = n + dot(uLayerBias[i], p);
    c = mix(c, uLayerColor[i], fbSs(a.y - a.z * 1.5, a.y + a.z * 1.5, v));
  }
  vec3 qb = p * uBandB.w + vec3(3.3, uFlow * 0.7, 1.7);
  float vb = fbNoise(qb) * uBand.w + dot(uBandB.xyz, p) - uBand.y;
  float band = 1.0 - fbSs(0.0, uBand.z, abs(vb));
  c = mix(c, uBandColor, band * uBand.x);
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  c = mix(vec3(l), c, uTone.x);
  return mix(c, vec3(1.0), uTone.y);
}

vec3 fbShade(vec3 c, vec3 n) {
  vec3 L = normalize(vec3(-0.45, 0.55, 0.75));
  float diff = max(dot(n, L), 0.0);
  float wrap = 0.55 + 0.45 * diff;
  c *= mix(1.0, wrap * 1.12, uTone.w);
  float rim = pow(1.0 - clamp(n.z, 0.0, 1.0), 3.0);
  return mix(c, vec3(1.0), rim * 0.12);
}
`;

const HEAD = /* glsl */ `
uniform float uTime;
uniform float uMorph;    // 0 head .. 1 ball, eased
uniform float uJelly;    // wobble strength during the morph
uniform vec2 uHeadSize;  // half width, half height
uniform float uBallR;
uniform vec3 uBallC;

vec3 fbEgg(vec3 d) {
  float y = d.y;
  float f = 0.975 + 0.12 * fbSs(-0.1, 0.6, y) - 0.2 * fbSs(-0.3, -0.98, y);
  float depth = 0.8 * sqrt(uHeadSize.x / 0.785) * (1.0 - 0.1 * fbSs(0.0, -1.0, y));
  float tall = 1.0 + 0.08 * fbSs(0.0, -1.0, y); // a longer jaw
  return vec3(d.x * uHeadSize.x * f, y * uHeadSize.y * tall, d.z * depth);
}

vec3 fbHead(vec3 d) {
  vec3 p = mix(fbEgg(d), d * uBallR + uBallC, uMorph);
  float w1 = sin(d.x * 3.1 + uTime * 7.3) * sin(d.y * 2.7 - uTime * 5.9);
  float w2 = sin(d.z * 3.7 + d.y * 2.0 + uTime * 6.1);
  return p + d * (w1 * 0.1 + w2 * 0.06) * uJelly;
}

vec3 fbHeadNormal(vec3 d, vec3 p) {
  vec3 up = abs(d.y) > 0.98 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0);
  vec3 t1 = normalize(cross(up, d));
  vec3 t2 = cross(d, t1);
  vec3 pa = fbHead(normalize(d + t1 * 0.012));
  vec3 pb = fbHead(normalize(d + t2 * 0.012));
  vec3 n = normalize(cross(pa - p, pb - p));
  return dot(n, d) < 0.0 ? -n : n;
}
`;

const SPIKE_COMMON = /* glsl */ `
uniform float uSpacing;
uniform vec4 uFuzz;       // length, jitter, ball fuzz, body spikes slider
uniform vec4 uBallSpikes; // spike size, spike height, wave length, spin angle
uniform float uFlicker;
uniform vec4 uMotion;     // wave, pulse, bristle, motion clock
attribute vec4 aRand;
varying vec3 vObj;
varying vec3 vN;
varying float vH;

void fbFrame(vec3 n, out vec3 t1, out vec3 t2) {
  vec3 up = abs(n.y) > 0.95 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0);
  t1 = normalize(cross(up, n));
  t2 = cross(n, t1);
}

// Spike motion. A slow wave rolls over the surface and bends the tips like
// hair in a breeze; pulse breathes the length; bristle is a fast twitch.
float fbMotionLen(vec3 p, vec4 r, float t) {
  float pulse = 1.0 + uMotion.y * sin(uMotion.w * 3.0 + p.y * 4.0 + r.y * 2.0);
  float bristle = 1.0 + uMotion.z * 0.8 * sin(t * 31.0 + r.y * 60.0) * sin(t * 17.0 + r.z * 30.0);
  return max(0.0, pulse * bristle);
}
vec3 fbMotionBend(vec3 p, vec4 r, vec3 t1, vec3 t2) {
  float ph = uMotion.w * 2.2 + dot(p, vec3(2.3, 1.7, 1.1)) + r.x * 1.2;
  return (t1 * sin(ph) + t2 * 0.6 * cos(ph * 0.83 + 1.3)) * uMotion.x * 0.6;
}
`;

export const headSurface = {
  vertex: /* glsl */ `
${COMMON}
${NOISE}
${HEAD}
varying vec3 vObj;
varying vec3 vN;
void main() {
  vec3 d = normalize(position);
  vec3 p = fbHead(d);
  vObj = p;
  vN = normalize(normalMatrix * fbHeadNormal(d, p));
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`,
  fragment: /* glsl */ `
${COMMON}
${NOISE}
${PALETTE}
varying vec3 vObj;
varying vec3 vN;
void main() {
  vec3 c = fbShade(fbPalette(vObj), normalize(vN));
  gl_FragColor = vec4(c, 1.0);
}`,
};

export const headSpikes = {
  vertex: /* glsl */ `
${COMMON}
${NOISE}
${HEAD}
${SPIKE_COMMON}
attribute vec3 aDir;
uniform vec4 uCrown;      // length, density, spread, thickness
uniform vec4 uJaw;        // length, density, thickness, lean
uniform float uCrownLean;
uniform vec3 uEyeL;
uniform vec3 uEyeR;
uniform vec2 uEyeHole;    // cos(outer), cos(inner)

void main() {
  vec3 d = normalize(aDir);
  vec3 base = fbHead(d);
  vec3 n = fbHeadNormal(d, base);
  vec4 r = aRand;

  float human = 1.0 - fbSs(0.3, 0.75, uMorph);
  float ball = fbSs(0.6, 1.0, uMorph);

  float fuzz = uFuzz.x * uFuzz.w * (1.0 + uFuzz.y * (r.x * 2.0 - 1.0));
  float crownM = fbSs(uCrown.z, uCrown.z + 0.3, d.y) * step(1.0 - uCrown.y, r.y);
  float crown = uCrown.x * (0.35 + 0.65 * r.z) * crownM;
  float jawM = (1.0 - fbSs(0.3, 0.6, d.z)) * fbSs(0.4, 0.75, abs(d.x)) * fbSs(0.15, -0.2, d.y) * fbSs(-0.98, -0.6, d.y) * step(1.0 - uJaw.y, r.w);
  float jaw = uJaw.x * (0.4 + 0.6 * r.z) * jawM;
  float flick = 1.0 + uFlicker * sin(uTime * 9.0 + r.x * 40.0);
  float humanLen = fuzz + (crown + jaw) * flick;

  // The band of spikes that runs around the ball and spins.
  float ang = atan(d.z, d.x) + uBallSpikes.w;
  float wl = uBallSpikes.z;
  float waves = wl > 0.01 ? clamp(floor(1.2 / wl + 0.5), 1.0, 12.0) : 0.0;
  float centre = -0.28 + (wl > 0.01 ? 0.3 : 0.0) * sin(ang * waves + uTime * 0.8);
  float bandM = 1.0 - fbSs(0.16, 0.4, abs(d.y - centre));
  float ballScale = uBallR / 0.535;
  float ballLen = (0.15 * uBallSpikes.y * bandM * (0.55 + 0.6 * r.x) + uFuzz.z * (0.4 + 0.9 * r.x) + 0.012) * ballScale;

  float hole = max(fbSs(uEyeHole.x, uEyeHole.y, dot(d, uEyeL)), fbSs(uEyeHole.x, uEyeHole.y, dot(d, uEyeR)));
  float len = (humanLen * human + ballLen * ball) * (1.0 - hole);

  float rad = uSpacing * 0.42 * (1.0 + crownM * (uCrown.w - 1.0) + jawM * (uJaw.z - 1.0));
  rad *= mix(1.0, uBallR / 0.8, uMorph) * mix(1.0, uBallSpikes.x * 1.5, ball * bandM);
  rad *= 1.0 - step(0.5, hole);

  vec3 dir = normalize(n + vec3(0.0, uCrownLean * crownM - uJaw.w * jawM, 0.0));
  vec3 t1; vec3 t2;
  fbFrame(dir, t1, t2);
  float h = position.y;
  len *= fbMotionLen(base, r, uTime);
  vec3 bend = fbMotionBend(base, r, t1, t2) * h * h * len;
  vec3 p = base - n * 0.004 + dir * h * len + bend + (t1 * position.x + t2 * position.z) * rad * (1.0 - h);

  vObj = base;
  vH = h * fbSs(0.0, 0.01, len);
  vN = normalize(normalMatrix * n);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`,
  fragment: /* glsl */ `
${COMMON}
${NOISE}
${PALETTE}
varying vec3 vObj;
varying vec3 vN;
varying float vH;
void main() {
  vec3 c = fbShade(fbPalette(vObj), normalize(vN));
  c = mix(c, vec3(1.0), vH * uTone.z);
  gl_FragColor = vec4(c, 1.0);
}`,
};

const BODY = /* glsl */ `
uniform vec4 uBodyShape;  // neck width, shoulder width, fade top, fade bottom
uniform float uBodyAlpha;
uniform vec2 uBodyReveal; // wipe line (object y) and its softness; the body shows above the line
float fbReveal(float y) { return fbSs(uBodyReveal.x - uBodyReveal.y, uBodyReveal.x, y); }
vec3 fbBody(vec3 p) {
  float k = mix(uBodyShape.x, uBodyShape.y, fbSs(-1.35, -2.3, p.y));
  return vec3(p.x * k, p.y, p.z * mix(uBodyShape.x, 1.0, fbSs(-1.35, -2.0, p.y)));
}
`;

export const bodySurface = {
  vertex: /* glsl */ `
${COMMON}
${BODY}
varying vec3 vObj;
varying vec3 vN;
void main() {
  vec3 p = fbBody(position);
  vObj = position;
  vN = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`,
  fragment: /* glsl */ `
${COMMON}
${NOISE}
${PALETTE}
${BODY}
varying vec3 vObj;
varying vec3 vN;
void main() {
  vec3 c = fbShade(fbPalette(vObj), normalize(vN));
  float a = fbSs(uBodyShape.w, uBodyShape.z, vObj.y) * uBodyAlpha * fbReveal(vObj.y);
  gl_FragColor = vec4(c, a);
}`,
};

export const bodySpikes = {
  vertex: /* glsl */ `
${COMMON}
${BODY}
${SPIKE_COMMON}
uniform float uTime;
attribute vec3 aPos;
attribute vec3 aNormal;
uniform vec4 uNeck;      // length, density, thickness
uniform vec4 uShoulder;  // length, density, thickness

void main() {
  vec3 base = fbBody(aPos);
  vec3 n = normalize(aNormal);
  vec4 r = aRand;
  float side = fbSs(0.55, 0.85, abs(n.x));
  float fuzz = uFuzz.x * uFuzz.w * (1.0 + uFuzz.y * (r.x * 2.0 - 1.0));
  float neckM = fbSs(-1.62, -1.4, aPos.y) * fbSs(-0.62, -0.85, aPos.y) * side * step(1.0 - uNeck.y, r.y);
  float shM = fbSs(-1.6, -1.9, aPos.y) * side * step(1.0 - uShoulder.y, r.z);
  float flick = 1.0 + uFlicker * sin(uTime * 9.0 + r.x * 40.0);
  float len = fuzz + (uNeck.x * neckM * (0.4 + 0.6 * r.z) + uShoulder.x * shM * (0.5 + 0.5 * r.w)) * flick;
  float rad = uSpacing * 0.42 * (1.0 + neckM * (uNeck.z - 1.0) + shM * (uShoulder.z - 1.0));
  // Reveal wipe: spikes grow in behind the line, swelling a little at the front.
  float rv = fbReveal(aPos.y);
  len *= rv * (1.0 + 2.4 * rv * (1.0 - rv));
  rad *= rv;
  vec3 dir = normalize(n + vec3(0.0, -0.15 * neckM, 0.0));
  vec3 t1; vec3 t2;
  fbFrame(dir, t1, t2);
  float h = position.y;
  len *= fbMotionLen(aPos, r, uTime);
  vec3 bend = fbMotionBend(aPos, r, t1, t2) * h * h * len;
  vec3 p = base - n * 0.004 + dir * h * len + bend + (t1 * position.x + t2 * position.z) * rad * (1.0 - h);
  vObj = aPos;
  vH = h;
  vN = normalize(normalMatrix * n);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`,
  fragment: /* glsl */ `
${COMMON}
${NOISE}
${PALETTE}
${BODY}
varying vec3 vObj;
varying vec3 vN;
varying float vH;
void main() {
  vec3 c = fbShade(fbPalette(vObj), normalize(vN));
  c = mix(c, vec3(1.0), vH * uTone.z * 0.8);
  float a = fbSs(uBodyShape.w, uBodyShape.z, vObj.y) * uBodyAlpha * fbReveal(vObj.y);
  gl_FragColor = vec4(c, a);
}`,
};

export const eye = {
  vertex: /* glsl */ `
${COMMON}
${NOISE}
${HEAD}
uniform vec3 uEyeDir;
uniform vec2 uEyeAng;   // angular half size on the head
uniform float uMargin;
varying vec2 vQ;
void main() {
  vec3 up = vec3(0.0, 1.0, 0.0);
  vec3 T = normalize(cross(up, uEyeDir));
  vec3 B = cross(uEyeDir, T);
  vec2 q = position.xy * uMargin;
  vec3 d = normalize(uEyeDir + T * q.x * uEyeAng.x + B * q.y * uEyeAng.y);
  vec3 p = fbHead(d);
  vec3 n = fbHeadNormal(d, p);
  vQ = q;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p + n * 0.012, 1.0);
}`,
  fragment: /* glsl */ `
${COMMON}
uniform float uSide;     // -1 viewer's left eye, +1 right eye
uniform vec4 uShapeA;    // tilt, lid, lid slope, lower
uniform vec4 uShapeB;    // lower slope, smile, blink (1 open), glow
varying vec2 vQ;
void main() {
  // x points toward the nose for both eyes.
  vec2 q = vec2(vQ.x * -uSide, vQ.y);
  float c = cos(uShapeA.x), s = sin(uShapeA.x);
  q = vec2(c * q.x + s * q.y, -s * q.x + c * q.y);

  float open = max(uShapeB.z, 0.0);
  float k = 1.0 - open;
  float L = 0.82 * k;
  float ry = mix(1.0, 0.16, k);
  float sd = length(vec2(max(abs(q.x) - L, 0.0) / (1.0 - L), q.y / ry)) - 1.0;

  vec2 qo = vec2(q.x, q.y / max(ry, 0.16));
  sd = max(sd, (qo.y - (uShapeA.y + uShapeA.z * qo.x)) * 0.8);
  sd = max(sd, ((uShapeA.w + uShapeB.x * qo.x) - qo.y) * 0.8);
  float off = mix(4.0, 0.95, uShapeB.y);
  sd = max(sd, -(length(qo - vec2(0.0, -off)) - mix(3.0, 0.78, uShapeB.y)));

  float aa = fwidth(sd) * 1.2;
  float core = 1.0 - fbSs(-aa, aa, sd);
  float glow = uShapeB.w * exp(-max(sd, 0.0) * 6.0) * 0.6;
  float a = max(core, glow * (1.0 - core));
  if (a < 0.003) discard;
  gl_FragColor = vec4(1.0, 1.0, 1.0, a);
}`,
};

// Round lobes under the chin. Plain spheres painted with the same palette.
export const bead = {
  vertex: /* glsl */ `
varying vec3 vObj;
varying vec3 vN;
void main() {
  // Sample the palette where the chin is, so the lobes match the skin under them.
  vObj = vec3(position.x * 0.09, -0.95 + position.y * 0.09, 0.25 + position.z * 0.09);
  vN = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`,
  fragment: /* glsl */ `
${COMMON}
${NOISE}
${PALETTE}
varying vec3 vObj;
varying vec3 vN;
void main() {
  vec3 c = fbShade(fbPalette(vObj), normalize(vN));
  gl_FragColor = vec4(mix(c, vec3(1.0), 0.06), 1.0);
}`,
};

export const ACCENT_KINDS = 7; // orbit, sparkle, rings, rise, fall, burst, halo
export const ACCENT_PER_KIND = 48;

export const accents = {
  vertex: /* glsl */ `
${COMMON}
#define TAU 6.2831853
uniform vec4 uAccA;   // orbit, sparkle, rings, rise
uniform vec4 uAccB;   // fall, burst, halo, size
uniform vec4 uAccC;   // clock, scale (head 1, ball smaller), overall amount, pixel scale
attribute float aKind;
attribute float aIdx;   // 0..1 within its kind
attribute vec4 aSeed;
varying float vAlpha;
varying float vMix;
varying float vKind;
varying float vStretch;

void main() {
  float t = uAccC.x;
  float k = aKind;
  vec4 s = aSeed;
  vec3 p = vec3(0.0);
  float a = 0.0;
  float size = 0.05;
  vMix = s.w;
  vStretch = 1.0;

  if (k < 0.5) {
    // orbit: three dots with fading trails, on tilted loops
    float body = floor(aIdx * 3.0);
    float j = fract(aIdx * 3.0) * 16.0;
    float ang = t * 1.3 + body * TAU / 3.0 - j * 0.07;
    vec3 q = vec3(cos(ang) * 1.3, sin(ang) * 0.22, sin(ang) * 0.75);
    float tilt = 0.32 + body * 0.18;
    p = vec3(q.x, q.y * cos(tilt) - q.x * sin(tilt) * 0.25 + 0.15, q.z);
    a = (1.0 - j / 16.0) * uAccA.x;
    size = mix(0.075, 0.018, j / 16.0);
    vMix = j / 16.0;
  } else if (k < 1.5) {
    // sparkle: stars that twinkle in a loose shell
    float ph = fract(t * 0.45 * (0.6 + s.x) + s.y);
    float th = s.z * TAU;
    float y = s.x * 2.4 - 1.1;
    float rr = 1.05 + 0.55 * s.w;
    p = vec3(cos(th) * rr, y * 0.9 + 0.1, sin(th) * rr * 0.6);
    a = pow(sin(3.14159 * ph), 3.0) * uAccA.y;
    size = 0.06 + 0.07 * s.w * sin(3.14159 * ph);
    vKind = 1.0;
  } else if (k < 2.5) {
    // rings: sound waves flowing in toward the sides of the head
    float side = aIdx < 0.5 ? -1.0 : 1.0;
    float ring = floor(fract(aIdx * 2.0) * 3.0);
    float dot_ = fract(fract(aIdx * 2.0) * 3.0) * 8.0;
    float ph = fract(t * 0.55 + ring / 3.0);
    float r = 1.2 - ph * 0.85;
    float an = (dot_ / 7.0 - 0.5) * 1.6;
    p = vec3(side * (0.55 + cos(an) * r), 0.05 + sin(an) * r, 0.1);
    a = sin(3.14159 * ph) * uAccA.z;
    size = 0.045;
  } else if (k < 3.5) {
    // rise: motes or embers floating up and away
    float ph = fract(t * 0.32 * (0.7 + 0.6 * s.w) + s.z);
    float x = (s.x * 2.0 - 1.0) * 1.0;
    p = vec3(x + 0.1 * sin(t * 2.6 + s.y * 9.0), -0.5 + ph * 2.6, (s.y * 2.0 - 1.0) * 0.55);
    p.x *= 0.7 + 0.5 * ph;
    a = sin(3.14159 * ph) * uAccA.w;
    size = mix(0.075, 0.025, ph);
    vMix = ph;
  } else if (k < 4.5) {
    // fall: drops falling past the head
    float ph = fract(t * 0.45 * (0.8 + 0.4 * s.x) + s.y);
    float side = s.z < 0.5 ? -1.0 : 1.0;
    p = vec3(side * (0.75 + 0.5 * s.w), 1.5 - ph * 3.4, (s.x * 2.0 - 1.0) * 0.4);
    a = smoothstep(0.0, 0.15, ph) * (1.0 - smoothstep(0.75, 1.0, ph)) * uAccB.x;
    size = 0.05;
    vStretch = 2.2;
  } else if (k < 5.5) {
    // burst: dashes shooting out from the head together
    float ray = floor(aIdx * 16.0);
    float j = fract(aIdx * 16.0) * 3.0;
    float ph = fract(t * 0.8);
    float an = ray / 16.0 * TAU + 0.2 * sin(ray * 7.0);
    float r = 1.05 + ph * 0.9 + j * 0.07;
    p = vec3(cos(an) * r * 0.85, sin(an) * r + 0.1, 0.2);
    a = (1.0 - ph) * smoothstep(0.0, 0.08, ph) * uAccB.y;
    size = 0.045;
  } else {
    // halo: a dotted ring behind the head that breathes
    float an = aIdx * TAU + t * 0.15;
    float r = 1.28 + 0.05 * sin(t * 1.2);
    p = vec3(cos(an) * r * 0.92, sin(an) * r + 0.12, -0.45);
    a = (0.55 + 0.45 * sin(t * 1.2 + an * 3.0)) * uAccB.z;
    size = 0.04;
  }

  p *= uAccC.y;
  a *= uAccC.z;
  vAlpha = clamp(a, 0.0, 1.0);
  vKind = k;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = vAlpha < 0.003 ? 0.0 : 1.9 * size * uAccB.w * uAccC.y * uAccC.w / -mv.z;
}`,
  fragment: /* glsl */ `
uniform vec3 uAccColor;
uniform vec3 uAccColor2;
varying float vAlpha;
varying float vMix;
varying float vKind;
varying float vStretch;
void main() {
  vec2 q = gl_PointCoord * 2.0 - 1.0;
  q.x *= vStretch;
  float d = length(q);
  float shape = 1.0 - smoothstep(0.55, 1.0, d);
  if (vKind > 0.5 && vKind < 1.5) {
    // a four-point star
    float star = max(1.0 - smoothstep(0.0, 0.16, abs(q.x)) * 1.0, 1.0 - smoothstep(0.0, 0.16, abs(q.y)));
    shape = max(shape * 0.55, star * (1.0 - smoothstep(0.5, 1.0, d)));
  }
  float core = 1.0 - smoothstep(0.0, 0.45, d);
  vec3 c = mix(uAccColor, uAccColor2, vMix);
  c = mix(c, vec3(1.0), core * (vKind > 0.5 && vKind < 1.5 ? 0.3 : 0.1));
  float alpha = shape * vAlpha;
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(c, alpha);
}`,
};
