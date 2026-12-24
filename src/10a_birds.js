// ---------- BIRDS (v58): built feather by feather, in code ----------
// A wing is what a bird's is: flight feathers rooted along the forearm and the hand, each a vane either side of its shaft, two rows of
// coverts lapped over their roots, a skin of small feathers on the arm. Every feather has two places, spread and folded, so a wing shuts
// the way one does: the primaries slide in under the secondaries (a morph: influence 0 folded, 1 off is spread).
function birdBuild() {
  const B = { pos: [], fold: [], col: [], uv: [], ix: [] };
  // a feather: n steps along, its vane cambered about the shaft. a, b: where it is spread and folded: { x, y, z, d: direction (0 along +x, minus is toward -z), up: tilt, l, w }
  B.feather = (a, b, col, { n = 5, round = 0.5, lead = 0.36, camber = 0.12, edge = 0.72 } = {}) => {
    const k0 = B.pos.length / 3, put = (o, u, v, out) => { const L = o.l * u, w = o.w * (u < 0.12 ? 0.42 + 4.8 * u : 1) * (u > 1 - round ? Math.sqrt(Math.max(0, 1 - Math.pow((u - 1 + round) / round, 2.2))) : 1), s = v * w * (v > 0 ? lead : 1 - lead), c = Math.cos(o.d), q = Math.sin(o.d), sag = (o.sag || 0) * u * u; // (v: +1 the leading edge, -1 the trailing)
        const lx = L, lz = s + (o.bow || 0) * u * u * o.l; out.push(o.x + c * lx - q * lz, o.y + (o.up || 0) * L - sag * o.l + camber * w * (0.3 - Math.abs(v)) * (o.f || 1), o.z + q * lx + c * lz); };
    for (let i = 0; i <= n; i++) { const u = i / n; for (const v of [1, 0, -1]) { put(a, u, v, B.pos); put(b, u, v, B.fold); const t = (v ? edge : 1.12) * (0.86 + 0.14 * u); B.col.push(col[0] * t, col[1] * t, col[2] * t); B.uv.push(v * 0.5 + 0.5, u); } }
    for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) { const p = k0 + i * 3 + j; B.ix.push(p, p + 1, p + 3, p + 1, p + 4, p + 3); } };
  // a skin of rings: S = [{ a: [x, y, z, ry, rz], b: the same folded }], closed at both ends
  B.skin = (S, col, n = 8) => { const k0 = B.pos.length / 3; S.forEach((s, i) => { for (let j = 0; j < n; j++) { const t = j / n * TAU; for (const [q, out] of [[s.a, B.pos], [s.b, B.fold]]) out.push(q[0], q[1] + Math.cos(t) * q[3], q[2] + Math.sin(t) * q[4]); const k = 0.9 + 0.2 * Math.cos(t); B.col.push(col[0] * k, col[1] * k, col[2] * k); B.uv.push(j / n * 2, i * 0.5); } });
    for (let i = 0; i < S.length - 1; i++) for (let j = 0; j < n; j++) { const a = k0 + i * n + j, b = k0 + i * n + (j + 1) % n; B.ix.push(a, b, a + n, b, b + n, a + n); } };
  B.geo = (morph = "folded") => { const g = new THREE.BufferGeometry(), at = (L, k = 3) => new THREE.Float32BufferAttribute(L, k); g.setAttribute("position", at(B.pos)); g.setAttribute("color", at(B.col)); g.setAttribute("uv", at(B.uv, 2)); g.setIndex(B.ix); g.computeVertexNormals();
    if (morph) { const f = g.clone(); f.setAttribute("position", at(B.fold)); f.computeVertexNormals(); f.attributes.position.name = morph; g.morphAttributes.position = [f.attributes.position]; g.morphAttributes.normal = [f.attributes.normal]; } g.computeBoundingSphere(); return g; };
  return B;
}
const mix2 = (a, b, t) => a + (b - a) * t;
// the left wing (its span along +x, its leading edge +z, its top +y). P: how long the arm and the hand are, how many feathers and how long
function wingGeo(P) {
  const B = birdBuild(), r = rng(P.seed || 5), s = P.s, F = P.fly, C = P.cov, j = q => (r() - 0.5) * q, wr = [0.185 * s, 0.05 * s], tp = [0.262 * s, 0.028 * s], lead = u => u < 0.5 ? [mix2(0, wr[0], u * 2), mix2(0.012 * s, wr[1], Ease.sine(u * 2))] : [mix2(wr[0], tp[0], u * 2 - 1), mix2(wr[1], tp[1], (u * 2 - 1) ** 1.6)];
  const sec = P.sec, pri = P.pri, fo = P.fold; // (fo: how far back the folded primaries reach)
  for (let i = 0; i < sec; i++) { const t = i / (sec - 1), L = lead(t * 0.48), len = (0.128 + 0.012 * t) * s * P.chord; B.feather({ x: L[0], y: 0.001 * s - i * 0.0002, z: L[1] - 0.018 * s, d: -Math.PI / 2 + 0.1 * t + j(0.05), l: len * (0.97 + r() * 0.06), w: 0.034 * s * P.w, sag: 0.1, bow: 0.05 },
    { x: (0.045 + 0.05 * t) * s, y: -(0.0045 + (sec - i) * 0.0006) * s, z: (-0.052 + 0.042 * t) * s, d: 0.02 + 0.1 * (1 - t) + j(0.03), l: (0.125 + 0.028 * t) * s, w: 0.026 * s, f: -1 }, F); }
  for (let i = 0; i < pri; i++) { const t = i / (pri - 1), L = lead(0.52 + 0.47 * t), a = mix2(-Math.PI / 2 + 0.14, P.splay, t ** 0.9), len = mix2(0.145, P.long, Math.sin(Math.min(1, t * 1.25) * Math.PI / 2)) * s * (t > 0.85 ? 1 - (t - 0.85) * 0.9 : 1); B.feather({ x: L[0], y: 0.0012 * s + i * 0.0003, z: L[1] - 0.014 * s * (1 - t), d: a + j(0.03), l: len, w: mix2(0.03, P.slot, t) * s * P.w, sag: -P.lift * t, bow: 0.06 * t },
    { x: (0.1 + 0.012 * t) * s, y: -(0.003 + (pri - i) * 0.0003) * s, z: (-0.026 + 0.02 * t) * s, d: 0.03 + 0.05 * (1 - t), l: mix2(0.13, fo, t) * s, w: 0.017 * s, f: -1 }, F, { round: 0.34 }); }
  for (const [row, n, back, len, wid, y] of [[0, Math.round((sec + pri) * 0.95), 0.012, 0.072, 0.026, 0.0045], [1, Math.round((sec + pri) * 0.85), 0.006, 0.05, 0.024, 0.0075], [2, Math.round((sec + pri) * 0.7), -0.004, 0.036, 0.022, 0.0105], [3, Math.round((sec + pri) * 0.6), -0.013, 0.028, 0.02, 0.0118]]) for (let i = 0; i < n; i++) { const t = i / (n - 1), L = lead(t * 0.94), a = mix2(-Math.PI / 2, P.splay * 0.75 - 0.35, Math.max(0, t * 1.7 - 0.7)), c = C.map(q => q * (0.88 + r() * 0.24));
    for (const u of P.under ? [1, -1] : [1]) B.feather({ x: L[0], y: y * s * u, z: L[1] - back * s, d: a + j(0.12), l: len * s * (0.92 + r() * 0.16), w: wid * s, sag: 0.12 * u, f: u }, { x: (0.012 + 0.075 * t - 0.013 * row) * s, y: -(0.0085 + (row < 2 ? 0.004 : 0.0036) * row - 0.0015 * u) * s, z: (-0.05 + 0.05 * Math.sin(t * 2.6)) * s, d: 0.06 + 0.25 * (1 - t) * (row ? 1 : 0.4) + j(0.1), l: len * 1.06 * s, w: wid * 0.95 * s, sag: -0.1, f: -1 }, c, { n: 4, round: 0.62 }); }
  B.skin(Array.from({ length: 11 }, (_, i) => { const t = i / 10, L = lead(t), q = Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.95)) ** 0.5, k = mix2(1, 0.32, t); return { a: [L[0], 0.0015 * s, L[1] - 0.012 * s * k, 0.0115 * s * q * k + 0.0008, 0.021 * s * q * k + 0.001], b: [(-0.012 + 0.098 * t) * s, -0.0075 * s * q - 0.002, (-0.02 + 0.012 * t) * s, 0.0078 * s * q + 0.0004, 0.029 * s * q * (1 - 0.35 * t) + 0.0006] }; }), C, 8);
  return B.geo();
}
// a body: rings down z, [z, y, half-width, half-height, colour scale]; the plumage on it is the material's (feathers lapped like shakes, its uv runs head to tail)
function birdSkin(S, col, n = 18, sub = 3) {
  const pos = [], uv = [], cl = [], ix = [], K = 5, L = []; for (let i = 0; i < S.length - 1; i++) for (let k = 0; k < sub; k++) { const t = k / sub, A = S[Math.max(0, i - 1)], b = S[i], c = S[i + 1], D = S[Math.min(S.length - 1, i + 2)], h = q => { const m0 = (c[q] - A[q]) / 2, m1 = (D[q] - b[q]) / 2, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * b[q] + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * c[q] + (t3 - t2) * m1; }; L.push([0, 1, 2, 3, 4].map(q => b[q] === undefined ? 1 : h(q))); } L.push([...S[S.length - 1], 1].slice(0, K));
  let len = 0; L.forEach((q, i) => { if (i) len += Math.hypot(q[0] - L[i - 1][0], q[1] - L[i - 1][1]); for (let j = 0; j <= n; j++) { const a = j / n * TAU, c = Math.sin(a), y = -Math.cos(a), k = (q[4] ?? 1) * (0.86 + 0.16 * y); pos.push(c * Math.max(1e-4, q[2]), q[1] + y * Math.max(1e-4, q[3]), q[0]); uv.push(j / n, len); cl.push(col[0] * k, col[1] * k, col[2] * k); } });
  for (let i = 0; i < L.length - 1; i++) for (let j = 0; j < n; j++) { const a = i * (n + 1) + j; ix.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2); }
  const up = L[L.length - 1][0] > L[0][0]; const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute("color", new THREE.Float32BufferAttribute(cl, 3)); if (up) for (let i = 0; i < ix.length; i += 3) [ix[i + 1], ix[i + 2]] = [ix[i + 2], ix[i + 1]]; g.setIndex(ix); return softNormals(g);
}
const birdTint = (g, c) => { const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set(c, i * 3); g.setAttribute("color", new THREE.BufferAttribute(a, 3)); return g; };
const birdWeld = L => { const m = mergeGeos(L.map(g => { const n = g.index ? g.toNonIndexed() : g, o = new THREE.BufferGeometry(); for (const k of ["position", "normal", "color", "uv"]) o.setAttribute(k, n.attributes[k]); return { geo: o, mat: 0 }; })); m.clearGroups(); return m; };
const lin3 = hex => { const c = toLin(hex); return [c.r, c.g, c.b]; };
// plumage: small feathers lapped over each other in rows, as a height, then its slopes. u goes round the bird, v runs along it
function plumeTex() {
  if (TEX.plume) return TEX.plume; const W = 256, H = 256, nx = 14, ny = 12, h = new Float32Array(W * H), r = rng(4), J = Array.from({ length: nx * ny * 2 }, () => r()); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let best = 0;
      for (let k = 2; k >= -1; k--) { const row = Math.floor(y / H * ny) + k, off = (row & 1) * 0.5, fx = x / W * nx + off; for (const c of [Math.floor(fx) - 1, Math.floor(fx), Math.floor(fx) + 1]) { const id = ((((row % ny) + ny) % ny) * nx + ((c % nx) + nx) % nx), j = J[id], cx = c + 0.5 + (j - 0.5) * 0.3, dx = (fx - cx) * 1.0, v = (y / H * ny - row) + 0.4 * (j - 0.5); if (v < 0 || v > 2.1) continue; const edge = 1.9 - 1.6 * dx * dx * 1.7; if (Math.abs(dx) < 0.85 && v < edge) { const hh = 0.25 + v * 0.36 - Math.abs(dx) * 0.28 + 0.035 * Math.sin((v * 7 - Math.abs(dx) * 9) * 3.2) + j * 0.05; if (hh > best) best = hh; } } } h[y * W + x] = best; }
  const c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d"), im = g.createImageData(W, H), at = (x, y) => h[((y + H) % H) * W + (x + W) % W]; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const dx = (at(x + 1, y) - at(x - 1, y)) * 2.2, dy = (at(x, y + 1) - at(x, y - 1)) * 2.2, l = 1 / Math.hypot(dx, dy, 1), i = (y * W + x) * 4; im.data[i] = 127.5 - dx * l * 127; im.data[i + 1] = 127.5 + dy * l * 127; im.data[i + 2] = 127.5 + l * 127; im.data[i + 3] = 255; }
  g.putImageData(im, 0, 0); const t = canvasTex(c, false); t.wrapS = t.wrapT = THREE.RepeatWrapping; return TEX.plume = t;
}
// feathers: dark ones have an oily sheen that turns with the light (gloss), and thin ones let the sun through
function plumeMat({ gloss = [0, 0, 0], rough = 0.5, plume = 0, thin = 0, side = THREE.FrontSide } = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, side, envMapIntensity: 0.9 }); if (plume) { m.normalMap = plumeTex(); m.normalScale.set(0.75, 0.75); m.normalMap.repeat.set(2, plume); }
  m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>\n${plume ? "" : "{ float sh = abs(vUv.x - 0.5) * 2.0, bb = sin((vUv.y * 46.0 - sh * 9.0) * 3.2) * 0.5 + 0.5; diffuseColor.rgb *= 0.86 + 0.2 * bb * fwidthOK + 0.35 * smoothstep(0.09, 0.02, sh); }".replace("fwidthOK", "clamp(1.0 - fwidth(vUv.y) * 60.0, 0.0, 1.0)")}`)
    .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>\n{ float nv = saturate(dot(geometry.normal, geometry.viewDir)); reflectedLight.indirectSpecular += vec3(${gloss.map(v => v.toFixed(3)).join(",")}) * pow(1.0 - nv, 2.0) * (0.4 + irradiance);
      #if NUM_DIR_LIGHTS > 0
        reflectedLight.directDiffuse += diffuseColor.rgb * directionalLights[0].color * ${thin.toFixed(2)} * pow(saturate(dot(geometry.viewDir, -directionalLights[0].direction)), 3.0);
      #endif\n}`); };
  if (!plume) m.defines = { ...m.defines, USE_UV: "" }; m.customProgramCacheKey = () => "gulchPlume" + [gloss, plume > 0, thin].join("|"); return m;
}

// ---- a crow: 45 cm from beak to tail ----
function crowGeos() {
  const blk = lin3(0x252428), dk = lin3(0x1d1c1f), leg = lin3(0x2c2a2a), horn = lin3(0x302e30), P = [];
  const body = birdSkin([[-0.168, 0.03, 0.004, 0.003], [-0.15, 0.031, 0.021, 0.013], [-0.11, 0.031, 0.036, 0.029], [-0.06, 0.03, 0.05, 0.047], [0.0, 0.031, 0.0575, 0.058], [0.05, 0.036, 0.054, 0.0565], [0.085, 0.049, 0.044, 0.048], [0.108, 0.066, 0.036, 0.038], [0.124, 0.081, 0.03, 0.03], [0.134, 0.09, 0.016, 0.016], [0.137, 0.092, 0.001, 0.001]], blk, 20);
  for (const e of [-1, 1]) { const th = birdSkin([[-0.04, 0, 0.001, 0.001], [-0.034, 0, 0.0085, 0.0085], [-0.012, 0, 0.0155, 0.017], [0.014, 0, 0.0165, 0.02], [0.036, 0, 0.004, 0.004]], blk, 10, 2); th.rotateX(-Math.PI / 2 - 0.16); th.translate(e * 0.026, 0.0, 0.004); P.push(th); }
  // legs: scaled shanks, a knuckled foot, three toes forward and one back, a claw to each
  const L = []; for (const e of [-1, 1]) { const sk = new THREE.CylinderGeometry(0.0033, 0.0029, 0.042, 7, 5), p = sk.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + 0.12 * Math.sin(p.getY(i) * 900); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } sk.translate(e * 0.024, -0.038, 0.008); L.push(sk);
    for (const [a, l] of [[-0.4, 0.03], [0, 0.036], [0.4, 0.03], [Math.PI, 0.021]]) { const t = new THREE.CylinderGeometry(0.0022, 0.003, l, 6, 6), q = t.attributes.position; for (let i = 0; i < q.count; i++) { const k = 1 + 0.16 * Math.abs(Math.sin(q.getY(i) / l * 9)); q.setX(i, q.getX(i) * k); q.setZ(i, q.getZ(i) * k); } t.rotateX(Math.PI / 2); t.translate(0, 0.0005, l / 2); const cl = new THREE.ConeGeometry(0.0021, 0.011, 6); cl.rotateX(Math.PI / 2 + 0.6); cl.translate(0, -0.0022, l + 0.0035); for (const g of [t, cl]) { g.rotateY(a); g.translate(e * 0.024, -0.0585, 0.007); L.push(g); } } }
  for (const g of L) P.push(birdTint(softNormals(g, 60), leg)); // the tail: ten feathers, lapped, a little fanned
  const T = birdBuild(); for (let i = 0; i < 10; i++) { const t = i / 9 * 2 - 1, o = { x: t * 0.011, y: 0.004 - Math.abs(t) * 0.005, z: 0, d: -Math.PI / 2 + t * 0.2, l: 0.152 - Math.abs(t) * 0.016, w: 0.0235, sag: 0.05 }; T.feather(o, o, dk, { round: 0.3 }); } const tail = T.geo(null); tail.rotateX(-0.12); tail.translate(0, 0.036, -0.132);
  const bodyG = birdWeld([body, ...P]), tailG = tail;
  // the head: flat-crowned, the bill deep and arched, bristles laid over its root, a throat
  const H = [birdSkin([[-0.036, -0.006, 0.001, 0.001], [-0.032, -0.005, 0.017, 0.018], [-0.014, 0.001, 0.0315, 0.0325], [0.008, 0.005, 0.0355, 0.0365], [0.03, 0.005, 0.0325, 0.033], [0.05, 0.001, 0.0235, 0.0245], [0.064, -0.003, 0.0145, 0.0165], [0.069, -0.004, 0.001, 0.001]], blk, 18)];
  const bill = (S, c) => birdTint(birdSkin(S.map(q => [...q, 1]), [1, 1, 1], 12, 3), c); H.push(bill([[0.05, 0.0015, 0.0118, 0.0135], [0.068, 0.0012, 0.0098, 0.0122], [0.086, -0.0008, 0.0072, 0.0096], [0.102, -0.0042, 0.0042, 0.0062], [0.113, -0.0082, 0.0014, 0.0022], [0.115, -0.0094, 0.0002, 0.0002]], horn), bill([[0.05, -0.009, 0.0098, 0.0062], [0.07, -0.0085, 0.0076, 0.0048], [0.09, -0.0092, 0.0046, 0.003], [0.106, -0.0105, 0.0008, 0.0006]], horn));
  const N = birdBuild(); for (const e of [-1, 1]) for (let i = 0; i < 7; i++) { const o = { x: 0, y: 0, z: 0, d: 0, l: 0.026 - i * 0.001, w: 0.006, f: 1 }, k0 = N.pos.length; N.feather(o, o, dk, { n: 3, round: 0.7 }); for (let k = k0; k < N.pos.length; k += 3) { const x = N.pos[k], y = N.pos[k + 1], z = N.pos[k + 2], a = -0.5 + i * 0.27; N.pos[k] = e * (0.0085 + 0.0045 * Math.cos(a) + y - x * 0.12); N.pos[k + 1] = 0.0015 + 0.0125 * Math.sin(a) + z; N.pos[k + 2] = 0.048 + x; } } H.push(N.geo(null));
  for (const e of [-1, 1]) { const ring = new THREE.SphereGeometry(0.0072, 12, 8); ring.scale(0.5, 1, 1.08); ring.translate(e * 0.0318, 0.0115, 0.0265); H.push(birdTint(ring, lin3(0x111113))); }
  const headG = birdWeld(H), eyeG = weldGeos([-1, 1].map(e => { const g = new THREE.SphereGeometry(0.0054, 14, 10); g.scale(0.62, 1, 1); g.translate(e * 0.0343, 0.0115, 0.0268); return g; }));
  const wingG = wingGeo({ s: 1.15, seed: 7, sec: 10, pri: 9, chord: 1, w: 1, long: 0.168, splay: -0.32, slot: 0.024, lift: 0.1, fold: 0.232, fly: dk, cov: blk });
  return { bodyG, tailG, headG, eyeG, wingG };
}
function crowMats() {
  const g = [0.02, 0.022, 0.036]; return { body: plumeMat({ gloss: g, rough: 0.56, plume: 4.4 }), wing: plumeMat({ gloss: g, rough: 0.52, thin: 0.25, side: THREE.DoubleSide }), eye: new THREE.MeshStandardMaterial({ color: 0x080503, roughness: 0.06, envMapIntensity: 1.4 }) };
}

// ---- the vultures that wheel over the town: brown-black, the flight feathers pale beneath, a small bare red head; they hang on the wind with their wings held up in a V, and rock ----
function buildVultures() {
  const dk = lin3(0x2c211a), mid = lin3(0x3a2c22), pale = lin3(0x6f665e), red = lin3(0x9a3f38), s = 2.1; // (0.9 m a wing)
  const body = birdSkin([[-0.3, 0.0, 0.004, 0.004], [-0.27, 0.0, 0.045, 0.026], [-0.17, 0.0, 0.082, 0.062], [-0.04, -0.004, 0.105, 0.092], [0.09, 0.0, 0.1, 0.09], [0.18, 0.012, 0.07, 0.066], [0.235, 0.022, 0.047, 0.045], [0.262, 0.026, 0.03, 0.028], [0.268, 0.027, 0.001, 0.001]], dk, 16);
  const head = birdTint(birdSkin([[0.24, 0.024, 0.02, 0.02], [0.28, 0.026, 0.0215, 0.0225], [0.31, 0.03, 0.027, 0.0285], [0.338, 0.029, 0.0215, 0.023], [0.356, 0.024, 0.0135, 0.0165], [0.36, 0.023, 0.001, 0.001]], [1, 1, 1], 12), red), bill = birdTint(birdSkin([[0.35, 0.022, 0.011, 0.0135], [0.37, 0.02, 0.0085, 0.0115], [0.386, 0.013, 0.005, 0.008], [0.392, 0.004, 0.001, 0.0015]], [1, 1, 1], 10), lin3(0xcfc3a8));
  const T = birdBuild(); for (let i = 0; i < 12; i++) { const t = i / 11 * 2 - 1, o = { x: t * 0.034, y: 0.004 - Math.abs(t) * 0.01, z: 0, d: -Math.PI / 2 + t * 0.36, l: 0.3 - Math.abs(t) * 0.05, w: 0.056, sag: 0.03 }; T.feather(o, o, mid, { round: 0.3 }); } const tail = T.geo(null); tail.translate(0, 0.002, -0.25); tail.scale(0.8, 0.8, 0.8);
  const bodyG = birdWeld([body, head, bill]), wingG = wingGeo({ s, seed: 11, sec: 15, pri: 8, chord: 1.15, w: 1.35, long: 0.17, splay: -0.12, slot: 0.026, lift: 0.34, fold: 0.22, fly: pale, cov: dk, under: true });
  bodyG.scale(0.8, 0.8, 0.8);
  // (the morph, for these, is the wing bent up on the air toward its tip, not folded)
  { const p = wingG.attributes.position, a = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const x = p.getX(i), u = Math.max(0, x / (0.43 * s)); a[i * 3] = x * (1 - 0.05 * u * u); a[i * 3 + 1] = p.getY(i) + 0.27 * u * u * s * 0.43; a[i * 3 + 2] = p.getZ(i); } const f = new THREE.BufferGeometry(); f.setAttribute("position", new THREE.BufferAttribute(a, 3)); f.setIndex(wingG.index); f.computeVertexNormals(); wingG.morphAttributes.position = [f.attributes.position]; wingG.morphAttributes.normal = [f.attributes.normal]; }
  const M = { body: plumeMat({ rough: 0.8, plume: 3 }), wing: plumeMat({ rough: 0.72, thin: 0.3, side: THREE.DoubleSide }) };
  for (let i = 0; i < 3; i++) { const grp = new THREE.Group(), b = new THREE.Mesh(bodyG, M.body), t = new THREE.Mesh(tail, M.wing), wings = [1, -1].map(e => { const side = new THREE.Group(), p = new THREE.Group(), m = new THREE.Mesh(wingG, M.wing); side.scale.x = e; p.position.set(0.055, 0.04, 0.1); p.add(m); side.add(p); grp.add(side); m.morphTargetInfluences = [0.5]; return { p, m }; });
    grp.add(b, t); grp.traverse(o => { if (o.isMesh) { o.frustumCulled = false; o.castShadow = true; o.userData.dyn = true; } }); R.scene.add(grp); LIFE.birds.push({ grp, tail: t, wings, r: 16 + i * 8, h: 26 + i * 6, a: i * 2.4, w: (0.11 - i * 0.022) * (i === 1 ? -1 : 1), caw: 20 + i * 25, ph: i * 5, flap: 0, bend: 0.4, next: 5 + i * 6 }); }
}
function updateVultures(dt) {
  for (const b of LIFE.birds) { b.a += b.w * dt; b.ph += dt; const x = LAY.plat.x + Math.cos(b.a) * b.r, z = LAY.plat.z + Math.sin(b.a) * b.r, y = b.h + Math.sin(b.a * 2) * 1.5, turn = Math.sign(b.w);
    if ((b.next -= dt) < 0) { b.flapN = 2 + (Math.random() * 4 | 0); b.next = 9 + Math.random() * 14; } let lift = 0, beat = 0; // (a few slow, deep beats, then a long glide)
    if (b.flapN > 0) { b.flap += dt * 2.05; if (b.flap >= 1) { b.flap -= 1; b.flapN--; } const f = b.flap; lift = Math.sin(f * TAU) * 0.5; beat = -Math.cos(f * TAU) * 0.5; if (b.flapN <= 0) b.flap = 0; } b.env = (b.env || 0) + ((b.flapN > 0 ? 1 : 0) - (b.env || 0)) * Math.min(1, dt * 5);
    const rock = 0.1 * Math.sin(b.ph * 1.35) + 0.07 * Math.sin(b.ph * 2.3 + 1) * Math.sin(b.ph * 0.31); // (the teeter on uneven air)
    b.grp.position.set(x, y, z); b.grp.rotation.set(0.05 * Math.sin(b.ph * 0.8), -b.a + (turn > 0 ? 0 : Math.PI), 0, "YXZ"); b.grp.rotation.z = turn * 0.3 + rock; b.tail.rotation.z = -rock * 1.6 + 0.1 * Math.sin(b.ph * 0.9);
    b.wings.forEach((w, j) => { w.p.rotation.z = 0.2 + lift * b.env + rock * (j ? 0.25 : -0.25); w.p.rotation.y = 0.05 * Math.sin(b.ph * 1.7 + j); w.m.morphTargetInfluences[0] = 0.45 + 0.1 * Math.sin(b.ph * 1.9 + j * 2) + beat * b.env * 0.9; });
    b.caw -= dt; if (b.caw < 0) { b.caw = 40 + Math.random() * 40; Sound.crowCall(b.grp.position.clone(), { v: b.v || (b.v = Sound.crowVoice()), ref: 14, far: 0.12, gain: 0.6 }); } }
}
