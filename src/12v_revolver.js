// ---------- THE REVOLVER (v56) ----------
// Your revolver is the detailed single-action model made in another chat for the repository owner (assets/models/Revolver.glb, packed by
// tools/pack_revolver.py): a nickel frame, a blued cylinder with six rounds in it, brass trigger guard, backstrap and butt cap, ebony
// grips and a case-hardened hammer. It's fetched once the game's up; until it's in (or if it can't be had) the simple one built in 12d
// (revolver) stands in. Wherever it's shown (in your hand, on the barrel by the gallows, on the crate where the laser lay, the gunsmith's
// Colt) it's a holder (revHolder) the model is put into the moment it arrives. In your hand the hammer's back; at each shot it falls and
// is thumbed back again, the cylinder turning a sixth (updateRevolver). The townsfolk's and the riders' guns stay the simple ones.
const REV = { proto: null, holders: [], fireT: 9, turn: 0 };
const REV_SCALE = 0.9; // (the model's 33 cm long; a touch smaller sits in the hand and on the barrel where the old one did)
// the model in the game's frame: barrel along +z, the bore on (0, 0.035) and the muzzle at z 0.2, as the simple one's (so the flash and the
// laser's beam line up: 12d revolver, 12k LASER_BORE)
const REV_BORE = [0.2749, 0.0593]; // (in the model's own frame, barrel along +x: the muzzle's x, the bore's height)
async function prepRevolver(gltf) {
  const src = gltf.scene, top = src.getObjectByName("Revolver"); src.updateMatrixWorld(true);
  const proto = new THREE.Group(); proto.name = "revolverModel";
  const fr = new THREE.Group(); fr.rotation.y = -Math.PI / 2; fr.scale.setScalar(REV_SCALE); fr.position.set(0, 0.035 - REV_BORE[1] * REV_SCALE, 0.2 - REV_BORE[0] * REV_SCALE); proto.add(fr);
  const into = { Revolver: fr }; for (const nm of ["Hammer", "Trigger", "Cylinder"]) { const p = top.getObjectByName(nm), g = new THREE.Group(); g.name = nm; g.position.copy(p.position); fr.add(g); into[nm] = g; }
  const rel = new THREE.Matrix4(), inv = new THREE.Matrix4();
  const all = []; src.traverse(o => { if (o.isMesh) all.push(o); });
  for (const o of all) { let pv = o.parent; while (pv && !into[pv.name]) pv = pv.parent; if (!pv) continue; if ($("loading").hidden) await leanWait(); // (each part under its own pivot; one at a time if you're already playing)
    const a = o.geometry.attributes, ud = o.geometry.userData, g = new THREE.BufferGeometry(), n = a.position.count;
    const fl = (attr, it, f) => { const arr = new Float32Array(n * it); for (let i = 0; i < n; i++) for (let k = 0; k < it; k++) arr[i * it + k] = f(attr, i, k); return new THREE.BufferAttribute(arr, it); };
    const get = (attr, i, k) => k === 0 ? attr.getX(i) : k === 1 ? attr.getY(i) : attr.getZ(i);
    g.setAttribute("position", fl(a.position, 3, get)); g.setAttribute("normal", fl(a.normal, 3, get));
    const uo = ud.uvo || [0, 0], us = ud.uvs || [1, 1]; g.setAttribute("uv", fl(a.uv, 2, (attr, i, k) => uo[k] + us[k] * get(attr, i, k))); // (the grain repeats along a part: pack_revolver.py)
    if (a.uv2) g.setAttribute("uv2", fl(a.uv2, 2, get));
    g.setIndex(new THREE.BufferAttribute(n > 65535 ? new Uint32Array(o.geometry.index.array) : new Uint16Array(o.geometry.index.array), 1));
    rel.copy(inv.copy(pv.matrixWorld).invert()).multiply(o.matrixWorld); g.applyMatrix4(rel); g.computeBoundingSphere();
    const mat = o.material; mat.envMapIntensity = 1.15; const m = new THREE.Mesh(g, mat); m.name = o.name; into[pv.name === "Revolver" ? "Revolver" : pv.name].add(m); }
  proto.updateMatrixWorld(true); await leanMovers(proto, 1); for (const L of ["lods", "tiny"]) LEAN[L] = LEAN[L].filter(q => { let p = q.o || q; while (p.parent) p = p.parent; return p !== proto; }); // (v59: the plainer shapes it's drawn with from further off, made a piece at a time so nothing stops for it: 04e)
  REV.proto = proto; for (const h of REV.holders) revFill(h); if (typeof SIEGE !== "undefined") SIEGE.occ = null; // (put into every place it's already shown)
}
// a place the revolver is shown. opts: each (called on every mesh of what's put in), mat (a material swapped for each of the model's:
// the barrel's gleam, 12p), cocked (the hammer back: in your hand), hand (the first-person one: no shadow)
function revHolder(opts = {}) { const h = new THREE.Group(); h.userData.revHolder = opts; REV.holders.push(h); revFill(h); return h; }
function revFill(h) {
  const o = h.userData.revHolder; for (const c of h.children.slice()) h.remove(c);
  let m; if (REV.proto) { m = REV.proto.clone(true); h.userData.rev = { hammer: m.getObjectByName("Hammer"), trigger: m.getObjectByName("Trigger"), cyl: m.getObjectByName("Cylinder") }; if (o.cocked) h.userData.rev.hammer.rotation.z = 0.6; }
  else { m = revolver(); h.userData.rev = null; }
  m.traverse(q => { if (!q.isMesh) return; q.castShadow = !REV.proto; q.userData.dyn = true; if (o.mat) q.material = o.mat(q.material); if (o.each) o.each(q); }); h.add(m);
  // its shadow: the simple one's, drawn into the shadow map only (the detailed one is 160,000 triangles: drawn into the sun's shadow map
  // every frame it'd cost a phone more than it shows). Not the one in your hand (hand): that casts none
  if (REV.proto && !o.hand) { const s = revolver(), inv = REV.noColour || (REV.noColour = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
    s.traverse(q => { if (q.isMesh) { q.material = inv; q.castShadow = true; q.userData.dyn = true; } }); h.add(s); }
  if (REV.proto && LEAN.n) { h.updateWorldMatrix(true, true); leanMovers(h); }
}
// in your hand it's held as the simple one was: upright, square on, pointing straight down the sight (12d siegeLate, 12q armedLate).
// (It was tilted in the wrist for a while in v56, to show more of its side; that read as held wrong.)
// a shot from the revolver in your hand (12d siegeFire, 12q armedFire, 12g chase, 12t the Colt): the hammer falls, and is thumbed back
function revShot() { REV.fireT = 0; REV.turn++; if (!ARMS.cur) gunKick("pistol", "shot"); }
function updateRevolver(rdt) {
  updateCases(Math.min(rdt, 0.05)); fpHands(SIEGE.vm && SIEGE.vm.gun, R.camera); if (!REV.proto) return; REV.fireT += rdt; const vm = SIEGE.vm && SIEGE.vm.gun; if (!vm || !vm.visible) return;
  let h = null; vm.traverse(o => { if (!h && o.userData.revHolder && o.userData.rev) h = o; }); if (!h) return;
  const P = h.userData.rev, t = REV.fireT, back = smoothstep(0.12, 0.34, t);
  P.hammer.rotation.z = t < 0.04 ? 0.6 * (1 - t / 0.04) : 0.6 * back; // (falls, then thumbed back)
  P.trigger.rotation.z = t < 0.12 ? -0.2 : -0.2 * (1 - smoothstep(0.12, 0.22, t));
  const q = clamp((GUNM.rp - 0.2) / 0.6, 0, 1) * 6, ld = Math.floor(q) + smoothstep(0.55, 1, q % 1); /* (v58: loading, it's turned round a chamber at a time) */
  if (GUNM.rp > 0) P.hammer.rotation.z = lerp(0.6, 0.3, gunLoad(GUNM.rp)); // (at half cock for it)
  P.cyl.rotation.x = (REV.turn - 1 + back + (GUNM.rp > 0 ? ld : 0)) * Math.PI / 3; // (a sixth of a turn as the hammer comes back: the next round under it)
}

// ---- how a gun in your hands moves (v58) ----
// Called once it's been put where it's held (12d siegeLate, 12q armedLate, 12g chaseLate): it only adds to that, so at rest it's where it
// always was, lined up on the sight. It has weight: it trails a little behind a quick turn and a jolt and swings back; it breathes with
// you; the shot throws the muzzle up and the grip back into the hand and it comes down again on a spring; and it's loaded the way that
// gun is: the Colt tipped up on its side, gate out, and turned a chamber at a time; the coach gun broken open; the Winchester fed
// through its gate, its lever worked after each shot, the spent case thrown out; the Sharps' lever down and its block with it; the
// Gatling's magazine lifted off and a full one dropped in.
//   - GUNM.rp: how far through a reload (0: not loading, up to 1). x: the springs (lag across and down, back, muzzle up, turned, rolled).
const GUNM = { rp: 0, x: new Float32Array(6), v: new Float32Array(6), fireT: 9, hold: "pistol", q: new THREE.Quaternion(), p: new THREE.Vector3(), vel: new THREE.Vector3(), on: false, t: 0, seen: -1, cases: [], ej: false, side: 1 };
const GUNM_K = [150, 150, 210, 205, 150, 150], GUNM_C = [17, 17, 20, 19, 17, 15]; // (each spring: how stiff, how damped)
const _gmA = new THREE.Vector3(), _gmB = new THREE.Vector3(), _gmQ = new THREE.Quaternion(), _gmR = new THREE.Quaternion(), _gmE = new THREE.Euler();
// into the loading hold and out of it again
function gunLoad(p) { return smoothstep(0, 0.17, p) * (1 - smoothstep(0.85, 1, p)); }
// a shot (or a throw): the push of it, by how it's held
function gunKick(hold, kind) {
  const G = GUNM, v = G.v, a = 0.88 + Math.random() * 0.24; G.fireT = 0; G.ej = false; G.side = -G.side;
  if (kind !== "shot") { v[3] -= 1.2; v[2] -= 0.35; return; }
  if (hold === "pistol") { v[2] += 0.95 * a; v[3] += 13 * a; v[4] += (Math.random() - 0.35) * 1.9; v[5] += (Math.random() - 0.3) * 3; }
  else if (hold === "rifle") { const s = ARMS.cur === "winchester" ? 0.75 : 1.15; v[2] += 1.7 * a * s; v[3] += 4.2 * a * s; v[4] += (Math.random() - 0.4) * 0.9; v[5] += (Math.random() - 0.5) * 1.4; }
  else if (hold === "gatling") { v[2] += 0.5 * a; v[3] += (Math.random() - 0.35) * 1.1; v[4] += (Math.random() - 0.5) * 0.9; v[5] += (Math.random() - 0.5) * 1.2; gunCase(0.7); }
}
function gunMotion(vm, cam, rdt, rp, soft = 1) {
  const G = GUNM, d = armsDef(), H = d ? d.hold : "pistol", x = G.x, v = G.v, dt = Math.min(rdt, 0.05), sm = reduceMotion() ? 0.35 : 1; G.rp = clamp(rp, 0, 1); G.hold = H; G.t += dt; G.fireT += dt;
  // the turn and the jolt of the view since the last picture, in its own frame: the gun lags behind both
  const fresh = !G.on || T - G.seen > 0.3; G.seen = T; G.on = true; if (fresh) { x.fill(0); v.fill(0); G.vel.set(0, 0, 0); }
  else if (dt > 0) { _gmQ.copy(cam.quaternion).invert(); _gmR.copy(_gmQ).multiply(G.q); if (_gmR.w < 0) _gmR.set(-_gmR.x, -_gmR.y, -_gmR.z, -_gmR.w); // (from the old view to the new)
    const wy = clamp(2 * _gmR.y, -0.2, 0.2), wx = clamp(2 * _gmR.x, -0.2, 0.2); x[4] += wy * 0.34 * soft; x[0] += -wy * 0.05 * soft; x[3] += wx * 0.3 * soft; x[1] += wx * 0.045 * soft; x[5] += wy * 0.3 * soft;
    _gmA.subVectors(cam.position, G.p); if (_gmA.lengthSq() < 4) { _gmA.divideScalar(dt); _gmB.subVectors(_gmA, G.vel).clampLength(0, 5).applyQuaternion(_gmQ); G.vel.copy(_gmA); v[0] -= _gmB.x * 0.045 * soft; v[1] -= _gmB.y * 0.055 * soft; v[2] -= _gmB.z * 0.03 * soft; v[3] -= _gmB.y * 0.12 * soft; } else G.vel.set(0, 0, 0); }
  G.q.copy(cam.quaternion); G.p.copy(cam.position);
  for (let n = Math.ceil(dt / 0.005), h = dt / n, i = 0; i < n; i++) for (let k = 0; k < 6; k++) { v[k] += (-GUNM_K[k] * x[k] - GUNM_C[k] * v[k]) * h; x[k] += v[k] * h; }
  x[0] = clamp(x[0], -0.05, 0.05); x[1] = clamp(x[1], -0.06, 0.06); x[2] = clamp(x[2], -0.05, 0.12); x[3] = clamp(x[3], -0.3, 0.75); x[4] = clamp(x[4], -0.25, 0.25); x[5] = clamp(x[5], -0.3, 0.3);
  const t = G.t, br = Math.sin(t * 1.55), idle = (H === "rifle" || H === "gatling" ? 0.6 : 1) * sm;
  let px = (x[0] + Math.sin(t * 0.83) * 0.0011 * idle), py = x[1] + br * 0.0021 * idle, pz = x[2], pit = x[3] + (br * 0.0045 + Math.sin(t * 2.7) * 0.0016) * idle, yaw = x[4] + Math.sin(t * 0.71 + 1) * 0.0035 * idle, rol = x[5] + Math.sin(t * 0.57) * 0.006 * idle;
  // thumbing the hammer back: the muzzle dips and rolls a touch as the thumb comes over
  if (!d || ARMS.cur === "colt") { const c = smoothstep(0.1, 0.2, G.fireT) * (1 - smoothstep(0.26, 0.42, G.fireT)); pit += c * 0.05; rol += c * 0.09; }
  const P = vm.children[0] && vm.children[0].userData.parts, m = vm.children[0];
  // the Winchester's lever: down and forward and back up, the action open and the case thrown out as it goes
  if (ARMS.cur === "winchester") { const u = G.fireT, c = smoothstep(0.13, 0.25, u) * (1 - smoothstep(0.29, 0.42, u)); if (P && P.lever) P.lever.rotation.x = c * 1.0; pit -= c * 0.055; rol += c * 0.11; py -= c * 0.008; if (u > 0.21 && u < 0.4 && !G.ej) { G.ej = true; gunCase(1); } }
  if (P && P.crank) P.crank.rotation.x = ARMS.spin * 0.9;
  // loading it
  const e = gunLoad(G.rp), step = (n, a, b) => { const q = clamp((G.rp - a) / (b - a), 0, 1) * n; return q <= 0 || q >= n ? 0 : Math.pow(Math.sin((q % 1) * Math.PI), 6); }; // (step: a push at each of n rounds)
  if (P && P.brk) P.brk.rotation.x = smoothstep(0.1, 0.26, G.rp) * (1 - smoothstep(0.76, 0.86, G.rp)) * 0.62;
  if (P && P.block) { const o = smoothstep(0.08, 0.24, G.rp) * (1 - smoothstep(0.72, 0.86, G.rp)); P.lever.rotation.x = o * 1.05; P.block.position.y = -o * 0.034; }
  if (P && P.mag) { const o = G.rp < 0.5 ? smoothstep(0.12, 0.4, G.rp) : 1 - smoothstep(0.55, 0.8, G.rp); P.mag.position.set(-o * 0.1, o * 0.34, 0); P.mag.rotation.z = o * 0.5; P.mag.visible = o < 0.97; }
  if (e > 0) {
    if (H === "pistol") { const s = step(ARMS.cur === "derringer" ? 2 : 6, 0.2, 0.8); px -= e * 0.055; py += e * 0.03 - s * 0.004; pz += e * 0.075; pit += e * 0.52 - s * 0.02; yaw += e * 0.62; rol += e * 0.5 + s * 0.03; }
    else if (ARMS.cur === "winchester") { const s = step(8, 0.18, 0.82); px -= e * 0.04; py -= e * 0.015 + s * 0.003; pit += e * 0.34 - s * 0.012; yaw += e * 0.42; rol += e * 0.75 + s * 0.02; }
    else if (ARMS.cur === "shotgun") { const s = step(2, 0.36, 0.66), c = smoothstep(0.74, 0.82, G.rp) * (1 - smoothstep(0.82, 0.95, G.rp)); px -= e * 0.05; py += e * 0.035 - s * 0.006; pit += e * 0.16 + c * 0.16; yaw += e * 0.34; rol += e * 0.28; }
    else if (H === "rifle") { const s = step(1, 0.36, 0.62); px -= e * 0.04; py -= e * 0.01 + s * 0.006; pit += e * 0.12; yaw += e * 0.36; rol += e * 0.42 + s * 0.03; }
    else if (H === "gatling") { py -= e * 0.05; pit -= e * 0.05; py += step(1, 0.7, 0.86) * -0.012; }
    else if (H === "bow") { py -= e * 0.04; rol += e * 0.14; }
    else { py -= Math.sin(G.rp * Math.PI) * 0.2; } }
  // the throw: the arm through and down
  if (H === "knife" || H === "stick") { const u = G.fireT / 0.22; if (u < 1) { const s = Math.sin(u * Math.PI); py -= s * 0.1; pz -= s * 0.12; pit -= s * 0.6; } }
  // (across, up and back in the view's frame; the turns about the hand)
  vm.position.add(_gmA.set(px, py, pz).applyQuaternion(cam.quaternion)); _gmE.set(-pit, yaw, rol, "YXZ"); vm.quaternion.multiply(_gmQ.setFromEuler(_gmE)); vm.updateMatrixWorld(true); G.held = true;
}
// a spent case, thrown out of the top of the action to the right, turning over; they tinkle down and are gone in a second or two
function gunCase(s) {
  const G = GUNM, vm = SIEGE.vm.gun; if (!vm || !vm.visible || STATE.tier === "low") return; let c = G.cases.find(q => q.t <= 0);
  if (!c) { if (G.cases.length > 13) return; if (!G.caseGeo) { G.caseGeo = turned([[0, 0], [0.0064, 0], [0.0064, 0.0013], [0.0058, 0.002], [0.0058, 0.026], [0.0053, 0.029], [0.0053, 0.0335], [0.0046, 0.0335], [0.0046, 0.004], [0, 0.004]], 12); G.caseGeo.translate(0, 0, -0.016); } c = { m: new THREE.Mesh(G.caseGeo, armsMats().brass), v: V3(), w: V3(), t: 0 }; c.m.userData.dyn = true; c.m.castShadow = true; R.scene.add(c.m); G.cases.push(c); }
  c.t = 1.6; c.m.visible = true; c.m.scale.setScalar(vm.scale.x * 1.1 * s); vm.localToWorld(c.m.position.set(0.004, 0.056, 0)); c.m.quaternion.copy(vm.quaternion);
  c.v.set(0.9 + Math.random() * 0.7, 1.7 + Math.random() * 0.7, 0.25 + Math.random() * 0.4).applyQuaternion(R.camera.quaternion).add(G.vel.lengthSq() < 400 ? G.vel : _gmA.set(0, 0, 0)); c.w.set(rnd(-16, -28), rnd(-6, 6), rnd(-8, 8));
}
function updateCases(dt) { for (const c of GUNM.cases) if (c.t > 0) { c.t -= dt; c.v.y -= 9.8 * dt; c.m.position.addScaledVector(c.v, dt); c.m.rotateX(c.w.x * dt); c.m.rotateY(c.w.y * dt); const y = floorAt(c.m.position.x, c.m.position.z) + 0.006; if (c.m.position.y < y && c.v.y < 0) { c.m.position.y = y; c.v.y *= -0.32; c.v.x *= 0.5; c.v.z *= 0.5; c.w.multiplyScalar(0.45); } if (c.t <= 0) c.m.visible = false; } }
