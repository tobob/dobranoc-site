/*
 * The night sky behind the page: a WebGL port of the app's goodnight sky (tobob/dobranoc src/feel/Cosmos.tsx, SkSL).
 * Like the app, the expensive parts (domain-warped nebula gas, the Milky Way, the aurora curtain) are rendered ONCE
 * per window size into small textures; every frame only drifts, breathes and fades them, and adds procedural stars
 * and the odd soft falling star. Scrolling moves the evening on: dusk at the top of the page, deep night at the end.
 * Brand tokens and their mixes only. No WebGL → the CSS gradient on <html> stays. Reduced motion → a still sky.
 */
(function () {
  'use strict';
  var canvas = document.getElementById('sky');
  var root = document.documentElement;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');

  // ---- brand tokens (pastelki frontend/src/brand/tokens.ts, via dobranoc src/constants/ui.ts) ----
  var T = {
    ink: '#4B4453', inkDeep: '#3F3946', inkSoft: '#6E6677', cream50: '#FFFCF6', cream200: '#FDEFD7',
    plumDeep: '#7E52B3', plum: '#9B6BC9', plumSoft: '#D2BDE8', plumTint: '#F0E8F8',
    roseDeep: '#B5446D', rose: '#F29BB8', roseSoft: '#F8CADA', roseTint: '#FDEBF1',
    peachDeep: '#A8560F', peach: '#F28C38', peachSoft: '#F9C79A',
    skyDeep: '#2F6DB3', sky: '#4A90D9', skySoft: '#A9CDF1', skyTint: '#E3F0FC',
    leaf: '#5BB36A', leafSoft: '#AEDDB5', sunTint: '#FEF6D8', sunSoft: '#FBE59E'
  };
  function rgb(h) { var n = parseInt(h.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; }
  function mix(a, b, k) {
    var A = rgb(a), B = rgb(b);
    return '#' + A.map(function (v, i) { var c = Math.round((v * (1 - k) + B[i] * k) * 255); return (c < 16 ? '0' : '') + c.toString(16); }).join('');
  }
  var TEAL = mix(T.sky, T.leaf, 0.45), TEAL_SOFT = mix(T.skySoft, T.leafSoft, 0.45);

  // sky gradients (zenith, middle, horizon): dusk → night (skyMood.ts: milkyway / nebula / aurora palettes)
  var DUSK = [mix(T.inkDeep, T.plumDeep, 0.28), mix(T.ink, mix(T.plumDeep, T.roseDeep, 0.45), 0.5), mix(T.roseDeep, T.peachDeep, 0.3)];
  var MID = [mix(T.inkDeep, T.plumDeep, 0.3), mix(T.ink, T.plumDeep, 0.28), mix(T.plumDeep, T.roseDeep, 0.35)];
  var NIGHT = [mix(T.inkDeep, T.skyDeep, 0.32), mix(T.inkDeep, T.plumDeep, 0.22), mix(mix(T.inkDeep, TEAL, 0.22), T.plumDeep, 0.22)];

  var RAMPS = [
    [mix(T.inkDeep, T.plumDeep, 0.6), T.plum, mix(T.plumSoft, T.roseSoft, 0.4), T.plumSoft],
    [mix(T.inkDeep, TEAL, 0.55), TEAL, mix(TEAL, TEAL_SOFT, 0.5), TEAL_SOFT],
    [mix(T.inkDeep, T.roseDeep, 0.6), T.roseDeep, T.rose, T.roseSoft],
    [mix(T.inkDeep, T.peachDeep, 0.5), T.peach, mix(T.peach, T.peachSoft, 0.5), T.peachSoft]
  ];
  var HI = [T.plumTint, T.skyTint, T.roseTint, T.sunTint];
  var LAYERS = [
    { scale: 0.8, thresh: 0.42, gain: 0.5, res: 0.36, maskLo: -1, core: [0.5, 0.5], coreAmt: 0, seed: 3.1 },
    { scale: 1.1, thresh: 0.36, gain: 0.4, res: 0.42, maskLo: 0.38, core: [0.3, 0.3], coreAmt: 0, seed: 7.7 },
    { scale: 1.25, thresh: 0.4, gain: 0.4, res: 0.42, maskLo: 0.56, core: [0.62, 0.4], coreAmt: 1.0, seed: 1.9 },
    { scale: 1.15, thresh: 0.37, gain: 0.4, res: 0.42, maskLo: 0.46, core: [0.5, 0.5], coreAmt: 0, seed: 9.4 }
  ];
  var DUST = mix(T.inkDeep, T.plumDeep, 0.25);

  function fallback() { if (canvas) canvas.style.display = 'none'; root.classList.add('no-webgl'); }
  if (!canvas) return;
  var gl = null;
  try { gl = canvas.getContext('webgl', { alpha: false, antialias: false, premultipliedAlpha: false, powerPreference: 'low-power' }); } catch (e) { gl = null; }
  if (!gl) { fallback(); return; }
  var hp = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT);
  var PREC = hp && hp.precision > 0 ? 'highp' : 'mediump';

  var VERT = 'attribute vec2 p; varying vec2 vUv; void main(){ vUv = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }';

  // ---- the bake shader: Cosmos.tsx SKSL, kinds 0 (nebula), 1 (Milky Way), 6 (aurora v2), in GLSL ES 1.0 ----
  var BAKE = 'precision ' + PREC + ' float;\n' + [
    'uniform vec2 res; uniform float seed, kind, scale, thresh, gain, maskLo, coreAmt;',
    'uniform vec3 c1, c2, c3, c4, dustCol, hiCol; uniform vec2 core;',
    'float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }',
    'float noise(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);',
    '  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y); }',
    'float fbm(vec2 p){ float v = 0.0; float a = 0.5; float s = 0.0;',
    '  for (int i = 0; i < 6; i++){ v += a * noise(p); s += a; p = p * 2.03 + vec2(17.1, 9.2); a *= gain; }',
    '  return (v / s - 0.5) * (1.0 + (0.5 - gain) * 4.5) + 0.5; }',
    'vec3 ramp(float t){ t = clamp(t, 0.0, 1.0);',
    '  if (t < 0.3333) return mix(c1, c2, t * 3.0); if (t < 0.6666) return mix(c2, c3, t * 3.0 - 1.0); return mix(c3, c4, t * 3.0 - 2.0); }',
    'void main(){',
    '  vec2 xy = vec2(gl_FragCoord.x, res.y - gl_FragCoord.y);',
    '  vec2 e = xy / res; vec2 uv = xy / res.x + vec2(seed, seed * 0.37);',
    '  float edge = smoothstep(0.0, 0.12, e.x) * smoothstep(1.0, 0.88, e.x) * smoothstep(0.0, 0.08, e.y) * smoothstep(1.0, 0.92, e.y);',
    '  if (kind < 0.5) {',
    '    vec2 p = uv * scale;',
    '    vec2 q = vec2(fbm(p), fbm(p + vec2(5.2, 1.3)));',
    '    vec2 r = vec2(fbm(p + 4.0 * q + vec2(1.7, 9.2)), fbm(p + 4.0 * q + vec2(8.3, 2.8)));',
    '    float f = fbm(p + 4.0 * r);',
    '    float ridge = pow(1.0 - abs(2.0 * fbm(p * 1.15 + 2.2 * r) - 1.0), 5.0);',
    '    float patch = maskLo < 0.0 ? 1.0 : smoothstep(maskLo, maskLo + 0.22, fbm(uv * 0.55 + vec2(seed * 3.1, 1.7)));',
    '    float dust = smoothstep(0.5, 0.72, fbm(p * 1.25 + 3.0 * q + vec2(9.0, 4.0)));',
    '    float cd = distance(e, core); float coreG = exp(-cd * cd / 0.025) * coreAmt;',
    '    float dens = smoothstep(thresh, thresh + 0.45, f);',
    '    vec3 gas = ramp(f * 0.75 + length(q) * 0.35 - 0.2 + r.x * 0.25);',
    '    gas = mix(gas, hiCol, clamp(ridge * 0.8 + coreG * 0.7, 0.0, 1.0));',
    '    patch = max(patch, clamp(coreG * 1.2, 0.0, 1.0));',
    '    float gasA = clamp(dens * (maskLo < 0.0 ? 0.5 : 0.95) + ridge * 0.4 * dens + coreG * 0.6, 0.0, 1.0) * (1.0 - 0.8 * dust) * patch;',
    '    float dustA = dust * 0.5 * smoothstep(thresh - 0.1, thresh + 0.3, f) * (1.0 - gasA) * patch;',
    '    float a = (gasA + dustA) * edge;',
    '    gl_FragColor = vec4((gas * gasA + dustCol * dustA) * edge, a); return;',
    '  }',
    '  if (kind < 1.5) {',
    '    vec2 c = e - 0.5; c.x *= res.x / res.y;',
    '    vec2 dir = normalize(vec2(1.0, -0.8));',
    '    float d = dot(c, vec2(-dir.y, dir.x)); float along = dot(c, dir);',
    '    float n = fbm(uv * 3.0);',
    '    float w = 0.12 + 0.04 * sin(along * 5.0 + n * 3.0);',
    '    float band = exp(-(d * d) / (w * w));',
    '    float clumps = 0.4 + 0.8 * fbm(uv * 7.0 + vec2(n, 0.0));',
    '    float laneY = d - 0.018 * sin(along * 9.0 + n * 4.0);',
    '    float lane = exp(-(laneY * laneY) / (0.03 * 0.03)) * smoothstep(0.35, 0.7, fbm(uv * 5.0 + vec2(7.0, 3.0)));',
    '    float a = clamp(band * clumps * (1.0 - 0.85 * lane) * 0.55, 0.0, 1.0) * edge;',
    '    gl_FragColor = vec4(ramp(0.3 + 0.5 * n + 0.2 * band) * a, a); return;',
    '  }',
    '  float x = e.x;',
    '  float hem = 0.76 + 0.09 * sin(x * 2.3 + seed) + 0.035 * sin(x * 6.0 + seed * 2.0) + 0.04 * (fbm(vec2(x * 1.4, seed)) - 0.5);',
    '  float h = hem - e.y;',
    '  float rx = x * 46.0 + 4.0 * fbm(vec2(x * 2.2, e.y * 0.9 + seed));',
    '  float rays = smoothstep(0.25, 0.85, fbm(vec2(rx, seed + 4.0)));',
    '  float fold = fbm(vec2(x * 3.0 + seed, 0.3));',
    '  float reach = 0.06 + 0.34 * fold * fold;',
    '  float up = exp(-max(h, 0.0) / reach); float down = exp(min(h, 0.0) / 0.018);',
    '  float a = clamp(up * down * (0.3 + 0.7 * rays) * (0.5 + 0.9 * fold), 0.0, 0.95);',
    '  a *= smoothstep(0.0, 0.22, x) * smoothstep(1.0, 0.78, x) * smoothstep(0.0, 0.15, e.y);',
    '  vec3 col = mix(ramp(clamp(h / (reach * 2.2), 0.0, 1.0)), hiCol, up * down * 0.2);',
    '  gl_FragColor = vec4(col * a, a);',
    '}'
  ].join('\n');

  // ---- the frame shader: gradient + drifting baked layers + stars + falling star + vignette + dither ----
  var FRAME = 'precision ' + PREC + ' float;\n' + [
    'varying vec2 vUv;',
    'uniform vec2 res; uniform float t, night, dpr, neb, mwV, auV, starV, stillT;',
    'uniform vec2 par; uniform float scrollY;',
    'uniform sampler2D n0, n1, n2, n3, mw, au;',
    'uniform vec3 zA, mA, hA, zM, mM, hM, zB, mB, hB, glow, inkDeep, starCol, warmCol;',
    'uniform vec4 met;',
    'const float TAU = 6.2831853;',
    'float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }',
    // a baked layer: the screen sits inside a texture 1.24 W × 1.2 H; drift, breathe, parallax
    'vec4 lay(sampler2D s, vec2 e, float i, float depth){',
    '  float br = 1.0 + (0.02 + 0.006 * i) * sin(TAU * t / (61.0 - 6.0 * i) + i);',
    '  vec2 dr = vec2(sin(TAU * t / (89.0 - 9.0 * i) + i * 1.3), 0.6 * sin(TAU * t / (71.0 - 5.0 * i) + i * 0.7)) * (0.012 + 0.006 * i);',
    '  dr.x += 0.02 * sin(TAU * t / 240.0 + i);',
    '  vec2 off = par * depth * 0.03 + vec2(0.0, scrollY * depth * 0.00006);',
    '  vec2 u = (e - 0.5) / br / vec2(1.24, 1.2) + 0.5 + dr + off;',
    '  return texture2D(s, vec2(u.x, 1.0 - u.y));',
    '}',
    'float starLayer(vec2 px, float cell, float sd, float dens, float size, float twk){',
    '  vec2 id = floor(px / cell); vec2 f = px - id * cell;',
    '  float h = hash(id + sd);',
    '  if (h > dens) return 0.0;',
    '  vec2 pos = (vec2(hash(id + sd + 3.1), hash(id + sd + 7.7)) * 0.7 + 0.15) * cell;',
    '  float r = length(f - pos);',
    '  float sz = (0.55 + 0.9 * hash(id + sd + 9.0)) * size * dpr;',
    '  float tw = 1.0 - twk + twk * (0.5 + 0.5 * sin(t * (0.35 + 0.8 * hash(id + 5.0)) + h * 60.0));',
    '  return (exp(-r * r / (sz * sz)) + 0.22 * exp(-r / (sz * 3.0))) * tw * (0.45 + 0.55 * h / max(dens, 0.0001));',
    '}',
    // bright stars with soft 6-point diffraction spikes (Cosmos.tsx SpikeStar), one per big cell at most
    'vec3 spikeStars(vec2 px, float cell, float sd, float dens){',
    '  vec2 id = floor(px / cell); vec2 f = px - id * cell;',
    '  float h = hash(id + sd);',
    '  if (h > dens) return vec3(0.0);',
    '  vec2 pos = (vec2(hash(id + sd + 1.3), hash(id + sd + 2.9)) * 0.36 + 0.32) * cell;',
    '  vec2 d = f - pos; float r = length(d);',
    '  float per = 20.0 + 15.0 * hash(id + 4.4);',
    '  float sz = (2.2 + 2.2 * hash(id + sd + 6.1)) * dpr * (1.0 + 0.14 * sin(TAU * t / per + h * 9.0));',
    '  float s = 0.0;',
    '  for (int k = 0; k < 3; k++){ float a = float(k) * 1.0471976 + 1.5707963 + 0.1 * hash(id); vec2 dir = vec2(cos(a), sin(a));',
    '    float al = dot(d, dir); float pe = dot(d, vec2(-dir.y, dir.x));',
    '    s += exp(-abs(pe) / (0.55 * dpr + abs(al) * 0.03)) * exp(-abs(al) / (sz * 4.5)); }',
    '  float core = exp(-r * r / (sz * sz * 0.35));',
    '  float halo = exp(-r / (sz * 2.2)) * 0.35;',
    '  float op = 0.75 + 0.25 * sin(TAU * t / (per * 0.8) + h * 7.0);',
    '  return (starCol * (core + s * 0.55) + warmCol * halo) * op;',
    '}',
    'void main(){',
    '  vec2 e = vec2(vUv.x, 1.0 - vUv.y);',
    '  vec2 px = vec2(gl_FragCoord.x, res.y - gl_FragCoord.y);',
    '  float y = e.y;',
    // the evening: dusk → (milky way) → night
    '  float k1 = smoothstep(0.0, 0.5, night); float k2 = smoothstep(0.45, 1.0, night);',
    '  vec3 z = mix(mix(zA, zM, k1), zB, k2); vec3 m = mix(mix(mA, mM, k1), mB, k2); vec3 hz = mix(mix(hA, hM, k1), hB, k2);',
    '  vec3 col = mix(z, m, smoothstep(0.0, 0.55, y)); col = mix(col, hz, smoothstep(0.45, 1.05, y));',
    '  col += glow * 0.22 * (1.0 - k2 * 0.7) * smoothstep(0.55, 1.1, y) * (0.85 + 0.15 * sin(TAU * t / 23.0));',
    // nebula layers, far → near (premultiplied "over")
    '  vec4 L;',
    '  float pulse = 0.82 + 0.18 * sin(TAU * t / 53.0);',
    '  float n0v = neb * pulse * 0.6; L = lay(n0, e, 0.0, 0.4); col = col * (1.0 - L.a * n0v) + L.rgb * n0v;',
    '  L = lay(n1, e, 1.0, 0.7); col = col * (1.0 - L.a * neb) + L.rgb * neb;',
    '  float cp = (0.82 + 0.18 * sin(TAU * t / 40.0)) * mix(0.7, 1.0, clamp(res.x / (1100.0 * dpr), 0.0, 1.0));',
    '  L = lay(n2, e, 2.0, 1.0); col = col * (1.0 - L.a * neb * cp) + L.rgb * neb * cp;',
    '  float n3v = neb * 0.75; L = lay(n3, e, 3.0, 1.3); col = col * (1.0 - L.a * n3v) + L.rgb * n3v;',
    // the Milky Way (additive, breathing on a 37 s swell) and the aurora (screen)
    '  vec4 M = lay(mw, e, 0.5, 0.25); col += M.rgb * mwV * (0.75 + 0.25 * sin(TAU * t / 37.0));',
    '  vec2 ae = e; ae.y = (e.y - 0.02) / 0.55;',
    '  vec2 au2 = (ae - 0.5) / vec2(1.4, 1.0) + 0.5 + vec2(0.06 * sin(TAU * t / 53.0) + par.x * 0.015, 0.0);',
    '  au2.y = 1.0 - (1.0 - au2.y) / (1.0 + 0.12 * sin(TAU * t / 31.0));',
    '  vec4 A = (ae.y > 0.0 && ae.y < 1.0) ? texture2D(au, vec2(au2.x, 1.0 - au2.y)) : vec4(0.0);',
    '  vec3 a3 = A.rgb * auV * (0.7 + 0.3 * sin(TAU * t / 43.0)); col = 1.0 - (1.0 - col) * (1.0 - a3);',
    // stars: they come out as the evening deepens
    '  vec2 sp = px + par * dpr * vec2(10.0, 6.0) + vec2(0.0, scrollY * dpr * 0.02);',
    '  float st = starLayer(sp, 9.0 * dpr, 1.7, 0.05 * starV, 0.55, 0.3) * 0.7;',
    '  st += starLayer(sp + 300.0, 34.0 * dpr, 4.2, 0.22 * starV, 0.9, 0.7);',
    '  vec2 sp2 = px + par * dpr * vec2(18.0, 11.0) + vec2(0.0, scrollY * dpr * 0.035);',
    '  st += starLayer(sp2, 90.0 * dpr, 8.8, 0.35 * starV, 1.3, 0.85) * 1.1;',
    '  col += starCol * st * (0.55 + 0.45 * starV);',
    '  col += spikeStars(sp2 + 77.0, 230.0 * dpr, 2.2, 0.28 * starV) * min(starV * 1.3, 1.0);',
    // an occasional soft falling star: met = (x, y in px, angle, age 0…1; <0 none)
    '  if (met.w >= 0.0){',
    '    vec2 dir = vec2(cos(met.z), sin(met.z));',
    '    float len = 260.0 * dpr; vec2 head = met.xy + dir * len * met.w;',
    '    vec2 d = px - head; float al = dot(d, dir); float pe = dot(d, vec2(-dir.y, dir.x));',
    '    float tail = smoothstep(-130.0 * dpr, 0.0, al) * step(al, 1.5 * dpr);',
    '    float fade = sin(3.14159 * met.w);',
    '    float b = tail * exp(-pe * pe / (1.4 * dpr * dpr)) * (1.0 + al / (130.0 * dpr)) * fade;',
    '    float hd = exp(-dot(d, d) / (9.0 * dpr * dpr)) * fade;',
    '    col += starCol * (b * 0.8 + hd) + warmCol * exp(-dot(d, d) / (900.0 * dpr * dpr)) * fade * 0.12;',
    '  }',
    // a soft ink vignette and a little dither against banding
    '  vec2 v = e - 0.5; float vig = smoothstep(0.35, 0.95, length(v * vec2(1.1, 1.0)));',
    '  col = mix(col, inkDeep * 0.7, vig * 0.45);',
    '  col += (hash(gl_FragCoord.xy + fract(stillT * 0.37) * 100.0) - 0.5) / 160.0;',
    '  gl_FragColor = vec4(col, 1.0);',
    '}'
  ].join('\n');

  function compile(type, src) {
    var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(s)); return null; }
    return s;
  }
  function program(fs) {
    var v = compile(gl.VERTEX_SHADER, VERT), f = compile(gl.FRAGMENT_SHADER, fs);
    if (!v || !f) return null;
    var p = gl.createProgram(); gl.attachShader(p, v); gl.attachShader(p, f); gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
    var u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (var i = 0; i < n; i++) { var a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); }
    return { p: p, u: u };
  }
  var bakeP = program(BAKE), frameP = program(FRAME);
  if (!bakeP || !frameP) { fallback(); return; }

  var buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  function tex(w, h) {
    var t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }
  var fbo = gl.createFramebuffer();
  var textures = [];

  function bake(b, W, H) {
    // small screens get a finer texture (the gas must not turn to mush on a phone)
    var k = b.res * Math.min(2, Math.max(1, 800 / W));
    var tw = Math.max(8, Math.round(W * k)), th = Math.max(8, Math.round(H * k));
    var t = tex(tw, th);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    gl.viewport(0, 0, tw, th);
    gl.useProgram(bakeP.p);
    var u = bakeP.u, r = b.ramp;
    gl.uniform2f(u.res, tw, th);
    gl.uniform1f(u.seed, b.seed); gl.uniform1f(u.kind, b.kind);
    gl.uniform1f(u.scale, b.scale || 1); gl.uniform1f(u.thresh, b.thresh || 0.4);
    gl.uniform1f(u.gain, b.gain || 0.5); gl.uniform1f(u.maskLo, b.maskLo == null ? -1 : b.maskLo);
    gl.uniform1f(u.coreAmt, b.coreAmt || 0);
    gl.uniform2fv(u.core, b.core || [0.5, 0.5]);
    gl.uniform3fv(u.c1, rgb(r[0])); gl.uniform3fv(u.c2, rgb(r[1])); gl.uniform3fv(u.c3, rgb(r[2])); gl.uniform3fv(u.c4, rgb(r[3]));
    gl.uniform3fv(u.dustCol, rgb(DUST)); gl.uniform3fv(u.hiCol, rgb(b.hi || T.cream200));
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return t;
  }

  var bakedFor = [0, 0];
  function bakeAll(W, H) {
    textures.forEach(function (t) { gl.deleteTexture(t); });
    var nw = W * 1.24, nh = H * 1.2;
    // the gas is measured in texture widths: on a narrow phone it would crowd, so its features grow
    var fs = Math.min(1, Math.max(0.5, W / 1000));
    textures = LAYERS.map(function (L, i) {
      return bake({ kind: 0, seed: L.seed, res: L.res, scale: L.scale * fs, thresh: L.thresh, gain: L.gain, maskLo: L.maskLo, core: L.core, coreAmt: L.coreAmt, ramp: RAMPS[i], hi: HI[i] }, nw, nh);
    });
    textures.push(bake({ kind: 1, seed: 2.3, res: 0.45, ramp: [T.plumSoft, T.roseSoft, TEAL_SOFT, T.cream200] }, nw, nh));
    textures.push(bake({ kind: 6, seed: 1.7, res: 0.4, ramp: [TEAL, TEAL_SOFT, T.plumSoft, T.roseSoft] }, W * 1.4, H * 0.55));
    bakedFor = [W, H];
  }

  // ---- size: CSS px of the canvas; DPR capped (the mist is soft anyway), and a pixel budget ----
  var W = 0, H = 0, dpr = 1;
  function resize() {
    var cw = canvas.clientWidth || window.innerWidth, ch = canvas.clientHeight || window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    if (cw * ch * dpr * dpr > 2200000) dpr = Math.sqrt(2200000 / (cw * ch));
    W = cw; H = ch;
    canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr);
    // the mobile URL bar changes the height a little: rebake only on real changes
    if (Math.abs(bakedFor[0] - cw) > 2 || Math.abs(bakedFor[1] - ch) / ch > 0.2) bakeAll(cw, ch);
  }

  // ---- inputs: scroll (the evening), pointer (parallax), falling stars ----
  var night = 0, scrollY = 0, par = [0, 0], parT = [0, 0];
  function readScroll() {
    var max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    scrollY = window.scrollY || window.pageYOffset || 0;
    night = Math.min(1, Math.max(0, scrollY / max));
    root.style.setProperty('--night', night.toFixed(3));
  }
  window.addEventListener('scroll', function () { readScroll(); if (still()) draw(); }, { passive: true });
  window.addEventListener('pointermove', function (ev) {
    if (ev.pointerType === 'touch') return;
    parT = [(ev.clientX / window.innerWidth - 0.5) * 2, (ev.clientY / window.innerHeight - 0.5) * 2];
  }, { passive: true });

  var meteor = { x: 0, y: 0, a: 0, start: -1, dur: 2.2 }, nextMeteor = 6 + Math.random() * 6;
  function meteorAt(t) {
    if (meteor.start < 0 || t > meteor.start + meteor.dur) {
      if (t >= nextMeteor && !still()) {
        meteor.start = t; meteor.dur = 1.8 + Math.random() * 0.8;
        meteor.x = (0.15 + 0.6 * Math.random()) * W * dpr; meteor.y = (0.05 + 0.3 * Math.random()) * H * dpr;
        meteor.a = 0.35 + 0.35 * Math.random(); if (Math.random() < 0.4) meteor.a = Math.PI - meteor.a;
        nextMeteor = t + meteor.dur + 9 + Math.random() * 12;
      } else return -1;
    }
    return (t - meteor.start) / meteor.dur;
  }

  function still() { return reduce && reduce.matches; }

  // the evening's curve: nebula fades in, peaks mid-page, dims a little at the very end (everyone is asleep)
  function curves() {
    var n = night;
    var sm = function (a, b, x) { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
    return {
      neb: 0.78 + 0.22 * sm(0, 0.35, n) - 0.3 * sm(0.82, 1, n),
      mw: 0.15 + 0.85 * sm(0.15, 0.55, n) - 0.3 * sm(0.85, 1, n),
      au: 0.0 + 0.75 * sm(0.35, 0.7, n) - 0.45 * sm(0.85, 1, n),
      stars: 0.35 + 0.65 * sm(0, 0.6, n)
    };
  }

  var t0 = performance.now(), last = 0;
  var stillTime = 37;
  function draw(now) {
    var t = still() ? stillTime : ((now || performance.now()) - t0) / 1000;
    par[0] += (parT[0] - par[0]) * 0.03; par[1] += (parT[1] - par[1]) * 0.03;
    var c = curves();
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(frameP.p);
    var u = frameP.u;
    gl.uniform2f(u.res, canvas.width, canvas.height);
    gl.uniform1f(u.t, t); gl.uniform1f(u.stillT, still() ? 0 : t);
    gl.uniform1f(u.night, night); gl.uniform1f(u.dpr, dpr);
    gl.uniform1f(u.neb, c.neb); gl.uniform1f(u.mwV, c.mw); gl.uniform1f(u.auV, c.au); gl.uniform1f(u.starV, c.stars);
    gl.uniform2f(u.par, par[0], par[1]); gl.uniform1f(u.scrollY, scrollY);
    gl.uniform3fv(u.zA, rgb(DUSK[0])); gl.uniform3fv(u.mA, rgb(DUSK[1])); gl.uniform3fv(u.hA, rgb(DUSK[2]));
    gl.uniform3fv(u.zM, rgb(MID[0])); gl.uniform3fv(u.mM, rgb(MID[1])); gl.uniform3fv(u.hM, rgb(MID[2]));
    gl.uniform3fv(u.zB, rgb(NIGHT[0])); gl.uniform3fv(u.mB, rgb(NIGHT[1])); gl.uniform3fv(u.hB, rgb(NIGHT[2]));
    gl.uniform3fv(u.glow, rgb(T.peachSoft)); gl.uniform3fv(u.inkDeep, rgb(T.inkDeep));
    gl.uniform3fv(u.starCol, rgb(T.cream50)); gl.uniform3fv(u.warmCol, rgb(T.roseSoft));
    var age = meteorAt(t);
    gl.uniform4f(u.met, meteor.x, meteor.y, meteor.a, age);
    var names = ['n0', 'n1', 'n2', 'n3', 'mw', 'au'];
    for (var i = 0; i < 6; i++) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, textures[i]); gl.uniform1i(u[names[i]], i); }
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }

  // calm motion needs no 60 fps: ~30 fps saves the battery; paused in a hidden tab
  var raf = 0;
  function loop(now) {
    raf = requestAnimationFrame(loop);
    if (now - last < 32) return;
    last = now;
    draw(now);
  }
  function start() {
    cancelAnimationFrame(raf);
    if (still() || document.hidden) { draw(); return; }
    raf = requestAnimationFrame(loop);
  }
  document.addEventListener('visibilitychange', start);
  if (reduce && reduce.addEventListener) reduce.addEventListener('change', start);
  var rt = 0;
  window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { resize(); readScroll(); draw(); }, 120); });
  canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); cancelAnimationFrame(raf); fallback(); });

  resize(); readScroll(); draw();
  root.classList.add('sky-on');
  start();
})();
