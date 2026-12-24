// ---------- PROCEDURAL PBR TEXTURES ----------
const TEX = {};
let TEXQ = 512; // set by quality tier before building
function dataTex(w, h, data, srgb) {
  const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 8; if (srgb) t.encoding = THREE.sRGBEncoding; t.needsUpdate = true; return t;
}
function normalMap(H, w, h, strength) {
  const out = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const xl = (x - 1 + w) % w, xr = (x + 1) % w, yu = (y - 1 + h) % h, yd = (y + 1) % h;
    const dx = (H[y * w + xr] - H[y * w + xl]) * strength, dy = (H[yd * w + x] - H[yu * w + x]) * strength;
    const l = Math.hypot(dx, dy, 1), i = (y * w + x) * 4;
    out[i] = (-dx / l * 0.5 + 0.5) * 255; out[i + 1] = (dy / l * 0.5 + 0.5) * 255; out[i + 2] = (1 / l * 0.5 + 0.5) * 255; out[i + 3] = 255;
  }
  return dataTex(w, h, out, false);
}
// generic builder: fn(u, v, o) sets o.h (height), o.r,o.g,o.b (albedo 0..1, sRGB), o.ro (roughness)
function buildSet(w, h, fn, nStrength, ormOnly) {
  const H = new Float32Array(w * h), A = new Uint8Array(w * h * 4), M = new Uint8Array(w * h * 4), o = { h: 0, r: 0, g: 0, b: 0, ro: 0.9, ao: 1 };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    o.h = 0; o.ro = 0.9; o.ao = 1; fn(x / w, y / h, o);
    const i = y * w + x, j = i * 4; H[i] = o.h;
    A[j] = clamp(o.r, 0, 1) * 255; A[j + 1] = clamp(o.g, 0, 1) * 255; A[j + 2] = clamp(o.b, 0, 1) * 255; A[j + 3] = 255;
    M[j] = clamp(o.ao, 0, 1) * 255; M[j + 1] = clamp(o.ro, 0, 1) * 255; M[j + 2] = 0; M[j + 3] = 255;
  }
  return { map: dataTex(w, h, A, true), normalMap: normalMap(H, w, h, nStrength * w / 256), orm: dataTex(w, h, M, false) };
}

function buildTextures() {
  const N = TEXQ, n2 = Math.max(128, N >> 1);
  // the ground, timber and rock are photographs now (02b)
  TEX.ground = PH.dirt; TEX.wood = PH.wood; TEX.rock = PH.stone;
  // low-frequency variation for breaking tiling
  { const M = 256, d = new Uint8Array(M * M * 4);
    for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) { const i = (y * M + x) * 4, a = fbm(x / M * 4, y / M * 4, 4, 4, 4, 41), b = fbm(x / M * 9, y / M * 9, 9, 9, 3, 43);
      d[i] = (0.5 + 0.5 * a) * 255; d[i + 1] = (0.5 + 0.5 * b) * 255; d[i + 2] = 128; d[i + 3] = 255; }
    TEX.macro = dataTex(M, M, d, false); }
  // fabric weave (tinted by material color)
  TEX.fabric = buildSet(n2, n2, (u, v, o) => {
    const a = Math.sin(u * 48 * TAU), b = Math.sin(v * 48 * TAU), top = (Math.floor(u * 48) + Math.floor(v * 48)) & 1;
    const thread = top ? Math.abs(b) : Math.abs(a), f = fbm(u * 8, v * 8, 8, 8, 3, 81), fi = gnoise(u * 96, v * 96, 96, 96, 83);
    o.h = 0.35 * thread + 0.12 * fi + 0.25 * f; const t = 0.9 + 0.07 * f + 0.02 * fi + 0.015 * thread;
    o.r = o.g = o.b = t; o.ro = 0.88 + 0.08 * f;
  }, 0.7);
  // leather
  TEX.leather = buildSet(n2, n2, (u, v, o) => {
    const w = worley(u * 10, v * 10, 10, 10, 91), cr = smoothstep(0.08, 0.0, w.f2 - w.f1), f = fbm(u * 6, v * 6, 6, 6, 3, 93), p = gnoise(u * 80, v * 80, 80, 80, 95);
    o.h = -0.6 * cr + 0.2 * p + 0.2 * f; const t = 0.82 + 0.14 * f - 0.18 * cr; o.r = o.g = o.b = t; o.ro = 0.55 + 0.2 * f + 0.15 * cr;
  }, 1.2);
  // felt (hats) and generic noise
  TEX.felt = buildSet(128, 128, (u, v, o) => { const f = fbm(u * 8, v * 8, 8, 8, 4, 101); o.h = f; o.r = o.g = o.b = 0.88 + 0.12 * f; o.ro = 0.92; }, 0.6);
  // manila rope, laid flat: u goes round it with the strands (three of them, so they stand upright here), v runs one full turn of the lay.
  // The yarns inside each strand are twisted the other way, so they come out nearly straight along the rope: that is what makes rope look like rope
  TEX.rope = buildSet(256, 256, (u, v, o) => {
    const st = u * 3 % 1, prof = Math.sqrt(Math.max(0, 1 - Math.pow(st * 2 - 1, 2))), q = (u + v) * 27, id = (Math.floor(q) % 27 + 27) % 27, y = 1 - Math.pow(Math.abs((q - Math.floor(q)) * 2 - 1), 2.2), fi = gnoise((u + v) * 81, v * 9, 81, 9, 111), fine = gnoise((u + v) * 135, v * 24, 135, 24, 117), stain = fbm(u * 3, v * 3, 3, 3, 3, 119), h1 = ((id * 73 + 31) % 97) / 97;
    o.h = 0.55 * y * (0.4 + 0.6 * prof) + 0.2 * fi + 0.16 * fine; const t = (0.5 + 0.38 * y) * (0.34 + 0.66 * Math.pow(prof, 0.55)) * (0.86 + 0.28 * h1) + 0.1 * fi + 0.07 * fine + 0.05 * stain;
    o.r = 0.86 * t + 0.03; o.g = (0.71 - 0.03 * h1) * t + 0.018; o.b = (0.47 - 0.05 * h1) * t + 0.008; o.ro = 0.93; o.ao = 0.25 + 0.75 * Math.pow(prof, 0.6);
  }, 2.2);
  // skin micro-detail: pores (pits) + fine wrinkle noise, tiled over the face
  { const S = 256, H = new Float32Array(S * S);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const u = x / S, v = y / S, w = worley(u * 26, v * 26, 26, 26, 131), pit = smoothstep(0.24, 0.03, w.f1) * (0.45 + 0.55 * ((w.id >>> 4) & 255) / 255);
      H[y * S + x] = -pit + 0.35 * gnoise(u * 64, v * 64, 64, 64, 133) + 0.18 * gnoise(u * 7, v * 96, 7, 96, 135); }
    TEX.pores = normalMap(H, S, S, 1.6); }
  TEX.white = dataTex(1, 1, new Uint8Array([255, 255, 255, 255]), false);
  if (TIERS[R.tier].detail) buildDetail();
  TEX.grass = spriteGrass(); TEX.sage = spriteSage(); TEX.dust = spriteDot(); TEX.cloth = spriteBunting();
}
// close-up detail: small tiling maps sampled a second time over the main textures, much finer than they are, and faded out with
// distance. R: height (the surface is bumped from it in the shader), G: tone. grit: sand grains, grit and little stones in a 0.5 m tile
// (the ground, rock); fibre: the grain's fibres, splinters and fine checks in wood, 0.25 m across by 1 m along
function buildDetail() {
  const S = TIERS[R.tier].detail > 1 ? 512 : 256, A = new Uint8Array(S * S * 4), B = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const u = x / S, v = y / S, i = (y * S + x) * 4;
    const sand = gnoise(u * 160, v * 160, 160, 160, 201) * 0.5 + gnoise(u * 64, v * 64, 64, 64, 203) * 0.5, w = worley(u * 22, v * 22, 22, 22, 205), id = (w.id & 255) / 255;
    const stone = id > 0.62 ? smoothstep(0.42, 0.18, w.f1) * (0.5 + 0.5 * id) : 0, w2 = worley(u * 55, v * 55, 55, 55, 207), grain = (w2.id & 3) === 0 ? smoothstep(0.38, 0.1, w2.f1) : 0;
    const h = 0.5 + 0.18 * sand + 0.4 * stone + 0.16 * grain, tone = 0.5 + 0.14 * sand - 0.2 * stone * ((w.id >>> 9) & 1 ? 1 : -0.6) + 0.12 * grain * ((w2.id >>> 5) & 1 ? 1 : -1);
    A[i] = clamp(h, 0, 1) * 255; A[i + 1] = clamp(tone, 0, 1) * 255; A[i + 2] = 128; A[i + 3] = 255;
    const fib = gnoise(u * 90, v * 6, 90, 6, 211) * 0.55 + gnoise(u * 220, v * 14, 220, 14, 213) * 0.3 + gnoise(u * 30, v * 3, 30, 3, 215) * 0.15;
    const cu = u * 40, cf = cu - Math.floor(cu), chk = ((Math.floor(cu) * 2654435761 >>> 0) % 5 === 0 ? 1 : 0) * smoothstep(0.08, 0.0, Math.abs(cf - 0.5)) * smoothstep(0.2, 0.6, gnoise(Math.floor(cu) * 7, v * 4, 280, 4, 217) * 0.5 + 0.5);
    B[i] = clamp(0.5 + 0.35 * fib - 0.45 * chk, 0, 1) * 255; B[i + 1] = clamp(0.5 + 0.22 * fib - 0.35 * chk, 0, 1) * 255; B[i + 2] = 128; B[i + 3] = 255; }
  TEX.grit = dataTex(S, S, A, false); TEX.fibre = dataTex(S, S, B, false); TEX.grit.anisotropy = TEX.fibre.anisotropy = Math.min(16, R.maxAniso || 8);
}
// the same in GLSL: tone and bump from a detail map, faded out by distance (dn: fully on nearer than this, df: gone beyond); writes `dh`
// (height, metres) and scales the colour
const DETAIL_GLSL = (map, uv, amp, tone, dn, df) => `{ float dk = 1.0 - smoothstep(${dn.toFixed(1)}, ${df.toFixed(1)}, length(vViewPosition));
    if (dk > 0.0) { vec2 dq = ${uv}; vec4 dt = texture2D(${map}, dq), dt2 = texture2D(${map}, dq * 0.31 + vec2(0.37, 0.61));
      diffuseColor.rgb *= 1.0 + ((dt.g - 0.5) * ${tone.toFixed(3)} + (dt2.g - 0.5) * ${(tone * 0.6).toFixed(3)}) * dk;
      dh += ((dt.r - 0.5) * ${amp.toFixed(5)} + (dt2.r - 0.5) * ${(amp * 2.2).toFixed(5)}) * dk; } }`;
const BUMP_GLSL = h => `{ vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx);
    float fd = dot(sx, r1) * faceDirection; vec3 gr = sign(fd) * (dFdx(${h}) * r1 + dFdy(${h}) * r2); normal = normalize(abs(fd) * normal - gr); }`;
// grit on any surface by world position (three projections blended by the normal: no UVs needed). For rock and the like
function gritWorld(m, scale = 1.4, amp = 0.006, tone = 0.4) {
  if (!TEX.grit) return m; const before = m.onBeforeCompile;
  m.onBeforeCompile = function (sh, r) { if (before && before !== THREE.Material.prototype.onBeforeCompile) before.call(this, sh, r);
    sh.uniforms.gritMap = { value: TEX.grit };
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vGRP; varying vec3 vGRN;").replace("#include <worldpos_vertex>", `#include <worldpos_vertex>
      #ifdef USE_INSTANCING
        vGRP = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz; vGRN = mat3(modelMatrix) * mat3(instanceMatrix) * objectNormal;
      #else
        vGRP = (modelMatrix * vec4(transformed, 1.0)).xyz; vGRN = mat3(modelMatrix) * objectNormal;
      #endif`);
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vGRP; varying vec3 vGRN; uniform sampler2D gritMap; float gh = 0.0;")
      .replace("#include <map_fragment>", `#include <map_fragment>
        { vec3 bw = pow(abs(normalize(vGRN)), vec3(4.0)); bw /= bw.x + bw.y + bw.z; float dh = 0.0; vec3 q = vGRP * ${(1 / scale).toFixed(4)};
          float dk = 1.0 - smoothstep(6.0, 30.0, length(vViewPosition));
          if (dk > 0.0) { vec4 a = texture2D(gritMap, q.yz) * bw.x + texture2D(gritMap, q.xz) * bw.y + texture2D(gritMap, q.xy) * bw.z;
            diffuseColor.rgb *= 1.0 + (a.g - 0.5) * ${tone.toFixed(3)} * dk; gh = (a.r - 0.5) * ${amp.toFixed(5)} * dk; } }`)
      .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n" + BUMP_GLSL("gh")); };
  const key = m.customProgramCacheKey ? m.customProgramCacheKey() : ""; m.customProgramCacheKey = () => key + "|grit"; return m;
}
function canvasTex(c, srgb = true) { const t = new THREE.CanvasTexture(c); if (srgb) t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; return t; }
function spriteGrass() {
  const c = document.createElement("canvas"); c.width = c.height = 256; const g = c.getContext("2d"), r = rng(5);
  for (let i = 0; i < 70; i++) {
    const x0 = 128 + (r() - 0.5) * 70, a = (r() - 0.5) * 1.5, len = 90 + r() * 140, bend = (r() - 0.5) * 60;
    const l = 140 + r() * 70 | 0; g.strokeStyle = `rgb(${l},${l * 0.82 | 0},${l * 0.52 | 0})`; g.lineWidth = 1.5 + r() * 2.5;
    g.beginPath(); g.moveTo(x0, 256); g.quadraticCurveTo(x0 + Math.sin(a) * len * 0.5, 256 - len * 0.6, x0 + Math.sin(a) * len + bend, 256 - len); g.stroke();
  }
  return canvasTex(c);
}
function spriteSage() {
  const c = document.createElement("canvas"); c.width = c.height = 256; const g = c.getContext("2d"), r = rng(9);
  g.strokeStyle = "#4a3b2a"; g.lineWidth = 3;
  for (let i = 0; i < 14; i++) { g.beginPath(); g.moveTo(128 + (r() - 0.5) * 30, 256); g.lineTo(128 + (r() - 0.5) * 200, 120 + r() * 90); g.stroke(); }
  for (let i = 0; i < 900; i++) {
    const a = r() * Math.PI, rad = Math.sqrt(r()) * 115, x = 128 + Math.cos(a) * rad * 1.05, y = 200 - Math.sin(a) * rad * 0.95;
    const l = 105 + r() * 70 | 0; g.fillStyle = `rgba(${l * 0.85 | 0},${l | 0},${l * 0.78 | 0},0.9)`;
    g.beginPath(); g.ellipse(x, y, 3 + r() * 4, 2 + r() * 3, r() * 3, 0, TAU); g.fill();
  }
  return canvasTex(c);
}
function spriteDot() {
  const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d");
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.4, "rgba(255,255,255,.35)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return canvasTex(c, false);
}
function spriteBunting() { // faded red-white-blue bunting cloth
  const c = document.createElement("canvas"); c.width = 256; c.height = 64; const g = c.getContext("2d");
  ["#8e2f24", "#d9cdb4", "#2c3c5a"].forEach((col, i) => { g.fillStyle = col; g.fillRect(0, i * 21, 256, 22); });
  return canvasTex(c);
}
// shared PBR materials
const MAT = {};
function stdMat(set, color, rep, extra) {
  const m = new THREE.MeshStandardMaterial(Object.assign({ color, map: set.map, normalMap: set.normalMap, roughnessMap: set.orm, aoMap: null, roughness: 1, metalness: 0 }, extra || {}));
  if (rep) for (const k of ["map", "normalMap", "roughnessMap"]) if (m[k]) { m[k] = m[k].clone(); m[k].repeat.set(rep[0], rep[1]); m[k].needsUpdate = true; }
  return m;
}
// paint that has had thirty summers: it holds in the sheltered, smooth places and is gone from the raised grain, the board ends and wherever the
// weather gets at it, showing the grey timber under it. Works on any photo wood; `col` the paint (sRGB hex), `keep` how much of it is left
function painted(m, col, keep = 0.6) {
  const before = m.onBeforeCompile, c = new THREE.Color(col).convertSRGBToLinear();
  m.onBeforeCompile = function (sh, r) { if (before && before !== THREE.Material.prototype.onBeforeCompile) before.call(this, sh, r); sh.uniforms.paintCol = { value: c };
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform vec3 paintCol; float paintH = 0.0;").replace("#include <map_fragment>", `#include <map_fragment>
      { vec3 pn = normalize(vWWN); float hc = abs(pn.x) > abs(pn.z) ? vWWP.z : vWWP.x, pl = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
        vec2 pa = texture2D(woodMacro, vec2(hc * 0.21 + vWWP.y * 0.05, vWWP.y * 0.33)).rg, pb = texture2D(woodMacro, vec2(hc * 1.9, vWWP.y * 2.6)).rg;
        float wear = 0.55 * pa.x + 0.2 * pa.y + 0.42 * pb.y + 1.1 * (pl - 0.19) + 0.16 * smoothstep(1.3, 0.0, vWWP.y);
        float gone = smoothstep(${(keep).toFixed(3)}, ${(keep + 0.07).toFixed(3)}, wear), thin = smoothstep(${(keep - 0.3).toFixed(3)}, ${(keep + 0.02).toFixed(3)}, wear);
        vec3 pc = paintCol * (0.55 + 2.2 * pl) * (1.0 - 0.18 * thin); pc = mix(pc, vec3(dot(pc, vec3(0.33))), 0.22 * thin);
        diffuseColor.rgb = mix(pc, diffuseColor.rgb, gone); paintH = (1.0 - gone) * 0.0009; }`)
      .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n" + BUMP_GLSL("paintH")); };
  const key = m.customProgramCacheKey ? m.customProgramCacheKey() : ""; m.customProgramCacheKey = () => key + "|paint" + keep; return m;
}
// dust and splash-back grime near the ground, slow blotchy variation so no two boards match
const WOOD_PARS = `varying vec3 vWWP; varying vec3 vWWN; uniform sampler2D woodMacro; uniform sampler2D fibreMap; float wdh = 0.0;`;
const WOOD_WEATHER = `{ // two texture reads of a tiling noise map (cheap on phones) instead of procedural noise
    vec3 wn = normalize(vWWN); float lumW = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
    float up = clamp(wn.y, 0.0, 1.0), dn = clamp(-wn.y, 0.0, 1.0), vert = 1.0 - abs(wn.y);
    float hcW = abs(wn.x) > abs(wn.z) ? vWWP.z : vWWP.x;
    vec2 mac = texture2D(woodMacro, vec2(hcW * 0.23 + vWWP.y * 0.07, vWWP.y * 0.19 + (vWWP.x + vWWP.z) * 0.05)).rg;
    float blot = mac.x;
    diffuseColor.rgb *= 0.86 + 0.28 * blot;
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(lumW) * vec3(1.06, 1.04, 1.0) + 0.04, up * 0.45);
    diffuseColor.rgb *= 1.0 - 0.3 * dn;
    float streak = smoothstep(0.55, 0.85, texture2D(woodMacro, vec2(hcW * 1.7, vWWP.y * 0.045)).g);
    diffuseColor.rgb *= 1.0 - 0.2 * streak * vert;
    float grime = smoothstep(0.7, 0.0, vWWP.y) * (0.6 + 0.4 * blot);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.36, 0.27, 0.19) * (0.8 + 0.4 * lumW), grime * 0.5);
  }`;
function weatherWood(m, prev, size = [1, 2]) { // (size: the metres one tile of the photograph covers, so the fibres are the right size)
  const before = prev || m.onBeforeCompile; m.onBeforeCompile = sh => {
    if (before && before !== THREE.Material.prototype.onBeforeCompile) before(sh);
    sh.uniforms.woodMacro = { value: TEX.macro };
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWWP; varying vec3 vWWN;")
      .replace("#include <worldpos_vertex>", `#include <worldpos_vertex>
        #ifdef USE_INSTANCING
          vWWP = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz; vWWN = mat3(modelMatrix) * mat3(instanceMatrix) * objectNormal;
        #else
          vWWP = (modelMatrix * vec4(transformed, 1.0)).xyz; vWWN = mat3(modelMatrix) * objectNormal;
        #endif`);
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\n" + WOOD_PARS).replace("#include <map_fragment>", "#include <map_fragment>\n" + WOOD_WEATHER);
    if (TEX.fibre && sh.fragmentShader.includes("vUv")) { sh.uniforms.fibreMap = { value: TEX.fibre }; // (close up: the grain's fibres and splinters, 10)
      sh.fragmentShader = sh.fragmentShader.replace("#include <map_fragment>", "#include <map_fragment>\n{ float dh = 0.0; " + DETAIL_GLSL("fibreMap", size[2] ? `vUv.yx * vec2(${(4 * size[1]).toFixed(3)}, ${size[0].toFixed(3)})` : `vUv * vec2(${(4 * size[0]).toFixed(3)}, ${size[1].toFixed(3)})`, 0.0009, 0.22, 1.2, 5.0) + " wdh = dh; }")
        .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n" + BUMP_GLSL("wdh")); }
  };
  const key = m.customProgramCacheKey ? m.customProgramCacheKey() : ""; m.customProgramCacheKey = () => key + "|wood" + size; return m;
}
function buildMaterials() {
  const timber = (c, k = 0.9) => weatherWood(photoMat(PH.wood, c, { normalScale: new THREE.Vector2(k, k) }));
  MAT.wood = timber(0xffffff); MAT.woodDark = timber(0x9a8c7e); MAT.woodRed = timber(0xb07a66);
  MAT.iron = photoMat(PH.iron, 0xffffff, { metalness: 0.72, normalScale: new THREE.Vector2(0.8, 0.8) }); // (black iron, rusting at the edges)
  MAT.brass = new THREE.MeshStandardMaterial({ color: 0xb08a3e, roughness: 0.35, metalness: 1 });
  MAT.rope = stdMat(TEX.rope, 0xe6d3b4);
  MAT.rock = gritWorld(triMat(PH.stone, 0xffffff, 1.6, {}, { key: "rock", bump: 1.1 }), 1.2, 0.004, 0.25);
  MAT.glassLit = new THREE.MeshStandardMaterial({ color: 0x1a120a, emissive: 0xffa040, emissiveIntensity: 0.0, roughness: 0.2 });
  // lapped boards: bare and silvered, or with what is left of a coat of paint
  const clap = (c, col, keep) => { const m = weatherWood(photoMat(PH.clap, c, { normalScale: new THREE.Vector2(1.1, 1.1) }), null, [1.1, 1.1, 1]); const o = col ? painted(m, col, keep) : m; o.userData.lap = true; return o; };
  MAT.siding = clap(0xffffff); MAT.sidingDark = clap(0xb8a48e); MAT.sidingRed = clap(0xffffff, 0x7c3626, 0.74); MAT.sidingWhite = clap(0xffffff, 0xd8d0be, 0.7); MAT.sidingOchre = clap(0xffffff, 0xb58a4c, 0.72); MAT.sidingGreen = clap(0xffffff, 0x6f7f66, 0.72);
  MAT.trim = painted(timber(0xffffff), 0xcfc6b2, 0.72); MAT.trimDark = painted(timber(0xffffff), 0x4b3527, 0.74); MAT.trimGreen = painted(timber(0xffffff), 0x3f5647, 0.74);
  const planks = (c, k = 1.2) => weatherWood(photoMat(PH.plank, c, { normalScale: new THREE.Vector2(k, k) }), null, [1.2, 2.4]);
  MAT.plank = planks(0xffffff); MAT.door = planks(0xb39c86); MAT.shingle = weatherWood(photoMat(PH.shake, 0xffffff, { normalScale: new THREE.Vector2(1.3, 1.3) }), null, [1.2, 1.2]);
  MAT.brick = photoMat(PH.brick, 0xffffff, { normalScale: new THREE.Vector2(1.4, 1.4) });
  MAT.hay = photoMat(PH.straw, 0xffffff, { normalScale: new THREE.Vector2(1.5, 1.5) });
  MAT.canvas = new THREE.MeshPhysicalMaterial({ color: 0xd9ccb0, map: TEX.fabric.map, normalMap: TEX.fabric.normalMap, roughness: 0.92, side: THREE.DoubleSide,
    sheen: 0.6, sheenRoughness: 0.7, sheenColor: new THREE.Color(0.5, 0.45, 0.38) });
}
