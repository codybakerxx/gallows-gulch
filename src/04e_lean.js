// ---------- LEAN (v59) ----------
// The realistic town (v58) is some three million triangles. Little of it is ever on the screen at once, and most of it never moves, so
// this is where the work that nobody sees is taken out. Nothing here changes how a thing looks:
//  - what stands still is stored once (its corners shared), sorted by place and cut into cells, so what's behind you isn't drawn;
//  - a ray (a gunman's look, a shot, the laser) tests only the few triangles near it, not every one in town;
//  - the still things' shadows are kept from frame to frame, and only what moves is drawn into them again;
//  - far off, where a chamfer or a bolt is smaller than a dot on the screen, the plain shape is drawn;
//  - what's hidden isn't posed or placed.
const LEAN = { cells: [], fields: [], still: [], lods: [], tiny: [], q: 1.6, n: 0, sig: 0, px: 0.0005, cache: null };

// ---- corners shared: a triangle list made into an index over the corners that differ ----
function leanWeld(g) {
  const A = g.attributes, names = Object.keys(A), n = A.position.count; if (g.index || names.some(k => A[k].isInterleavedBufferAttribute || A[k].isInstancedBufferAttribute || A[k].normalized)) return g;
  let W = 0; const src = names.map(k => { const a = A[k], u = a.array instanceof Float32Array ? new Uint32Array(a.array.buffer, a.array.byteOffset, a.array.length) : a.array, q = { k, a, u, s: a.itemSize }; W += a.itemSize; return q; });
  let cap = 1; while (cap < n * 2) cap <<= 1; const tab = new Int32Array(cap).fill(-1), rep = new Uint32Array(n), idx = n > 65535 ? new Uint32Array(n) : new Uint16Array(n); let m = 0;
  for (let i = 0; i < n; i++) { let h = 2166136261; for (const q of src) for (let c = 0, o = i * q.s; c < q.s; c++) { h ^= q.u[o + c]; h = Math.imul(h, 16777619); h ^= h >>> 15; }
    let s = h & (cap - 1); for (;;) { const e = tab[s]; if (e < 0) { tab[s] = m; rep[m] = i; idx[i] = m++; break; }
      let same = true; for (const q of src) { const a = i * q.s, b = rep[e] * q.s; for (let c = 0; c < q.s; c++) if (q.u[a + c] !== q.u[b + c]) { same = false; break; } if (!same) break; }
      if (same) { idx[i] = e; break; } s = (s + 1) & (cap - 1); } }
  if (m > n * 0.92) { g.setIndex(new THREE.BufferAttribute(idx, 1)); return g; } // (hardly any shared: only the index is new)
  for (const q of src) { const out = new q.a.array.constructor(m * q.s); for (let i = 0; i < m; i++) { const f = rep[i] * q.s, t = i * q.s; for (let c = 0; c < q.s; c++) out[t + c] = q.a.array[f + c]; } g.setAttribute(q.k, new THREE.BufferAttribute(out, q.s)); }
  g.setIndex(new THREE.BufferAttribute(m > 65535 ? idx : new Uint16Array(idx), 1)); return g;
}

// ---- sorted by place: split in two again and again, down to blocks of 64 triangles with a box round each; the bigger splits are the cells ----
const LEAN_BLOCK = 64;
function leanSort(g, cellSize, cellTris) {
  const P = g.attributes.position.array, I = g.index.array, n = I.length / 3 | 0, cen = new Float32Array(n * 3), ord = new Uint32Array(n), box = [], from = [], cells = [];
  for (let t = 0; t < n; t++) { const a = I[t * 3] * 3, b = I[t * 3 + 1] * 3, c = I[t * 3 + 2] * 3; ord[t] = t; for (let k = 0; k < 3; k++) cen[t * 3 + k] = (P[a + k] + P[b + k] + P[c + k]) / 3; }
  const cut = (lo, hi, inCell) => {
    const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; for (let i = lo; i < hi; i++) { const o = ord[i] * 3; for (let k = 0; k < 3; k++) { const v = cen[o + k]; if (v < mn[k]) mn[k] = v; if (v > mx[k]) mx[k] = v; } }
    const ex = mx[0] - mn[0], ey = mx[1] - mn[1], ez = mx[2] - mn[2]; let own = false;
    if (!inCell && !(cellSize && Math.max(ex, ez) > cellSize && hi - lo > cellTris * 2)) { inCell = own = true; cells.push({ lo, hi, b0: from.length, b1: 0 }); }
    if (hi - lo <= LEAN_BLOCK) { from.push(lo); const b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (let i = lo; i < hi; i++) for (let j = 0; j < 3; j++) { const v = I[ord[i] * 3 + j] * 3; for (let k = 0; k < 3; k++) { const x = P[v + k]; if (x < b[k]) b[k] = x; if (x > b[k + 3]) b[k + 3] = x; } } box.push(...b); }
    else { const ax = inCell ? (ex >= ey && ex >= ez ? 0 : ey >= ez ? 1 : 2) : ex >= ez ? 0 : 2, mid = (mn[ax] + mx[ax]) / 2; let i = lo, j = hi - 1; while (i <= j) { if (cen[ord[i] * 3 + ax] < mid) i++; else { const q = ord[i]; ord[i] = ord[j]; ord[j--] = q; } }
      if (i - lo < 8 || hi - i < 8) i = (lo + hi) >> 1; cut(lo, i, inCell); cut(i, hi, inCell); }
    if (own) cells[cells.length - 1].b1 = from.length; };
  cut(0, n, false); from.push(n);
  const out = new I.constructor(n * 3); for (let t = 0; t < n; t++) { const o = ord[t] * 3; out[t * 3] = I[o]; out[t * 3 + 1] = I[o + 1]; out[t * 3 + 2] = I[o + 2]; }
  g.setIndex(new THREE.BufferAttribute(out, 1)); return { box: new Float32Array(box), from: new Uint32Array(from), cells };
}
const leanPlain = m => m && !Array.isArray(m) && !m.transparent && !m.isShaderMaterial;
// the blocks for a mesh's own rays (its triangles are put in order; their look isn't)
function leanBlocks(mesh) {
  const g = mesh.geometry; if (g.userData.blocks || !g.attributes.position || mesh.isSkinnedMesh || g.morphAttributes.position || g.groups.length || g.drawRange.count !== Infinity || !leanPlain(mesh.material) || g.attributes.position.isInterleavedBufferAttribute) return;
  const n = (g.index ? g.index.count : g.attributes.position.count) / 3; if (n < 400) return; if (!g.index) leanWeld(g); if (!g.index) return; const S = leanSort(g, 0, 0); g.userData.blocks = { box: S.box, from: S.from, b0: 0, b1: S.from.length - 1 };
}
const _lnRay = new THREE.Ray(), _lnInv = new THREE.Matrix4(), _lnSph = new THREE.Sphere();
{ const plain = THREE.Mesh.prototype.raycast;
  THREE.Mesh.prototype.raycast = function (rc, hits) {
    const g = (this.lod && this.lod.full) || this.geometry, B = g.userData.blocks; if (!B) return plain.call(this, rc, hits); if (this.material === undefined) return;
    if (!g.boundingSphere) g.computeBoundingSphere(); _lnSph.copy(g.boundingSphere).applyMatrix4(this.matrixWorld); if (!rc.ray.intersectsSphere(_lnSph)) return;
    _lnInv.copy(this.matrixWorld).invert(); _lnRay.copy(rc.ray).applyMatrix4(_lnInv); const o = _lnRay.origin, d = _lnRay.direction, ix = 1 / d.x, iy = 1 / d.y, iz = 1 / d.z, b = B.box, dr = g.drawRange, s0 = dr.start, c0 = dr.count, g0 = this.geometry; // (ray() keeps the direction a unit long, so its reach is measured in the mesh's own scale)
    const far = rc.far / Math.max(1e-6, this.matrixWorld.getMaxScaleOnAxis()) * 1.0001 + 1e-4; let run = -1; this.geometry = g;
    for (let i = B.b0; i <= B.b1; i++) { let hit = false; if (i < B.b1) { const q = i * 6; let t0 = (b[q] - o.x) * ix, t1 = (b[q + 3] - o.x) * ix, lo = Math.min(t0, t1), hi = Math.max(t0, t1); t0 = (b[q + 1] - o.y) * iy; t1 = (b[q + 4] - o.y) * iy; lo = Math.max(lo, Math.min(t0, t1)); hi = Math.min(hi, Math.max(t0, t1)); t0 = (b[q + 2] - o.z) * iz; t1 = (b[q + 5] - o.z) * iz; lo = Math.max(lo, Math.min(t0, t1)); hi = Math.min(hi, Math.max(t0, t1)); hit = !(hi < lo - 1e-5 || hi < 0 || lo > far); } // (a flat box: NaN counts as a hit)
      if (hit) { if (run < 0) run = i; } else if (run >= 0) { dr.start = B.from[run] * 3; dr.count = (B.from[i] - B.from[run]) * 3; plain.call(this, rc, hits); run = -1; } }
    dr.start = s0; dr.count = c0; this.geometry = g0; }; }

// ---- culled by where they really are: three goes by one copy's own ball for an instanced mesh, so it never culls them; here each has a ball round all its copies ----
{ const plain = THREE.Frustum.prototype.intersectsObject, man = new THREE.Sphere(new THREE.Vector3(), 1.75);
  THREE.Frustum.prototype.intersectsObject = function (o) { const b = o.cullBone; if (b !== undefined) { const e = b.matrixWorld.elements; man.center.set(e[12], e[13], e[14]); return this.intersectsSphere(man); } return o.cullBall ? this.intersectsSphere(o.cullBall) : plain.call(this, o); }; }
// a man (or the hangman's guests): he's in view if a ball round his hips is, wherever his pose has put his arms. What his own update puts in
// place each frame is marked, and his bones aren't sent to the graphics card again on a frame when he's held
function leanActor(a) {
  const hips = a.ch.bones.Hips, S = new Set(); if (!hips) return;
  a.root.traverse(o => { if (o.isBone) for (let p = o; p && p !== a.root && !p.posed; p = p.parent) p.posed = true; });
  a.root.traverse(o => { if (o.isSkinnedMesh) { o.posed = true; S.add(o.skeleton); } if (o.isMesh && !o.frustumCulled) { o.cullBone = hips; o.frustumCulled = true; } }); a.skels = [...S];
}
function leanHold(a, on) { a.held = on; for (const k of a.skels || []) k.held = on; }
{ const plain = THREE.Skeleton.prototype.update; THREE.Skeleton.prototype.update = function () { if (!this.held || !this.sent) { this.sent = true; plain.call(this); } }; }
const _lnM = new THREE.Matrix4(), _lnV = new THREE.Vector3(), _lnB = new THREE.Box3();
function leanBall(im) { // (its copies' places, in the world; a copy put away at scale 0 still counts, at its place)
  const g = im.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); const c = g.boundingSphere.center, r = g.boundingSphere.radius, balls = []; _lnB.makeEmpty();
  for (let i = 0; i < im.count; i++) { im.getMatrixAt(i, _lnM); _lnM.premultiply(im.matrixWorld); const k = _lnM.getMaxScaleOnAxis(); _lnV.copy(c).applyMatrix4(_lnM); balls.push(_lnV.x, _lnV.y, _lnV.z, k * r); _lnB.expandByPoint(_lnV); }
  const S = new THREE.Sphere(); _lnB.getCenter(S.center); let R0 = 0; for (let i = 0; i < balls.length; i += 4) R0 = Math.max(R0, hyp3(balls[i] - S.center.x, balls[i + 1] - S.center.y, balls[i + 2] - S.center.z) + balls[i + 3]); S.radius = R0 + 0.3; im.cullBall = S; im.frustumCulled = true; return im;
}
// a field of copies cut into patches, each drawn (and culled) on its own
function leanField(im, size, least) {
  const n = im.count, at = new Float32Array(n * 2), out = []; for (let i = 0; i < n; i++) { im.getMatrixAt(i, _lnM); at[i * 2] = _lnM.elements[12]; at[i * 2 + 1] = _lnM.elements[14]; }
  const cut = L => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const i of L) { const x = at[i * 2], z = at[i * 2 + 1]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
    if (Math.max(x1 - x0, z1 - z0) <= size || L.length < least * 2) { out.push(L); return; } const ax = x1 - x0 >= z1 - z0 ? 0 : 1, S = L.slice().sort((a, b) => at[a * 2 + ax] - at[b * 2 + ax]), h = S.length >> 1; cut(S.slice(0, h)); cut(S.slice(h)); };
  cut([...Array(n).keys()]); if (out.length < 2) return [leanBall(im)];
  const parts = out.map(L => { const q = new THREE.InstancedMesh(im.geometry, im.material, L.length), col = im.instanceColor; L.forEach((i, j) => { im.getMatrixAt(i, _lnM); q.setMatrixAt(j, _lnM); }); if (col) { const a = new Float32Array(L.length * 3); L.forEach((i, j) => { for (let c = 0; c < 3; c++) a[j * 3 + c] = col.array[i * 3 + c]; }); q.instanceColor = new THREE.InstancedBufferAttribute(a, 3); }
    q.castShadow = im.castShadow; q.receiveShadow = im.receiveShadow; q.layers.mask = im.layers.mask; q.renderOrder = im.renderOrder; if (im.customDepthMaterial !== THREE.InstancedMesh.prototype.customDepthMaterial) q.customDepthMaterial = im.customDepthMaterial; Object.assign(q.userData, im.userData); q.visible = im.visible; q.position.copy(im.position); q.updateMatrixWorld(true); return leanBall(q); });
  const par = im.parent; par.remove(im); for (const q of parts) par.add(q); return parts;
}

// ---- the merged still meshes, cut into cells that share their corners ----
function leanCells(mesh, cellSize, cellTris) {
  const g = leanWeld(mesh.geometry); if (!g.index) return [mesh]; const S = leanSort(g, cellSize, cellTris), par = mesh.parent, out = [];
  S.cells.forEach((c, i) => { const q = new THREE.BufferGeometry(); for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); q.setIndex(g.index); q.setDrawRange(c.lo * 3, (c.hi - c.lo) * 3); q.userData.blocks = { box: S.box, from: S.from, b0: c.b0, b1: c.b1 };
    const b = new THREE.Box3(); for (let j = c.b0; j < c.b1; j++) { b.expandByPoint(_lnV.fromArray(S.box, j * 6)); b.expandByPoint(_lnV.fromArray(S.box, j * 6 + 3)); } q.boundingBox = b; q.boundingSphere = b.getBoundingSphere(new THREE.Sphere());
    const m = i ? new THREE.Mesh(q, mesh.material) : mesh; if (i) { m.castShadow = mesh.castShadow; m.receiveShadow = mesh.receiveShadow; m.layers.mask = mesh.layers.mask; m.renderOrder = mesh.renderOrder; m.position.copy(mesh.position); m.quaternion.copy(mesh.quaternion); m.scale.copy(mesh.scale); Object.assign(m.userData, mesh.userData); if (mesh.customDepthMaterial) m.customDepthMaterial = mesh.customDepthMaterial; if (mesh.onBeforeRender !== THREE.Object3D.prototype.onBeforeRender) m.onBeforeRender = mesh.onBeforeRender; par.add(m); m.updateMatrixWorld(true); }
    else m.geometry = q; out.push(m); }); return out;
}

// ---- plainer shapes for far off ----
// Corners closer together than c become one place; a face whose corners all fall together (a chamfer, a nail, the edge of a board) goes. A
// place keeps a corner for each way it faces and each piece of the picture it shows, so what's left is lit and dressed as it was, and every
// face round it still meets at the same point: no cracks
const LEAN_TAB = { k: null, v: null, cap: 0 };
// how much of the picture goes by in a metre of the surface (the middle one of a few hundred edges)
function leanGrain(g) { const U = g.attributes.uv; if (!U) return 0; const P = g.attributes.position.array, I = g.index.array, n = I.length, L = []; for (let k = 0, st = Math.max(3, Math.floor(n / 1200 / 3) * 3); k < n - 1; k += st) { const a = I[k], b = I[k + 1], d = hyp3(P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2]); if (d > 1e-7) L.push(hyp2(U.getX(a) - U.getX(b), U.getY(a) - U.getY(b)) / d); } L.sort((a, b) => a - b); return L.length ? L[L.length >> 1] : 0; }
// (what's the same for every size of c, worked out once for a shape: which bone holds each corner, so an arm never sticks to the ribs, which way it faces, and where it is in the picture)
function leanReady(g) {
  const A = g.attributes, N = A.normal.array, n = A.position.count, B = A.skinIndex && A.skinIndex.array, W = B && A.skinWeight.array, bone = new Int32Array(n), face = new Int32Array(n); let uv = null;
  for (let i = 0; i < n; i++) { const p = i * 3; if (B) { let w = -1, b = 0; for (let j = i * 4, e = j + 4; j < e; j++) { const v = W[j]; if (v > w) { w = v; b = B[j]; } } bone[i] = b; } face[i] = (Math.round(N[p] * 1.6) + 2) * 25 + (Math.round(N[p + 1] * 1.6) + 2) * 5 + Math.round(N[p + 2] * 1.6) + 2; }
  if (A.uv) { uv = new Float64Array(n * 2); for (let i = 0; i < n; i++) { uv[i * 2] = A.uv.getX(i); uv[i * 2 + 1] = A.uv.getY(i); } }
  return { bone, face, uv, cx: new Int32Array(n), cy: new Int32Array(n), cz: new Int32Array(n), at: new Uint32Array(n), rep: new Uint32Array(n), id: new Int32Array(n) };
}
// (how many faces are left at this size, only counted: a step that hardly helps isn't worked out any further)
function leanCount(g, c, Q, R0) {
  const P = g.attributes.position.array, I = g.index.array, n = Q.at.length, { cx, cy, cz, bone } = Q, q = 1 / c; for (let i = 0, p = 0; i < n; i++) { cx[i] = Math.floor(P[p++] * q); cy[i] = Math.floor(P[p++] * q); cz[i] = Math.floor(P[p++] * q); }
  const same = (a, b) => cx[a] === cx[b] && cy[a] === cy[b] && cz[a] === cz[b] && bone[a] === bone[b]; let m = 0; for (const [s0, c0] of R0) for (let t = s0, e = s0 + c0; t < e; t += 3) { const a = I[t], b = I[t + 1], d = I[t + 2]; if (!same(a, b) && !same(b, d) && !same(a, d)) m += 3; }
  return m;
}
function leanCluster(c, grain, Q) { // (after leanCount, which finds each corner's cell)
  const n = Q.at.length, U = Q.uv, key = Q.bone, face = Q.face, uq = 1 / Math.max(1e-5, c * grain * 2.5);
  let cap = 1; while (cap < n * 2) cap <<= 1; if (LEAN_TAB.cap < cap) { LEAN_TAB.k = new Int32Array(cap); LEAN_TAB.v = new Int32Array(cap); LEAN_TAB.cap = cap; } const T1 = LEAN_TAB.k, T2 = LEAN_TAB.v, M = cap - 1; T1.fill(-1, 0, cap); T2.fill(-1, 0, cap);
  const { cx, cy, cz, at, rep } = Q;
  for (let i = 0; i < n; i++) { const x = cx[i], y = cy[i], z = cz[i], b = key[i];
    let h = Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791) ^ Math.imul(b + 1, 40503); h ^= h >>> 13; let s = h & M;
    for (;;) { const e = T1[s]; if (e < 0) { T1[s] = i; at[i] = i; break; } if (cx[e] === x && cy[e] === y && cz[e] === z && key[e] === b) { at[i] = e; break; } s = (s + 1) & M; } }
  for (let i = 0; i < n; i++) { let k = face[i]; if (U) k = Math.imul(k, 7919) ^ Math.imul(Math.floor(U[i * 2] * uq), 73856093) ^ Math.imul(Math.floor(U[i * 2 + 1] * uq), 19349663); cx[i] = k;
    let h = Math.imul(at[i], 83492791) ^ Math.imul(k, 40503); h ^= h >>> 15; let s = h & M; for (;;) { const e = T2[s]; if (e < 0) { T2[s] = i; rep[i] = i; break; } if (at[e] === at[i] && cx[e] === k) { rep[i] = e; break; } s = (s + 1) & M; } }
}
// the steps for a list of geometries that share their corners (a merged mesh's cells, or one shape alone): [{ c, geo }] for each, coarser and
// coarser; a step's own corners are shared by all of them too
function leanSteps(geos, sizes, keep = 0.72) {
  const g0 = geos[0], A = g0.attributes, out = geos.map(() => []); if (!g0.index || !A.normal) return out; const I = g0.index.array, all = g0.index.count, R0 = geos.map(g => [g.drawRange.start, g.drawRange.count === Infinity ? all : g.drawRange.count]), last = R0.map(r => r[1]), grain = leanGrain(g0); let whole = last.reduce((a, b) => a + b, 0);
  const Q = leanReady(g0), { at, rep, id } = Q, used = rep.slice(), ix = new Uint32Array(whole);
  for (const c of sizes) { if (leanCount(g0, c, Q, R0) > whole * keep) continue; leanCluster(c, grain, Q); id.fill(-1); let k = 0, m = 0; const rng2 = [];
    for (const [s0, c0] of R0) { const a0 = m; for (let t = s0, e = s0 + c0; t < e; t += 3) { const a = I[t], b = I[t + 1], d = I[t + 2]; if (at[a] === at[b] || at[b] === at[d] || at[a] === at[d]) continue; const qa = rep[a], qb = rep[b], qd = rep[d]; if (id[qa] < 0) { id[qa] = k; used[k++] = qa; } if (id[qb] < 0) { id[qb] = k; used[k++] = qb; } if (id[qd] < 0) { id[qd] = k; used[k++] = qd; } ix[m] = id[qa]; ix[m + 1] = id[qb]; ix[m + 2] = id[qd]; m += 3; } rng2.push([a0, m - a0]); }
    whole = m; const at2 = {};
    for (const nm in A) { const a = A[nm], w = a.itemSize, src = a.array, arr = new src.constructor(k * w), pos = nm === "position"; for (let i = 0, t = 0; i < k; i++) for (let f = (pos ? at[used[i]] : used[i]) * w, e = f + w; f < e; f++) arr[t++] = src[f]; at2[nm] = new THREE.BufferAttribute(arr, w, a.normalized); if (a.gpuType) at2[nm].gpuType = a.gpuType; }
    const index = new THREE.BufferAttribute(k > 65535 ? ix.slice(0, m) : new Uint16Array(ix.subarray(0, m)), 1);
    geos.forEach((g, i) => { const q = new THREE.BufferGeometry(); for (const nm in at2) q.setAttribute(nm, at2[nm]); q.setIndex(index); if (geos.length > 1) q.setDrawRange(rng2[i][0], rng2[i][1]); if (!g.boundingSphere) g.computeBoundingSphere(); q.boundingSphere = g.boundingSphere; q.boundingBox = g.boundingBox; out[i].push({ c, geo: q }); }); }
  return out;
}
function leanSet(mesh, steps, ball, s = 1, near = 0) { if (!steps.length) return; mesh.lod = { full: mesh.geometry, steps, ball, s, near, k: -1 }; LEAN.lods.push(mesh); } // (s: the thing's size in the world: the steps are in its own measure)
// a thing that changes its shape for another (a townsman seen close to, and back): with the plainer ones that go with that one, if it has any
const LEAN_OF = new Map();
// how many metres one unit of its shape is. A skinned shape goes where its bones put it, whatever its own place in the tree says (the hands' skeleton is in
// centimetres and their shape in metres: going by the first made mittens of them)
const _ls1 = new THREE.Matrix4();
function leanScale(o) { if (!o.isSkinnedMesh || !o.skeleton || !o.skeleton.bones.length) return o.matrixWorld.getMaxScaleOnAxis() || 1; const S = o.skeleton, k = _ls1.multiplyMatrices(S.bones[0].matrixWorld, S.boneInverses[0]).multiply(o.bindMatrix).getMaxScaleOnAxis() || 1;
  return o.bindMode === "attached" ? k : k * o.matrixWorld.getMaxScaleOnAxis() / (o.bindMatrix.getMaxScaleOnAxis() || 1); }
function leanShape(m, g) { if (!m) return; const L = m.lod, E = LEAN_OF.get(g) || []; m.geometry = g; if (L) { L.full = g; L.steps = E; L.k = -1; } else if (E.length) leanSet(m, E, null, leanScale(m), 2.2); }
const leanFull = m => m.lod ? m.lod.full : m.geometry;
// each frame: how fine each has to be from here, by the size of a dot on the screen at that distance (with a little slack, so none flickers between two)
function leanPick(cam) {
  const h = R.dpr && R.h ? R.dpr * R.h : 1000, px = 2 * Math.tan(cam.fov * Math.PI / 360) / h, cp = cam.position, X = cp.x, Y = cp.y, Z = cp.z, k0 = px * LEAN.q; LEAN.px = px;
  for (const m of LEAN.lods) { if (!m.visible) continue; const L = m.lod, S = L.ball; let d; if (S) d = hyp3(S.center.x - X, S.center.y - Y, S.center.z - Z) - S.radius; else { const e = m.matrixWorld.elements, c = L.mid; if (c) d = hyp3(e[0] * c.x + e[4] * c.y + e[8] * c.z + e[12] - X, e[1] * c.x + e[5] * c.y + e[9] * c.z + e[13] - Y, e[2] * c.x + e[6] * c.y + e[10] * c.z + e[14] - Z) - L.near; else d = hyp3(e[12] - X, e[13] - Y, e[14] - Z) - L.near; }
    d = Math.max(0.2, d) * k0 / L.s; let k = -1; const N = L.steps; for (let i = 0; i < N.length; i++) if (N[i].c < d * (i <= L.k ? 1.12 : 0.94)) k = i; else break; if (k !== L.k) { L.k = k; m.geometry = k < 0 ? L.full : N[k].geo; } }
  // and what's smaller than a dot from here (the eyes and teeth of a man across the street, a nail) isn't drawn at all
  if (LEAN.all) return; const k1 = px * 0.95; for (const t of LEAN.tiny) { const o = t.o, c = t.c, e = o.matrixWorld.elements, d = hyp3(e[0] * c.x + e[4] * c.y + e[8] * c.z + e[12] - X, e[1] * c.x + e[5] * c.y + e[9] * c.z + e[13] - Y, e[2] * c.x + e[6] * c.y + e[10] * c.z + e[14] - Z) * k1, off = t.r < d * (t.off ? 1.06 : 1); if (off !== t.off) { t.off = off; o.layers.mask = off ? 0 : t.mask; } }
}
// the shape a shadow's drawn with: no finer than the shadow map can show (c: how coarse, in metres; -1: back to the shape in view)
function leanSwap(c) { for (const m of LEAN.lods) { if (!m.castShadow) continue; const L = m.lod; m.geometry = c >= 0 ? leanCaster(L, c) : L.k < 0 ? L.full : L.steps[L.k].geo; } }
// the plain depth shader is one material for all, and three looks its program up again each time it goes from a plain shape to a skinned or an
// instanced one and back: one each, and it needn't
for (const K of [THREE.SkinnedMesh, THREE.InstancedMesh]) K.prototype.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
function leanCaster(L, c) { let g = L.full; c /= L.s; for (const s of L.steps) if (s.c <= c) g = s.geo; else break; return g; }

// ---- shadows that keep ----
// The near map is drawn in two parts: what stands still goes into a copy of its own, drawn again only when the sun or the view has moved on
// or something still has changed; each frame starts from that copy and only what moves is drawn over it
const NEAR = { rt: null, key: "", last: "", list: [], ver: -1, drawn: 0 };
function leanStillList() { NEAR.list = []; R.scene.traverse(o => { if (o.castShadow && (o.layers.mask & 8)) NEAR.list.push(o); }); }
function leanNear(SM, base, lights, scene, camera, cam3) {
  const sun = SKY.sun, sh = sun.shadow, r = R.renderer; if (NEAR.ver !== LEAN.n) { NEAR.ver = LEAN.n; leanStillList(); }
  let sig = 0, i = 0; for (const o of NEAR.list) { let v = 1; for (let p = o; p; p = p.parent) if (!p.visible) { v = 0; break; } sig = (Math.imul(sig, 31) + v * (i + 7)) | 0; i++; }
  const p = sun.position, q = sun.target.position, key = p.x + "," + p.y + "," + p.z + "," + q.x + "," + q.z + "," + sh.camera.right + "," + sh.mapSize.x + "," + LEAN.n + "," + sig, was = NEAR.last; NEAR.last = key;
  if (key !== was || !R.webgl2 || !sh.map) { base.call(SM, lights, scene, camera); return; } // (on the move: drawn whole, as ever)
  const S = sh.mapSize.x, live = sh.map; if (!NEAR.rt || NEAR.rt.width !== S) { if (NEAR.rt) NEAR.rt.dispose(); NEAR.rt = new THREE.WebGLRenderTarget(S, S, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); NEAR.key = ""; }
  if (NEAR.key !== key) { NEAR.key = key; NEAR.drawn++; sh.map = NEAR.rt; base.call(SM, lights, scene, cam3); sh.map = live; }
  const gl = r.getContext(), P = r.properties, clear = r.clear; for (const o of NEAR.list) o.castShadow = false;
  r.clear = () => { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, P.get(NEAR.rt).__webglFramebuffer); gl.blitFramebuffer(0, 0, S, S, 0, 0, S, S, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, P.get(live).__webglFramebuffer); };
  try { base.call(SM, lights, scene, camera); } finally { r.clear = clear; for (const o of NEAR.list) o.castShadow = true; }
}

// ---- placed only if it's seen ----
// three works out every thing's place in the world each frame, hidden or not. This leaves out what's hidden (it's caught up the moment it
// shows) and what never moves
let POSED = false; // (inside a man whose bones were all put in place by his own update this frame)
function leanPlace(o, force) {
  const a = o.actor; if (a !== undefined) { if (a.held) return; if (a.fresh) { a.fresh = false; o.updateMatrix(); if (o.visible && leanSame(o.matrix.elements, o.matrixWorld.elements)) { const was = POSED; POSED = true; const C = o.children; for (let i = 0, n = C.length; i < n; i++) leanPlace(C[i], false); POSED = was; return; } } }
  if (POSED && !force && o.posed) { if (o.visible) { const C = o.children; for (let i = 0, n = C.length; i < n; i++) leanPlace(C[i], false); } return; }
  if (o.matrixAutoUpdate) o.updateMatrix();
  if (o.matrixWorldNeedsUpdate || force) { if (o.parent === null) o.matrixWorld.copy(o.matrix); else o.matrixWorld.multiplyMatrices(o.parent.matrixWorld, o.matrix); o.matrixWorldNeedsUpdate = false; force = true;
    if (o.isSkinnedMesh) { if (o.bindMode === "attached") o.bindMatrixInverse.copy(o.matrixWorld).invert(); else if (o.bindMode === "detached") o.bindMatrixInverse.copy(o.bindMatrix).invert(); } }
  if (!o.visible) return; const C = o.children; for (let i = 0, n = C.length; i < n; i++) leanPlace(C[i], force);
}
function leanSame(a, b) { for (let i = 0; i < 16; i++) if (Math.abs(a[i] - b[i]) > 1e-9) return false; return true; }

// ---- the people, the horses and what they carry ----
// They move, so how fine they're drawn goes by where each is now. What's tiny on them is listed too, to be left out when it can't be seen
const LEAN_STEPS = [0.00028, 0.0006, 0.0012, 0.0025, 0.005, 0.01, 0.02, 0.045];
async function leanMovers(root, slice = 6) {
  const L = []; root.traverse(o => { if (!o.isMesh || o.isInstancedMesh || o.lod || (o.layers.mask & 16)) return; const g = o.geometry; if (!g.attributes.position || o.userData.fluid || g.attributes.position.usage !== THREE.StaticDrawUsage) return;
    if (!o.isSkinnedMesh) { if (!g.boundingSphere) g.computeBoundingSphere(); const r = g.boundingSphere.radius * o.matrixWorld.getMaxScaleOnAxis(); if (r > 0 && r < 0.2 && !o.tiny) { o.tiny = true; LEAN.tiny.push({ o, r, c: g.boundingSphere.center, off: false, mask: o.layers.mask }); } }
    if (o.userData.brkMesh || !leanPlain(o.material) || !g.attributes.normal || g.morphAttributes.position || g.groups.length || g.drawRange.count !== Infinity || (g.index ? g.index.count : g.attributes.position.count) < 1500) return; L.push(o); });
  let n = 0; for (const o of L) { const g = o.geometry, k = leanScale(o); let S = LEAN_OF.get(g); if (!S) { if (!g.index) leanWeld(g); LEAN_OF.set(g, S = g.index ? leanSteps([g], LEAN_STEPS.map(c => c / k))[0] : []); if (++n % slice === 0) await leanWait(); }
    if (!g.boundingSphere) g.computeBoundingSphere(); leanSet(o, S, null, k, o.isSkinnedMesh ? 2.2 : g.boundingSphere.radius * k); if (o.lod && !o.isSkinnedMesh) o.lod.mid = g.boundingSphere.center; }
}

// ---- at the end of the loading: all of the above, over the town ----
const leanWait = () => new Promise(r => setTimeout(r, 0));
async function leanTown(moves) {
  const scene = R.scene, still = o => (o.layers.mask & 16) && !o.userData.dyn && !moves.has(o), tris = o => { const g = o.geometry, n = (g.index ? g.index.count : g.attributes.position.count) / 3; return o.isInstancedMesh ? n * o.count : n; };
  // the copies of one shape: rocks, cacti, brush, stones
  const steps = new Map(), fieldSteps = g => { if (steps.has(g)) return steps.get(g); let s = []; if (!g.index && !g.morphAttributes.position && !Object.values(g.attributes).some(a => a.isInstancedBufferAttribute)) leanWeld(g); if (g.index && g.index.count > 300) s = leanSteps([g], [0.01, 0.025, 0.06, 0.15, 0.3])[0]; steps.set(g, s); return s; };
  const fieldSet = (q, S) => { if (!S.length) return; let big = 0; for (let i = 0; i < q.count; i++) { q.getMatrixAt(i, _lnM); big = Math.max(big, _lnM.getMaxScaleOnAxis()); } leanSet(q, S.map(s => ({ c: s.c * big, geo: s.geo })), q.cullBall); };
  for (const im of [...scene.children]) { if (!im.isInstancedMesh || !still(im) || im.userData.s0 !== undefined || !im.count) continue; const T = tris(im), plant = im.material.alphaTest > 0 || im.material.transparent, one = T / im.count, S = plant ? [] : fieldSteps(im.geometry);
    const parts = T > 6000 ? leanField(im, 34, Math.max(3, Math.ceil(2500 / one))) : [leanBall(im)], f = PLANTS.fields.indexOf(im); if (f >= 0 && parts[0] !== im) PLANTS.fields.splice(f, 1, ...parts); LEAN.fields.push(...parts);
    parts.forEach(q => fieldSet(q, S)); }
  // and the desert along the getaway's trail
  { const all = []; for (const im of CHASE.scenery || []) { const one = tris(im) / im.count, plant = im.material.alphaTest > 0 || im.material.transparent, S = plant ? [] : fieldSteps(im.geometry), parts = one > 250 && !plant ? leanField(im, 52, Math.max(2, Math.ceil(5000 / one))) : [leanBall(im)]; parts.forEach(q => fieldSet(q, S)); all.push(...parts); } if (CHASE.scenery) CHASE.scenery = all; }
  await leanWait();
  // the merged town, the gallows, the far mesas
  for (const m of [...scene.children]) { if (!m.isMesh || m.isInstancedMesh || m.isSkinnedMesh || !still(m) || !leanPlain(m.material) || m.userData.brkMesh || m.material.side === THREE.BackSide || m.children.length || m.geometry.groups.length || m.geometry.userData.blocks) continue; const T = tris(m); if (T < 1500 || (!m.castShadow && !(m.geometry.attributes.position.count > 100000))) continue;
    m.updateMatrixWorld(true); m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox, span = Math.max(b.max.x - b.min.x, b.max.z - b.min.z), far = span > 600, parts = leanCells(m, far ? 420 : 24, far ? 4000 : 1800); LEAN.cells.push(...parts);
    const st = leanSteps(parts.map(q => q.geometry), far ? [0.5, 1.2] : [0.008, 0.02, 0.05, 0.12]); parts.forEach((q, i) => leanSet(q, st[i], new THREE.Sphere().copy(q.geometry.boundingSphere).applyMatrix4(q.matrixWorld))); await leanWait(); }
  scene.updateMatrixWorld(true); if (HORSE.geo) scene.traverse(o => { if (o.isMesh) for (const k of ["body", "kit"]) if (HORSE.geo[k] && o.geometry === HORSE.geo[k][1]) o.geometry = HORSE.geo[k][0]; }); // (a horse far off was a plainer one already: the steps do that now)
  await leanMovers(scene);
  await leanWait();
  // rays into everything else that's big enough to be worth it
  scene.traverse(o => { if (o.isMesh && !o.isInstancedMesh && !o.userData.dyn) leanBlocks(o); });
  scene.traverse(o => { if ((o.isMesh || o.isLine) && still(o) && !o.children.length && o !== SKY.mesh) { o.updateMatrix(); o.matrixAutoUpdate = false; LEAN.still.push(o); } }); scene.updateMatrixWorld(true);
  LEAN.n++; FAR.dirty = true; scene.matrixWorldAutoUpdate = scene.matrixAutoUpdate = false; if (SIEGE) SIEGE.occ = null;
}
