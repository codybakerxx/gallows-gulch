// ---------- HORSES (v58) ----------
// One horse, modelled for the game (Horse.glb: tools and sources in ASSETS.md) from the measurements of a real quarter horse: 15.3 hands at
// the withers, a skeleton of 33 bones that bends where a horse's does, a mane and a tail laid lock by lock, and a western saddle, blanket
// and bridle fitted to its back. Everything here is in the horse's own frame (its group: metres, y up, nose toward +z, its left side +x).
// The file carries four gaits: a gallop, a walk, standing with a hind foot cocked, and grazing. horsePose blends them by how fast the horse
// is going, and adds what no clip holds: ears that flick, a jaw that chews, a look to the side, a tail on its own weight.
const HORSE = { ready: false, bones: [], id: {}, clip: { duration: 1.5 }, at: {}, geo: {}, tex: {}, stand: null, coats: {} };
const HORSE_POLL = [1.935, 1.055, 0]; // (where the head meets the neck: y, z)

function readHorse(buf) {
  const dv = new DataView(buf), jl = dv.getUint32(12, true), J = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, jl))), o0 = 28 + jl, X = J.extras, out = { X, g: {} };
  const T = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array }, N = { VEC4: 4, VEC2: 2, SCALAR: 1 };
  const raw = i => { const a = J.accessors[i], b = J.bufferViews[a.bufferView]; return new T[a.componentType](buf.slice(o0 + b.byteOffset, o0 + b.byteOffset + b.byteLength), 0, a.count * N[a.type]); };
  for (const m of J.meshes) { const A = m.primitives[0].attributes, P = raw(A.POSITION), Q = raw(A._NRM), U = raw(A._UV), n = P.length / 4, pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3), uv = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) { pos[i * 3 + k] = P[i * 4 + k] / 32767 * X.sc; nrm[i * 3 + k] = Q[i * 4 + k] / 127; } uv[i * 2] = U[i * 2] / 32767 * X.us; uv[i * 2 + 1] = U[i * 2 + 1] / 32767 * X.us; }
    const at = [["position", new THREE.BufferAttribute(pos, 3)], ["normal", new THREE.BufferAttribute(nrm, 3)], ["uv", new THREE.BufferAttribute(uv, 2)], ["skinIndex", new THREE.BufferAttribute(raw(A._SI), 4)], ["skinWeight", new THREE.BufferAttribute(raw(A._SW), 4, true)], ["aEx", new THREE.BufferAttribute(raw(A._EX), 4, true)]];
    out.g[m.name] = m.primitives.map(p => { const g = new THREE.BufferGeometry(); for (const [k, a] of at) g.setAttribute(k, a); g.setIndex(new THREE.BufferAttribute(raw(p.indices), 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.05, -0.1), 2.3); g.boundingBox = new THREE.Box3(new THREE.Vector3(-1, -0.4, -2.2), new THREE.Vector3(1, 2.4, 2)); return g; }); } // (the box and sphere it can reach in any pose)
  return out;
}
// read once: the shapes, the skeleton, the gaits, where a rider and the reins go, and the solid shapes a shot can meet
function prepHorseModel(buf, skins) {
  const { X, g } = readHorse(buf), H = HORSE, n = H.n = X.bones.length; H.bones = X.bones.map(b => b[0]); H.par = X.bones.map(b => b[1] === null ? -1 : b[1]); H.P = new Float32Array(n * 3); X.bones.forEach((b, i) => { H.id[b[0]] = i; H.P.set(b[2], i * 3); });
  H.tail = [...X.tail, [0, X.tail[6][1] - 0.135, X.tail[6][2] + 0.02]]; H.eye = X.eye; H.geo = g;
  H.clips = {}; for (const [k, c] of Object.entries(X.clips)) { const a = new Float32Array(c.n * n); for (const [b, v] of Object.entries(c.a)) for (let i = 0; i < c.n; i++) a[i * n + H.id[b]] = v[i] * Math.PI / 180; H.clips[k] = { n: c.n, a, ty: c.ty, tz: c.tz }; }
  H.tex.n = skins.horse_n; H.tex.hair = skins.horsehair; H.tex.n.encoding = H.tex.hair.encoding = THREE.LinearEncoding; H.tex.n.flipY = false; H.tex.n.needsUpdate = true; H.tex.n.anisotropy = 4; const ht = H.tex.hair; ht.flipY = false; ht.anisotropy = 8; ht.needsUpdate = true;
  // a point that rides on the horse: its place at rest, and the bones that carry the skin nearest it
  const P = g.body[0].attributes.position.array, SI = g.body[0].attributes.skinIndex.array, SW = g.body[0].attributes.skinWeight.array, nv = P.length / 3;
  const pt = (x, y, z) => { let b = 0, bd = 1e9; for (let i = 0; i < nv; i++) { const d = (P[i * 3] - x) ** 2 + (P[i * 3 + 1] - y) ** 2 + (P[i * 3 + 2] - z) ** 2; if (d < bd) { bd = d; b = i; } } const w = [0, 1, 2, 3].map(k => SW[b * 4 + k]), s = w[0] + w[1] + w[2] + w[3]; return { p: [x, y, z], j: [0, 1, 2, 3].map(k => SI[b * 4 + k]), w: w.map(q => q / s) }; };
  const backY = z => { let y = 0; for (let i = 0; i < nv; i++) if (Math.abs(P[i * 3]) < 0.03 && Math.abs(P[i * 3 + 2] - z) < 0.03) y = Math.max(y, P[i * 3 + 1]); return y; };
  H.at = { seat: pt(0, backY(SEAT.z), SEAT.z), fore: pt(0, backY(SEAT.z + 0.45), SEAT.z + 0.45), rear: pt(0, backY(SEAT.z - 0.5), SEAT.z - 0.5) }; for (const [k, x] of [["bitL", 0.057], ["bitR", -0.057]]) H.at[k] = { p: [x, 1.583, 1.306], j: [H.id.head, 0, 0, 0], w: [1, 0, 0, 0] };
  { const neck = new Set(["neck1", "neck2", "neck3", "head", "jaw", "earL", "earR"].map(b => H.id[b])), aLeg = new Float32Array(nv * 4); for (let i = 0; i < nv; i++) { let w = 0, t = 0; for (let k = 0; k < 4; k++) { t += SW[i * 4 + k]; if (neck.has(SI[i * 4 + k])) w += SW[i * 4 + k]; } aLeg[i * 4 + 3] = w / t; } H.stand = { pos: P, aLeg }; } // (as it stands: every point, and how much of it goes with the neck)
  { let r = 0; for (let i = 0; i < nv; i++) if (Math.abs(P[i * 3 + 2] + 0.25) < 0.1 && P[i * 3 + 1] > 1) r = Math.max(r, P[i * 3]); H.halfW = r; } // (half the width of its barrel: how high it lies on its side)
  H.ready = true;
}

// ---- a horse: one skeleton moved by horsePose, and the meshes hung on it ----
const HORSE_ID4 = new THREE.Matrix4(), HORSE_NB = 40; // (33 bones and 7 down the tail)
function horseSkeleton() {
  const S = new THREE.Skeleton(Array.from({ length: HORSE_NB }, () => new THREE.Bone()), Array.from({ length: HORSE_NB }, () => new THREE.Matrix4())); S.update = () => {}; S.computeBoneTexture(); // (the matrices are written by horsePose)
  const n = HORSE.n; return { S, rx: new Float32Array(n), ry: new Float32Array(n), rz: new Float32Array(n), ty: 0, tz: 0, R: new Float64Array(HORSE_NB * 9), O: new Float64Array(HORSE_NB * 3), wg: 0, ww: 0, st: 0, rs: 0, wph: Math.random(), look: 0, ear: [0, 0], earT: rnd(1, 4), earS: 0, earK: 0, br: Math.random() * 6, t: Math.random() * 50, u: { breath: { value: 0 }, wind: { value: new THREE.Vector4() } } };
}
// opt: { saddle: true/false, reins: a function giving where the hands hold them (world), hair: the mane's colour }
function horseMake(color, coat, opt = {}) {
  coat = coat || {}; const grp = new THREE.Group(), sk = horseSkeleton(), put = (geo, mat, cast) => { const m = new THREE.SkinnedMesh(geo, mat); m.bindMode = "detached"; m.bind(sk.S, HORSE_ID4); m.castShadow = cast; m.receiveShadow = true; m.userData.dyn = true; m.raycast = () => {}; grp.add(m); return m; };
  const mesh = put(HORSE.geo.body[0], horseCoatMat(color, coat, sk.u), true), hair = put(HORSE.geo.hair[0], horseHairMat(opt.hair ?? coat.hair ?? 0x1a120c, sk.u), true), kit = opt.saddle !== false ? put(HORSE.geo.kit[0], horseKitMat(), true) : null;
  const act = { time: Math.random() * HORSE.clip.duration, timeScale: 0, getClip: () => HORSE.clip }, H = { grp, mesh, hair, kit, sk, act, mixer: { update(dt) { const d = HORSE.clip.duration; act.time = ((act.time + dt * act.timeScale) % d + d) % d; } }, tack: { opt, back: { y: 1.58, z: SEAT.z, pitch: 0, y0: null }, saddle: kit, reins: null } };
  if (opt.reins) H.tack.reins = horseReins(); R.scene.add(grp); horsePose(H, 0); return H;
}
function horseTackShow(H, on) { const T = H.tack; if (!T) return; H.sk.tail = null; if (T.reins) T.reins.visible = on; } // (its reins, which hang in the world and not on the horse)

// ---- how it moves ----
const _hq = { M: new THREE.Matrix4(), I: new THREE.Matrix4(), v: new THREE.Vector3(), a: new THREE.Vector3(), b: new THREE.Vector3(), c: new THREE.Vector3() };
function horseClip(C, phase, w, rx, only) { // a gait at a phase of its cycle (0 to 1), smoothly between its poses, added at weight w
  const n = HORSE.n, a = C.a; if (C.n === 1) { for (let b = 0; b < n; b++) if (!only || only[b]) rx[b] += a[b] * w * (only ? only[b] : 1); return [C.ty[0], C.tz[0]]; }
  const x = (phase % 1 + 1) % 1 * C.n, i1 = Math.floor(x) % C.n, f = x - Math.floor(x), i0 = (i1 + C.n - 1) % C.n, i2 = (i1 + 1) % C.n, i3 = (i1 + 2) % C.n, f2 = f * f, f3 = f2 * f, k0 = -0.5 * f3 + f2 - 0.5 * f, k1 = 1.5 * f3 - 2.5 * f2 + 1, k2 = -1.5 * f3 + 2 * f2 + 0.5 * f, k3 = 0.5 * f3 - 0.5 * f2;
  for (let b = 0; b < n; b++) rx[b] += (a[i0 * n + b] * k0 + a[i1 * n + b] * k1 + a[i2 * n + b] * k2 + a[i3 * n + b] * k3) * w;
  const s = q => q[i0] * k0 + q[i1] * k1 + q[i2] * k2 + q[i3] * k3; return [s(C.ty), s(C.tz)];
}
// folding as it goes down (k1), then lying on its side (k2): degrees, for the leg under it and the leg over it alike, a little apart
const HORSE_DOWN = { fold: { fore: -46, fcan: 104, fpas: 38, hum: 12, fem: -20, tib: 36, hcan: -30, hpas: 20 }, lie: { L: { hum: 6, fore: -16, fcan: 30, fpas: 24, fem: -10, tib: 8, hcan: -10, hpas: 16 }, R: { hum: 2, fore: -30, fcan: 52, fpas: 30, fem: 6, tib: -4, hcan: 2, hpas: 22 } } };
function horsePose(H, dt) {
  const S = H.sk, C = HORSE.clips, I = HORSE.id, { rx, ry, rz } = S, v = H.v ?? H.act.timeScale * 4.4, F = H.fall, ease = r => Math.min(1, dt * r), still = !S.t0; S.t0 = true; S.t += dt; rx.fill(0); ry.fill(0); rz.fill(0);
  // how much of each gait: gallop above about 3 m/s, a walk below it, standing at rest; standing eases into its stance as the walk dies away
  if (!F) { const g = smoothstep(2.2, 3.6, v), w = smoothstep(0.2, 0.8, v) * (1 - g); S.wg = still ? g : S.wg + (g - S.wg) * ease(5); S.ww = still ? w : S.ww + (w - S.ww) * ease(3.5); S.wph = (S.wph + dt * v / 1.62) % 1; }
  const wg = S.wg, ww = Math.min(S.ww, 1 - wg), ws = 1 - wg - ww, neck = clamp((H.neckA ?? 0.2) / 1.3, -0.1, 1.05), st = smoothstep(0.35, 0.8, neck);
  S.st = still ? st : S.st + (st - S.st) * ease(1.6); S.rs = still ? 1 : S.rs + ((H.rest === false ? 0 : 1) - S.rs) * ease(1.1);
  let ty = 0, tz = 0; const add = (p, w) => { ty += p[0] * w; tz += p[1] * w; };
  if (wg > 0.001) add(horseClip(C.gallop, H.act.time / HORSE.clip.duration, wg, rx), wg); if (ww > 0.001) add(horseClip(C.walk, S.wph, ww, rx), ww);
  if (!HORSE.onlyLegs) { const on = new Float32Array(HORSE.n).fill(1), nk = new Float32Array(HORSE.n); for (const b of ["neck1", "neck2", "neck3", "head"]) { on[I[b]] = 0; nk[I[b]] = 1; } HORSE.onlyLegs = on; HORSE.onlyNeck = nk; }
  if (ws > 0.001) { add(horseClip(C.graze, 0, ws * S.st, rx, HORSE.onlyLegs), ws * S.st); add(horseClip(C.rest, 0, ws * S.rs * (1 - S.st), rx, HORSE.onlyLegs), ws * S.rs * (1 - S.st)); }
  if (!F) horseClip(C.graze, 0, neck * (ws + ww * 0.55), rx, HORSE.onlyNeck);
  // walking, the back sways: the hips swing with the hind legs, the barrel rolls, and the neck counters
  { const a = S.wph * TAU, s = Math.sin(a) * ww, c = Math.cos(a) * ww; ry[I.hips] += 0.045 * s; rz[I.hips] += 0.028 * c; ry[I.chest] -= 0.03 * s; rz[I.back] += 0.018 * c; ry[I.neck1] += 0.03 * s; }
  { const a = H.act.time / HORSE.clip.duration * TAU; rz[I.back] += 0.018 * Math.sin(a) * wg; ry[I.hips] += 0.02 * Math.sin(a + 0.6) * wg; }
  // where it's looking: the bend of the neck to the side, most of it near the poll
  { const want = F ? 0 : (H.look || 0) + clamp(-(H.roll || 0) * 1.6, -0.12, 0.12); S.look += (want - S.look) * ease(2.6); const l = S.look; ry[I.neck1] += l * 0.2; ry[I.neck2] += l * 0.25; ry[I.neck3] += l * 0.25; ry[I.head] += l * 0.3; rz[I.head] += l * 0.12; }
  // ears: forward at rest, half back at the gallop, one or the other turning to a sound; the jaw as it chews
  S.earT -= dt; if (S.earT <= 0) { S.earT = rnd(1.2, 5); S.earS = Math.random() * 3 | 0; S.earK = 1; } S.earK = Math.max(0, S.earK - dt * 1.7); const fl = Math.sin(Math.min(1, (1 - S.earK) * 2.4) * Math.PI) * (S.earK > 0 ? 1 : 0);
  for (const [b, e, k] of [["earL", 1, 0], ["earR", -1, 1]]) { const on = S.earS === 2 || S.earS === k ? fl : 0; ry[I[b]] += e * (0.7 * on + 0.55 * wg); rx[I[b]] -= 0.45 * wg + 0.15 * on; }
  rx[I.jaw] += H.chewA ? Math.max(0, H.chewA) : 0; if (H.chewA) ry[I.jaw] += H.chewA * 0.35;
  rx[I.dock] += 0.42 * wg + 0.1 * ww; // (the tail carried out from the body as it runs)
  if (F) { const { k1, k2, side } = F, D = HORSE_DOWN, r = Math.PI / 180; ty *= 1 - k2; tz *= 1 - k2;
    for (let b = 0; b < HORSE.n; b++) { rx[b] *= 1 - Math.max(k1 * 0.8, k2); ry[b] *= 1 - k2; rz[b] *= 1 - k2; }
    for (const s of ["L", "R"]) { const lie = D.lie[side > 0 ? s : s === "L" ? "R" : "L"], over = (s === "L") === (side > 0); for (const q in D.fold) rx[I[q + s]] += r * (D.fold[q] * k1 * (1 - k2) + lie[q] * k2); if (over) { rz[I["hum" + s]] -= side * 0.2 * k2; rz[I["fem" + s]] -= side * 0.2 * k2; } }
    for (const [b, a, e] of [["neck1", 0.16, 0.12], ["neck2", 0.1, 0.1], ["neck3", 0.04, 0.06], ["head", -0.1, 0.05]]) { rx[I[b]] += k1 * (1 - k2) * 0.12 + a * k2; ry[I[b]] -= side * e * k2; } }
  S.ty = ty; S.tz = tz; horseFK(S);
  // breathing: the flanks fill and empty, slow at rest, with the stride at a gallop
  S.br += dt * (F ? 0 : lerp(1.5, 11, wg)); S.u.breath.value = F ? 0 : (0.5 + 0.5 * Math.sin(S.br)) * lerp(0.007, 0.011, wg) * (H.kit ? 0.35 : 1);
  { const pace = F ? 0 : clamp(v / 12, 0, 1); S.pace = lerp(S.pace ?? pace, pace, ease(3)); S.u.wind.value.set(S.t % 1000, S.pace, H.act.time / HORSE.clip.duration * TAU, 0); }
  horseTail(H, dt); if (S.S.boneTexture) S.S.boneTexture.needsUpdate = true;
}
function horseFK(S) { // each bone turned about its joint, on the bone it hangs from (rx, then ry, then rz)
  const { R: Q, O, rx, ry, rz } = S, P = HORSE.P, par = HORSE.par, M = S.S.boneMatrices, n = HORSE.n;
  for (let b = 0; b < n; b++) { const c = Math.cos(rx[b]), s = Math.sin(rx[b]); let a = 1, d = 0, e = 0, f = 0, g = c, h = -s, i = 0, j = s, k = c;
    if (ry[b] || rz[b]) { const cy = Math.cos(ry[b]), sy = Math.sin(ry[b]), cz = Math.cos(rz[b]), sz = Math.sin(rz[b]); a = cz * cy; d = cz * sy * s - sz * c; e = cz * sy * c + sz * s; f = sz * cy; g = sz * sy * s + cz * c; h = sz * sy * c - cz * s; i = -sy; j = cy * s; k = cy * c; }
    const o = b * 9, q = b * 3, p = par[b]; let ox, oy, oz, px = P[q], py = P[q + 1], pz = P[q + 2];
    if (p < 0) { Q[o] = a; Q[o + 1] = d; Q[o + 2] = e; Q[o + 3] = f; Q[o + 4] = g; Q[o + 5] = h; Q[o + 6] = i; Q[o + 7] = j; Q[o + 8] = k; ox = px; oy = py + S.ty; oz = pz + S.tz; }
    else { const u = p * 9, w = p * 3, x = px - P[w], y = py - P[w + 1], z = pz - P[w + 2]; for (let r = 0; r < 3; r++) { const A = Q[u + r * 3], B = Q[u + r * 3 + 1], D = Q[u + r * 3 + 2]; Q[o + r * 3] = A * a + B * f + D * i; Q[o + r * 3 + 1] = A * d + B * g + D * j; Q[o + r * 3 + 2] = A * e + B * h + D * k; }
      ox = O[w] + Q[u] * x + Q[u + 1] * y + Q[u + 2] * z; oy = O[w + 1] + Q[u + 3] * x + Q[u + 4] * y + Q[u + 5] * z; oz = O[w + 2] + Q[u + 6] * x + Q[u + 7] * y + Q[u + 8] * z; }
    O[q] = ox; O[q + 1] = oy; O[q + 2] = oz; horseBoneMat(M, b, Q, o, ox, oy, oz, px, py, pz); }
}
function horseBoneMat(M, b, Q, o, ox, oy, oz, px, py, pz) { const m = b * 16; M[m] = Q[o]; M[m + 1] = Q[o + 3]; M[m + 2] = Q[o + 6]; M[m + 3] = 0; M[m + 4] = Q[o + 1]; M[m + 5] = Q[o + 4]; M[m + 6] = Q[o + 7]; M[m + 7] = 0; M[m + 8] = Q[o + 2]; M[m + 9] = Q[o + 5]; M[m + 10] = Q[o + 8]; M[m + 11] = 0;
  M[m + 12] = ox - (Q[o] * px + Q[o + 1] * py + Q[o + 2] * pz); M[m + 13] = oy - (Q[o + 3] * px + Q[o + 4] * py + Q[o + 5] * pz); M[m + 14] = oz - (Q[o + 6] * px + Q[o + 7] * py + Q[o + 8] * pz); M[m + 15] = 1; }
// a point that rides on the horse, as it is this frame, in the horse's own frame
function horsePt(H, at, out) { const M = H.sk.S.boneMatrices, [x, y, z] = at.p; let X = 0, Y = 0, Z = 0;
  for (let k = 0; k < 4; k++) { const w = at.w[k]; if (!w) continue; const m = at.j[k] * 16; X += w * (M[m] * x + M[m + 4] * y + M[m + 8] * z + M[m + 12]); Y += w * (M[m + 1] * x + M[m + 5] * y + M[m + 9] * z + M[m + 13]); Z += w * (M[m + 2] * x + M[m + 6] * y + M[m + 10] * z + M[m + 14]); }
  return out.set(X, Y, Z); }
// the tail: a chain of eight points hung from the dock, moved as hair is by its weight, the air it's dragged through and the swish of the
// dock; its bones follow it. It's kept in the world, so it streams out behind at a gallop and swings wide on a turn
function horseTail(H, dt) {
  const S = H.sk, T = HORSE.tail, P = HORSE.P, D = HORSE.id.dock, Q = S.R, O = S.O, M = H.grp.matrixWorld.elements, d9 = D * 9, d3 = D * 3, N = 8, L = _hq;
  const rest = S.tr || (S.tr = new Float64Array(24)), dx = P[d3], dy = P[d3 + 1], dz = P[d3 + 2]; // (where the points would be if the tail just went with the dock, in the horse's frame)
  for (let k = 0; k < N; k++) { const x = T[k][0] - dx, y = T[k][1] - dy, z = T[k][2] - dz; for (let r = 0; r < 3; r++) rest[k * 3 + r] = O[d3 + r] + Q[d9 + r * 3] * x + Q[d9 + r * 3 + 1] * y + Q[d9 + r * 3 + 2] * z; }
  const toW = (x, y, z, o, a) => { o[a] = M[0] * x + M[4] * y + M[8] * z + M[12]; o[a + 1] = M[1] * x + M[5] * y + M[9] * z + M[13]; o[a + 2] = M[2] * x + M[6] * y + M[10] * z + M[14]; }, w = S.tw || (S.tw = new Float64Array(24)); for (let k = 0; k < N; k++) toW(rest[k * 3], rest[k * 3 + 1], rest[k * 3 + 2], w, k * 3);
  let C = S.tail; if (C && hyp3(C.p[0] - w[0], C.p[1] - w[1], C.p[2] - w[2]) > 2.5) C = S.tail = null; if (!C) { C = S.tail = { p: Float64Array.from(w), q: Float64Array.from(w), r0: Float64Array.from(w.subarray(0, 3)) }; }
  const p = C.p, q = C.q; L.I.copy(H.grp.matrixWorld).invert(); const E = L.I.elements;
  if (dt > 0) { const n = Math.min(5, Math.max(1, Math.ceil(dt * 75))), h = dt / n, damp = Math.exp(-1.7 * h), sw = H.swish > 0 ? Math.sin(H.swish * 9) * 34 * Math.min(1, H.swish * 3) : 0, ax = sw * M[0], ay = sw * M[1], az = sw * M[2], gy = H.grp.position.y + 0.04, r0 = C.r0, down = !!H.fall;
    for (let s = 1; s <= n; s++) { const f = s / n; for (let a = 0; a < 3; a++) { q[a] = p[a]; p[a] = r0[a] + (w[a] - r0[a]) * f; }
      for (let k = 1; k < N; k++) { const i = k * 3, stiff = down ? 0 : 95 * Math.exp(-k * 0.95), sk = Math.min(1, k / 3) * (k < 6 ? 1 : 0.6); // (stiff at the dock, loose past it)
        for (let a = 0; a < 3; a++) { const v = (p[i + a] - q[i + a]) * damp, acc = (a === 1 ? -9.81 + ay * sk : (a ? az : ax) * sk) + (w[i + a] - p[i + a]) * stiff; q[i + a] = p[i + a]; p[i + a] += v + acc * h * h; }
        const len = hyp3(T[k][0] - T[k - 1][0], T[k][1] - T[k - 1][1], T[k][2] - T[k - 1][2]); let x = p[i] - p[i - 3], y = p[i + 1] - p[i - 2], z = p[i + 2] - p[i - 1], l = hyp3(x, y, z) || 1e-6; p[i] = p[i - 3] + x / l * len; p[i + 1] = p[i - 2] + y / l * len; p[i + 2] = p[i - 1] + z / l * len;
        // never through its own hindquarters, or the ground
        const lx = E[0] * p[i] + E[4] * p[i + 1] + E[8] * p[i + 2] + E[12], ly = E[1] * p[i] + E[5] * p[i + 1] + E[9] * p[i + 2] + E[13], lz = E[2] * p[i] + E[6] * p[i + 1] + E[10] * p[i + 2] + E[14], lim = -1.115 - 0.02 * k + Math.max(0, Math.abs(lx) - 0.16) * 0.9;
        if (lz > lim && ly > 0.5 && Math.abs(lx) < 0.4) { const m = lim - lz; p[i] += M[8] * m; p[i + 1] += M[9] * m; p[i + 2] += M[10] * m; } if (p[i + 1] < gy) { p[i + 1] = gy; q[i] += (p[i] - q[i]) * 0.5; q[i + 2] += (p[i + 2] - q[i + 2]) * 0.5; } } }
    r0[0] = w[0]; r0[1] = w[1]; r0[2] = w[2]; }
  // the bones: each turned from the way its length of tail lies at rest to the way it lies now
  const R9 = L.r9 || (L.r9 = new Float64Array(9)), B = S.S.boneMatrices, loc = L.loc || (L.loc = new Float64Array(24)); for (let k = 0; k < N; k++) { const i = k * 3; for (let r = 0; r < 3; r++) loc[i + r] = E[r] * p[i] + E[r + 4] * p[i + 1] + E[r + 8] * p[i + 2] + E[r + 12]; }
  for (let k = 0; k < 7; k++) { const i = k * 3; L.a.set(rest[i + 3] - rest[i], rest[i + 4] - rest[i + 1], rest[i + 5] - rest[i + 2]).normalize(); L.b.set(loc[i + 3] - loc[i], loc[i + 4] - loc[i + 1], loc[i + 5] - loc[i + 2]).normalize();
    const vx = L.a.y * L.b.z - L.a.z * L.b.y, vy = L.a.z * L.b.x - L.a.x * L.b.z, vz = L.a.x * L.b.y - L.a.y * L.b.x, c = Math.max(-0.98, L.a.dot(L.b)), u = 1 / (1 + c); // (the shortest turn from one to the other)
    const A = [c + vx * vx * u, vx * vy * u - vz, vx * vz * u + vy, vy * vx * u + vz, c + vy * vy * u, vy * vz * u - vx, vz * vx * u - vy, vz * vy * u + vx, c + vz * vz * u];
    for (let r = 0; r < 3; r++) for (let s = 0; s < 3; s++) R9[r * 3 + s] = A[r * 3] * Q[d9 + s] + A[r * 3 + 1] * Q[d9 + 3 + s] + A[r * 3 + 2] * Q[d9 + 6 + s];
    horseBoneMat(B, HORSE.n + k, R9, 0, loc[i], loc[i + 1], loc[i + 2], T[k][0], T[k][1], T[k][2]); }
}

// each frame, once the horse has been put where it is: its pose, how its back lies (a rider sits on it as it is), the reins, how finely it's drawn
const _ht = new THREE.Vector3(), _ht2 = new THREE.Vector3(), _ht3 = new THREE.Vector3(), _ht4 = new THREE.Vector3(), _ht5 = new THREE.Vector3(), _ht6 = new THREE.Vector3();
function horseTackUpdate(H, dt) {
  const T = H.tack; if (!T || !H.grp.visible) return; horsePose(H, dt); const A = HORSE.at, B = T.back, s = horsePt(H, A.seat, _ht), f = horsePt(H, A.fore, _ht2), r = horsePt(H, A.rear, _ht3);
  B.y = s.y; B.z = s.z; B.pitch = Math.atan2(f.y - r.y, f.z - r.z); if (B.y0 === null) B.y0 = B.y; B.y0 += (B.y - B.y0) * Math.min(1, dt * 1.5);
  { const far = H.grp.position.distanceToSquared(R.camera.position) > (R.tier === "low" ? 49 : R.tier === "medium" ? 169 : 400) * (60 / Math.max(20, R.camera.fov)); if (far !== H.sk.far) { H.sk.far = far; if (!H.mesh.lod) H.mesh.geometry = HORSE.geo.body[far ? 1 : 0]; if (H.kit && !H.kit.lod) H.kit.geometry = HORSE.geo.kit[far ? 1 : 0]; } }
  if (T.reins && T.reins.visible) horseReinsLay(H, T);
}
// the reins: two flat straps of leather from the hands (or the rail it's tied to) to the bit, hanging in a curve that slackens and lifts with the stride
function horseReins() {
  const S = 16, n = (S + 1) * 4 * 2, g = new THREE.BufferGeometry(), ix = [], uv = new Float32Array(n * 2); // (four corners to each cross-section)
  for (let r = 0; r < 2; r++) for (let k = 0; k <= S; k++) { const a = (r * (S + 1) + k) * 4; for (let c = 0; c < 4; c++) { uv[(a + c) * 2] = [0, 0.06, 0.06, 0][c]; uv[(a + c) * 2 + 1] = k / S * 3; if (k < S) { const d = (c + 1) % 4; ix.push(a + c, a + d, a + c + 4, a + d, a + d + 4, a + c + 4); } } }
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); g.setIndex(ix);
  const m = new THREE.Mesh(g, HORSE.reinMat || (HORSE.reinMat = new THREE.MeshStandardMaterial({ color: toLin(0x4a2f1c), map: hideTex(1.4).map, normalMap: hideTex(1.4).normalMap, roughness: 0.62, side: THREE.DoubleSide }))); m.frustumCulled = false; m.castShadow = true; m.userData.dyn = m.userData.fluid = true; m.raycast = () => {}; m.visible = false; R.scene.add(m); return m;
}
function horseReinsLay(H, T) {
  const hand = T.opt.reins(_ht4), g = T.reins.geometry, P = g.attributes.position.array, N = g.attributes.normal.array, S = 16, A = HORSE.at, len = T.opt.reinLen || 0, ph = H.act.time / HORSE.clip.duration * TAU, sd = _ht5.set(1, 0, 0).transformDirection(H.grp.matrixWorld);
  const sx = sd.x, sy = sd.y, sz = sd.z; for (let r = 0; r < 2; r++) { const e = r ? -1 : 1, bit = H.grp.localToWorld(horsePt(H, r ? A.bitR : A.bitL, _ht)), hx = hand.x + sd.x * 0.045 * e, hy = hand.y + sd.y * 0.045 * e, hz = hand.z + sd.z * 0.045 * e, dx = bit.x - hx, dy = bit.y - hy, dz = bit.z - hz, L = hyp3(dx, dy, dz);
    const sag = len > L ? Math.min(0.6, Math.sqrt(len * len - L * L) * 0.55) : L * (0.07 + 0.035 * Math.sin(ph * 2 + e * 0.4) * H.sk.wg), out = 0.05 * e * (len ? 0.5 : 1); // (slack, or held; a little wide of the neck)
    for (let k = 0; k <= S; k++) { const t = k / S, b = Math.sin(t * Math.PI), x = hx + dx * t + sx * out * b, y = hy + dy * t - b * sag, z = hz + dz * t + sz * out * b, ty = dy / S - Math.cos(t * Math.PI) * Math.PI / S * sag, l = Math.sqrt((dx * dx + dz * dz) / (S * S) + ty * ty) || 1, tx = dx / S / l, tyy = ty / l, tz = dz / S / l; // (flat to the neck: its width across the hang, its thin way to the side)
      let nx = sx, ny = sy, nz = sz; const q = nx * tx + ny * tyy + nz * tz; nx -= tx * q; ny -= tyy * q; nz -= tz * q; const nl = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1; nx /= nl; ny /= nl; nz /= nl; const wx = tyy * nz - tz * ny, wy = tz * nx - tx * nz, wz = tx * ny - tyy * nx, a = (r * (S + 1) + k) * 4;
      for (let c = 0; c < 4; c++) { const u = c === 0 || c === 3 ? -0.009 : 0.009, w = c < 2 ? 0.0018 : -0.0018, i = (a + c) * 3; P[i] = x + wx * u + nx * w; P[i + 1] = y + wy * u + ny * w; P[i + 2] = z + wz * u + nz * w; const s = c < 2 ? 0.85 : -0.85, f = u > 0 ? 0.5 : -0.5; N[i] = nx * s + wx * f; N[i + 1] = ny * s + wy * f; N[i + 2] = nz * s + wz * f; } } }
  g.attributes.position.needsUpdate = true; g.attributes.normal.needsUpdate = true;
}

// ---- the coat ----
// Painted in the horse's own frame, so it rides with it: the base colour, darker along the back and uneven; hair that lies back along the body
// and down the legs, as fine streaks in the colour and in the surface (faded out where they'd be finer than a pixel); the points (legs, muzzle,
// ear tips) in their own colour; white socks and a blaze; hooves; wet eyes. The muscles, veins and creases are in the normal map, baked from a
// far finer model, with how much light reaches in as its third channel. Per horse: coat = { points: 0-1, pointCol, blaze: 0-1, dapple: 0-1,
// socks: [near fore, off fore, near hind, off hind] (m up the leg) }
// a coat's colour as hair shows it: dusty and greyed, never a paint's red or gold
function furCol(hex, k, top = 1) { const c = toLin(hex), l = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b; c.lerp(new THREE.Color(l * 1.25, l * 1.02, l * 0.8), 0.4).multiplyScalar(k); return c.multiplyScalar(Math.min(1, top / Math.max(c.r, 1e-4))); }
function horseCoatMat(color, coat, u) {
  const base = furCol(color, 1.35), m = new THREE.MeshPhysicalMaterial({ color: base, normalMap: HORSE.tex.n, side: THREE.DoubleSide, shadowSide: THREE.DoubleSide, roughness: 0.58, sheen: 0.22, sheenRoughness: 0.5, sheenColor: base.clone().multiplyScalar(1.2) });
  m.userData.coat = Object.assign({ points: 1, pointCol: 0x0c0907, blaze: 0, dapple: 0, socks: [0, 0, 0, 0] }, coat); m.userData.U = u; m.onBeforeCompile = horseCoatCompile; m.customProgramCacheKey = () => "gulchHorse58"; return m;
}
function horseCoatCompile(sh) {
  const c = this.userData.coat || {}, U = this.userData.U, E = HORSE.eye.map(v => v.toFixed(4)); sh.uniforms.uBreath = U ? U.breath : { value: 0 };
  sh.uniforms.uCoatA = { value: new THREE.Vector4(c.points ?? 1, c.blaze || 0, c.dapple || 0, 0) }; sh.uniforms.uSocks = { value: new THREE.Vector4(...(c.socks || [0, 0, 0, 0])) }; sh.uniforms.uPointCol = { value: furCol(c.pointCol ?? 0x0c0907, 1.15) };
  sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute vec4 aEx; varying vec3 vHp; varying float vEye; uniform float uBreath;")
    .replace("#include <begin_vertex>", `#include <begin_vertex>
      vHp = position; vEye = aEx.x; { float bl = smoothstep(-0.95, -0.55, position.z) * smoothstep(0.3, 0.0, position.z) * smoothstep(0.85, 1.0, position.y) * smoothstep(1.5, 1.3, position.y) * smoothstep(0.08, 0.2, abs(position.x)); transformed += normal * uBreath * bl; }`); // (it breathes)
  sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>
    uniform vec4 uCoatA; uniform vec4 uSocks; uniform vec3 uPointCol; varying vec3 vHp; varying float vEye;
    float hh3(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
    float vn3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(mix(hh3(i), hh3(i + vec3(1.0, 0.0, 0.0)), f.x), mix(hh3(i + vec3(0.0, 1.0, 0.0)), hh3(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
                 mix(mix(hh3(i + vec3(0.0, 0.0, 1.0)), hh3(i + vec3(1.0, 0.0, 1.0)), f.x), mix(hh3(i + vec3(0.0, 1.0, 1.0)), hh3(i + vec3(1.0)), f.x), f.y), f.z); }
    float cell3(vec3 p) { vec3 i = floor(p), f = fract(p); float d = 9.0;
      for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec3 o = vec3(float(x), float(y), float(z)), r = o + 0.15 + 0.7 * vec3(hh3(i + o), hh3(i + o + 17.1), hh3(i + o + 31.7)) - f; d = min(d, dot(r, r)); }
      return sqrt(d); }`)
    .replace("#include <map_fragment>", `#include <map_fragment>
      vec3 hp = vHp, hN = texture2D(normalMap, vUv).xyz; float low = hp.y, ax = abs(hp.x), hAO = hN.z, eye = step(0.5, vEye);
      vec2 hd = hp.yz - vec2(1.935, 1.055); float hs = dot(hd, vec2(-0.735, 0.678)), hn = dot(hd, vec2(0.678, 0.735)), onHead = smoothstep(-0.04, 0.03, hs) * step(1.0, hp.z) * smoothstep(-0.26, -0.2, hn); // (along the head from the poll, and out of the face)
      float m1 = vn3(hp * 3.1) + 0.5 * vn3(hp * 7.3 + 11.0), top = smoothstep(1.2, 1.62, hp.y) * smoothstep(1.0, 0.7, hp.z); // (uneven; darker over the back)
      vec3 coat = diffuseColor.rgb * (0.80 + 0.26 * m1) * (1.0 - 0.24 * top) * (1.0 + 0.16 * smoothstep(1.1, 0.95, hp.y) * smoothstep(0.75, 0.95, low));
      if (uCoatA.z > 0.0) { float dp = smoothstep(0.25, 0.7, cell3((hp + 0.03 * vec3(vn3(hp * 9.0), vn3(hp * 9.0 + 7.0), vn3(hp * 9.0 + 13.0))) * vec3(17.0, 19.0, 15.0)) + (vn3(hp * 60.0) - 0.5) * 0.3) * smoothstep(0.65, 1.0, low) * smoothstep(0.9, 0.5, hp.z);
        coat = mix(coat, coat * mix(1.13, 0.78, dp) * mix(1.0, 0.92, vn3(hp * 5.0)), uCoatA.z * smoothstep(0.6, 0.95, low)); }
      float legness = smoothstep(1.0, 0.75, low) * (1.0 - onHead); // (hair runs down the legs, back along the body; streaks 4 mm by 3 cm)
      vec3 qs = hp * mix(vec3(240.0, 240.0, 34.0), vec3(240.0, 34.0, 240.0), legness);
      float hf = clamp(1.7 - length(fwidth(qs)) * 1.2, 0.0, 1.0), strk = vn3(qs) * 0.65 + vn3(qs * 2.03 + 5.0) * 0.35 - 0.5;
      coat *= 1.0 + strk * 0.34 * hf;
      float edge = (vn3(hp * 23.0) - 0.5) * 0.1, muz = smoothstep(0.36, 0.45, hs + edge * 0.4) * onHead, tips = smoothstep(2.0, 2.08, hp.y), rims = smoothstep(0.052, 0.024, length(vec3(ax, hp.yz) - vec3(${E.join(", ")}))) * onHead;
      float pts = max(max(smoothstep(0.62, 0.36, low + edge * 1.4), tips), max(muz * 0.92, rims * 0.8)) * mix(uCoatA.x, 1.0, 0.35 * max(muz, rims));
      coat = mix(coat, uPointCol * (0.75 + 0.45 * m1) * (1.0 + strk * 0.36 * hf), pts);
      float skin = smoothstep(0.455, 0.50, hs) * onHead; coat = mix(coat, vec3(0.035, 0.028, 0.027) * (0.8 + 0.5 * m1), skin * 0.75); // (bare skin at the lips and nostrils)
      float nearS = step(0.0, hp.x), fore = step(-0.1, hp.z), sockH = dot(vec4(nearS * fore, (1.0 - nearS) * fore, nearS * (1.0 - fore), (1.0 - nearS) * (1.0 - fore)), uSocks);
      float hoof = smoothstep(0.094, 0.082, low + (vn3(hp * 90.0) - 0.5) * 0.008), sock = sockH > 0.01 ? smoothstep(sockH + 0.02, sockH - 0.02, low + (vn3(hp * 38.0) - 0.5) * 0.07) * (1.0 - hoof) : 0.0;
      vec3 white = vec3(0.60, 0.555, 0.49) * (0.86 + 0.16 * m1) * (1.0 + strk * 0.16 * hf);
      coat = mix(coat, white, sock);
      float bw = mix(0.034, 0.02, smoothstep(0.17, 0.27, hs)) + 0.012 * smoothstep(0.38, 0.48, hs) + (vn3(hp * 26.0) - 0.5) * 0.014, blaze = smoothstep(bw + 0.004, bw - 0.004, ax) * smoothstep(0.125, 0.15, hs + edge * 0.2) * smoothstep(0.0, 0.03, hn) * step(1.0, hp.z) * uCoatA.y; coat = mix(coat, white, blaze); // (from between the eyes down to the nose)
      coat = mix(coat, vec3(0.30, 0.225, 0.15), 0.34 * smoothstep(0.55, 0.05, low) * (0.35 + 0.65 * vn3(hp * vec3(14.0, 5.0, 14.0))) * (1.0 - hoof * 0.4)); // (the dust it has been walking in)
      { float a = atan(hp.x - 0.147 * sign(hp.x), hp.z - (hp.z > -0.1 ? 0.40 : -0.86)); vec3 horn = mix(vec3(0.045, 0.036, 0.029), vec3(0.21, 0.165, 0.115), step(0.01, sockH)); coat = mix(coat, horn * (0.75 + 0.5 * vn3(vec3(a * 14.0, low * 60.0, 3.0))) * (0.8 + 0.4 * vn3(vec3(a * 70.0, low * 6.0, 9.0))), hoof); } // (hooves: horn, ringed and grained, pale under a white sock)
      float irisK = 0.0, pupil = 0.0; if (eye > 0.5) { vec3 e = (vec3(ax, hp.yz) - vec3(${E.join(", ")})) / 0.0205, o = normalize(vec3(0.93, 0.05, 0.36)), t1 = normalize(cross(vec3(0.0, 1.0, 0.0), o)), t2 = cross(o, t1); vec2 q = vec2(dot(e, t1), dot(e, t2)); // (a wide brown iris with a level oval pupil)
        float rr = length(q); irisK = smoothstep(0.92, 0.80, rr); pupil = smoothstep(1.06, 0.92, length(q / vec2(0.50, 0.27)));
        float fib = vn3(vec3(atan(q.y, q.x) * 9.0, rr * 5.0, 1.0)); coat = mix(vec3(0.05, 0.04, 0.035), mix(vec3(0.075, 0.034, 0.014), vec3(0.034, 0.015, 0.007), smoothstep(0.45, 0.85, rr)) * (0.7 + 0.7 * fib), irisK); coat = mix(coat, vec3(0.0035, 0.004, 0.006), pupil); }
      float cavK = 1.0 - hAO; if (eye < 0.5) coat *= mix(1.0, 0.62, cavK);
      diffuseColor.rgb = coat;`)
    .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
      roughnessFactor = clamp(roughnessFactor * (1.0 - 0.2 * strk * hf) + 0.18 * cavK + 0.2 * smoothstep(0.5, 0.1, low), 0.0, 1.0); roughnessFactor = mix(roughnessFactor, 0.45, hoof); roughnessFactor = mix(roughnessFactor, 0.4, skin); roughnessFactor = mix(roughnessFactor, 0.045, eye);`)
    .replace("#include <normal_fragment_maps>", `
      normal = geometryNormal = normalize(vNormal); // (both sides are drawn, lit as the outside: where skin creases behind an elbow, the fold must not show as a cut)
      if (eye < 0.5) { vec3 mapN = vec3(hN.xy * 2.0 - 1.0, 0.0); mapN.z = sqrt(max(0.05, 1.0 - dot(mapN.xy, mapN.xy))); normal = perturbNormal2Arb(-vViewPosition, normal, mapN, 1.0);
        float hb = strk * hf * 0.0006 + (vn3(hp * 9.0) - 0.5) * 0.0012;
        vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx);
        float fd = dot(sx, r1); vec3 gr = sign(fd) * (dFdx(hb) * r1 + dFdy(hb) * r2); normal = normalize(abs(fd) * normal - gr); }`)
    .replace("#include <lights_fragment_begin>", `#ifdef USE_SHEEN\nmaterial.sheenColor *= (1.0 - max(eye, max(hoof, skin))) * mix(1.0, 0.35, pts) * mix(0.3, 1.0, hAO); material.sheenColor = mix(material.sheenColor, vec3(0.5), sock * 0.3 + blaze * 0.3);\n#endif\n#include <lights_fragment_begin>`)
    .replace("#include <aomap_fragment>", "#include <aomap_fragment>\n{ float ao = eye > 0.5 ? 0.75 : mix(0.35, 1.0, hAO); reflectedLight.indirectDiffuse *= ao; reflectedLight.indirectSpecular *= ao * ao; reflectedLight.directDiffuse *= mix(0.8, 1.0, ao); }");
}
// ---- the mane, the forelock and the tail: locks of coarse hair (horsehair.webp: how light a strand is, which strand, how deep it lies, how much is there) ----
function horseHairMat(color, u) {
  const m = new THREE.MeshStandardMaterial({ map: HORSE.tex.hair, color: 0xffffff, roughness: 0.55, side: THREE.DoubleSide, alphaTest: 0.3, alphaToCoverage: true }), strand = { value: furCol(color, 1.9, 0.5).addScalar(0.005) };
  m.onBeforeCompile = sh => { sh.uniforms.strand = strand; sh.uniforms.uWind = u.wind;
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute vec4 aEx; varying vec4 vEx; varying vec3 vHairT; uniform vec4 uWind;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        vEx = aEx; { float kind = floor(aEx.z * 255.0 + 0.5), s = aEx.x, id = aEx.y * 6.2832, mane = kind == 1.0 ? 0.0 : 1.0; // (the mane lifts off the neck and lies back in the wind of its going, each lock in its own time; standing, a breath of air stirs it)
          float w = sin(uWind.z * 2.0 + id - aEx.w * 2.2), g = sin(uWind.x * 1.7 + id * 1.3 + position.z * 3.0);
          transformed += mane * s * (normal * (uWind.y * (0.085 + 0.055 * w) + 0.006 * g) + vec3(0.0, uWind.y * (0.05 + 0.05 * w), -uWind.y * (0.10 + 0.03 * w) + 0.006 * g));
          transformed += (1.0 - mane) * s * vec3(0.020 * sin(uWind.x * 2.3 + id) * (0.3 + uWind.y), 0.0, 0.0) * aEx.w; }`);
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec4 vEx; uniform vec3 strand; float hairA = 1.0; float hl = 0.0; float hAO2 = 1.0;")
      .replace("#include <map_fragment>", `
        { vec4 hs = texture2D(map, vUv); vec2 tu = vUv * vec2(1024.0, 512.0); float md = max(dot(dFdx(tu), dFdx(tu)), dot(dFdy(tu), dFdy(tu))); hs.a *= 1.0 + 0.24 * max(0.0, 0.5 * log2(max(md, 1e-6))); // (kept from vanishing as it's drawn smaller)
          diffuseColor.a = hs.a; hairA = clamp((hs.a - 0.3) / max(fwidth(hs.a), 0.08) + 0.5, 0.0, 1.0); hl = hs.r; hAO2 = mix(0.62, 1.0, hs.b) * mix(0.7, 1.0, smoothstep(0.0, 0.16, vEx.w));
          diffuseColor.rgb = mix(strand, strand * vec3(1.55, 1.4, 1.25) + 0.006, smoothstep(0.55, 1.0, vEx.w) * 0.6) * (0.35 + 1.5 * hl) * (0.72 + 0.56 * hs.g) * mix(0.55, 1.0, hAO2); } // (bleached a little at the ends)`)
      .replace("#include <lights_fragment_begin>", `
        #define LIT_BEHIND
        vec3 hT; { vec3 dp1 = dFdx(-vViewPosition), dp2 = dFdy(-vViewPosition); vec2 d1 = dFdx(vUv), d2 = dFdy(vUv); hT = normalize(dp1 * d2.x - dp2 * d1.x + vec3(1e-6)); }
        ${THREE.ShaderChunk.lights_fragment_begin.replace(/directLight\.color \*= (all\( bvec2\( directLight\.visible, receiveShadow \) \) \? getShadow\( directionalShadowMap[^;]*);/, "directLight.color *= mix(0.3, 1.0, $1);")}
        #if NUM_DIR_LIGHTS > 0
        { vec3 hL = directionalLights[0].direction, hH = normalize(hL + geometry.viewDir); float sh1 = dot(normalize(hT + normal * (0.14 * (hl - 0.4))), hH), sh2 = dot(normalize(hT - normal * 0.18), hH), lit = clamp(dot(normal, hL) * 0.7 + 0.4, 0.0, 1.0) * hAO2;
          float k1 = pow(max(1.0 - sh1 * sh1, 0.0), 70.0), k2 = pow(max(1.0 - sh2 * sh2, 0.0), 14.0);
          #if NUM_DIR_LIGHT_SHADOWS > 0
            lit *= length(directLight.color) / max(length(directionalLights[0].color), 1e-3);
          #endif
          reflectedLight.directSpecular += directionalLights[0].color * lit * (k1 * 0.05 + k2 * 0.42 * strand * (0.5 + hl)); }
        #endif`)
      .replace("#include <aomap_fragment>", "#include <aomap_fragment>\nreflectedLight.indirectSpecular *= 0.3 * hAO2; reflectedLight.indirectDiffuse *= mix(0.4, 1.0, hAO2); reflectedLight.directSpecular *= hAO2;")
      .replace("#include <dithering_fragment>", "#include <dithering_fragment>\ngl_FragColor.a = max(hairA, 0.62);"); };
  m.customProgramCacheKey = () => "gulchHorseHair58b"; return m;
}
// ---- the saddle, its blanket and the bridle: what each part is made of is in aEx (0 leather, 1 iron, 2 the stirrups' wood, 3 wool, 4 the mohair girth) ----
function blanketTex() { // a wool blanket woven on a loom: stripes along its length, a band of stepped diamonds near the hem, dust and wear. Across: nose to tail; down: from the spine to the hem
  if (TEX.blanket) return TEX.blanket; const W = 512, Hh = 384, c = document.createElement("canvas"); c.width = W; c.height = Hh; const g = c.getContext("2d"), r = rng(57), col = { r: "#6e2419", d: "#221a15", c: "#b9a47e", b: "#2f3a44", o: "#9a5a2a" };
  const bands = [["r", 150], ["c", 6], ["d", 14], ["c", 6], ["r", 26], ["d", 8], ["o", 8], ["d", 8], ["r", 60], ["d", 6], ["c", 10], ["d", 6], ["r", 22], ["b", 10], ["c", 6], ["d", 38]]; let y = 0; for (const [k, h] of bands) { g.fillStyle = col[k]; g.fillRect(0, y, W, h); y += h; }
  for (let i = -1; i < 6; i++) for (let k = 0; k < 5; k++) { const w = 74 - k * 16, x = 46 + i * 104, h = 6; g.fillStyle = k % 2 ? col.d : col.c; g.fillRect(x - w / 2, 256 - (4 - k) * 0 - k * h, w, h); g.fillRect(x - w / 2, 256 + k * h, w, h); }
  const D = g.getImageData(0, 0, W, Hh), d = D.data; for (let j = 0; j < Hh; j++) for (let i = 0; i < W; i++) { const k = (j * W + i) * 4, wv = 0.82 + 0.18 * Math.sin(i * 1.57) * (j % 2 ? 1 : -1) + (r() - 0.5) * 0.16, dust = Math.max(0, Math.sin(i * 0.021 + 1) * Math.sin(j * 0.033) * 0.12 + 0.06); for (let q = 0; q < 3; q++) d[k + q] = Math.max(0, Math.min(255, d[k + q] * wv * (1 - dust) + [168, 140, 104][q] * dust)); }
  g.putImageData(D, 0, 0); return (TEX.blanket = canvasTex(c));
}
function horseKitMat() {
  if (HORSE.kitMat) return HORSE.kitMat; const m = HORSE.kitMat = new THREE.MeshStandardMaterial({ map: hideTex(1.4).map, normalMap: hideTex(1.4).normalMap, roughness: 0.6, side: THREE.DoubleSide });
  m.onBeforeCompile = sh => { sh.uniforms.uWool = { value: blanketTex() }; sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute vec4 aEx; varying vec4 vEx; varying vec2 vKUv; varying vec3 vKp;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvEx = aEx; vKUv = uv; vKp = position;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>
      varying vec4 vEx; varying vec2 vKUv; varying vec3 vKp; uniform sampler2D uWool; float kH(vec2 p) { return fract(sin(dot(floor(p), vec2(127.1, 311.7))) * 43758.5453); }
      float kN(vec2 p) { vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(kH(p), kH(p + vec2(1.0, 0.0)), f.x), mix(kH(p + vec2(0.0, 1.0)), kH(p + vec2(1.0)), f.x), f.y); }`)
      .replace("#include <map_fragment>", `
        float kc = floor(vEx.y * 255.0 + 0.5), kLe = step(kc, 0.5), kMe = step(0.5, kc) * step(kc, 1.5), kWo = step(1.5, kc) * step(kc, 2.5), kBl = step(2.5, kc) * step(kc, 3.5), kGi = step(3.5, kc), kE = vEx.x * 0.05; // (kE: how far in from the leather's edge, m)
        vec3 kL = texture2D(map, vKUv * 4.0).rgb; float kl = dot(kL, vec3(0.333)), kw = kN(vKUv * 9.0) * 0.6 + kN(vKUv * 31.0) * 0.4, kStitch = 0.0, kGroove = 0.0;
        if (kLe > 0.5) { diffuseColor.rgb = mix(vec3(0.115, 0.048, 0.019), vec3(0.17, 0.078, 0.034), kw) * (0.55 + 1.1 * kl) * (0.72 + 0.56 * vEx.z);
          kGroove = smoothstep(0.0022, 0.0008, abs(kE - 0.007)); kStitch = kGroove * step(0.38, fract((vKUv.x + vKUv.y) * 180.0)); // (a line of stitching just in from the edge)
          diffuseColor.rgb = mix(diffuseColor.rgb * (1.0 - 0.45 * kGroove), vec3(0.33, 0.25, 0.15), kStitch * 0.65); diffuseColor.rgb *= mix(1.35, 1.0, smoothstep(0.0, 0.004, kE)); // (the edge rubbed pale)
          float worn = smoothstep(0.55, 0.9, normalize(vNormal).y * 0.0 + kw) * smoothstep(1.45, 1.6, vKp.y); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.25, 0.145, 0.075), worn * 0.45); }
        else if (kMe > 0.5) diffuseColor.rgb = mix(vec3(0.42, 0.40, 0.37), vec3(0.14, 0.09, 0.06), smoothstep(0.55, 0.85, kw) * 0.7);
        else if (kWo > 0.5) diffuseColor.rgb = vec3(0.20, 0.105, 0.05) * (0.6 + 0.9 * kN(vec2(vKUv.x * 90.0, vKUv.y * 500.0)));
        else if (kBl > 0.5) { vec2 bu = vec2((vKUv.x + 0.667) / 0.842, vKUv.y / 0.608); diffuseColor.rgb = bu.x > 1.02 ? vec3(0.02, 0.014, 0.011) : texture2D(uWool, vec2(bu.x, 1.0 - bu.y)).rgb; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.25, 0.19, 0.125), 0.16 * kw); }
        else diffuseColor.rgb = vec3(0.32, 0.27, 0.19) * (0.6 + 0.6 * abs(sin(vKUv.x * 1400.0))) * (0.8 + 0.4 * kw);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.27, 0.20, 0.13), 0.12 * smoothstep(0.4, 0.9, kw) * (1.0 - kMe)); // (trail dust)`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = kMe > 0.5 ? 0.34 + 0.3 * kw : kWo > 0.5 ? 0.45 : kBl + kGi > 0.5 ? 0.96 : clamp(0.42 + 0.34 * kw - 0.1 * smoothstep(1.5, 1.6, vKp.y), 0.0, 1.0);")
      .replace("#include <metalnessmap_fragment>", "float metalnessFactor = kMe;")
      .replace("#include <normal_fragment_maps>", `{ vec3 mapN = kLe > 0.5 ? texture2D(normalMap, vKUv * 4.0).xyz * 2.0 - 1.0 : vec3(0.0, 0.0, 1.0); if (kBl > 0.5) { vec2 q = vKUv * 900.0; float ff = clamp(1.6 - length(fwidth(q)) * 0.5, 0.0, 1.0); mapN = vec3(sin(q) * 0.35 * ff, 1.0); } mapN.xy *= 0.7; normal = perturbNormal2Arb(-vViewPosition, normal, normalize(mapN), faceDirection); }`); };
  m.customProgramCacheKey = () => "gulchTack58"; return m;
}
