// ---------- LIFE: horse, vultures, tumbleweed, dust, townsfolk ----------
const LIFE = { horse: null, birds: [], weed: null, dust: null, puffs: [], crowd: [] };
// the bind pose only: three's bounds for relative morph targets add every target's full offset and come out several times too big
function baseBox(g) { const p = g.attributes.position, b = new THREE.Box3(); for (let i = 0; i < p.count; i++) b.expandByPoint(_v1.set(p.getX(i), p.getY(i), p.getZ(i))); return b; }
function prepHorse(buf, skins) { // a bay: a warm brown coat with black points, no saddle on it (10b)
  prepHorseModel(buf, skins); const H = LIFE.horse = Object.assign(horseMake(0x6a3f24, { points: 1, pointCol: 0x0d0a08, hair: 0x120c08 }, { saddle: false }), { t: 0, wait: 12 + Math.random() * 10, run: null, stepT: 0, dustT: 0 }); H.grp.visible = false;
}
// now and then a loose horse bolts in from the side of town and gallops off down the street into the sunset
function updateHorse(dt) {
  const H = LIFE.horse; if (!H) return;
  if (H.meat) { horseMeatStep(H, dt); return; } if (H.dead) { horseFallStep(H, dt); return; } // (shot: 12l)
  if (!H.run) { H.wait -= dt; if (H.wait > 0) return;
    const fight = SIEGE.on && SIEGE.phase !== "chase"; // (in the shootout it gallops right across the street just past the gallows, where it can be seen and hit from the cover, then off up the street)
    const pts = (fight ? [streetPt(4, 14), streetPt(5.5, 7), streetPt(5.5, -7), streetPt(16, -2.5), streetPt(70, -1 + Math.random() * 2)] : [streetPt(-3, 24), streetPt(4.5, 7.5), streetPt(14, 2.5 + Math.random()), streetPt(110, -1 + Math.random() * 2)] /* (v53: round the general store's corner: it ran straight through its porch and front) */).map(q => V3(q[0], 0, q[1]));
    H.run = { pts, seg: 0, d: 0, v: 5 }; H.grp.visible = true; H.yaw = Math.atan2(pts[1].x - pts[0].x, pts[1].z - pts[0].z); H.fall = null; horseTackShow(H, true); }
  const Rn = H.run; let a = Rn.pts[Rn.seg], b = Rn.pts[Rn.seg + 1], len = a.distanceTo(b);
  Rn.v = Math.min(7.5, Rn.v + dt * 3); Rn.d += Rn.v * dt;
  if (Rn.d >= len) { Rn.d -= len; Rn.seg++; if (Rn.seg >= Rn.pts.length - 1) { H.run = null; H.grp.visible = false; horseTackShow(H, false); H.wait = SIEGE.on ? 9 + Math.random() * 7 : 45 + Math.random() * 40; return; } a = Rn.pts[Rn.seg]; b = Rn.pts[Rn.seg + 1]; len = a.distanceTo(b); }
  const p = _v1.copy(a).lerp(b, Rn.d / len); p.y = groundHeight(p.x, p.z); H.grp.position.copy(p);
  const want = Math.atan2(b.x - a.x, b.z - a.z), dy = ((want - H.yaw + Math.PI) % TAU + TAU) % TAU - Math.PI; H.yaw += dy * Math.min(1, dt * 2.2);
  H.grp.rotation.set(0, H.yaw, -dy * 0.25); // leans into the turn
  H.v = Rn.v; H.roll = -dy * 0.25; H.act.timeScale = Rn.v / 4.0; H.mixer.update(dt); H.grp.updateMatrixWorld(true); horseTackUpdate(H, dt);
  H.stepT += dt * Rn.v / 4.0; if (H.stepT > 0.375) { H.stepT = 0; Sound.hoof(H.grp.position); }
  H.dustT -= dt; if (H.dustT < 0 && LIFE.puffs.length < 50) { H.dustT = 0.2; puff(_v2.copy(p).add(_v3.set((Math.random() - 0.5) * 0.4, 0.15, (Math.random() - 0.5) * 0.4)), 5, 0.7, 0.4, 2.2, 0.5); }
}
function buildWeed() {
  const r = rng(12), parts = [];
  for (let i = 0; i < 70; i++) {
    const pts = []; let p = V3((r() - 0.5) * 0.5, (r() - 0.5) * 0.5, (r() - 0.5) * 0.5).clampLength(0, 0.33);
    for (let k = 0; k < 5; k++) { pts.push(p.clone()); p = p.clone().add(V3((r() - 0.5) * 0.25, (r() - 0.5) * 0.25, (r() - 0.5) * 0.25)).clampLength(0, 0.36); }
    const t = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 8, 0.004 + r() * 0.004, 3, false);
    const n = t.toNonIndexed(); n.deleteAttribute("uv"); n.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(n.attributes.position.count * 2), 2)); parts.push({ geo: n });
  }
  const g = mergeGeos(parts); g.clearGroups();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: toLin(0xc2ad8a), roughness: 1, side: THREE.DoubleSide })); m.castShadow = true; m.visible = false; R.scene.add(m);
  const glowU = { value: 0 }; weedGlowPatch(m.material, glowU); // (v48: its twigs glow hot where they burn: 12o)
  LIFE.weed = { m, glowU, on: false, wait: 4, x: 0, z: 0, vx: 0, y: 0, vy: 0, rot: 0, rustle: 0, life: true, base: m.material.color.clone(), fire: null, gone: 0 };
}
// v47: this is the tumbleweed you see, bouncing past the gallows and the covers, and it's a target now (12j targetRay): a bullet knocks it
// on, the laser sets it alight (12o weedFireStep, as for the ones down the street). Burnt away, it's gone till the next one blows in
function weedLifeReset(W) { W.fire = null; W.gone = 0; W.glow = 0; W.glowU.value = 0; W.m.scale.setScalar(1); W.m.material.color.copy(W.base); }
const _wc = new THREE.Color();
// a tumbleweed is a light, springy, lumpy ball: wind drag pushes it, gravity and the ground make it bounce and roll; its uneven shape makes it hop
const _w1 = new THREE.Vector3(), _w2 = new THREE.Vector3(), _w3 = new THREE.Vector3(), _wq = new THREE.Quaternion();
const WEED_LOBES = (() => { const r = rng(77), L = []; for (let i = 0; i < 7; i++) L.push(V3(r() - 0.5, r() - 0.5, r() - 0.5).normalize()); return L; })();
function weedRadius(W, down) { // contact radius along a world direction, from the lumpy shape in body space
  _w3.copy(down).applyQuaternion(_wq.copy(W.q).invert()); let k = 0; for (const L of WEED_LOBES) k += Math.pow(Math.max(0, _w3.dot(L)), 6);
  return W.r * (0.9 + 0.16 * k); }
function spawnWeed(W) {
  weedLifeReset(W); W.on = true; W.m.visible = true; W.p.set(-19, 0, 0.2 + Math.random() * 2.2); W.p.y = groundHeight(W.p.x, W.p.z) + W.r + 0.3;
  W.v.set(WIND.v.x * 0.8, 0, WIND.v.z * 0.5); W.w.set(0, 0, -W.v.x / W.r); W.q.setFromEuler(new THREE.Euler(Math.random() * 6, Math.random() * 6, Math.random() * 6));
}
function updateWeed(dt) {
  const W = LIFE.weed; if (!W) return;
  if (!W.p) { W.p = V3(); W.v = V3(); W.w = V3(); W.q = new THREE.Quaternion(); W.r = 0.34; W.m.rotation.set(0, 0, 0); }
  if (!W.on) { W.wait -= dt; if (W.wait < 0) spawnWeed(W); return; }
  const sub = 3, h = Math.min(dt, 0.05) / sub;
  for (let s = 0; s < sub; s++) {
    // aerodynamic drag (it is mostly air): a = k |u| u, u = wind - velocity; plus a lift-ish flutter in gusts
    const ux = WIND.v.x * 1.9 - W.v.x, uy = -W.v.y, uz = WIND.v.z * 1.5 - W.v.z, um = hyp3(ux, uy, uz), kd = 0.55; // the breeze is gustier at ground level where it catches
    W.v.x += kd * um * ux * h; W.v.y += (kd * um * uy - 9.81) * h; W.v.z += kd * um * uz * h;
    W.v.y += (Math.random() - 0.4) * WIND.gust * 3.5 * h;
    W.p.addScaledVector(W.v, h);
    // spin decays slowly (branches drag through the air)
    W.w.multiplyScalar(1 - 0.25 * h);
    // ground contact against the terrain normal
    const gy = groundHeight(W.p.x, W.p.z), e = 0.08, n = _w1.set(groundHeight(W.p.x - e, W.p.z) - groundHeight(W.p.x + e, W.p.z), 2 * e, groundHeight(W.p.x, W.p.z - e) - groundHeight(W.p.x, W.p.z + e)).normalize();
    const rr = weedRadius(W, _w2.copy(n).negate()), pen = gy + rr - W.p.y;
    if (pen > 0) {
      W.p.addScaledVector(n, pen);
      const vn = W.v.dot(n);
      if (vn < 0) { const imp = -vn; W.v.addScaledVector(n, -vn * (1 + (0.25 + Math.random() * 0.25)));
        if (imp > 0.6) { Sound.rustle(W.m.position, Math.min(1, imp / 3)); if (Math.random() < 0.25) W.v.addScaledVector(n, 0.8 + Math.random() * 1.2); } }
      // friction at the contact point drives the roll: slip = v + w × (−n r)
      const rc = _w2.copy(n).multiplyScalar(-rr), slip = _w3.crossVectors(W.w, rc).add(W.v); slip.addScaledVector(n, -slip.dot(n));
      const sl = slip.length();
      if (sl > 1e-4) { const m = 0.3, I = 0.55 * m * rr * rr, mu = 0.7, jn = m * Math.max(0.2, -vn) + m * 9.81 * h * 2;
        // impulse that would stop the slip, limited by Coulomb friction
        const kEff = 1 / m + rr * rr / I, jt = Math.min(sl / kEff, mu * jn), t = slip.multiplyScalar(-jt / sl);
        W.v.addScaledVector(t, 1 / m); W.w.add(_w1.crossVectors(rc, t).multiplyScalar(1 / I)); }
    }
    { const n = solidPush(W.p, W.r * 0.9); if (n) { const vn = W.v.x * n.x + W.v.z * n.z; if (vn < 0) { W.v.x -= n.x * vn * 1.35; W.v.z -= n.z * vn * 1.35; Sound.rustle(W.m.position, Math.min(0.6, -vn * 0.3)); } } } // (v53: off a wall or a porch, not through it)
    // integrate orientation
    const wl = W.w.length(); if (wl > 1e-5) { _wq.setFromAxisAngle(_w1.copy(W.w).divideScalar(wl), wl * h); W.q.premultiply(_wq).normalize(); }
  }
  W.m.position.copy(W.p); W.m.quaternion.copy(W.q);
  if (W.fire) { W.c = W.c || V3(); W.c.copy(W.p); W.rad = W.r; const k = weedFireStep(W, dt, _wc); W.m.scale.setScalar(Math.max(0.001, k)); W.m.material.color.copy(W.base).multiply(_wc); W.glowU.value = W.glow || 0; // (alight: 12o)
    if (W.gone > 0) { W.on = false; W.m.visible = false; W.wait = W.gone; weedLifeReset(W); return; } } // (burnt to ash: the next blows in after a while)
  W.rustle -= dt; if (W.rustle < 0 && W.p.y < groundHeight(W.p.x, W.p.z) + W.r * 1.15) { W.rustle = 0.22; Sound.rustle(W.m.position, Math.min(0.4, W.v.length() * 0.1)); }
  if (W.p.x > 20 || Math.abs(W.p.z) > 30) { W.on = false; W.m.visible = false; W.wait = 7 + Math.random() * 14; weedLifeReset(W); }
}
function buildDust() {
  const n = R.tier === "low" ? 120 : 320, pos = new Float32Array(n * 3), r = rng(31);
  for (let i = 0; i < n; i++) { pos[i * 3] = -10 + r() * 18; pos[i * 3 + 1] = r() * 6; pos[i * 3 + 2] = -12 + r() * 16; }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const m = new THREE.PointsMaterial({ map: TEX.dust, size: 0.05, color: 0xffd9a0, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true });
  LIFE.dust = new THREE.Points(g, m); LIFE.dust.frustumCulled = false; R.scene.add(LIFE.dust);
}
function updateDust(dt, t) {
  const p = LIFE.dust.geometry.attributes.position;
  for (let i = 0; i < p.count; i++) { let x = p.getX(i) + dt * WIND.v.x * (0.2 + 0.08 * Math.sin(i)), y = p.getY(i) + Math.sin(t * 0.7 + i) * dt * 0.05, z = p.getZ(i) + dt * WIND.v.z * 0.2; if (x > 8) x = -10; if (z > 4) z = -12; else if (z < -12) z = 4; p.setXYZ(i, x, y, z); }
  p.needsUpdate = true; LIFE.dust.material.opacity = 0.35 + 0.25 * (1 - SKY.dusk);
}
// a burst of dust (trap door, body drop)
function puff(at, n = 40, spread = 0.8, size = 0.35, life = 2.5, op = 0.6, color = 0xc9a27a) {
  const pos = new Float32Array(n * 3), vel = [];
  for (let i = 0; i < n; i++) { pos[i * 3] = at.x; pos[i * 3 + 1] = at.y; pos[i * 3 + 2] = at.z; { const a = Math.random() * TAU, q = Math.sqrt(Math.random()) * spread * 0.95, up = Math.random(); vel.push(V3(Math.cos(a) * q * (1.25 - 0.5 * up), up * up * spread * 0.85, Math.sin(a) * q * (1.25 - 0.5 * up))); } }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const m = size < 0.1 ? new THREE.PointsMaterial({ map: TEX.dust, size, color: toLin(color).multiplyScalar(1.4), transparent: true, opacity: op, depthWrite: false, sizeAttenuation: true }) // (grit; anything bigger is a billow: 10d)
    : billowMat(color, { floor: Math.min(at.y, at.y > LAY.plat.h - 0.3 && at.y < LAY.plat.h + 1.2 && Math.abs(at.x - LAY.plat.x) < 3 && Math.abs(at.z - LAY.plat.z) < 3 ? LAY.plat.h : groundVis(at.x, at.z)) }); if (m.uniforms) { m.uniforms.uSize.value = size; m.uniforms.uAlpha.value = op; }
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; R.scene.add(pts); LIFE.puffs.push({ pts, vel, t: 0, size, life, op });
}
function updatePuffs(dt) {
  updateBillows();
  for (let k = LIFE.puffs.length - 1; k >= 0; k--) { const P = LIFE.puffs[k]; P.t += dt; const p = P.pts.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) { const v = P.vel[i]; v.x += (WIND.v.x * 0.6 - v.x) * dt * 1.5; v.z += (WIND.v.z * 0.6 - v.z) * dt * 1.5; v.y = v.y * (1 - dt * 1.5) - dt * 0.05; p.setXYZ(i, p.getX(i) + v.x * dt, Math.max(0.05, p.getY(i) + v.y * dt), p.getZ(i) + v.z * dt); }
    p.needsUpdate = true; { const m = P.pts.material, u = P.t / P.life, o = P.op * Math.max(0, 1 - u), z = P.size * (1 + P.t * 0.85); if (m.uniforms) { m.uniforms.uAlpha.value = Math.min(1, o * 1.15) * Math.min(1, P.t * 22); m.uniforms.uSize.value = z * 2.1; m.uniforms.uAge.value = Math.min(1, u); } else { m.opacity = o; m.size = z; } }
    if (P.t > P.life) { R.scene.remove(P.pts); P.pts.geometry.dispose(); P.pts.material.dispose(); LIFE.puffs.splice(k, 1); } }
}
const CROWD_SPECS = [
  { pos: [-6.7, -2.6], spec: { body: { coat: true }, pat: { shirt: [1, 18, 0x5a4a44], trousers: [5, 13, 0x7a6c58] }, shirt: 0x9a8c74, trousers: 0x3e352c, coat: 0x2f2a26, face: "m2", beard: true, skin: { hair: 0x20140c, stubble: 0.3 }, hat: { color: 0x2a2420, y: 2.92, kind: "plains" } } },
  { pos: [-7.6, -4.3], spec: { body: { skirt: true }, hairStyle: true, pat: { shirt: [3, 15, 0xd8c8b4], skirt: [3, 15, 0xc8b8a4] }, shirt: 0x6b4a5a, skirt: 0x4e3446, face: "w1", skin: { hair: 0x4a2c16, hairAmt: 1, stubble: 0 }, hat: { color: 0xc9b48a, band: 0x4a1f28, y: 3.0, tilt: -0.02, kind: "boater" } } },
  { pos: [0.9, -7.0], spec: { body: { vest: true, kerchief: true }, pat: { shirt: [1, 20, 0x8a5a44], trousers: [4, 9, 0x8a7a60] }, shirt: 0xc2b08e, trousers: 0x5a4a3a, vest: 0x5a3a28, kerchief: 0x2d4a6a, face: "m3", beard: true, build: 0.4, skin: { hair: 0x0c0907, stubble: 0.2 }, hat: { color: 0x8a6a46, y: 2.94, kind: "cattle" } } },
  { pos: [-0.2, -8.9], spec: { body: { skirt: true }, hairStyle: true, pat: { shirt: [2, 22, 0xc4c0b4], skirt: [2, 22, 0xb4b4ac] }, shirt: 0x3a4a5a, skirt: 0x2c3846, face: "w2", skin: { hair: 0x1c100a, stubble: 0 }, hat: null } },
  { pos: [-6.2, -8.8], spec: { body: { kerchief: true, braces: true }, pat: { shirt: [4, 7, 0x1e1412] }, shirt: 0x8a3a2a, trousers: 0x3a3a40, kerchief: 0xb8a070, face: "scan", beard: true, build: -0.5, skin: { tint: 0xe0c0a4, hair: 0x3a2415, stubble: 0.4 }, hat: { color: 0x4a3a2a, y: 2.93, kind: "cattle" } } },
  { pos: [1.9, -5.4], spec: { body: { coat: true }, pat: { trousers: [5, 11, 0x7c7466] }, shirt: 0xd0c4a8, trousers: 0x2a2622, coat: 0x1e1c1a, face: "m1", beard: true, build: 0.7, skin: { hairAmt: 1, hair: 0x9a968e, stubble: 0 }, hat: { color: 0x151312, y: 2.96, kind: "bowler" } } },
  { pos: [-8.3, -6.0], spec: { body: { vest: true }, pat: { shirt: [5, 12, 0x3c4a5c], vest: [4, 14, 0x8a6a40] }, shirt: 0xb9a888, trousers: 0x463a30, vest: 0x3b2a1e, face: "m4", beard: true, build: 0.3, skin: { hair: 0x4a2a14, stubble: 0.35 }, hat: { color: 0x5a4632, y: 2.93, tilt: 0.05, kind: "plains" } } },
  { pos: [-4.7, -9.7], spec: { body: { skirt: true }, hairStyle: true, pat: { shirt: [3, 13, 0xe0d0a8], skirt: [1, 10, 0x6a563c] }, shirt: 0x7a6a4a, skirt: 0x3e3226, face: "w3", skin: { hair: 0x0d0806, hairAmt: 1, stubble: 0 }, hat: { color: 0xd8c8a0, band: 0x1c2436, y: 3.0, kind: "boater" } } },
  { pos: [2.7, -8.2], spec: { body: { coat: true, kerchief: true }, shirt: 0x8c7c60, trousers: 0x3a3028, coat: 0x5a4a38, kerchief: 0x7a2418, face: "m5", beard: true, build: -0.2, skin: { hair: 0x2c1a0e, stubble: 0.4 }, hat: { color: 0x3a2e24, y: 2.94, kind: "cattle" } } },
  { pos: [-7.8, -8.1], spec: { body: { kerchief: true, braces: true }, pat: { shirt: [5, 11, 0xd0c8b4] }, shirt: 0x5a6a7a, trousers: 0x2e2a26, kerchief: 0xc8b48a, face: "m2", build: -0.6, skin: { hair: 0x8a5a2c, stubble: 0.3 }, hat: { color: 0x6a5a48, y: 2.92, kind: "cattle" } } },
  { pos: [-1.5, -10.5], spec: { body: { vest: true }, pat: { trousers: [1, 16, 0x5a5248] }, shirt: 0xd8ccb4, trousers: 0x2a2420, vest: 0x161412, face: "m4", skin: { hair: 0x241810, stubble: 0.7 }, hat: { color: 0x0e0d0c, y: 2.97, kind: "bowler" } } },
  { pos: [3.6, -6.4], spec: { body: { skirt: true }, hairStyle: true, pat: { shirt: [2, 18, 0xd8c8b0], skirt: [4, 6, 0x9a6a54] }, shirt: 0x8a5a4a, skirt: 0x5a3a30, face: "w1", skin: { hair: 0x7a3a18, hairAmt: 1, stubble: 0 }, hat: null } }
];
function buildCrowd() {
  const n = Math.min(CROWD_SPECS.length, TIERS[R.tier].crowd);
  for (let i = 0; i < n; i++) { const c = CROWD_SPECS[i], a = new Actor(Object.assign({ boots: 0x2e2016, gloves: 0x6a5038, lod: true }, c.spec), "crowd" + i);
    a.place(c.pos[0], c.pos[1], Math.atan2(LAY.plat.x - c.pos[0], LAY.plat.z - c.pos[1])); a.lookPt = V3(LAY.plat.x, 3.6, LAY.plat.z); a.gestureT = 3 + Math.random() * 6; LIFE.crowd.push(a); }
}
// (v59: the townsfolk standing about at a distance are moved every other frame, half of them on one and half on the next, so long as the
// frames are coming quickly enough that nobody could tell; those out of view, every third. Close to, walking or in a fight: every frame)
const _crF = new THREE.Frustum(), _crM = new THREE.Matrix4(), _crS = new THREE.Sphere(new THREE.Vector3(), 2);
function updateCrowd(dt, mood) {
  const C = R.camera, n = LIFE.tick = (LIFE.tick || 0) + 1; _crF.setFromProjectionMatrix(_crM.multiplyMatrices(C.projectionMatrix, C.matrixWorldInverse)); let i = 0;
  for (const a of LIFE.crowd) { i++; if (!a.root.visible) continue;
    let h = dt + (a.owed || 0); if (!a.siege && !a.frozen && !a.path && a.walkW < 0.02 && !(a.flinchT > 0)) { _crS.center.copy(a.pos).y += 1; const seen = _crF.intersectsSphere(_crS), every = !seen ? 3 : a.pos.distanceToSquared(C.position) > 72 ? 2 : 1; if (every > 1 && (n + i) % every && h + dt < 0.052) { a.owed = h; leanHold(a, true); continue; } } a.owed = 0;
    if (!a.siege) crowdLife(a, h, LIFE.crowd, !!(a.ch.spec.body && a.ch.spec.body.skirt)); else if (a.glance) a.glance.t = 0; a.update(h); if (a.siege) continue; a.gestureT -= h; if (a.gestureT < 0) { a.gestureT = 5 + Math.random() * 9; if (Math.random() < 0.5 + mood * 0.3) a.gesture(Math.random() < 0.6 ? "shake" : "agree"); } }
}
