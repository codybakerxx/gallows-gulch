// ---------- METALWORK AND GUNSTOCKS (v58) ----------
// What the weapons, the bell, the sword and the brass about the town are made of, and the few ways their shapes are cut:
//  - wornMetal: a metal with its history on it. It's darker where hands and weather have dulled it, bright along the edges where the
//    finish has rubbed off, dirty down in the corners. The edges and corners are found from the shape itself as it's drawn (how fast the
//    surface turns from one pixel to the next), so no picture has to be painted for each gun.
//  - walnut: oiled wood, its grain running the length of the stock.
//  - loft / strap / sil / turned: a shape run through cross-sections, a flat bar bent along a line, a plate cut from an outline with its
//    edges broken, and a thing turned on a lathe along its length.
const GUN_NOISE = `
float gnH(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float gnN(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(gnH(i), gnH(i + vec3(1.0, 0.0, 0.0)), f.x), mix(gnH(i + vec3(0.0, 1.0, 0.0)), gnH(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
             mix(mix(gnH(i + vec3(0.0, 0.0, 1.0)), gnH(i + vec3(1.0, 0.0, 1.0)), f.x), mix(gnH(i + vec3(0.0, 1.0, 1.0)), gnH(i + vec3(1.0, 1.0, 1.0)), f.x), f.y), f.z); }
float gnFade(vec3 q) { vec3 w = fwidth(q); return 1.0 - smoothstep(0.35, 1.1, max(w.x, max(w.y, w.z))); }
`;
// base, dirt, worn: colours in light's own numbers (linear). rough: how rough where it's clean. amt: how much of it is dulled. wear: how
// bright the edges have gone. s: the size of the thing against a gun (a bell 6: everything on it that much larger). mott: case-hardening's
// blue, straw and brown clouds
const METALS = {
  blued: { base: [0.034, 0.042, 0.06], dirt: [0.05, 0.036, 0.026], worn: [0.4, 0.38, 0.35], rough: 0.3, amt: 0.55, wear: 0.9 },
  steel: { base: [0.5, 0.49, 0.47], dirt: [0.17, 0.145, 0.12], worn: [0.68, 0.66, 0.62], rough: 0.27, amt: 0.6, wear: 0.7 },
  nickel: { base: [0.64, 0.6, 0.53], dirt: [0.3, 0.26, 0.2], worn: [0.74, 0.7, 0.62], rough: 0.17, amt: 0.35, wear: 0.5 },
  brass: { base: [0.66, 0.42, 0.15], dirt: [0.19, 0.105, 0.036], worn: [0.84, 0.6, 0.27], rough: 0.27, amt: 0.75, wear: 0.8 },
  bell: { base: [0.6, 0.36, 0.115], dirt: [0.15, 0.085, 0.034], worn: [0.86, 0.6, 0.26], rough: 0.24, amt: 0.8, wear: 0.9 },
  cased: { base: [0.27, 0.25, 0.23], dirt: [0.13, 0.095, 0.065], worn: [0.52, 0.49, 0.45], rough: 0.32, amt: 0.4, wear: 0.8, mott: 1 },
  tin: { base: [0.52, 0.51, 0.48], dirt: [0.2, 0.085, 0.032], worn: [0.62, 0.6, 0.56], rough: 0.36, amt: 0.62, wear: 0.4, matte: 0.75 },
  iron: { base: [0.12, 0.112, 0.105], dirt: [0.1, 0.045, 0.02], worn: [0.34, 0.32, 0.3], rough: 0.5, amt: 0.6, wear: 0.7, matte: 0.5 },
};
function wornMetal(kind, { s = 1, side = THREE.FrontSide, hook = null, key = "", ...over } = {}) {
  const k = { ...METALS[kind], ...over }, v3 = a => `vec3(${a.map(q => q.toFixed(4)).join(", ")})`, f = q => Number(q).toFixed(4);
  const m = new THREE.MeshStandardMaterial({ color: new THREE.Color(...k.base), metalness: 1, roughness: k.rough, side });
  m.onBeforeCompile = (sh, r) => {
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vGnP;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvGnP = position;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vGnP;" + GUN_NOISE)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
  float gnRust = 0.0;
  { vec3 gP = vGnP / ${f(s)}, gN = normalize(vNormal), pX = dFdx(vViewPosition), pY = dFdy(vViewPosition);
    float n1 = gnN(gP * 38.0 + 7.0), n2 = gnN(gP * 170.0 + 3.0), q3 = gnFade(gP * 900.0), n3 = q3 > 0.0 ? mix(0.5, gnN(gP * 900.0), q3) : 0.5;
    float turn = -(dot(dFdx(gN), pX) + dot(dFdy(gN), pY)) / max(1e-9, dot(pX, pX) + dot(pY, pY)) * ${f(s)}; // (one over the bend's radius: above nought an edge, below it a corner)
    float edge = smoothstep(90.0, 420.0, turn * (0.55 + 0.9 * n2)) * ${f(k.wear)}, nook = smoothstep(-40.0, -260.0, turn);
    float dull = clamp(smoothstep(0.42, 0.8, n1 * 0.62 + n2 * 0.28 + n3 * 0.1) * ${f(k.amt)} + nook * 0.8, 0.0, 1.0);
    vec3 sc = vec3(gP.x * 1500.0, gP.y * 1500.0, gP.z * 70.0); float qs = gnFade(sc), rub = qs > 0.0 ? smoothstep(0.76, 0.93, gnN(sc + 11.0)) * qs : 0.0; // (fine scratches along it)
    ${k.mott ? `{ float a = gnN(gP * 60.0 + 4.0 * gnN(gP * 24.0)), b = gnN(gP * 85.0 + 19.0); vec3 cs = mix(vec3(0.075, 0.105, 0.19), vec3(0.3, 0.2, 0.09), smoothstep(0.35, 0.62, a)); cs = mix(cs, vec3(0.17, 0.095, 0.07), smoothstep(0.55, 0.8, b)); diffuseColor.rgb = mix(diffuseColor.rgb, cs, 0.72); }` : ""}
    diffuseColor.rgb = mix(diffuseColor.rgb, ${v3(k.dirt)}, dull * (0.55 + 0.45 * n3));
    diffuseColor.rgb = mix(diffuseColor.rgb, ${v3(k.worn)}, clamp(edge + rub * 0.35, 0.0, 1.0));
    roughnessFactor = clamp(roughnessFactor + (n2 - 0.5) * 0.16 + (n3 - 0.5) * 0.08 + dull * 0.24 - edge * 0.06 + rub * 0.1, 0.06, 1.0); gnRust = dull * ${f(k.matte || 0)}; }`)
      .replace("#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\n  metalnessFactor *= 1.0 - gnRust;");
    if (hook) hook(sh, r); };
  const ck = ["worn", kind, s, JSON.stringify(over), key].join(","); m.customProgramCacheKey = () => ck; return m;
}
// oiled walnut (or rosewood, or a tool handle's ash): long wavering figure, dark pores, the finish gone thin and pale along the edges
function walnut({ base = [0.105, 0.046, 0.02], dark = [0.03, 0.012, 0.006], pale = [0.24, 0.125, 0.058], rough = 0.42, along = "z", key = "" } = {}) {
  const v3 = a => `vec3(${a.map(q => q.toFixed(4)).join(", ")})`, sw = along === "y" ? "xzy" : along === "x" ? "zyx" : "xyz", m = new THREE.MeshStandardMaterial({ color: new THREE.Color(...base), roughness: rough, metalness: 0 });
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vGnP;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvGnP = position;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vGnP;" + GUN_NOISE)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
  { vec3 gP = vGnP.${sw}, gN = normalize(vNormal), pX = dFdx(vViewPosition), pY = dFdy(vViewPosition);
    float wob = gnN(vec3(gP.xy * 14.0, gP.z * 7.0)) * 2.2 + gnN(vec3(gP.xy * 40.0, gP.z * 16.0)) * 0.6, ring = 0.5 + 0.5 * sin((gP.y * 1.0 + gP.x * 0.45) * 620.0 + wob * 7.0);
    vec3 pq = vec3(gP.xy * 1700.0, gP.z * 95.0); float qf = gnFade(pq), pore = qf > 0.0 ? smoothstep(0.68, 0.9, gnN(pq)) * qf : 0.0, st = gnN(vec3(gP.xy * 260.0, gP.z * 9.0));
    float turn = -(dot(dFdx(gN), pX) + dot(dFdy(gN), pY)) / max(1e-9, dot(pX, pX) + dot(pY, pY)), edge = smoothstep(60.0, 300.0, turn * (0.5 + st)), hand = gnN(gP * 30.0 + 5.0);
    diffuseColor.rgb = mix(diffuseColor.rgb, ${v3(dark)}, clamp(smoothstep(0.35, 1.0, ring) * 0.5 + (st - 0.5) * 0.7, 0.0, 0.85));
    diffuseColor.rgb = mix(diffuseColor.rgb, ${v3(pale)}, clamp((0.5 - st) * 0.6 + edge * 0.55, 0.0, 0.8));
    diffuseColor.rgb *= 1.0 - pore * 0.6; roughnessFactor = clamp(roughnessFactor + (hand - 0.5) * 0.24 + pore * 0.25 + edge * 0.12, 0.15, 1.0); }`); };
  const ck = "walnut," + [base, dark, pale, along, key].join(); m.customProgramCacheKey = () => ck; return m;
}

// ---- shapes ----
// run a shape through cross-sections. Each: y, z where its middle is, a its lean (0: square across z), w wide (x), h high, p how square
// (2 an ellipse, 4 nearly a box, 1 a diamond), or c the outline itself ([x, v] from -1 to 1). sub: how many steps between each two
function loft(secs, { n = 20, sub = 1, crease = 45, caps = true, x = 0 } = {}) {
  let S = secs.map(s => ({ x: 0, a: 0, p: 2, ...s }));
  if (sub > 1) { const o = [], cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
    for (let i = 0; i < S.length - 1; i++) { const A = S[Math.max(0, i - 1)], B = S[i], C = S[i + 1], D = S[Math.min(S.length - 1, i + 2)]; for (let k = 0; k < sub; k++) { const q = { c: B.c }; for (const f of ["x", "y", "z", "a", "w", "h", "p"]) q[f] = cr(A[f], B[f], C[f], D[f], k / sub); q.w = Math.max(q.w, 1e-4); q.h = Math.max(q.h, 1e-4); o.push(q); } }
    o.push(S[S.length - 1]); S = o; }
  if (S[0].c) n = S[0].c.length; const pos = [], uv = [], ix = [], sg = (c, e) => Math.sign(c) * Math.pow(Math.abs(c), e); let len = 0;
  S.forEach((s, i) => { if (i) len += Math.hypot(s.y - S[i - 1].y, s.z - S[i - 1].z); const ca = Math.cos(s.a), sa = Math.sin(s.a);
    for (let j = 0; j <= n; j++) { const t = (j % n) / n * TAU, q = s.c ? s.c[j % n] : [sg(Math.cos(t), 2 / s.p), sg(Math.sin(t), 2 / s.p)], v = q[1] * s.h / 2; pos.push(x + s.x + q[0] * s.w / 2, s.y + v * ca, s.z + v * sa); uv.push(j / n * (s.w + s.h) * 1.6, len); } });
  let T = 0; for (let i = 0; i < S.length - 1 && !T; i++) T = -(S[i + 1].y - S[i].y) * Math.sin(S[i].a) + (S[i + 1].z - S[i].z) * Math.cos(S[i].a); const f = T < 0, tri = (a, b, c) => f ? ix.push(a, c, b) : ix.push(a, b, c), w = n + 1;
  for (let i = 0; i < S.length - 1; i++) for (let j = 0; j < n; j++) { const a = i * w + j; tri(a, a + 1, a + w); tri(a + 1, a + w + 1, a + w); }
  if (caps) for (const e of [0, S.length - 1]) { const s = S[e], k = pos.length / 3; pos.push(x + s.x, s.y, s.z); uv.push(0, 0); for (let j = 0; j < n; j++) { const a = e * w + j; if (e) tri(k, a, a + 1); else tri(k, a + 1, a); } }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); return softNormals(g, crease);
}
// a line through points ([z, y]; a third number, 1, makes that one a sharp corner), k steps to each
function bentLine(pts, k = 6, closed = false) {
  const n = pts.length, o = [], at = i => closed ? pts[(i + n) % n] : pts[clamp(i, 0, n - 1)], last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) { const A = at(i - 1), B = at(i), C = at(i + 1), D = at(i + 2), m0 = B[2] ? [0, 1].map(q => C[q] - B[q]) : [0, 1].map(q => (C[q] - A[q]) / 2), m1 = C[2] ? [0, 1].map(q => C[q] - B[q]) : [0, 1].map(q => (D[q] - B[q]) / 2);
    const steps = B[2] && C[2] ? 1 : k; for (let j = 0; j < steps; j++) { const t = j / steps, t2 = t * t, t3 = t2 * t; o.push([0, 1].map(q => (2 * t3 - 3 * t2 + 1) * B[q] + (t3 - 2 * t2 + t) * m0[q] + (3 * t2 - 2 * t3) * C[q] + (t3 - t2) * m1[q])); } }
  if (!closed) o.push(at(n - 1).slice(0, 2)); return o;
}
// a flat bar w wide (x) and t thick, bent along a line of [z, y]
function strap(pts, w, t, { k = 6, p = 3.4, n = 12, x = 0, taper = null } = {}) {
  const L = bentLine(pts, k); return loft(L.map((q, i) => { const a = L[Math.max(0, i - 1)], b = L[Math.min(L.length - 1, i + 1)], d = Math.atan2(-(b[1] - a[1]), b[0] - a[0]), s = taper ? taper(i / (L.length - 1)) : 1; return { z: q[0], y: q[1], a: d, w: w * s, h: t, p }; }), { n, x, crease: 50 });
}
// a plate th thick cut to an outline of [z, y], its edges broken by b
function sil(pts, th, b = 0.0015, { x = 0, k = 5, seg = 2, crease = 38, smooth = true } = {}) {
  let L = smooth ? bentLine(pts, k, true) : pts; if (THREE.ShapeUtils.area(L.map(q => ({ x: q[0], y: q[1] }))) < 0) L = L.slice().reverse();
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(L.map(q => new THREE.Vector2(q[0], q[1]))), { depth: Math.max(1e-4, th - 2 * b), bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: seg, curveSegments: 1 });
  g.translate(0, 0, -(th - 2 * b) / 2); g.rotateY(-Math.PI / 2); g.translate(x, 0, 0); return softNormals(g, crease);
}
// turned on a lathe, its length along z: [radius, z] from one end to the other
function turned(prof, n = 20, { x = 0, y = 0, crease = 32 } = {}) { const g = new THREE.LatheGeometry(prof.map(([r, z]) => new THREE.Vector2(r, z)), n); g.rotateX(Math.PI / 2); g.translate(x, y, 0); return softNormals(g, crease); }
// a gun barrel from z0 to z1: its crown rounded over into the bore. oct: eight flats
function gunBarrel(r0, r1, bore, z0, z1, { x = 0, y = 0.035, n = 22, oct = 0 } = {}) {
  const c = 0.0011, out = [[r0 * 0.6, z0], [r0 - c * 0.5, z0], [r0, z0 + c * 0.6], [r1, z1 - c * 1.3], [r1 - c * 0.35, z1 - c * 0.35], [r1 - c * 1.2, z1], [bore + c * 0.5, z1 - 0.0002], [bore, z1 - c], [bore, z1 - 0.03]];
  if (!oct) return turned(out, n, { x, y }); const O = []; for (let i = 0; i < 8; i++) for (const e of [-0.43, 0.43]) { const a = (i + 0.5 + e) / 8 * TAU + Math.PI / 8 - TAU / 16, k = 1 / Math.cos(e / 8 * TAU); O.push([Math.cos(a) * k, Math.sin(a) * k]); } // (each flat, its two corners broken)
  return weldGeos([loft([[r0, z0], [r1, z1 - 0.0008], [r1 - 0.0009, z1]].map(([r, z]) => ({ y, z, w: 2 * r, h: 2 * r, c: O })), { crease: 24, x, caps: false }), turned([[r1 - 0.0009, z1], [bore, z1], [bore, z1 - 0.03]], n, { x, y })]);
}
// screw heads let into both sides (or one: side 1 or -1) at x: [z, y]
function screws(list, x, r = 0.0026, side = 0) { const o = []; for (const [z, y] of list) for (const e of side ? [side] : [-1, 1]) { const g = new THREE.SphereGeometry(r, 10, 4, 0, TAU, 0, Math.PI / 2); g.scale(1, 0.42, 1); g.rotateZ(-e * Math.PI / 2); g.translate(e * x, y, z); o.push(g); const s = new THREE.BoxGeometry(r * 0.35, r * 1.5, r * 0.28); s.rotateX(z * 900); s.translate(e * (x + r * 0.33), y, z); s.scale(1, 1, 1); o.push(s); } return weldGeos(o); }
// parts sorted by what they're made of, then one mesh for each
function gunKit() { const K = {}; return { add(mat, ...gs) { (K[mat] = K[mat] || []).push(...gs); }, into(g, M) { for (const k in K) { const m = new THREE.Mesh(weldGeos(K[k]), M[k]); m.name = k; m.castShadow = true; m.receiveShadow = true; g.add(m); } return g; } }; }
