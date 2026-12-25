// ---------- PARTS: the pieces the town is made of (v58) ----------
// Doors, sash windows, shutters, staved barrels, bales, wheels, lanterns, painted signs, porch posts, plants from photographs of real cut
// stems, ribbed cacti and split rocks. Everything here is built to its real size from separate pieces of wood, iron, glass or straw, then
// merged into the town's meshes by material, so a finer town costs triangles but no more draw calls.
const RICH = () => !!TIERS[R.tier].cham; // (all but the low tier)

// smooth normals over a mesh whose triangles don't share corners, keeping any edge sharper than `crease` degrees
function softNormals(g0, crease = 180) {
  const g = g0.index ? g0.toNonIndexed() : g0, p = g.attributes.position, n = p.count, F = new Float32Array(n), N = new Float32Array(n * 3), at = new Map(), cos = Math.cos(crease * Math.PI / 180), U = new Float32Array(n);
  for (let i = 0; i < n; i += 3) { const ax = p.getX(i), ay = p.getY(i), az = p.getZ(i), ux = p.getX(i + 1) - ax, uy = p.getY(i + 1) - ay, uz = p.getZ(i + 1) - az, vx = p.getX(i + 2) - ax, vy = p.getY(i + 2) - ay, vz = p.getZ(i + 2) - az;
    F[i] = uy * vz - uz * vy; F[i + 1] = uz * vx - ux * vz; F[i + 2] = ux * vy - uy * vx; const l = Math.hypot(F[i], F[i + 1], F[i + 2]) || 1e-9; U[i] = F[i] / l; U[i + 1] = F[i + 1] / l; U[i + 2] = F[i + 2] / l; }
  for (let i = 0; i < n; i++) { const k = Math.round(p.getX(i) * 5e3) + "," + Math.round(p.getY(i) * 5e3) + "," + Math.round(p.getZ(i) * 5e3), t = i - i % 3; const a = at.get(k); if (a) a.push(t, i); else at.set(k, [t, i]); }
  for (const a of at.values()) for (let q = 0; q < a.length; q += 2) { const t = a[q], i = a[q + 1]; let x = 0, y = 0, z = 0;
    for (let s = 0; s < a.length; s += 2) { const u = a[s]; if (crease < 180 && U[t] * U[u] + U[t + 1] * U[u + 1] + U[t + 2] * U[u + 2] < cos) continue; x += F[u]; y += F[u + 1]; z += F[u + 2]; }
    const l = Math.hypot(x, y, z) || 1; N[i * 3] = x / l; N[i * 3 + 1] = y / l; N[i * 3 + 2] = z / l; }
  g.setAttribute("normal", new THREE.BufferAttribute(N, 3)); return g;
}
const shadowed = m => { m.castShadow = true; m.receiveShadow = true; return m; };
// geometries made one (position, normal, uv kept), already in place
function weldGeos(list) { const gs = list.map(g => { const n = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(n.attributes)) if (!["position", "normal", "uv"].includes(k)) n.deleteAttribute(k); return { geo: n, mat: 0 }; }); const m = mergeGeos(gs); m.clearGroups(); return m; }
function latheM(prof, seg, mat, s = 1) { const g = new THREE.LatheGeometry(prof.map(([a, b]) => new THREE.Vector2(a * s, b * s)), seg); const uv = g.attributes.uv, R0 = Math.max(...prof.map(p => p[0])) * s, H = Math.abs(prof[prof.length - 1][1] - prof[0][1]) * s; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * TAU * R0, uv.getY(i) * Math.max(H, R0)); return shadowed(new THREE.Mesh(g, mat)); }

// ---- a barrel: sixteen staves with their joints, a head let in below the chime, four flat hoops. 0.86 m tall, 0.29 m at the ends ----
function barrelGeos() {
  if (DRESS.barrelGeo) return; const rich = RICH(), nS = 16, rows = rich ? 8 : 4, r = rng(61), pos = [], nor = [], uv = [], rad = y => 0.29 * (1 + 0.13 * (1 - Math.pow(y / 0.43, 2)));
  const V = (a, y, d, u, v, na, ny) => { const k = rad(y) + d; pos.push(Math.cos(a) * k, y, Math.sin(a) * k); nor.push(Math.cos(na) * Math.sqrt(1 - ny * ny), ny, Math.sin(na) * Math.sqrt(1 - ny * ny)); uv.push(u, v); };
  for (let s = 0; s < nS; s++) { const a0 = s / nS * TAU, a1 = (s + 1) / nS * TAU, e = (a1 - a0) * 0.045, u0 = (r() * 4 | 0) * 0.25 + 0.05 + r() * 0.05, v0 = r() * 7, dp = (r() - 0.5) * 0.003, y1 = 0.43 - r() * 0.004;
    const cols = [[a0, -0.006, 0, -0.9], [a0 + e, dp, 0.004, -0.12], [(a0 + a1) / 2, dp + 0.0012, 0.07, 0], [a1 - e, dp, 0.136, 0.12], [a1, -0.006, 0.14, 0.9]];
    for (let j = 0; j < rows; j++) { const ya = lerp(-0.43, y1, j / rows), yb = lerp(-0.43, y1, (j + 1) / rows), ny = y => 0.29 * 0.26 * y / 0.185;
      for (let c = 0; c < cols.length - 1; c++) { const A = cols[c], B = cols[c + 1], am = (a0 + a1) / 2, na = q => am + (q[0] - am) * 0.9 + q[3] * 0.35;
        V(A[0], ya, A[1], u0 + A[2], v0 + ya, na(A), ny(ya)); V(A[0], yb, A[1], u0 + A[2], v0 + yb, na(A), ny(yb)); V(B[0], yb, B[1], u0 + B[2], v0 + yb, na(B), ny(yb));
        V(A[0], ya, A[1], u0 + A[2], v0 + ya, na(A), ny(ya)); V(B[0], yb, B[1], u0 + B[2], v0 + yb, na(B), ny(yb)); V(B[0], ya, B[1], u0 + B[2], v0 + ya, na(B), ny(ya)); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  const ends = []; for (const e of [-1, 1]) { const rim = new THREE.RingGeometry(0.272, 0.291, 32, 1), wall = new THREE.CylinderGeometry(0.274, 0.274, 0.045, 32, 1, true); rim.rotateX(-e * Math.PI / 2); rim.translate(0, e * 0.4285, 0);
    { const n = wall.attributes.normal, ix = wall.index.array; for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), 0, -n.getZ(i)); for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } } wall.translate(0, e * 0.407, 0);
    ends.push(rim, wall); // the head: boards cut to the circle
    const nb = 4, bw = 0.55 / nb; for (let b = 0; b < nb; b++) { const x0 = -0.275 + b * bw + 0.0015, x1 = x0 + bw - 0.003, sh = []; for (let k = 0; k <= 6; k++) { const x = lerp(x0, x1, k / 6); sh.push(new THREE.Vector2(x, Math.sqrt(Math.max(0, 0.274 * 0.274 - x * x)))); } for (let k = 6; k >= 0; k--) { const x = lerp(x0, x1, k / 6); sh.push(new THREE.Vector2(x, -Math.sqrt(Math.max(0, 0.274 * 0.274 - x * x)))); }
      const sg = new THREE.ShapeGeometry(new THREE.Shape(sh)), q = sg.attributes.uv; for (let i = 0; i < q.count; i++) q.setXY(i, (b % 4) * 0.25 + 0.05 + (q.getX(i) - x0), q.getY(i) + b * 1.7); sg.rotateX(-e * Math.PI / 2); sg.translate(0, e * (0.388 + (b % 2) * 0.0012), 0); ends.push(sg); } }
  DRESS.barrelGeo = weldGeos([g, ...ends]);
  const hoops = []; for (const [y, h] of [[-0.395, 0.034], [-0.245, 0.03], [0.245, 0.03], [0.395, 0.034]]) { const t = 0.0028, rr = q => rad(q) + 0.0014, pf = [[rr(y - h / 2) - 0.004, y - h / 2], [rr(y - h / 2) + t, y - h / 2], [rr(y + h / 2) + t, y + h / 2], [rr(y + h / 2) - 0.004, y + h / 2]];
    const P = []; for (let k = 0; k < 3; k++) { const lg = new THREE.LatheGeometry([new THREE.Vector2(...pf[k]), new THREE.Vector2(...pf[k + 1])], 36); const q = lg.attributes.uv; for (let i = 0; i < q.count; i++) q.setXY(i, q.getX(i) * 2.05 + y, q.getY(i) * (k === 1 ? h : t)); P.push(lg); } hoops.push(...P);
    const rv = new THREE.SphereGeometry(0.0055, 6, 4); rv.translate(rr(y) + t, y - h * 0.2, 0.012); const rv2 = rv.clone(); rv2.translate(0, h * 0.4, -0.02); hoops.push(rv, rv2); }
  DRESS.hoopGeo = weldGeos(hoops);
}
// a wagon wheel in the xy plane: rim of felloes under an iron tyre, spokes thinning toward it, a turned hub with iron bands
function wagonWheel(r, n, wood = MAT.wood, seed = 1) {
  const g = new THREE.Group(), q = rng(seed), W = [], I = [], w = r * 0.045 + 0.018, h = r * 0.055 + 0.026, ring = (ra, rb, za, zb, arc0 = 0, arc = TAU, seg = 40, uo = 0) => {
    const F = [[ra, za, ra, zb], [rb, zb, rb, za], [ra, zb, rb, zb], [rb, za, ra, za]], pos = [], uv = [], ix = []; // inner, outer, front, back
    for (const [r0, z0, r1, z1] of F) { const b = pos.length / 3; for (let i = 0; i <= seg; i++) { const a = arc0 + arc * i / seg, c = Math.cos(a), s = Math.sin(a); pos.push(c * r0, s * r0, z0, c * r1, s * r1, z1); uv.push(uo + 0.02, a * r + uo, uo + 0.02 + Math.hypot(r1 - r0, z1 - z0), a * r + uo); }
      for (let i = 0; i < seg; i++) { const k = b + i * 2; ix.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } }
    const G = new THREE.BufferGeometry(); G.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); G.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); G.setIndex(ix); G.computeVertexNormals(); return G; };
  const nf = Math.max(4, n / 2 | 0); for (let i = 0; i < nf; i++) W.push(ring(r - h, r, -w / 2, w / 2, i / nf * TAU + 0.006, TAU / nf - 0.012, RICH() ? 8 : 5, (q() * 4 | 0) * 0.25 + 0.06));
  for (let i = 0; i < n; i++) { const L = r - h - 0.05, sg = new THREE.CylinderGeometry(r * 0.024 + 0.004, r * 0.036 + 0.007, L, 7, 1, true), u = sg.attributes.uv; for (let k = 0; k < u.count; k++) u.setXY(k, u.getX(k) * 0.1 + (i % 4) * 0.25 + 0.05, u.getY(k) * L + i); sg.scale(1, 1, 0.72); sg.translate(0, 0.05 + L / 2, 0); sg.rotateZ(i / n * TAU); W.push(sg); }
  const hub = [[0, -0.13], [0.03, -0.13], [0.038, -0.1], [0.055, -0.075], [0.062, 0], [0.055, 0.075], [0.038, 0.1], [0.03, 0.13], [0, 0.13]].map(([a, b]) => new THREE.Vector2(a * (0.7 + r * 0.75), b)); { const hg = new THREE.LatheGeometry(hub, 16); hg.rotateX(Math.PI / 2); W.push(hg); }
  I.push(ring(r, r + 0.012, -w / 2 - 0.002, w / 2 + 0.002, 0, TAU, RICH() ? 48 : 28)); for (const z of [-0.085, 0.085]) { const b = new THREE.CylinderGeometry(0.056 * (0.7 + r * 0.75), 0.056 * (0.7 + r * 0.75), 0.018, 16, 1, true); b.rotateX(Math.PI / 2); b.translate(0, 0, z); I.push(b); }
  { const c = new THREE.CylinderGeometry(0.018, 0.018, 0.29, 8); c.rotateX(Math.PI / 2); I.push(c); }
  g.add(shadowed(new THREE.Mesh(weldGeos(W), wood)), shadowed(new THREE.Mesh(weldGeos(I), MAT.iron))); return g;
}
// a bale: pressed straw with rounded shoulders and a rough skin, two lines of twine biting into it, loose stalks standing out
function baleMesh(w, h, d) {
  const r = rng((w * 100 | 0) + (d * 1000 | 0) + (Math.random() * 1e4 | 0)), L = w >= d ? 0 : 2, nx = RICH() ? 12 : 6, ny = RICH() ? 6 : 3, g = new THREE.BoxGeometry(w, h, d, L ? ny : nx, ny, L ? nx : ny), p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv, rr = Math.min(w, h, d) * 0.16, H = [w / 2, h / 2, d / 2], tw = [-0.24, 0.24].map(k => k * (L ? d : w)), sd = r() * 50;
  for (let i = 0; i < p.count; i++) { const q = [p.getX(i), p.getY(i), p.getZ(i)], m = [n.getX(i), n.getY(i), n.getZ(i)], c = q.map((v, k) => clamp(v, -H[k] + rr, H[k] - rr)), D = q.map((v, k) => v - c[k]), l = Math.hypot(...D);
    const a = Math.abs(m[0]) > 0.5 ? 0 : Math.abs(m[1]) > 0.5 ? 1 : 2, o = [0, 1, 2].filter(k => k !== a), al = o.includes(L) ? L : o[0], ac = o[0] === al ? o[1] : o[0]; uv.setXY(i, q[al] + sd, q[ac] + sd * 0.7 + a * 0.3);
    if (l > 1e-6) for (let k = 0; k < 3; k++) q[k] = c[k] + D[k] / l * rr;
    const nz = 0.02 * tfbm(q[0] * 5 + sd, q[1] * 5 + q[2] * 5, 3), bite = tw.reduce((s, t) => s + Math.exp(-Math.pow((q[L] - t) / 0.035, 2)), 0) * (a === L ? 0 : 1), bulge = a === L ? 0 : 0.014 * Math.cos(q[L] / H[L] * Math.PI * 1.5);
    for (let k = 0; k < 3; k++) { const s = m[k]; q[k] += s * (nz + bulge - 0.016 * bite); } q[1] = Math.max(q[1], -H[1]); p.setXYZ(i, q[0], q[1], q[2]); }
  const body = softNormals(g, 180), st = [], sp = [], su = [];
  for (let i = 0; i < (RICH() ? 90 : 0); i++) { const a = r() * 3 | 0, s = r() < 0.5 && a !== 1 ? -1 : 1, q = [0, 1, 2].map(k => k === a ? s * H[k] * 0.97 : (r() * 1.9 - 0.95) * H[k]), dir = [0, 1, 2].map(k => (k === a ? s * (0.25 + r()) : (r() - 0.5) * 2)), l = Math.hypot(...dir), len = 0.05 + r() * 0.09; const e = q.map((v, k) => v + dir[k] / l * len), wd = 0.0016 + r() * 0.0012, sx = [0, 0, 0]; sx[(a + 1) % 3] = wd;
    const A = q.map((v, k) => v - sx[k]), B = q.map((v, k) => v + sx[k]); st.push(...A, ...B, ...e, ...B, ...A, ...e); const nn = [0, 0, 0]; nn[a] = s; for (let k = 0; k < 6; k++) sp.push(...nn); const u0 = r() * 5; su.push(u0, u0, u0 + 0.003, u0, u0, u0 + 0.05, u0 + 0.003, u0, u0, u0, u0, u0 + 0.05); }
  const list = [body]; if (st.length) { const sg = new THREE.BufferGeometry(); sg.setAttribute("position", new THREE.Float32BufferAttribute(st, 3)); sg.setAttribute("normal", new THREE.Float32BufferAttribute(sp, 3)); sg.setAttribute("uv", new THREE.Float32BufferAttribute(su, 2)); list.push(sg); }
  const m = shadowed(new THREE.Mesh(weldGeos(list), MAT.hay)); m.userData.dims = [w, h, d];
  const rings = tw.map(t => { const o = [1, L ? 0 : 2], a = H[o[0]] - 0.006, b = H[o[1]] - 0.006, pts = []; for (let i = 0; i < 24; i++) { const th = (i + 0.5) / 24 * TAU, c = Math.cos(th), s = Math.sin(th), k = 1 / Math.pow(Math.pow(Math.abs(c), 9) + Math.pow(Math.abs(s), 9), 1 / 9), v = V3(); v.setComponent(o[0], c * k * a); v.setComponent(o[1], s * k * b); v.setComponent(L, t + 0.004 * Math.sin(th * 3)); pts.push(v); } return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 36, 0.0035, 5, true); });
  m.add(new THREE.Mesh(weldGeos(rings), MAT.twine || (MAT.twine = new THREE.MeshStandardMaterial({ color: toLin(0xa38a64), roughness: 0.95 })))); return m;
}

// ---- glass: four kinds of window on one sheet (lace drapes, a roller blind, shelves with a lamp, heavy curtains with a plant on the sill),
// each with how it glows when the lamps are lit. What isn't covered is clear, and there's a real room behind it (WINDOW_GLSL): walls, a
// floor and a lamp, found by following the line of sight in through the pane. The sash is real wood in front of it (windowUnit) ----
function windowMat() {
  const S = TEXQ >= 1024 ? 1.5 : TEXQ >= 512 ? 1 : 0.5, W = 256 * S, H = 330 * S, mk = (n = 4) => { const c = document.createElement("canvas"); c.width = W * n; c.height = H; const g = c.getContext("2d"); g.scale(S, S); return [c, g]; }, [c, g] = mk(), [e, h] = mk(), [u, w] = mk(1), r = rng(2025);
  h.fillStyle = "#000"; h.fillRect(0, 0, 1024, 330);
  const grad = (G, x0, y0, x1, y1, ...st) => { const q = G.createLinearGradient(x0, y0, x1, y1); st.forEach(([o, s]) => q.addColorStop(o, s)); return q; };
  for (let k = 0; k < 4; k++) { const X = k * 256; g.save(); h.save(); for (const G of [g, h]) { G.beginPath(); G.rect(X, 0, 256, 330); G.clip(); }
    const fold = (x, w, lit, tone, top = 0, bottom = 330, sweep = 0, a = 1) => { for (let i = 0; i < w; i++) { const t = i / w, f = 0.5 + 0.5 * Math.sin(t * w * 0.21 + 2 * Math.sin(t * 7 + k)), v = 0.5 + 0.5 * f; const xx = x + i, b = bottom - sweep * Math.pow(t, 1.6) * 60; g.fillStyle = `rgba(${tone.map(z => Math.round(z * v)).join(",")},${a + (1 - a) * (1 - f) * 0.8})`; g.fillRect(xx, top, a < 1 ? 1 : 1.3, b - top); h.fillStyle = `rgb(${Math.round(250 * lit * v)},${Math.round(176 * lit * v)},${Math.round(92 * lit * v)})`; h.fillRect(xx, top, 1.3, b - top); } };
    if (k === 0) { const L = [172, 162, 140]; fold(X, 92, 0.72, L, 0, 330, 0, 0.72); fold(X + 170, 86, 0.72, L, 0, 330, 0, 0.72); fold(X, 256, 0.6, [156, 146, 124], 0, 44, 0, 0.85);
      g.globalCompositeOperation = "destination-out"; for (let i = 0; i < 900; i++) { const x = r() < 0.5 ? X + r() * 92 : X + 170 + r() * 86; g.globalAlpha = 0.35; g.beginPath(); g.arc(x, r() * 330, 0.7 + r() * 1.3, 0, TAU); g.fill(); } g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; } // (lace: the room shows through it)
    if (k === 1) { const y = 168; g.fillStyle = grad(g, X, 0, X, y, [0, "#8d7a56"], [0.85, "#a28c62"], [1, "#6e5d3e"]); g.fillRect(X, 0, 256, y); h.fillStyle = grad(h, X, 0, X, y, [0, "#8a5a28"], [0.7, "#e0a050"], [1, "#a86c30"]); h.fillRect(X, 0, 256, y); g.fillStyle = "rgba(60,40,16,.16)"; for (let i = 0; i < 30; i++) { g.beginPath(); g.ellipse(X + r() * 256, r() * y, 6 + r() * 26, 4 + r() * 18, r() * 3, 0, TAU); g.fill(); } g.clearRect(X, y, 256, 162); g.strokeStyle = "#a39070"; g.lineWidth = 1.5; g.beginPath(); g.moveTo(X + 128, y); g.lineTo(X + 128, y + 26); g.stroke(); g.beginPath(); g.arc(X + 128, y + 31, 5, 0, TAU); g.stroke(); }
    if (k === 2) { for (const y of [120, 205, 290]) { g.fillStyle = "#33261a"; g.fillRect(X, y, 256, 7); h.fillStyle = "#2a190c"; h.fillRect(X, y, 256, 7); for (let x = X + 8; x < X + 246;) { const w = 9 + r() * 15, q = 20 + r() * 38, cols = ["#1c2214", "#33200f", "#5d5140", "#2a2320", "#5e5236"], ci = r() * 5 | 0; if (r() < 0.8) { g.fillStyle = cols[ci]; g.fillRect(x, y - q, w, q); if (w < 15) g.fillRect(x + w * 0.3, y - q - 9, w * 0.4, 9); g.fillStyle = "rgba(255,240,210,.16)"; g.fillRect(x + 1.5, y - q + 2, 1.6, q - 4); if (ci !== 2 && ci !== 4) { g.fillStyle = "#8d8062"; g.fillRect(x + 1, y - q * 0.62, w - 2, q * 0.3); } h.fillStyle = "rgb(44,24,9)"; h.fillRect(x, y - q - 9, w, q + 9); } x += w + 3 + r() * 10; } } }
    if (k === 3) { const D = [74, 24, 18]; fold(X, 78, 0.3, D, 0, 330); fold(X + 178, 78, 0.3, D, 0, 330); fold(X, 256, 0.24, [64, 20, 15], 0, 38); g.fillStyle = "#6b3f26"; g.fillRect(X + 112, 288, 34, 42); h.fillStyle = "#20100a"; h.fillRect(X + 112, 288, 34, 42); for (let i = 0; i < 46; i++) { const a = -Math.PI * r(), q = 14 + r() * 40; for (const [G, cc] of [[g, `rgb(${40 + r() * 34 | 0},${62 + r() * 44 | 0},34)`], [h, "rgba(18,14,4,.9)"]]) { G.fillStyle = cc; G.beginPath(); G.ellipse(X + 129 + Math.cos(a) * q, 284 + Math.sin(a) * q, 7, 3.4, a, 0, TAU); G.fill(); } } }
    g.restore(); h.restore(); }
  // thirty summers' dust on the panes: thicker in their corners and along the bottom, wiped here and there, run by rain (how thick: 0 to 1)
  w.fillStyle = "#000"; w.fillRect(0, 0, 256, 330); w.globalCompositeOperation = "lighter"; for (let i = 0; i < 30; i++) { const x = r() * 256, y = 40 + r() * 290, q = 20 + r() * 60, d = w.createRadialGradient(x, y, 0, x, y, q); d.addColorStop(0, `rgba(255,255,255,${0.03 + r() * 0.06})`); d.addColorStop(1, "rgba(255,255,255,0)"); w.fillStyle = d; w.fillRect(x - q, y - q, q * 2, q * 2); }
  for (const px of [0, 128]) for (const py of [0, 82, 165, 248]) { w.fillStyle = grad(w, 0, py + 82, 0, py + 40, [0, "rgba(255,255,255,.34)"], [1, "rgba(255,255,255,0)"]); w.fillRect(px, py, 128, 82); for (const s of [0, 1]) { w.fillStyle = grad(w, px + s * 128, 0, px + s * 128 + (s ? -26 : 26), 0, [0, "rgba(255,255,255,.22)"], [1, "rgba(255,255,255,0)"]); w.fillRect(px, py, 128, 82); } }
  for (let i = 0; i < 40; i++) { w.fillStyle = `rgba(255,255,255,${0.02 + r() * 0.06})`; w.fillRect(r() * 256, r() * 160, 0.8 + r() * 1.4, 40 + r() * 170); }
  const M = 128, D = new Float32Array(M * M); for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) D[y * M + x] = fbm(x / M * 3, y / M * 4, 3, 4, 3, 77); // (hand-drawn glass: it bends what it reflects)
  const wav = normalMap(D, M, M, 0.55), dust = canvasTex(u, false); wav.repeat.set(4, 1); wav.wrapS = wav.wrapT = dust.wrapS = dust.wrapT = THREE.RepeatWrapping;
  const m = new THREE.MeshStandardMaterial({ map: canvasTex(c), emissiveMap: canvasTex(e), emissive: 0xffffff, emissiveIntensity: 0, normalMap: wav, normalScale: new THREE.Vector2(0.22, 0.22), roughness: 0.05, metalness: 0 }); m.userData.glass = true;
  m.onBeforeCompile = sh => { sh.uniforms.tDust = { value: dust }; sh.uniforms.uSkyE = { value: SKY.hemi.color };
    let f = sh.fragmentShader.replace("#include <common>", "#include <common>\n" + WINDOW_GLSL).replace("#include <map_fragment>", "vec3 gGlow, gRoom; float gDust; windowPane(diffuseColor.rgb, gGlow, gRoom, gDust);")
      .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance = emissive * gGlow + gRoom;").replace("#include <roughnessmap_fragment>", "float roughnessFactor = mix(roughness, 0.6, gDust);")
      .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n{ vec2 pn = floor(vec2(fract(vUv.x * 4.0) * 2.0, fract(vUv.y) * 4.0)) + floor(vUv.y) * 7.3; vec2 k = vec2(winHash(pn), winHash(pn + 3.7)) - 0.5; vec3 up = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz); normal = normalize(normal + (up * k.x + cross(up, normal) * k.y) * 0.035); }") // (no two panes sit quite alike in the putty)
      .replace("#include <aomap_fragment>", "#include <aomap_fragment>\nreflectedLight.indirectSpecular *= 1.9 * (1.0 - 0.6 * gDust);"); // (a pane has two faces, and both reflect)
    sh.fragmentShader = f.replace("uniform sampler2D map;", ""); };
  m.customProgramCacheKey = () => "gulchWindow58"; return mirrored(m);
}
const WINDOW_GLSL = `
  uniform sampler2D tDust; uniform vec3 uSkyE;
  float winHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  // through the pane: what hangs just inside it, else the room beyond (in metres: x along the wall, y up from its floor, z in)
  #define windowPane(DIF, GLOW, ROOM, DUST) { \\
    float id = floor(vUv.y), kd = floor(vUv.x * 4.0); vec2 q0 = vec2(vUv.x * 4.0 - kd, vUv.y - id); \\
    vec3 N = normalize(vNormal), V = normalize(vViewPosition), U = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz), T = normalize(cross(U, N)); \\
    vec3 d = vec3(-dot(V, T), -dot(V, U), max(dot(V, N), 0.06)); d += vec3(equal(d, vec3(0.0))) * 1e-4; \\
    vec2 qf = clamp(q0 + d.xy / d.z * (kd == 2.0 ? 0.13 : 0.045) / vec2(1.0, 1.5), vec2(0.014, 0.006), vec2(0.986, 0.994)); \\
    vec4 fg = texture2D(map, vec2((kd + qf.x) * 0.25, qf.y)); vec3 fe = texture2D(emissiveMap, vec2((kd + qf.x) * 0.25, qf.y)).rgb; \\
    float h1 = winHash(vec2(id, kd)), h2 = winHash(vec2(id + 5.0, kd)); vec3 o = vec3(q0.x - 0.5 + (h1 - 0.5) * 1.5, 0.82 + q0.y * 1.5, 0.0), B = vec3(1.8, 2.75, 3.0 + h2); \\
    float tx = (sign(d.x) * B.x - o.x) / d.x, ty = ((d.y > 0.0 ? B.y : 0.0) - o.y) / d.y, tz = B.z / d.z, tt = min(tx, min(ty, tz)); vec3 p = o + d * tt, n, al; \\
    if (tt == ty) { n = vec3(0.0, -sign(d.y), 0.0); al = d.y > 0.0 ? vec3(0.42, 0.37, 0.29) : vec3(0.15, 0.095, 0.055) * (0.7 + 0.5 * winHash(vec2(floor(p.x / 0.16), id))); } \\
    else { bool bk = tt == tz; float s = bk ? p.x : p.z; n = bk ? vec3(0.0, 0.0, -1.0) : vec3(-sign(d.x), 0.0, 0.0); vec3 pap = h1 < 0.33 ? vec3(0.30, 0.25, 0.16) : h1 < 0.66 ? vec3(0.17, 0.21, 0.17) : vec3(0.27, 0.15, 0.11); \\
      al = p.y < 0.95 ? vec3(0.10, 0.055, 0.03) * (0.8 + 0.3 * step(0.5, fract(s / 0.22))) : pap * (0.86 + 0.14 * step(0.5, fract(s / 0.12))); if (abs(p.y - 0.95) < 0.035) al = vec3(0.13, 0.075, 0.04); \\
      if (bk) { vec2 dr = vec2(abs(p.x - (h2 - 0.5) * 1.9), p.y); if (dr.x < 0.5 && dr.y < 2.08) al = dr.x < 0.42 && dr.y < 2.0 ? vec3(0.012) : vec3(0.12, 0.07, 0.035); vec2 pf = abs(vec2(p.x + sign(h2 - 0.5) * 0.95, p.y - 1.62)); if (pf.x < 0.3 && pf.y < 0.24) al = pf.x < 0.25 && pf.y < 0.19 ? vec3(0.10, 0.09, 0.065) : vec3(0.22, 0.15, 0.05); } } \\
    vec3 L = vec3((0.5 - h2) * 1.6, 1.5, 1.5) - p; float d2 = dot(L, L), ll = max(dot(n, L) / sqrt(d2), 0.0) / (d2 + 0.12); vec3 lp = vec3((0.5 - h2) * 1.6, 1.5, 1.5) - o, dn = normalize(d); float cl = dot(lp, dn), g2 = dot(lp, lp) - cl * cl, gl = tt * length(d) > cl ? 1.0 : 0.0; \\
    DUST = texture2D(tDust, q0).r; DUST *= 0.75; vec3 warm = vec3(1.0, 0.56, 0.24); float cov = fg.a; \\
    GLOW = (fe * cov + (1.0 - cov) * (al * warm * (ll * 0.9 + 0.05) + gl * warm * (1.6 * exp(-g2 * 900.0) + 0.012 / (g2 + 0.012) * 0.5))) * (1.0 - DUST * 0.5); \\
    float win = 1.0 / (1.0 + dot(p - vec3(o.x, 1.4, 0.0), p - vec3(o.x, 1.4, 0.0)) * 0.55); ROOM = (1.0 - cov) * al * uSkyE * 0.17 * win * (0.55 + 0.45 * abs(n.z)) * (1.0 - DUST); \\
    DIF = mix(fg.rgb * cov * 0.8, vec3(0.42, 0.33, 0.22), DUST * 0.5); }
`;
let PANES = 0; // (which room is behind it: told by the whole part of its v)
function glassMesh(w, h, kind) { const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv, id = PANES++ % 61; for (let i = 0; i < uv.count; i++) uv.setXY(i, (kind + 0.004 + uv.getX(i) * 0.992) / 4, id + 0.002 + uv.getY(i) * 0.996); const m = new THREE.Mesh(g, townGlass()); m.receiveShadow = true; return m; }
function townGlass() { if (!WORLD.winMat) { WORLD.winMat = windowMat(); WORLD.windows.push(WORLD.winMat); } return WORLD.winMat; }
let WINK = 0; // (which kind of window comes next)
// a double-hung sash window standing proud of the wall: glass, two sashes with their glazing bars, casing, head with a drip cap, sloping
// sill and apron. Origin: the middle of the glass, on the face of the wall, +z out
function windowUnit(w, h, trim = MAT.trim, o = {}) {
  const g = new THREE.Group(), P = [], put = (bw, bh, bd, x, y, z, rx = 0) => P.push(putAt(woodBox(bw, bh, bd, trim), x, y, z, rx)), rich = RICH(), kind = o.kind ?? (WINK = (WINK * 5 + 3) % 7) % 4;
  const gl = glassMesh(w, h, kind); gl.position.z = 0.012; g.add(gl);
  const st = 0.045, bar = 0.018, cols = o.cols || (w > 0.95 ? 3 : 2);
  for (const e of [-1, 1]) { put(st, h, 0.035, e * (w / 2 - st / 2), 0, 0.028); put(w, st * (e < 0 ? 1.5 : 1), 0.035, 0, e * (h / 2 - st / 2), 0.028); } put(w, 0.04, 0.045, 0, 0, 0.034); // (the sashes meet in the middle)
  if (rich || cols === 2) { for (let i = 1; i < cols; i++) put(bar, h - st * 2, 0.024, -w / 2 + w * i / cols, 0, 0.024); for (const e of [-1, 1]) if (h > 0.9) put(w - st * 2, bar, 0.024, 0, e * h / 4, 0.0235); }
  const c = o.casing || 0.1; for (const e of [-1, 1]) put(c, h + 0.03, 0.045, e * (w / 2 + c / 2 - 0.004), 0, 0.022);
  put(w + c * 2 + 0.05, 0.13, 0.055, 0, h / 2 + 0.07, 0.027); put(w + c * 2 + 0.13, 0.035, 0.1, 0, h / 2 + 0.15, 0.045, 0.12); // head and drip cap
  put(w + c * 2 + 0.1, 0.05, 0.13, 0, -h / 2 - 0.02, 0.06, 0.1); if (rich) put(w + c * 2 - 0.03, 0.09, 0.03, 0, -h / 2 - 0.088, 0.014);
  g.add(joined(P, trim)); return g;
}
// a louvred shutter
function shutterMesh(w, h, mat = MAT.trimGreen) {
  const P = [], put = (bw, bh, bd, x, y, z, rx = 0) => P.push(putAt(woodBox(bw, bh, bd, mat), x, y, z, rx)), s = 0.05; for (const e of [-1, 1]) put(s, h, 0.034, e * (w - s) / 2, 0, 0); for (const y of [-h / 2 + 0.045, 0, h / 2 - 0.035]) put(w - s * 2, y < -0.1 ? 0.09 : 0.07, 0.03, 0, y, 0);
  if (RICH()) for (const [a, b] of [[-h / 2 + 0.09, -0.035], [0.035, h / 2 - 0.07]]) { const n = Math.round((b - a) / 0.042); for (let i = 0; i < n; i++) put(w - s * 2, 0.044, 0.007, 0, a + (b - a) * (i + 0.5) / n, 0, 0.72); } else put(w - s * 2, h - 0.1, 0.012, 0, 0, 0);
  return joined(P, mat);
}
// a panelled door in its frame. kind: "panel" four panels; "glass" panes above a panel; "bat" the saloon's swinging doors with the bar
// beyond; "plank" ledged and braced. Origin: the foot of the opening, on the face of the wall
function doorUnit(w, h, kind = "panel", mat = MAT.trimDark, trim = MAT.trim, o = {}) {
  const g = new THREE.Group(), T = [], D = [], put = (L, bw, bh, bd, x, y, z, rx = 0, rz = 0, m = L === T ? trim : mat) => L.push(putAt(woodBox(bw, bh, bd, m), x, y, z, rx, 0, rz)), c = 0.115;
  for (const e of [-1, 1]) put(T, c, h + 0.02, 0.05, e * (w / 2 + c / 2), h / 2, 0.025); put(T, w + c * 2 + 0.06, 0.15, 0.06, 0, h + 0.075, 0.03); put(T, w + c * 2 + 0.15, 0.04, 0.12, 0, h + 0.165, 0.055, 0.1); put(T, w, 0.03, 0.12, 0, 0.012, 0.05);
  if (kind === "bat") { const dk = new THREE.Mesh(new THREE.PlaneGeometry(w, h), barroomMat()); dk.position.set(0, h / 2, 0.006); dk.receiveShadow = true; g.add(dk);
    const lw = w / 2 - 0.012, lh = h * 0.56; for (const e of [-1, 1]) { const B = [], q = (bw, bh, bd, x, y, z, rx = 0) => B.push(putAt(woodBox(bw, bh, bd, mat), x, y, z, rx)), s = 0.055; for (const f of [-1, 1]) q(s, lh, 0.032, f * (lw - s) / 2, 0, 0); for (const y of [-lh / 2 + 0.05, 0.02, lh / 2 - 0.05]) q(lw - s * 2, 0.085, 0.028, 0, y, 0);
      for (const [a, b] of [[-lh / 2 + 0.09, -0.02], [0.06, lh / 2 - 0.09]]) { const n = Math.round((b - a) / 0.045); for (let i = 0; i < n; i++) q(lw - s * 2, 0.046, 0.007, 0, a + (b - a) * (i + 0.5) / n, 0, 0.72); }
      const leaf = joined(B, mat), hinge = new THREE.Group(); leaf.position.x = -e * lw / 2; hinge.add(leaf); hinge.position.set(e * w / 2, 0.42 + lh / 2, 0.075); hinge.rotation.y = e * (e > 0 ? 0.1 : 0.3); g.add(hinge); } }
  else if (kind === "plank") { const n = Math.round(w / 0.17), bw = w / n; for (let i = 0; i < n; i++) put(D, bw - 0.004, h - 0.03, 0.03, -w / 2 + bw * (i + 0.5), h / 2 + 0.012, 0.024); for (const y of [0.22, h - 0.25]) put(D, w - 0.06, 0.13, 0.025, 0, y, 0.05); const dy = h - 0.6, L = Math.hypot(dy, w - 0.2); put(D, 0.11, L, 0.022, 0, h / 2, 0.048, 0, Math.atan2(w - 0.2, dy)); }
  else { const s = 0.11, mid = h * 0.44; for (const e of [-1, 1]) put(D, s, h - 0.03, 0.042, e * (w - s) / 2, h / 2 + 0.012, 0.03); for (const [y, t] of [[0.12, 0.2], [mid, 0.15], [h - 0.07, 0.12]]) put(D, w - s * 2, t, 0.042, 0, y, 0.0298);
    const lo = [0.22, mid - 0.075], hi = [mid + 0.075, h - 0.13], pan = (a, b, x0, x1) => { put(D, x1 - x0, b - a, 0.016, (x0 + x1) / 2, (a + b) / 2, 0.012); put(D, x1 - x0 - 0.07, b - a - 0.07, 0.03, (x0 + x1) / 2, (a + b) / 2, 0.016); }, X = w / 2 - s;
    put(D, 0.09, lo[1] - lo[0], 0.04, 0, (lo[0] + lo[1]) / 2, 0.029); pan(lo[0], lo[1], -X, -0.045); pan(lo[0], lo[1], 0.045, X);
    if (kind === "glass") { const gl = glassMesh(X * 2, hi[1] - hi[0], 0); gl.position.set(0, (hi[0] + hi[1]) / 2, 0.016); g.add(gl); put(D, 0.02, hi[1] - hi[0], 0.02, 0, (hi[0] + hi[1]) / 2, 0.026); put(D, X * 2, 0.02, 0.02, 0, (hi[0] + hi[1]) / 2, 0.0255); }
    else { put(D, 0.09, hi[1] - hi[0], 0.04, 0, (hi[0] + hi[1]) / 2, 0.029); pan(hi[0], hi[1], -X, -0.045); pan(hi[0], hi[1], 0.045, X); } }
  g.add(joined(T, trim)); if (D.length) g.add(joined(D, mat));
  if (kind !== "bat") { const kx = (o.knob || 1) * (w / 2 - 0.055), ky = Math.min(1.0, h * 0.45), M = []; const pl = new THREE.BoxGeometry(0.045, 0.16, 0.006); pl.translate(kx, ky, 0.055); const kn = new THREE.LatheGeometry([[0, 0.055], [0.018, 0.052], [0.027, 0.04], [0.026, 0.03], [0.012, 0.018], [0.01, 0], [0.018, 0]].map(([a, b]) => new THREE.Vector2(a, b)), 14); kn.rotateX(Math.PI / 2); kn.translate(kx, ky + 0.03, 0.058); M.push(pl, kn);
    g.add(shadowed(new THREE.Mesh(weldGeos(M), o.knobMat || MAT.brass))); const I = []; for (const y of kind === "plank" ? [0.22, h - 0.25] : [0.3, h - 0.3]) { const b = new THREE.BoxGeometry(kind === "plank" ? w * 0.55 : 0.03, kind === "plank" ? 0.035 : 0.1, 0.008); b.translate(-(o.knob || 1) * (w / 2 - (kind === "plank" ? w * 0.28 : 0.012)), y, kind === "plank" ? 0.066 : 0.053); I.push(b); } g.add(shadowed(new THREE.Mesh(weldGeos(I), MAT.iron))); }
  return g;
}
// what shows over and under the saloon's doors: the bar, its back shelves and mirror, lamps lit whatever the hour
function barroomMat() {
  if (WORLD.barMat) return WORLD.barMat; const c = document.createElement("canvas"); c.width = 256; c.height = 512; const g = c.getContext("2d"), e = document.createElement("canvas"); e.width = 256; e.height = 512; const h = e.getContext("2d"), r = rng(88);
  const q = g.createLinearGradient(0, 0, 0, 512); q.addColorStop(0, "#140e09"); q.addColorStop(0.5, "#2a1c11"); q.addColorStop(1, "#17100a"); g.fillStyle = q; g.fillRect(0, 0, 256, 512);
  g.fillStyle = "#3d2716"; g.fillRect(0, 300, 256, 92); g.fillStyle = "#6a4526"; g.fillRect(0, 294, 256, 9); g.fillStyle = "#5b564c"; g.fillRect(70, 96, 116, 110); g.strokeStyle = "#6b4a22"; g.lineWidth = 7; g.strokeRect(70, 96, 116, 110); g.fillStyle = "#1c130c"; g.fillRect(0, 392, 256, 120);
  for (const y of [232, 280]) { g.fillStyle = "#4a301b"; g.fillRect(0, y, 256, 5); for (let x = 4; x < 250; x += 9 + r() * 7) { g.fillStyle = ["#33421f", "#6a3a18", "#7a6a48", "#4a1f16"][r() * 4 | 0]; const k = 20 + r() * 14; g.fillRect(x, y - k, 7, k); g.fillRect(x + 2, y - k - 7, 3, 7); } }
  h.drawImage(c, 0, 0); h.globalCompositeOperation = "multiply"; const gl = h.createRadialGradient(128, 150, 10, 128, 220, 300); gl.addColorStop(0, "#ffd9a0"); gl.addColorStop(0.5, "#a86a34"); gl.addColorStop(1, "#1c0f06"); h.fillStyle = gl; h.fillRect(0, 0, 256, 512); h.globalCompositeOperation = "lighter"; for (const [x, y] of [[44, 80], [212, 80]]) { const l = h.createRadialGradient(x, y, 1, x, y, 40); l.addColorStop(0, "#ffe6b0"); l.addColorStop(0.2, "#c98a3c"); l.addColorStop(1, "#000"); h.fillStyle = l; h.fillRect(x - 40, y - 40, 80, 80); }
  const m = WORLD.barMat = new THREE.MeshStandardMaterial({ map: canvasTex(c), emissiveMap: canvasTex(e), emissive: 0xffffff, emissiveIntensity: 0, roughness: 1 }); WORLD.windows.push(m); return m;
}

// ---- painted boards: letters brushed on planks by hand, the paint cracked and lifted along the grain where the weather has been at it ----
function boardImage(W, H, ppm, seed, dark = 0) { // the timber photograph laid on its side, `ppm` pixels to a metre
  const c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d"), im = PH.wood.map.image, r = rng(seed), iw = im.width, ih = im.height, bh = 0.25 * ppm;
  for (let y = 0, k = 0; y < H; y += bh, k++) { const s = (r() * 4 | 0) * iw / 4, off = r() * ih; g.save(); g.beginPath(); g.rect(0, y, W, bh); g.clip(); g.translate(0, y + bh); g.rotate(-Math.PI / 2); const L = 2 * ppm; for (let x = -off / ih * L; x < W; x += L) g.drawImage(im, s, 0, iw / 4, ih, 0, x, bh, L); g.restore(); }
  if (dark) { g.fillStyle = `rgba(30,20,12,${dark})`; g.fillRect(0, 0, W, H); } return c;
}
function wearPaint(wood, paint, keep, seed, wash = 0.2) { // paint over wood, pixel by pixel: gone from the raised and split grain, thin elsewhere
  const W = wood.width, H = wood.height, g = wood.getContext("2d"), A = g.getImageData(0, 0, W, H), B = paint.getContext("2d").getImageData(0, 0, W, H).data, a = A.data;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4; if (!B[i + 3]) continue; const l = (a[i] * 0.3 + a[i + 1] * 0.59 + a[i + 2] * 0.11) / 255, n = fbm(x / W * 7, y / W * 26, 64, 64, 3, seed), m = gnoise(x / W * 190, y / W * 700, 512, 1024, seed + 5);
    const wear = 0.5 + 0.34 * n + 0.2 * m + 0.75 * (0.42 - l) + 0.12 * smoothstep(0.55, 1, y / H), t = (1 - smoothstep(keep, keep + 0.09, wear)) * B[i + 3] / 255 * (1 - wash * smoothstep(keep - 0.3, keep, wear)), s = 0.62 + 0.9 * l;
    for (let k = 0; k < 3; k++) a[i + k] = clamp(lerp(a[i + k], B[i + k] * s, t), 0, 255); }
  g.putImageData(A, 0, 0); return wood;
}
function signTex(text, w, h, bg, fg, font, o = {}) { // (w, h: pixels; o.m: how many metres wide it hangs)
  const k = TEXQ >= 512 ? 1 : 0.5, W = Math.round(w * k), H = Math.round(h * k), wood = boardImage(W, H, W / (o.m || 6), (text.length * 77 + text.charCodeAt(0)) | 0, 0.12), c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d");
  g.fillStyle = bg; g.fillRect(0, 0, W, H); g.strokeStyle = fg; g.lineWidth = H * 0.022; g.strokeRect(H * 0.075, H * 0.075, W - H * 0.15, H - H * 0.15);
  g.textAlign = "center"; g.textBaseline = "middle"; g.font = `${Math.floor(H * 0.6)}px ${font || '"Sancreek","Rye",Georgia,serif'}`; const mw = W - H * 0.75;
  const dark = new THREE.Color(bg).getHSL({}).l < 0.45; g.fillStyle = dark ? "rgba(0,0,0,.7)" : "rgba(120,60,30,.55)"; g.fillText(text, W / 2 + H * 0.022, H * 0.565, mw); g.fillStyle = fg; g.fillText(text, W / 2, H * 0.54, mw); // (a drop shade, the way sign writers did it)
  return canvasTex(wearPaint(wood, c, o.keep || 0.78, 40 + text.length));
}
// a sign in its moulding, flat on the wall; origin its middle, +z out
function signBoard(text, w, h, bg, fg, trim = MAT.trimDark) {
  const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ map: signTex(text, 1024, Math.round(1024 * h / w), bg, fg, null, { m: w }), roughness: 0.86, normalMap: signGrain(), normalScale: new THREE.Vector2(0.7, 0.7) }), b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.04), m); b.position.z = 0.02; g.add(shadowed(b));
  const P = []; for (const e of [-1, 1]) { P.push(putAt(woodBox(w + 0.12, 0.075, 0.075, trim), 0, e * (h / 2 + 0.018), 0.036)); P.push(putAt(woodBox(0.075, h - 0.04, 0.075, trim), e * (w / 2 + 0.022), 0, 0.036)); } g.add(joined(P, trim)); return g;
}
function signGrain() { if (TEX.signN) return TEX.signN; const t = PH.wood.normalMap.clone(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 0.5); t.rotation = 0; t.needsUpdate = true; return (TEX.signN = t); }

// ---- a lantern: oil font, glass globe, guard wires, vented tin cap and bail. s = 1 is 0.36 m tall. The glass is a lathe of its own so it can be lit, shot out ----
const LAMP_GLASS = [[0.052, -0.1], [0.07, -0.085], [0.08, -0.05], [0.081, -0.01], [0.072, 0.04], [0.056, 0.08], [0.05, 0.1]];
function lampGlow() { // how a flame lights its globe: hot low in the middle, falling away to the tin
  if (TEX.lamp) return TEX.lamp; const c = document.createElement("canvas"); c.width = 64; c.height = 128; const g = c.getContext("2d"), q = g.createLinearGradient(0, 128, 0, 0); q.addColorStop(0, "#6a3a10"); q.addColorStop(0.3, "#ffd08a"); q.addColorStop(0.5, "#fff0c8"); q.addColorStop(0.75, "#c07830"); q.addColorStop(1, "#3a1c08"); g.fillStyle = q; g.fillRect(0, 0, 64, 128); return (TEX.lamp = canvasTex(c)); }
function lampParts(mat) { // tin, in one mesh
  const S = [], seg = RICH() ? 14 : 8, L = p => S.push(new THREE.LatheGeometry(p.map(([a, b]) => new THREE.Vector2(a, b)), seg));
  L([[0, -0.155], [0.088, -0.155], [0.094, -0.148], [0.094, -0.125], [0.086, -0.115], [0.056, -0.108], [0.056, -0.098]]); L([[0.05, 0.1], [0.062, 0.1], [0.066, 0.112], [0.05, 0.122], [0.05, 0.14], [0.074, 0.146], [0.06, 0.168], [0.024, 0.184], [0, 0.186]]);
  for (const a of [0, Math.PI]) { const c = Math.cos(a), t = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V3(c * 0.09, -0.13, 0), V3(c * 0.104, -0.08, 0), V3(c * 0.104, 0.09, 0), V3(c * 0.07, 0.152, 0)]), 10, 0.0055, 5, false); S.push(t); }
  if (RICH()) for (const y of [-0.045, 0.03]) { const t = new THREE.TorusGeometry(0.086, 0.0022, 4, 22); t.rotateX(Math.PI / 2); t.translate(0, y, 0); S.push(t); } { const b = new THREE.TorusGeometry(0.075, 0.0028, 4, 16, Math.PI); b.translate(0, 0.155, 0); S.push(b); }
  return shadowed(new THREE.Mesh(weldGeos(S), mat));
}
function lampGlass(mat) { const m = new THREE.Mesh(new THREE.LatheGeometry(LAMP_GLASS.map(([a, b]) => new THREE.Vector2(a, b)), RICH() ? 18 : 10), mat); m.geometry.parameters = { radiusTop: 0.08 }; return m; }

// ---- plants: cards cut from photographs-like renders of real stems (tools/plants.py), stood in a clump and lit as one soft dome ----
const PLANT = { sageA: 0, sageB: 1, creosote: 2, twigs: 3, bunchA: 4, bunchB: 5, seed: 6, weed: 7 };
function plantGeo(seed, spec) { // spec: [tile, how many, width, height, lean (radians, least and most), out from the middle]
  const r = rng(seed), pos = [], nor = [], uv = [], col = [];
  for (const [tile, n, w, h, l0, l1, out] of spec) for (let i = 0; i < n; i++) { const yaw = (i + r() * 0.7) / n * TAU, lean = lerp(l0, l1, Math.sqrt(r())), k = 0.78 + r() * 0.42, W = w * k / 2, H = h * k, d = out * r(), c = Math.cos(yaw), s = Math.sin(yaw), tw = (r() - 0.5) * 1.2, ct = Math.cos(yaw + Math.PI / 2 + tw), st = Math.sin(yaw + Math.PI / 2 + tw), fl = r() < 0.5 ? -1 : 1;
    const row = t => { const a = lean * (0.55 + 0.75 * t), y = H * t * Math.cos(a * 0.92), o = d + H * t * Math.sin(a); return [[c * o - ct * W, y, s * o - st * W, 0], [c * o + ct * W, y, s * o + st * W, 1]]; };
    const u0 = tile % 4 / 4 + 0.003, u1 = u0 + 0.244, v0 = tile < 4 ? 0.503 : 0.003, R3 = [row(0), row(0.5), row(1)], put = (q, t) => { pos.push(q[0], q[1], q[2]); const nx = q[0] * 1.1, ny = 0.35 + q[1] * 0.9, nz = q[2] * 1.1, L = Math.hypot(nx, ny, nz); nor.push(nx / L, ny / L, nz / L); uv.push(lerp(u0, u1, fl > 0 ? q[3] : 1 - q[3]), v0 + t * 0.494); const ao = lerp(0.42, 1, smoothstep(0, 0.55, Math.hypot(q[0], q[1] * 1.1, q[2]) / Math.max(h, 0.2))); col.push(ao, ao, ao); };
    for (let j = 0; j < 2; j++) { const A = R3[j], B = R3[j + 1], ta = j / 2, tb = (j + 1) / 2; put(A[0], ta); put(A[1], ta); put(B[1], tb); put(A[0], ta); put(B[1], tb); put(B[0], tb); } }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); return g;
}
// leaves let the low sun through: a leaf lit from behind glows on this side; and far off, where the cut-outs would thin away to nothing, they fill in
function plantMat(sway, color = 0xffffff) {
  const m = swayMat(new THREE.MeshStandardMaterial({ map: TEX.plants, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.85, color, vertexColors: true }), sway), sw = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => { sw(sh, r); sh.fragmentShader = sh.fragmentShader.replace("#include <alphatest_fragment>", `{ vec2 px = vUv * vec2(2048.0, 1024.0); vec2 dx = dFdx(px), dy = dFdy(px); float mip = max(0.0, 0.5 * log2(max(dot(dx, dx), dot(dy, dy)))); diffuseColor.a *= 1.0 + mip * 0.3; }\n#include <alphatest_fragment>`)
    .replace("#include <normal_fragment_begin>", THREE.ShaderChunk.normal_fragment_begin.replace(/normal = normal \* faceDirection;/g, "")) // (both sides of a card are lit as the dome they stand in)
    .replace("void main() {", "float plSh = 1.0;\nvoid main() {")
    .replace("#include <lights_fragment_begin>", THREE.ShaderChunk.lights_fragment_begin.replace(/directLight\.color \*= (all\( bvec2\( directLight\.visible, receiveShadow \) \) \? getShadow\( directionalShadowMap[^;]*);/, "{ float sv = $1; if ( UNROLLED_LOOP_INDEX == 0 ) plSh = sv; directLight.color *= sv; }"))
    .replace("#include <color_fragment>", "#include <color_fragment>\n{ float pl = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)); diffuseColor.rgb = mix(diffuseColor.rgb, pl * vec3(1.12, 1.0, 0.78), 0.4); }") // (sun-bleached and dusty)
    .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
      reflectedLight.directSpecular *= 0.3; reflectedLight.indirectSpecular *= 0.5;
      #if NUM_DIR_LIGHTS > 0
        { vec3 tl = directionalLights[0].direction; float back = pow(clamp(dot(geometry.viewDir, -tl) * 0.5 + 0.5, 0.0, 1.0), 4.0) * 0.55 + 0.16; reflectedLight.directDiffuse += diffuseColor.rgb * directionalLights[0].color * back * vec3(0.32, 0.3, 0.18) * PLANT_SH; }
      #endif`.replace("PLANT_SH", "plSh")); };
  m.customProgramCacheKey = () => "gulchPlant58c" + sway; return m;
}
function plantField(geo, mat, pts, size, shadow) {
  const im = new THREE.InstancedMesh(geo, mat, Math.max(1, pts.length)), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), c = new THREE.Color(); im.count = pts.length;
  pts.forEach((p, i) => { const s = size * (0.62 + p.s * 0.76), t = 0.82 + 0.36 * ((p.r * 7.3) % 1), w = 0.94 + 0.12 * ((p.s * 5.1) % 1); m4.compose(V3(p.x, (p.y ?? groundVis(p.x, p.z)) - 0.025 * s, p.z), q.setFromEuler(e.set(0, p.r * TAU, 0)), sc.set(s * (0.9 + 0.25 * ((p.r * 3.7) % 1)), s, s)); im.setMatrixAt(i, m4); im.setColorAt(i, c.setRGB(t * w, t, t * (2 - w) * 0.98)); });
  im.receiveShadow = true; if (shadow) { im.castShadow = true; im.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: TEX.plants, alphaTest: 0.42, side: THREE.DoubleSide }); } R.scene.add(im); PLANTS.fields.push(im); return im;
}
// pull up what grows where inside(x, z) says (a cleared patch)
function clearPlants(inside) { const m4 = new THREE.Matrix4(), O = new THREE.Matrix4().makeScale(0, 0, 0); for (const im of PLANTS.fields) { let hit = false; for (let i = 0; i < im.count; i++) { im.getMatrixAt(i, m4); const e = m4.elements; if (inside(e[12], e[14])) { O.setPosition(e[12], -50, e[14]); im.setMatrixAt(i, O); hit = true; } } if (hit) im.instanceMatrix.needsUpdate = true; } }

// ---- a saguaro: a column of deep pleats swept along its trunk and arms, waxy green on the ridges, shadowed in the folds, corky at the foot ----
function barrelCactusGeo(seed) { return saguaroGeo(seed, true); } // (a barrel cactus: one short fat column, its crown hollowed)
function saguaroGeo(seed, barrel) {
  const r = rng(seed), pos = [], nor = [], uv = [], col = [], ix = [], rich = RICH(), H = 3.4 + r() * 3.3;
  const sweep = (pts, rad, ribs, rings, foot) => { const cv = new THREE.CatmullRomCurve3(pts), L = cv.getLength(), fr = cv.computeFrenetFrames(rings, false), per = rich ? 4 : 2, nu = ribs * per, base = pos.length / 3, P = V3();
    for (let j = 0; j <= rings; j++) { let t = j / rings; const cap = rad(1) * 1.25 / L; t = t < 0.7 ? t / 0.7 * (1 - cap) : 1 - cap + cap * Math.sin((t - 0.7) / 0.3 * Math.PI / 2); cv.getPointAt(Math.min(1, t), P); const k = Math.min(rings, Math.round(t * rings)), N = fr.normals[k], B = fr.binormals[k], T = fr.tangents[k], end = clamp((t - 1 + cap) / cap, 0, 1), R0 = rad(t) * Math.sqrt(Math.max(0.0004, 1 - end * end));
      for (let i = 0; i <= nu; i++) { const a = i / nu * TAU, f = Math.abs(((i % per) / per) * 2 - 1), ridge = Math.pow(f, 0.75), wob = 1 + 0.03 * tfbm(Math.cos(a) * 2 + seed, t * L * 1.5, 2), R1 = R0 * (0.8 + 0.2 * ridge) * wob, ca = Math.cos(a), sa = Math.sin(a);
        pos.push(P.x + (N.x * ca + B.x * sa) * R1, P.y + (N.y * ca + B.y * sa) * R1, P.z + (N.z * ca + B.z * sa) * R1); nor.push(0, 0, 0); uv.push(i / per, t * L / 0.22);
        const y = t * L, cork = foot ? smoothstep(0.9 + 0.5 * r() * 0.2, 0.15, y + 0.4 * tfbm(a * 2, y * 3, 2)) : 0, br = 0.4 + 0.75 * ridge, tip = smoothstep(0.86, 1, t) * 0.18; col.push(lerp((0.115 + tip * 0.4) * br, 0.13 * br, cork), lerp((0.155 + tip * 0.45) * br, 0.105 * br, cork), lerp((0.07 + tip * 0.12) * br, 0.075 * br, cork)); } }
    for (let j = 0; j < rings; j++) for (let i = 0; i < nu; i++) { const k = base + j * (nu + 1) + i; ix.push(k, k + 1, k + nu + 1, k + 1, k + nu + 2, k + nu + 1); } };
  if (barrel) sweep([V3(0, -0.08, 0), V3(0.01, 0.18, 0), V3(0, 0.44, 0.01), V3(0, 0.66 + r() * 0.12, 0)], t => 0.2 + 0.12 * Math.sin(Math.min(1, t * 1.15) * Math.PI * 0.8), rich ? 18 : 12, rich ? 16 : 9, false);
  else sweep([V3(0, -0.15, 0), V3(0.02, H * 0.4, 0.01), V3(-0.02, H * 0.8, 0), V3(0, H, 0)], t => lerp(0.2, 0.235, Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.85)) * (0.9 + 0.1 * t), rich ? 15 : 10, rich ? 26 : 12, true);
  const arms = barrel ? 0 : 1 + (r() * 3 | 0), rot0 = r() * TAU;
  for (let a = 0; a < arms; a++) { const h0 = H * (0.36 + r() * 0.26), out = 0.44 + r() * 0.22, up = 0.8 + r() * 1.4, rt = rot0 + a * 2.3 + r() * 0.6, c = Math.cos(rt), s = Math.sin(rt), q = (o, y) => V3(c * o, h0 + y, s * o); sweep([q(0.05, -0.03), q(out * 0.6, 0.0), q(out * 0.96, 0.17), q(out * 1.04, 0.5), q(out * 1.0, up)], t => 0.085 + 0.055 * smoothstep(0, 0.35, t), rich ? 11 : 8, rich ? 20 : 10, false); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
function saguaroMat() { // spines in their clusters down every ridge
  const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d"), r = rng(12); g.fillStyle = "#c2c2c2"; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(${r() < 0.5 ? "90,90,80" : "250,250,235"},${r() * 0.14})`; g.fillRect(r() * 128, r() * 128, 2 + r() * 3, 2 + r() * 9); }
  for (const x of [0, 128]) for (let k = 0; k < 5; k++) { const y = 13 + k * 25.6; g.fillStyle = "rgba(70,58,44,.9)"; g.beginPath(); g.ellipse(x, y, 5, 6, 0, 0, TAU); g.fill(); g.lineWidth = 1.3; for (let i = 0; i < 18; i++) { const a = r() * TAU, l = 10 + r() * 20; g.strokeStyle = `rgba(${225 + r() * 30 | 0},${212 + r() * 30 | 0},${180 + r() * 30 | 0},.95)`; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l * 0.9); g.stroke(); } }
  const t = canvasTex(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; const m = new THREE.MeshStandardMaterial({ map: t, vertexColors: true, color: 0xffffff, roughness: 0.55 }); m.color.setRGB(1.7, 1.7, 1.7); return m;
}
// ---- a stone: a lump split along a dozen flat planes, its broken edges worn, sitting flat on the ground ----
function rockGeo(seed, detail) {
  const r = rng(seed * 97 + 5), g = new THREE.IcosahedronGeometry(1, detail ?? (RICH() ? 6 : 3)), p = g.attributes.position, cuts = []; for (let i = 0; i < 15; i++) { const a = r() * TAU, y = r() * 2 - 1, s = Math.sqrt(1 - y * y); cuts.push([Math.cos(a) * s, y, Math.sin(a) * s, 0.56 + r() * 0.34]); }
  const sx = 0.85 + r() * 0.5, sz = 0.75 + r() * 0.4, sy = 0.5 + r() * 0.3, lay = r() * 0.5;
  for (let i = 0; i < p.count; i++) { const v = _v1.fromBufferAttribute(p, i); const n = 1 + 0.22 * tfbm(v.x * 1.2 + seed, v.y * 1.2 + v.z * 0.8, 3); v.multiplyScalar(n); for (const c of cuts) { const d = v.x * c[0] + v.y * c[1] + v.z * c[2] - c[3]; if (d > 0) { v.x -= c[0] * d * 0.94; v.y -= c[1] * d * 0.94; v.z -= c[2] * d * 0.94; } }
    const f = 1 + 0.035 * tfbm(v.x * 6 + seed, v.y * 6 + v.z * 5, 3) - 0.03 * smoothstep(0.35, 0.5, Math.abs(((v.y + v.x * lay) * 3.2 + 50) % 1 - 0.5)); p.setXYZ(i, v.x * f * sx, v.y * f * sy, v.z * f * sz); }
  return softNormals(g, 38);
}

// a boulder for the trail: rounder and taller than a stone, about a metre to its faces, settled on a flat-ish base
function boulderGeo(seed) {
  const r = rng(seed * 31 + 9), g = new THREE.IcosahedronGeometry(1, RICH() ? 7 : 4), p = g.attributes.position, cuts = []; for (let i = 0; i < 13; i++) { const a = r() * TAU, y = r() * 1.7 - 0.7, k = Math.sqrt(Math.max(0, 1 - y * y)); cuts.push([Math.cos(a) * k, y, Math.sin(a) * k, 0.6 + r() * 0.3]); }
  const lay = (r() - 0.5) * 0.8;
  for (let i = 0; i < p.count; i++) { const v = _v1.fromBufferAttribute(p, i); v.multiplyScalar(1 + 0.16 * tfbm(v.x * 1.7 + seed, v.y * 1.7 + v.z * 1.1, 3)); for (const c of cuts) { const d = v.x * c[0] + v.y * c[1] + v.z * c[2] - c[3]; if (d > 0) { v.x -= c[0] * d * 0.93; v.y -= c[1] * d * 0.93; v.z -= c[2] * d * 0.93; } }
    const f = 1 + 0.04 * tfbm(v.x * 5 + seed, v.y * 5 + v.z * 4, 3) - 0.035 * smoothstep(0.36, 0.5, Math.abs(((v.y + v.x * lay) * 2.6 + 50) % 1 - 0.5)); v.multiplyScalar(f); if (v.y < -0.25) v.y = -0.25 + (v.y + 0.25) * 0.25; p.setXYZ(i, v.x, v.y, v.z); }
  return softNormals(g, 36);
}
// timber that has lain or stood dead in the sun for years: silver, split along the grain
function timberSilver() { return MAT.silver || (MAT.silver = weatherWood(photoMat(PH.wood, 0xd8d2c8, { normalScale: new THREE.Vector2(1.3, 1.3) }))); }
// a dead cottonwood down across the trail: a thick trunk, bowed and checked, broken at one end, sawn at the other, stubs where its limbs were. It lies along x, its middle at the origin
function logMesh(seed) {
  const r = rng(seed * 7 + 3), g = new THREE.Group(), mat = timberSilver(), seg = 18, rows = 22, L = 2.34, pos = [], uv = [], ix = [], bow = (r() - 0.5) * 0.1, ph = r() * 9;
  for (let j = 0; j <= rows; j++) { const t = j / rows, x = (t - 0.5) * L, R0 = lerp(0.335, 0.27, t) * (1 + 0.05 * Math.sin(t * 9 + ph)); for (let i = 0; i <= seg; i++) { const a = i / seg * TAU, k = 1 + 0.07 * tfbm(Math.cos(a) * 1.4 + seed, Math.sin(a) * 1.4 + x * 0.9, 3) - 0.06 * Math.pow(Math.max(0, 1 - Math.abs(tnoise(Math.cos(a) * 3 + seed, Math.sin(a) * 3 + x * 0.25)) * 6), 2), jag = j === rows ? 0.12 * tfbm(Math.cos(a) * 4 + ph, Math.sin(a) * 4, 2) + 0.05 : 0; pos.push(x + jag, Math.cos(a) * R0 * k + bow * Math.sin(t * Math.PI), Math.sin(a) * R0 * k); uv.push(0.01 + Math.abs(i / seg * 2 - 1) * 0.23 + (i > seg / 2 ? 0.25 : 0), x + ph); } }
  for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) { const k = j * (seg + 1) + i; ix.push(k, k + seg + 1, k + 1, k + 1, k + seg + 1, k + seg + 2); }
  const b = new THREE.BufferGeometry(); b.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); b.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); b.setIndex(ix); b.computeVertexNormals(); g.add(shadowed(new THREE.Mesh(b, mat)));
  for (const [e, R0] of [[-1, 0.33], [1, 0.265]]) { const c = new THREE.CircleGeometry(R0, seg), u = c.attributes.uv, q = c.attributes.position; for (let i = 0; i < u.count; i++) u.setXY(i, 0.02 + (u.getX(i) - 0.5) * 0.04, ph + (u.getY(i) - 0.5) * 0.02); if (e > 0) for (let i = 1; i < q.count; i++) q.setZ(i, 0.05 + 0.12 * tfbm(q.getX(i) * 14, q.getY(i) * 14, 2)); c.computeVertexNormals(); c.rotateY(e * Math.PI / 2); c.translate(e * L / 2, 0, 0); g.add(shadowed(new THREE.Mesh(c, mat))); }
  for (let i = 0; i < 4; i++) { const h = i ? 0.12 + r() * 0.16 : 0.62, st = poleMesh(i ? 0.06 + r() * 0.03 : 0.065, i ? 0.045 : 0.03, h, mat, 8); st.position.set((r() - 0.5) * 1.7, bow * 0.7, 0); st.rotation.set(i ? (r() - 0.5) * 3.4 : 0.3, 0, (r() < 0.5 ? -1 : 1) * (0.3 + r() * 0.5)); const o = V3(0, 1, 0).applyEuler(st.rotation); st.position.addScaledVector(o, 0.26); g.add(st); }
  return g;
}
// a watering trough, l along x: two-inch planks, end boards let in, iron straps round it, feet, and the water a hand below the rim
function troughMesh(l, h, d, water) {
  const g = new THREE.Group(), W = [], t = 0.045, n = 2; for (const e of [-1, 1]) { for (let k = 0; k < n; k++) W.push(putAt(woodBox(l, h / n - 0.006, t, MAT.wood), 0, h / n * (k + 0.5) + 0.01, e * (d / 2 - t / 2))); W.push(putAt(woodBox(t, h - 0.05, d - t * 2, MAT.wood), e * (l / 2 - 0.09), h / 2, 0)); }
  W.push(putAt(woodBox(l - 0.1, t, d - t * 2, MAT.wood), 0, 0.09, 0)); g.add(joined(W, MAT.wood)); const S = []; for (const x of [-l * 0.33, 0, l * 0.33]) { for (const e of [-1, 1]) S.push(putAt(woodBox(0.045, h + 0.004, 0.006, MAT.iron), x, h / 2 + 0.008, e * (d / 2 + 0.002))); S.push(putAt(woodBox(0.035, 0.03, d + 0.02, MAT.iron), x, h + 0.012, 0)); } g.add(joined(S, MAT.iron));
  const w = new THREE.Mesh(new THREE.PlaneGeometry(l - 0.2, d - t * 2).rotateX(-Math.PI / 2), waterMat()); w.position.y = h - 0.075; w.receiveShadow = true; g.add(w); g.userData.water = w; return g;
}
// still water: dark, a little green, rippled by the wind and the horses, mirroring the sky
function waterMat() {
  if (RUN.waterMat) return RUN.waterMat; const N = 128, c = document.createElement("canvas"); c.width = c.height = N; const g = c.getContext("2d"), im = g.createImageData(N, N), h = (x, y) => Math.sin(x * TAU / N * 3 + 2 * Math.sin(y * TAU / N * 2)) + 0.7 * Math.sin(y * TAU / N * 5 + 1.5 * Math.sin(x * TAU / N * 3)) + 0.4 * Math.sin((x + y) * TAU / N * 7);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const o = (y * N + x) * 4; im.data[o] = 128 - (h(x + 1, y) - h(x - 1, y)) * 90; im.data[o + 1] = 128 + (h(x, y + 1) - h(x, y - 1)) * 90; im.data[o + 2] = 250; im.data[o + 3] = 255; } g.putImageData(im, 0, 0);
  const t = canvasTex(c, false); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 1); return (RUN.waterMat = mirrored(new THREE.MeshStandardMaterial({ color: 0x0b0d0a, roughness: 0.04, metalness: 0, normalMap: t, normalScale: new THREE.Vector2(0.12, 0.12) })));
}

// ---- rope that doesn't move: laid along a line of points, the same three strands as the hanging rope (07b). r: its radius ----
function ropeGeo(pts, r, { closed = false, seg = 0.55, sides = RICH() ? 15 : 9, lay = 0 } = {}) {
  const cv = new THREE.CatmullRomCurve3(pts, closed), L = cv.getLength(), n = Math.max(6, Math.ceil(L / (r * seg))), fr = cv.computeFrenetFrames(n, closed), pos = [], nor = [], uv = [], ix = [], P = V3(); let l = lay || r / 0.019 * ROPE_LAY; const turns = closed ? Math.max(1, Math.round(L / l * 3)) / 3 : L / l;
  for (let i = 0; i <= n; i++) { cv.getPointAt(i / n, P); const N = fr.normals[i], B = fr.binormals[i], tw = -i / n * turns * TAU; for (let j = 0; j <= sides; j++) { const a = j / sides * TAU + tw, c = Math.cos(a), s = Math.sin(a), q = ropeLobe(j / sides), k = r * q[0]; const ox = N.x * c + B.x * s, oy = N.y * c + B.y * s, oz = N.z * c + B.z * s, tx = B.x * c - N.x * s, ty = B.y * c - N.y * s, tz = B.z * c - N.z * s;
      pos.push(P.x + ox * k, P.y + oy * k, P.z + oz * k); nor.push(ox * q[1] + tx * q[2], oy * q[1] + ty * q[2], oz * q[1] + tz * q[2]); uv.push(j / sides, i / n * turns); } }
  for (let i = 0; i < n; i++) for (let j = 0; j < sides; j++) { const a = i * (sides + 1) + j, b = a + sides + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); return g;
}
// rope taken `n` times round a square timber (half its width: h), moving `step` along it (x) each time
function wrapPts(h, n, step, per = 24) { const o = []; for (let i = 0; i <= n * per; i++) { const a = i / per * TAU, c = Math.cos(a), s = Math.sin(a), k = Math.pow(Math.pow(Math.abs(c), 7) + Math.pow(Math.abs(s), 7), -1 / 7); o.push(V3((i / per - n / 2) * step, c * k * h, s * k * h)); } return o; }
// ---- blacksmith's work: carriage bolts, nails, strap iron, a strap hinge ----
function boltGeo(s = 1) { const w = new THREE.CylinderGeometry(0.021 * s, 0.022 * s, 0.004 * s, 10), h = new THREE.BoxGeometry(0.021 * s, 0.012 * s, 0.021 * s); w.translate(0, 0.002 * s, 0); h.rotateY(0.4); h.translate(0, 0.01 * s, 0); return weldGeos([w, h]); }
function nailGeo(s = 1) { const g = new THREE.SphereGeometry(0.0055 * s, 6, 3, 0, TAU, 0, Math.PI / 2); g.scale(1, 0.45, 1); return g; }
// put copies of a small piece about: each at a point, its head facing along an axis
const FACE_ROT = { y: [0, 0, 0], "-y": [Math.PI, 0, 0], z: [Math.PI / 2, 0, 0], "-z": [-Math.PI / 2, 0, 0], x: [0, 0, -Math.PI / 2], "-x": [0, 0, Math.PI / 2] };
function studs(geo, list, mat = MAT.iron) { const out = list.map(([x, y, z, f], i) => { const g = geo.clone(); g.rotateY(i * 1.7); const e = FACE_ROT[f]; g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(e[0], e[1], e[2]))); g.translate(x, y, z); return g; }); const m = new THREE.Mesh(weldGeos(out), mat); m.receiveShadow = true; m.castShadow = false; return m; }
function strapHinge(len, dir) { const t = 0.0055, s = new THREE.Shape(), n = 10; s.moveTo(0, -0.03); for (let i = 1; i <= n; i++) { const u = i / n; s.lineTo(u * len, -lerp(0.03, 0.013, u)); } s.absarc(len + 0.012, 0, 0.021, -Math.PI * 0.7, Math.PI * 0.7, false); for (let i = n; i >= 0; i--) { const u = i / n; s.lineTo(u * len, lerp(0.03, 0.013, u)); } const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: true, bevelThickness: 0.001, bevelSize: 0.001, bevelSegments: 1, curveSegments: 6 }); g.rotateX(-Math.PI / 2); const L = [g], k = new THREE.CylinderGeometry(0.0125, 0.0125, 0.075, 10); k.rotateX(Math.PI / 2); L.push(k); for (const u of [0.16, 0.5, 0.84]) { const b = nailGeo(2.1); b.translate(u * len, t + 0.001, 0); L.push(b); } const o = weldGeos(L); if (dir < 0) o.rotateY(Math.PI); return o; }
