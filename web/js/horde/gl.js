// Just enough of a 3D engine for one road: hundreds of the same few figures, drawn in one go, with flat colours and an
// ink outline, and everything that sparks, smokes or lies on the ground. No library, so there is next to nothing to load.

export const SIZE = 16; // numbers per figure: x y z yaw | scale phase swing lean | r g b flash | squash ice fire fade
const HEAD = `#version 300 es
precision highp float;
precision highp int;
`;
const TURN = `
vec3 rx(vec3 v, float a) { float s = sin(a), c = cos(a); return vec3(v.x, c * v.y - s * v.z, s * v.y + c * v.z); }
vec3 ry(vec3 v, float a) { float s = sin(a), c = cos(a); return vec3(c * v.x + s * v.z, v.y, c * v.z - s * v.x); }
vec3 rz(vec3 v, float a) { float s = sin(a), c = cos(a); return vec3(c * v.x - s * v.y, s * v.x + c * v.y, v.z); }
`;
// Parts of a figure: 0 body, 1 2 legs, 3 4 arms that swing, 5 6 arms that reach, 7 head, 8 turns like a top, 9 like a
// wheel, 10 like a drill, 11 flaps.
const FIGURE_V = HEAD + `
layout(location=0) in vec3 aPos;
layout(location=1) in vec4 aNor;
layout(location=2) in vec4 aOut;
layout(location=3) in vec4 aCol;
layout(location=4) in vec4 iA;
layout(location=5) in vec4 iB;
layout(location=6) in vec4 iC;
layout(location=7) in vec4 iD;
uniform mat4 uVP;
uniform vec3 uPivot[12];
uniform vec3 uSun;
uniform float uTime;
uniform vec2 uLine; // outline: width in clip units, across and up
uniform int uPass; // 0 paint, 1 outline, 2 shadow
uniform vec2 uFog; // where it starts, how long it takes
out vec3 vN;
out vec4 vC;
out vec4 vE;
out float vF;
out vec3 vT;
` + TURN + `
void main() {
  int k = int(aNor.w * 127.0 + 0.5);
  vec3 q = aPos, m = aNor.xyz, o = aOut.xyz, pv = uPivot[k];
  float s = sin(iB.y), sw = iB.z, a = 0.0;
  if (k > 0) {
    if (k == 1) a = s * sw; else if (k == 2) a = -s * sw; else if (k == 3) a = -s * sw * 0.8; else if (k == 4) a = s * sw * 0.8;
    else if (k == 5) a = sin(iB.y * 0.7) * 0.2; else if (k == 6) a = sin(iB.y * 0.7 + 1.9) * 0.2;
    else if (k == 9) a = -iB.y * 1.5;
    q -= pv;
    if (k <= 6 || k == 9) { q = rx(q, a); m = rx(m, a); o = rx(o, a); }
    else if (k == 7) { a = s * 0.07 * sw + sin(iB.y * 0.5) * 0.05; q = rz(q, a); m = rz(m, a); o = rz(o, a); }
    else if (k == 8) { a = uTime * 26.0; q = ry(q, a); m = ry(m, a); o = ry(o, a); }
    else if (k == 10) { a = uTime * 30.0; q = rz(q, a); m = rz(m, a); o = rz(o, a); }
    else if (k == 11) { a = sin(uTime * 60.0) * 0.8 * sign(pv.x + 0.0001); q = rz(q, a); m = rz(m, a); o = rz(o, a); }
    q += pv;
  }
  if (k != 1 && k != 2 && k != 9) q.y += abs(cos(iB.y)) * 0.05 * sw;
  q *= vec3(1.0 - iD.x * 0.5, 1.0 + iD.x, 1.0 - iD.x * 0.5);
  if (iB.w != 0.0) { q = rx(q, iB.w); m = rx(m, iB.w); o = rx(o, iB.w); }
  q = ry(q, iA.w) * iB.x + iA.xyz;
  m = ry(m, iA.w);
  if (uPass == 2) { q -= uSun * (q.y / uSun.y); q.y = 0.015; }
  gl_Position = uVP * vec4(q, 1.0);
  if (uPass == 1) {
    vec3 w = ry(o, iA.w);
    vec2 d = (uVP * vec4(w, 0.0)).xy;
    float l = length(d);
    if (l > 0.0001) gl_Position.xy += d / l * uLine * aOut.w * gl_Position.w * (0.35 + 0.65 * smoothstep(75.0, 20.0, gl_Position.w));
  }
  vN = m;
  vC = aCol;
  vT = iC.rgb;
  vE = vec4(iC.w, iD.yzw);
  vF = clamp((gl_Position.w - uFog.x) / uFog.y, 0.0, 1.0);
}`;
const FIGURE_F = HEAD + `
in vec3 vN;
in vec4 vC;
in vec4 vE;
in float vF;
in vec3 vT;
uniform vec3 uSun, uLit, uDim, uInk, uMist;
uniform float uTime, uShadow;
uniform int uPass;
out vec4 oC;
void main() {
  if (uPass == 2) { oC = vec4(uInk, uShadow * (1.0 - vF)); return; }
  if (vE.w < 0.99) { // see-through is a sieve: every other dot
    vec2 g = mod(floor(gl_FragCoord.xy / 2.0), 2.0);
    if (vE.w < 0.05 || (g.x + g.y == 1.0 && vE.w < 0.8) || (vE.w < 0.35 && g.x + g.y != 2.0)) discard;
  }
  vec3 c = vC.a < 0.25 ? vC.rgb * vT : vC.rgb;
  bool glow = vC.a > 0.25 && vC.a < 0.75;
  if (uPass == 1) c = mix(uInk, c * uInk, 0.35);
  else if (!glow) {
    float l = dot(normalize(vN), uSun);
    float w = fwidth(l) + 0.001;
    float lit = 0.42 * smoothstep(-0.12 - w, -0.12 + w, l) + 0.58 * smoothstep(0.38 - w, 0.38 + w, l);
    c *= mix(uDim, uLit, lit);
  }
  if (vE.y >= 0.0) c = mix(c, uPass == 1 ? vec3(0.25, 0.5, 0.85) : vec3(0.72, 0.93, 1.0), vE.y * 0.75);
  else if (uPass == 0) c = mix(c, vec3(1.0, 0.8, 0.22) * (0.72 + dot(c, vec3(0.24))), -vE.y); // solid gold
  if (vE.z > 0.0 && uPass == 0) c = mix(c, vec3(1.0, 0.5 + 0.25 * sin(uTime * 23.0), 0.1), vE.z * 0.5);
  c = mix(c, vec3(1.0), vE.x);
  oC = vec4(mix(c, uMist, vF), 1.0);
}`;

const GROUND_V = HEAD + `
layout(location=0) in vec2 aPos;
uniform mat4 uVP;
uniform float uNear;
out vec2 vW;
void main() { vW = vec2(aPos.x, min(aPos.y, uNear)); gl_Position = uVP * vec4(vW.x, 0.0, vW.y, 1.0); }`;
const GROUND_F = HEAD + `
in vec2 vW;
uniform float uFar, uTime;
uniform int uWorld;
uniform vec3 uG[8]; // road, patches, lines, kerb, kerb 2, side, side 2, beyond
uniform vec3 uMist;
uniform vec2 uFog;
uniform mat4 uVP;
out vec4 oC;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float edge(float x, float a) { float w = fwidth(x) * 0.7 + 0.0001; return smoothstep(a - w, a + w, x); }
float band(float x, float a, float b) { return edge(x, a) * (1.0 - edge(x, b)); }
void main() {
  float x = vW.x, s = uFar - vW.y, ax = abs(x);
  vec3 c = uG[0];
  float n = noise(vec2(x * 0.45, s * 0.22)) + 0.4 * noise(vec2(x * 1.7, s * 0.9));
  c = mix(c, uG[1], edge(n, 0.86));
  c = mix(c, uG[2], band(ax, 4.62, 4.76));
  c = mix(c, uG[2], band(ax, 1.6, 1.74) * band(mod(s, 7.0), 0.0, 3.2));
  // The kerb
  vec3 kerb = mix(uG[3], uG[4], edge(mod(s, 3.0), 1.5));
  c = mix(c, kerb, edge(ax, 5.0));
  c = mix(c, uG[3] * 0.72, band(ax, 5.38, 5.5));
  // And whatever is next to it
  vec3 side = uG[5];
  if (uWorld == 0) side = mix(uG[5], uG[6], edge(mod(s + floor(ax * 0.0), 6.0), 3.0));
  if (uWorld == 1) { side = mix(uG[5], uG[6], edge(mod(s, 1.7), 1.58)); if (x > 11.0) { float wv = sin(s * 0.8 + sin(x * 0.7 + uTime) * 1.5 + uTime * 0.7) + sin(x * 1.3 - uTime * 0.9); side = mix(uG[7], uG[7] * 1.35, edge(wv, 1.35)); } side = mix(side, uG[3] * 0.6, band(x, 10.6, 11.0)); }
  if (uWorld == 2) side = mix(uG[5], uG[6], edge(noise(vec2(x * 0.35, s * 0.3)) + 0.35 * noise(vec2(x * 1.3, s * 1.1)), 0.78));
  if (uWorld == 3) { // trodden grass, and what people dropped on it
    side = mix(uG[5], uG[6], edge(noise(vec2(x * 0.5, s * 0.34)) + 0.3 * noise(vec2(x * 1.6, s * 1.4)), 0.7));
    vec2 g = floor(vec2(x, s) * 1.7), q = fract(vec2(x, s) * 1.7) - 0.5; float e = hash(g);
    if (e > 0.9) side = mix(side, e > 0.967 ? vec3(1.0, 0.83, 0.3) : e > 0.933 ? vec3(0.98, 0.44, 0.66) : vec3(0.5, 0.88, 0.95), 1.0 - step(0.13, max(abs(q.x), abs(q.y))));
  }
  if (uWorld != 1) side = mix(side, uG[7], edge(ax + 2.0 * noise(vec2(s * 0.12, 3.0)), 17.0) * 0.75);
  if (uWorld == 0) side = mix(side, uG[3] * 0.94, band(ax, 5.5, 6.9) * (1.0 - 0.12 * edge(mod(s, 1.4), 1.32)));
  c = mix(c, side, edge(ax, 5.5));
  float w = (uVP * vec4(x, 0.0, vW.y, 1.0)).w;
  oC = vec4(mix(c, uMist, clamp((w - uFog.x) / uFog.y, 0.0, 1.0)), 1.0);
}`;

const SKY_V = HEAD + `
const vec2 P[3] = vec2[3](vec2(-1, -1), vec2(3, -1), vec2(-1, 3));
out vec2 vP;
void main() { vP = P[gl_VertexID]; gl_Position = vec4(vP, 0.9999, 1.0); }`;
const SKY_F = HEAD + `
in vec2 vP;
uniform vec3 uTop, uMist, uSunC;
uniform vec4 uDisc; // where the sun or the moon is, how big, how wide the screen
uniform float uLow;
out vec4 oC;
void main() {
  vec3 c = mix(uMist, uTop, clamp((vP.y - uLow) * 2.2, 0.0, 1.0));
  float d = length((vP - uDisc.xy) * vec2(uDisc.w, 1.0)) / uDisc.z;
  c = mix(uSunC, c, smoothstep(0.98, 1.0, d) * (1.0 - 0.18 * (1.0 - smoothstep(1.0, 1.9, d))));
  oC = vec4(c, 1.0);
}`;

// Marks on the ground. Shapes: 0 circle, 1 lane, 2 everything but a gap, 3 puddle, 4 burnt patch, 5 ring, 6 soft shadow
const MARK_V = HEAD + `
layout(location=0) in vec2 aPos;
layout(location=1) in vec4 iA; // x z, half width, half length
layout(location=2) in vec4 iB; // turn, shape, how far along, extra
layout(location=3) in vec4 iC; // colour
uniform mat4 uVP;
out vec2 vP;
flat out vec4 vA, vB, vC;
void main() {
  vec2 p = aPos * iA.zw;
  float s = sin(iB.x), c = cos(iB.x);
  p = vec2(c * p.x + s * p.y, c * p.y - s * p.x) + iA.xy;
  vP = aPos; vA = iA; vB = iB; vC = iC;
  gl_Position = uVP * vec4(p.x, 0.02, p.y, 1.0);
}`;
const MARK_F = HEAD + `
in vec2 vP;
flat in vec4 vA, vB, vC;
uniform float uTime;
out vec4 oC;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main() {
  int k = int(vB.y + 0.5);
  float g = vB.z, a = vC.a;
  vec3 c = vC.rgb;
  vec2 p = vP * vA.zw;
  float r = length(vP), hatch = step(0.5, fract((p.x + p.y) * 0.9 - uTime * 0.9));
  if (k == 0) { // fills from the middle, and when it is full it lands
    if (r > 1.0) discard;
    a *= r > 0.9 ? 1.0 : r < g ? 0.62 : 0.2 + 0.12 * hatch;
  } else if (k == 1) {
    float x = abs(vP.x);
    a *= x > 1.0 - 0.1 / vA.z ? 1.0 : (vP.y + 1.0) * 0.5 < g ? 0.55 : 0.18 + 0.12 * hatch;
  } else if (k == 2) {
    float x = abs(p.x - vB.w), in_ = vC.a;
    a = 0.95;
    if (x < in_) { // here you are safe
      c = vec3(0.45, 1.0, 0.55); a = x > in_ - 0.16 ? 0.9 : 0.16;
    } else a *= abs(vP.y) > 1.0 - 0.12 / vA.w ? 1.0 : (vP.y + 1.0) * 0.5 < g ? 0.55 : 0.2 + 0.12 * hatch;
  } else if (k == 3) {
    float t = atan(vP.y, vP.x), e = 0.86 + 0.07 * sin(t * 5.0 + vB.w) + 0.05 * sin(t * 9.0 - vB.w * 2.0);
    if (r > e) discard;
    if (r > e - 0.09) c *= 0.7;
    vec2 q = vP * 3.0 + vB.w; float b = length(fract(q + 0.2 * sin(uTime * 2.0 + floor(q.yx))) - 0.5);
    if (b < 0.16 && hash(floor(q)) > 0.5) c = mix(c, vec3(1.0), 0.45);
  } else if (k == 4) {
    float t = atan(vP.y, vP.x), e = 0.75 + 0.2 * sin(t * 7.0 + vB.w) * sin(t * 3.0 + vB.w * 1.7);
    if (r > e) discard;
  } else if (k == 5) {
    if (r > 1.0 || r < g) discard;
  } else { a *= smoothstep(1.0, 0.75, r); if (r > 1.0) discard; }
  oC = vec4(c * a, a);
}`;

// Everything small that always faces you. Shapes: 0 ball, 1 ring, 2 flash, 3 chip, 4 cloud, 5 drop, 6 coin, 7 flame,
// 8 glow, 9 letter, 10 flake
const DOT_V = HEAD + `
layout(location=0) in vec2 aPos;
layout(location=1) in vec4 iA; // x y z, turn
layout(location=2) in vec4 iB; // width, height, shape, extra
layout(location=3) in vec4 iC; // colour
layout(location=4) in vec4 iD; // where the letter is
uniform mat4 uVP;
uniform vec3 uRight, uUp;
uniform vec2 uFog;
out vec2 vP;
out vec2 vU;
flat out vec4 vB, vC;
flat out float vF;
void main() {
  float s = sin(iA.w), c = cos(iA.w);
  vec2 p = aPos * iB.xy;
  p = vec2(c * p.x - s * p.y, s * p.x + c * p.y);
  vP = aPos; vB = iB; vC = iC;
  vU = iD.xy + (vec2(aPos.x, -aPos.y) * 0.5 + 0.5) * iD.zw;
  gl_Position = uVP * vec4(iA.xyz + uRight * p.x + (iB.z > 8.5 && iB.z < 9.5 && iB.w > 0.5 ? vec3(0.0, 1.0, 0.0) : uUp) * p.y, 1.0);
  vF = clamp((gl_Position.w - uFog.x) / uFog.y, 0.0, 1.0);
}`;
const DOT_F = HEAD + `
in vec2 vP;
in vec2 vU;
flat in vec4 vB, vC;
flat in float vF;
uniform sampler2D uType;
uniform vec3 uInk, uMist;
uniform float uTime;
out vec4 oC;
void main() {
  int k = int(vB.z + 0.5);
  float r = length(vP), a = vC.a;
  vec3 c = vC.rgb;
  if (k == 9) {
    vec2 t = texture(uType, vU).rg;
    if (t.g < 0.4) discard;
    oC = vec4(mix(mix(uInk, c, smoothstep(0.35, 0.65, t.r)), uMist, vF), 1.0);
    return;
  }
  if (k == 0) { if (r > 1.0) discard; if (r > 0.8) c = uInk; else if (vP.x * 0.6 - vP.y * 0.8 > 0.35) c *= 0.78; else if (length(vP - vec2(-0.3, 0.35)) < 0.18) c = mix(c, vec3(1.0), 0.8); }
  else if (k == 1) { if (r > 1.0 || r < vB.w) discard; }
  else if (k == 2) { float t = atan(vP.y, vP.x), e = 0.45 + 0.55 * pow(abs(cos(t * vB.w)), 6.0); if (r > e) discard; if (r < e * 0.55) c = mix(c, vec3(1.0), 0.85); }
  else if (k == 3) { if (max(abs(vP.x), abs(vP.y)) > 0.72) c = mix(uInk, c, 0.3); }
  else if (k == 4) { float t = atan(vP.y, vP.x), e = 0.76 + 0.22 * abs(sin(t * 2.5 + vB.w)); if (r > e) discard; if (r > e - 0.1) c = mix(uInk, c, 0.45); else if (vP.y - vP.x * 0.5 < -0.2) c *= 0.84; }
  else if (k == 5) { if (length(vec2(vP.x * (1.3 + vP.y * 0.7), vP.y)) > 0.95) discard; }
  else if (k == 6) { if (r > 1.0) discard; if (r > 0.82) c = uInk; else if (r > 0.6) c *= 0.8; else if (abs(vP.x) < 0.14 && abs(vP.y) < 0.4) c *= 0.55; }
  else if (k == 7) { float w = 0.62 * (1.0 - pow(max(0.0, vP.y * 0.5 + 0.5), 1.6)) + 0.08 * sin(vP.y * 7.0 + uTime * 18.0 + vB.w); if (abs(vP.x) > w || vP.y < -0.95) discard; if (abs(vP.x) < w * 0.5 && vP.y < 0.2) c = mix(c, vec3(1.0, 0.98, 0.7), 0.8); }
  else if (k == 8) { a *= pow(max(0.0, 1.0 - r), 2.0); oC = vec4(c * a * (1.0 - vF), 0.0); return; }
  else if (k == 10) { if (r > 1.0) discard; }
  if (a < 0.99) { vec2 g = mod(floor(gl_FragCoord.xy / 2.0), 2.0); if ((g.x + g.y == 1.0 && a < 0.7) || (a < 0.35 && g.x + g.y != 2.0)) discard; }
  oC = vec4(mix(c, uMist, vF), 1.0);
}`;

// Bullets, beams, lightning and leads: from one place to another, always turned towards you.
const LINE_V = HEAD + `
layout(location=0) in vec2 aPos;
layout(location=1) in vec4 iA; // from, width
layout(location=2) in vec4 iB; // to, shape: 0 round, 1 glowing, 2 plain
layout(location=3) in vec4 iC;
uniform mat4 uVP;
uniform vec2 uView; // half the screen, in dots
out vec2 vP;
flat out vec4 vC;
flat out float vK;
void main() {
  vec4 a = uVP * vec4(iA.xyz, 1.0), b = uVP * vec4(iB.xyz, 1.0);
  vec2 d = (b.xy / b.w - a.xy / a.w) * uView;
  float l = max(length(d), 0.001);
  vec2 n = vec2(-d.y, d.x) / l;
  vec4 e = aPos.y > 0.0 ? b : a;
  float w = iA.w * uView.y * 1.92 / e.w; // about as wide as it is, whatever the distance
  e.xy += (n * aPos.x * w + d / l * aPos.y * w * (iB.w < 1.5 ? 0.9 : 0.0)) / uView * e.w;
  gl_Position = e;
  vP = aPos; vC = iC; vK = iB.w;
}`;
const LINE_F = HEAD + `
in vec2 vP;
flat in vec4 vC;
flat in float vK;
out vec4 oC;
void main() {
  float x = abs(vP.x);
  if (vK > 0.5 && vK < 1.5) { float a = pow(1.0 - x, 1.5) * vC.a; oC = vec4(mix(vC.rgb, vec3(1.0), pow(1.0 - x, 4.0)) * a, a * 0.35); return; }
  oC = vec4(x < 0.45 ? mix(vC.rgb, vec3(1.0), 0.6) : vC.rgb, 1.0);
}`;

function program(gl, v, f) {
  const p = gl.createProgram();
  for (const [type, text] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, text);
    gl.compileShader(s);
    gl.attachShader(p, s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s));
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p));
  const u = {};
  for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const { name } = gl.getActiveUniform(p, i); u[name.replace('[0]', '')] = gl.getUniformLocation(p, name); }
  return { p, u };
}

/** A pile of the same little square, each with its own numbers. */
class Pile {
  constructor(gl, square, per) {
    this.gl = gl;
    this.per = per;
    this.data = new Float32Array(per * 256);
    this.n = 0;
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, square);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    for (let i = 0; i < per / 4; i++) { gl.enableVertexAttribArray(1 + i); gl.vertexAttribPointer(1 + i, 4, gl.FLOAT, false, per * 4, i * 16); gl.vertexAttribDivisor(1 + i, 1); }
  }
  clear() { this.n = 0; }
  add(...v) {
    const at = this.n++ * this.per;
    if (at + this.per > this.data.length) { const d = new Float32Array(this.data.length * 2); d.set(this.data); this.data = d; }
    for (let i = 0; i < this.per; i++) this.data[at + i] = v[i];
  }
  draw() {
    if (!this.n) return;
    const { gl } = this;
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    gl.bufferData(gl.ARRAY_BUFFER, this.data.subarray(0, this.n * this.per), gl.DYNAMIC_DRAW);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.n);
  }
}

export const rgb = (hex) => [parseInt(hex.slice(1, 3), 16) / 255, parseInt(hex.slice(3, 5), 16) / 255, parseInt(hex.slice(5, 7), 16) / 255];
const LETTERS = '\'\u2019&0123456789+-\u2212\u00d7\u00f7$%?!.:,/#ABCDEFGHIJKLMNOPQRSTUVWXYZ ';

export class Stage {
  /** canvas is where it all goes. Throws when there is no WebGL 2, and whoever asked should say so nicely. */
  constructor(canvas, { smooth = true, clear = false } = {}) {
    const gl = canvas.getContext('webgl2', { antialias: smooth, stencil: true, alpha: clear, premultipliedAlpha: true, powerPreference: 'high-performance' });
    if (!gl) throw new Error('no webgl');
    Object.assign(this, { canvas, gl, clear, w: 0, h: 0, meshes: new Map(), items: new Map(), vp: new Float32Array(16), eye: [0, 18, 16], right: [1, 0, 0], up: [0, 1, 0], time: 0 });
    this.figure = program(gl, FIGURE_V, FIGURE_F);
    this.ground = program(gl, GROUND_V, GROUND_F);
    this.sky = program(gl, SKY_V, SKY_F);
    this.mark = program(gl, MARK_V, MARK_F);
    this.dot = program(gl, DOT_V, DOT_F);
    this.line = program(gl, LINE_V, LINE_F);
    const square = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, square);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    this.marks = new Pile(gl, square, 12);
    this.dots = new Pile(gl, square, 16);
    this.glows = new Pile(gl, square, 16);
    this.lines = new Pile(gl, square, 12);
    this.beams = new Pile(gl, square, 12);
    this.floor = gl.createVertexArray();
    gl.bindVertexArray(this.floor);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    // Two strips, so that the half close by gets its fair share of precision.
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-70, 24, 70, 24, -70, -60, 70, -60, -70, -60, 70, -60, -260, -330, 260, -330].flatMap((v) => v)), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.type();
  }
  /** The numbers on the gates, drawn once by the browser itself, so they are in the club's own hand. */
  type() {
    const { gl } = this;
    const c = document.createElement('canvas');
    const S = 64, cols = 8, rows = Math.ceil(LETTERS.length / cols);
    c.width = S * cols;
    c.height = S * rows;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.fillStyle = '#000';
    g.fillRect(0, 0, c.width, c.height);
    g.font = '40px Dela, system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    this.glyphs = {};
    [...LETTERS].forEach((l, i) => {
      const x = (i % cols) * S + S / 2, y = Math.floor(i / cols) * S + S / 2;
      const w = g.measureText(l).width;
      g.strokeStyle = '#0f0';
      g.lineWidth = 11;
      g.strokeText(l, x, y + 2);
      g.fillStyle = '#ff0';
      g.fillText(l, x, y + 2);
      this.glyphs[l] = { u: (x - S / 2) / c.width, v: (y - S / 2) / c.height, w: 1 / cols, h: 1 / rows, go: Math.max(0.3, w / S) };
    });
    this.atlas ||= gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.atlas);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  }
  /** Gives a model to the graphics card. m is what a Clay made. */
  mesh(name, m) {
    const { gl } = this;
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, m.vertices, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
    for (const [i, type, at] of [[1, gl.BYTE, 12], [2, gl.BYTE, 16], [3, gl.UNSIGNED_BYTE, 20]]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, type, true, 24, at); }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.indices, gl.STATIC_DRAW);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    for (let i = 0; i < 4; i++) { gl.enableVertexAttribArray(4 + i); gl.vertexAttribPointer(4 + i, 4, gl.FLOAT, false, SIZE * 4, i * 16); gl.vertexAttribDivisor(4 + i, 1); }
    const mesh = { vao, buf, count: m.indices.length, pivots: m.pivots, line: m.line ?? 1, shadow: m.shadow ?? 1 };
    this.meshes.set(name, mesh);
    return mesh;
  }
  has(name) { return this.meshes.has(name); }

  size(w, h) { if (w !== this.w || h !== this.h) { this.w = this.canvas.width = w; this.h = this.canvas.height = h; } }
  /** Where to look from, and at what. wide is how many units must fit across at distance `at`. */
  look(eye, to, fov = 55, { near = 1, far = 400, roll = 0 } = {}) {
    const f = norm([to[0] - eye[0], to[1] - eye[1], to[2] - eye[2]]);
    let r = norm(cross(f, [Math.sin(roll), Math.cos(roll), 0]));
    const u = cross(r, f);
    const t = 1 / Math.tan((fov * Math.PI) / 360), a = this.w / this.h;
    const v = [r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, -dot(r, eye), -dot(u, eye), dot(f, eye), 1];
    const p = [t / a, 0, 0, 0, 0, t, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, (2 * far * near) / (near - far), 0];
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let n = 0; for (let k = 0; k < 4; k++) n += p[k * 4 + j] * v[i * 4 + k]; this.vp[i * 4 + j] = n; }
    // The ground starts a little in front of the camera. Its corners are so far out that a renderer can lose its way when they pass right beside it.
    this.near = f[2] < -0.1 ? eye[2] + (4 + f[1] * eye[1]) / f[2] : 1e3;
    Object.assign(this, { eye, right: r, up: u });
  }
  /** Where a place in the world is on the screen, from -1 to 1. */
  spot(x, y, z) {
    const m = this.vp, w = m[3] * x + m[7] * y + m[11] * z + m[15];
    return [(m[0] * x + m[4] * y + m[8] * z + m[12]) / w, (m[1] * x + m[5] * y + m[9] * z + m[13]) / w, w];
  }

  begin() { for (const l of this.items.values()) l.n = 0; for (const p of [this.marks, this.dots, this.glows, this.lines, this.beams]) p.clear(); }
  /** One more of a model. */
  put(name, x, y, z, yaw = 0, scale = 1, phase = 0, swing = 0, lean = 0, r = 1, g = 1, b = 1, flash = 0, squash = 0, ice = 0, fire = 0, fade = 1) {
    let l = this.items.get(name);
    if (!l) this.items.set(name, (l = { d: new Float32Array(SIZE * 16), n: 0 }));
    let at = l.n++ * SIZE;
    if (at + SIZE > l.d.length) { const d = new Float32Array(l.d.length * 2); d.set(l.d); l.d = d; }
    const { d } = l;
    d[at++] = x; d[at++] = y; d[at++] = z; d[at++] = yaw; d[at++] = scale; d[at++] = phase; d[at++] = swing; d[at++] = lean;
    d[at++] = r; d[at++] = g; d[at++] = b; d[at++] = flash; d[at++] = squash; d[at++] = ice; d[at++] = fire; d[at] = fade;
  }
  /** How long that gets, at size one. */
  wide(s) { let w = 0; for (const l of String(s).toUpperCase()) w += this.glyphs[l]?.go ?? 0.4; return w; }
  /** Words and numbers in the world. */
  text(s, x, y, z, size, r = 1, g = 1, b = 1, upright = 0) {
    s = String(s).toUpperCase();
    let at = -this.wide(s) / 2;
    const { right } = this;
    for (const l of s) {
      const k = this.glyphs[l];
      if (!k) { at += 0.4; continue; }
      const o = (at + k.go / 2) * size * 1.02;
      this.dots.add(x + right[0] * o, y + right[1] * o, z + right[2] * o, 0, size / 2, size / 2, 9, upright, r, g, b, 1, k.u, k.v, k.w, k.h);
      at += k.go;
    }
  }

  /** look: { sun, lit, dim, ink, mist, fog: [from, length], shadow, ground: [8 colours], world, far, sky, disc, sunC } */
  paint(look, { floor = true, shadows = true, outlines = true } = {}) {
    const { gl } = this;
    gl.viewport(0, 0, this.w, this.h);
    if (this.clear) gl.clearColor(0, 0, 0, 0); else gl.clearColor(...look.mist, 1);
    gl.depthMask(true);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.disable(gl.CULL_FACE);
    if (floor) {
      gl.useProgram(this.ground.p);
      let { u } = this.ground;
      gl.uniformMatrix4fv(u.uVP, false, this.vp);
      gl.uniform1f(u.uNear, this.near);
      gl.uniform1f(u.uFar, look.far % 4200);
      gl.uniform1f(u.uTime, this.time);
      gl.uniform1i(u.uWorld, look.world);
      gl.uniform3fv(u.uG, look.ground);
      gl.uniform3fv(u.uMist, look.mist);
      gl.uniform2fv(u.uFog, look.fog);
      gl.bindVertexArray(this.floor);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.drawArrays(gl.TRIANGLE_STRIP, 4, 4);
      gl.useProgram(this.sky.p);
      ({ u } = this.sky);
      gl.uniform3fv(u.uTop, look.sky);
      gl.uniform3fv(u.uMist, look.mist);
      gl.uniform3fv(u.uSunC, look.sunC);
      gl.uniform4f(u.uDisc, look.disc[0], look.disc[1], look.disc[2], this.w / this.h);
      gl.uniform1f(u.uLow, look.low);
      gl.depthFunc(gl.LEQUAL);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.depthFunc(gl.LESS);
    }
    // Marks on the ground go under everything that stands on it.
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    if (this.marks.n) {
      gl.useProgram(this.mark.p);
      gl.uniformMatrix4fv(this.mark.u.uVP, false, this.vp);
      gl.uniform1f(this.mark.u.uTime, this.time);
      this.marks.draw();
    }

    const { u } = this.figure;
    gl.useProgram(this.figure.p);
    gl.uniformMatrix4fv(u.uVP, false, this.vp);
    gl.uniform3fv(u.uSun, look.sun);
    gl.uniform3fv(u.uLit, look.lit);
    gl.uniform3fv(u.uDim, look.dim);
    gl.uniform3fv(u.uInk, look.ink);
    gl.uniform3fv(u.uMist, look.mist);
    gl.uniform2fv(u.uFog, look.fog);
    gl.uniform1f(u.uTime, this.time);
    gl.uniform1f(u.uShadow, look.shadow);
    const px = (look.line ?? 1.7) * this.h / 844;
    gl.uniform2f(u.uLine, (px * 2) / this.w, (px * 2) / this.h);
    const all = [];
    for (const [name, l] of this.items) {
      const m = l.n && this.meshes.get(name);
      if (!m) continue;
      gl.bindBuffer(gl.ARRAY_BUFFER, m.buf);
      gl.bufferData(gl.ARRAY_BUFFER, l.d.subarray(0, l.n * SIZE), gl.DYNAMIC_DRAW);
      all.push([m, l.n]);
    }
    const each = (test) => { for (const [m, n] of all) if (!test || test(m)) { gl.uniform3fv(u.uPivot, m.pivots); gl.bindVertexArray(m.vao); gl.drawElementsInstanced(gl.TRIANGLES, m.count, gl.UNSIGNED_SHORT, 0, n); } };
    if (shadows) {
      // Shadows never get darker where they meet.
      gl.uniform1i(u.uPass, 2);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.enable(gl.STENCIL_TEST);
      gl.stencilFunc(gl.EQUAL, 0, 255);
      gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR);
      each((m) => m.shadow);
      gl.disable(gl.STENCIL_TEST);
    }
    gl.disable(gl.BLEND);
    gl.depthMask(true);
    gl.enable(gl.CULL_FACE);
    if (outlines) {
      gl.uniform1i(u.uPass, 1);
      gl.cullFace(gl.FRONT);
      each((m) => m.line);
    }
    gl.uniform1i(u.uPass, 0);
    gl.cullFace(gl.BACK);
    each();
    gl.disable(gl.CULL_FACE);

    const small = (pile, p, set) => { if (!pile.n) return; gl.useProgram(p.p); gl.uniformMatrix4fv(p.u.uVP, false, this.vp); set(p.u); pile.draw(); };
    const forLines = (v) => gl.uniform2f(v.uView, this.w / 2, this.h / 2);
    const forDots = (v) => { gl.uniform3fv(v.uRight, this.right); gl.uniform3fv(v.uUp, this.up); gl.uniform3fv(v.uInk, look.ink); gl.uniform3fv(v.uMist, look.mist); gl.uniform2fv(v.uFog, look.fog); gl.uniform1f(v.uTime, this.time); gl.uniform1i(v.uType, 0); gl.bindTexture(gl.TEXTURE_2D, this.atlas); };
    small(this.lines, this.line, forLines);
    small(this.dots, this.dot, forDots);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    small(this.beams, this.line, forLines);
    small(this.glows, this.dot, forDots);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
  }
  destroy() { this.gl.getExtension('WEBGL_lose_context')?.loseContext(); this.meshes.clear(); this.items.clear(); }
}

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const norm = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
