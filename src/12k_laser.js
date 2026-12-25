// ---------- THE LASER (v36): the ARC-09 MK III ----------
// A futuristic pistol, modelled in another chat from a photo of a zip-tie gun (assets/models/ARC09.glb, packed small for the game by
// tools/pack_arc09.py). It lies on its side on the left-hand crate of the middle cover in the town shootout, down by your left hip, where
// you'd have to look down and to the side to see it. It can be taken up at any time (v37; in v36 only once the revolver was empty): tap
// it (from the crates; from the other cover a tap runs you over to it). If the revolver runs dry while it's still there, it wakes: its
// charge lights come up and pulse there on the crate (v43: silently; it used to hum), and the gunmen give you a little longer before they finish you. Hold Fire and
// it throws a blue beam with a hum: a man the beam touches burns to ash (12o), a crow or a horse comes out as meat (12l); it scorches
// what it touches and breaks what it's held on (12m).
// It holds 20 s of firing. When that's spent it takes 7 s to charge itself again. It goes back on the crate for the next shootout.
// v39: taking it up leaves the revolver on the crate where it lay; tap the revolver there and you've swapped back (the laser goes back on
// the crate, its charge kept, and you can swap again). The beam turns meat on the ground to ash as well (12o). And if it's the gun in your
// hand when the street's cleared, it's the gun you ride out with: the getaway's fight is fought with it (12g chaseBeam).
const LASER_CFG = { charge: 20, recharge: 7, kill: 0.08, envGap: 0.28, scorchGap: 0.05, hold: 0.8 };
const LASER = { ready: false, geo: null, mat: null, e0: 3, crate: null, rev: null, vm: null, state: "crate", lift: null, charge: LASER_CFG.charge, rechargeT: 0, hold: false, firing: false,
  envT: 0, bellT: 0, scorchT: 0, smokeT: 0, beam: null, glowA: null, glowB: null, sparks: null, scorch: null, muz: new THREE.Vector3(), end: new THREE.Vector3(), hudKey: "", awake: false, t: 0, lastSecs: -1 };
const LASER_MUZZLE = new THREE.Vector3(0, 0, 0.246); // (the emitter's mouth, in the gun's own frame once it's turned barrel-forward)
const LASER_BORE = 0.035 * 0.8; // (v53: how far up to hold it so its bore lies on the revolver's (0.035 above the revolver's origin, at its 0.8 scale in the hand))
const _l1 = new THREE.Vector3(), _l2 = new THREE.Vector3(), _l3 = new THREE.Vector3(), _l4 = new THREE.Vector3(), _lq = new THREE.Quaternion();

// ---- the model: one mesh, barrel along +z, the grip under the origin ----
function prepLaser(gltf) {
  const parts = []; let mat = null; gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse(o => { if (!o.isMesh) return; mat = mat || o.material; const src = o.geometry, g = new THREE.BufferGeometry();
    for (const nm of ["position", "normal", "uv"]) { const a = src.attributes[nm], n = a.count, it = a.itemSize, arr = new Float32Array(n * it); // (out of the packed integers into floats)
      for (let i = 0; i < n; i++) { arr[i * it] = a.getX(i); arr[i * it + 1] = a.getY(i); if (it > 2) arr[i * it + 2] = a.getZ(i); } g.setAttribute(nm, new THREE.BufferAttribute(arr, it)); }
    g.setIndex(new THREE.BufferAttribute(new Uint32Array(src.index.array), 1)); const nrm = g.attributes.normal.array.slice(); g.applyMatrix4(o.matrixWorld); g.attributes.normal.array.set(nrm); parts.push({ geo: g }); }); // (v56: the normals as they were: the packing's scale only places the points, 12k's gun lit as it was made)
  const geo = mergeGeos(parts); geo.clearGroups(); geo.setAttribute("uv2", geo.attributes.uv); geo.translate(-0.05, 0, 0); geo.rotateY(-Math.PI / 2); geo.computeBoundingSphere();
  mat.side = THREE.DoubleSide; LASER.e0 = mat.emissiveIntensity || 3; mat.emissiveIntensity = LASER.e0 * 0.3; /* (its lights faintly on: it can be taken up any time) */ LASER.geo = geo; LASER.mat = mat;
  // on the crate: on its side, the barrel toward the street and off to your left
  const crate = LASER.crate = new THREE.Mesh(geo, mat); crate.castShadow = true; crate.receiveShadow = true; crate.userData.dyn = true; crate.visible = false; R.scene.add(crate);
  { const C = SIEGE.covers[1], [cx, cz] = COVERS[1].at, dir = C.side.clone().multiplyScalar(-0.75).addScaledVector(C.away, -0.55).normalize();
    crate.position.set(cx, 0.8 + 0.027, cz).addScaledVector(C.side, -0.5).addScaledVector(C.away, 0.18); crate.rotation.set(0, Math.atan2(dir.x, dir.z), Math.PI / 2, "YXZ"); crate.updateMatrixWorld(true); }
  // the revolver, left on the crate where the laser lay while you have the laser (v39)
  const rev = LASER.rev = new THREE.Group(), revGun = LASER.revGun = revHolder(); /* (v56: the detailed one, 12v) */ rev.add(revGun); LASER.revShows = "rev"; // (v55: or the weapon from the gunsmith's range you set down: laserCrateGun)
  rev.traverse(o => { if (o.isMesh) { o.castShadow = true; o.userData.dyn = true; } }); rev.visible = false; R.scene.add(rev);
  rev.position.copy(crate.position).add(V3(0, -0.002, 0)); rev.quaternion.copy(crate.quaternion); rev.updateMatrixWorld(true);
  // in your hand
  const vm = LASER.vm = new THREE.Group(), vmMesh = new THREE.Mesh(geo, mat); vmMesh.frustumCulled = false; vm.add(vmMesh); vm.visible = false; R.scene.add(vm);
  // the beam, the glow at each end of it, blue sparks and scorch marks
  LASER.beam = laserBeamMesh(); const glow = laserGlowTex();
  for (const k of ["glowA", "glowB"]) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: 0x9ad8ff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false }));
    s.visible = false; s.renderOrder = 8; R.scene.add(s); LASER[k] = s; }
  LASER.glowA.material.depthTest = false;
  LASER.sparks = pointPool(220, 0.045, 0x8fd6ff, true); LASER.scorch = decalPool(140, scorchTex(), false, 0.16); LASER.scorch.im.visible = false; // (drawn only once there is a mark)
  if (LEAN.n) leanMovers(crate, 1); // (v59: its shadow, and the gun itself from across the street, drawn plainer; in your hand it's as it was made)
  LASER.ready = true; resetLaser();
}
function laserGlowTex() { const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d"), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.2, "rgba(200,235,255,0.9)"); gr.addColorStop(0.5, "rgba(80,160,255,0.35)"); gr.addColorStop(1, "rgba(30,80,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return canvasTex(c); }
function scorchTex() { // a burn: black soot, browner at its ragged edge
  const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d"), r = rng(77);
  for (let i = 0; i < 14; i++) { const a = r() * TAU, d = r() * 9, gr = g.createRadialGradient(32 + Math.cos(a) * d, 32 + Math.sin(a) * d, 0, 32 + Math.cos(a) * d, 32 + Math.sin(a) * d, 14 + r() * 10);
    gr.addColorStop(0, "rgba(10,8,6,0.55)"); gr.addColorStop(0.6, "rgba(40,24,12,0.25)"); gr.addColorStop(1, "rgba(60,40,20,0)"); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); }
  return canvasTex(c);
}
// a ribbon from the muzzle to where it strikes, turned to face the camera: a white-hot core in a blue glow, with light running down it
function laserBeamMesh() {
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(12), 3)); g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array([0, 0, 0, 1, 1, 0, 1, 1]), 2)); g.setIndex([0, 2, 1, 1, 2, 3]);
  const m = new THREE.ShaderMaterial({ uniforms: { t: { value: 0 }, len: { value: 10 }, k: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: "varying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `varying vec2 vU; uniform float t, len, k;
      void main() { float x = abs(vU.y - 0.5) * 2.0, core = exp(-x * x * 30.0), glow = exp(-x * x * 3.5);
        float run = 0.7 + 0.3 * sin(vU.x * len * 5.0 - t * 38.0) * sin(vU.x * len * 1.3 + t * 11.0);
        vec3 c = vec3(0.8, 0.95, 1.0) * core * 1.7 + vec3(0.12, 0.45, 1.0) * glow * 0.95 * run;
        gl_FragColor = vec4(c * k * smoothstep(0.0, 0.015, vU.x), 1.0); }` });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 7; mesh.visible = false; R.scene.add(mesh); return mesh;
}
function setBeam(a, b, k) {
  const B = LASER.beam, P = B.geometry.attributes.position, cam = R.camera.position, d = _l1.subVectors(b, a), len = d.length(); d.divideScalar(Math.max(len, 1e-4));
  const s0 = _l2.crossVectors(d, _l3.subVectors(a, cam)).normalize().multiplyScalar(0.007), s1 = _l4.crossVectors(d, _l3.subVectors(b, cam)).normalize().multiplyScalar(0.025 + len * 0.0022);
  P.setXYZ(0, a.x - s0.x, a.y - s0.y, a.z - s0.z); P.setXYZ(1, a.x + s0.x, a.y + s0.y, a.z + s0.z); P.setXYZ(2, b.x - s1.x, b.y - s1.y, b.z - s1.z); P.setXYZ(3, b.x + s1.x, b.y + s1.y, b.z + s1.z);
  P.needsUpdate = true; B.material.uniforms.len.value = len; B.material.uniforms.k.value = k; B.material.uniforms.t.value = LASER.t; B.visible = true;
}

// ---- states ----
const laserHeld = () => LASER.ready && (LASER.state === "held" || LASER.state === "lift");
const revolverSpent = () => { const S = SIEGE; return S.bullets <= 0 && S.reloads <= 0 && S.reloadT <= 0; };
const laserAvail = () => LASER.ready && LASER.state === "crate" && SIEGE.on; // (v37: any time)
function resetLaser() {
  const L = LASER; if (!L.ready) return; L.state = "crate"; L.lift = null; L.charge = LASER_CFG.charge; L.rechargeT = 0; L.hold = L.firing = false; L.awake = false; L.hudKey = "";
  L.vm.visible = false; L.crate.visible = false; L.rev.visible = false; L.beam.visible = false; gunHud.key = null; SIEGE.vm.lift = null; const rb = $("reloads"); if (rb) rb.style.display = ""; L.glowA.visible = L.glowB.visible = false; L.mat.emissiveIntensity = L.e0 * 0.3;
  Sound.laser(false); Sound.laserWake(null, false); Sound.laserCharge(false);
  L.scorch.used = L.scorch.next = 0; L.scorch.im.count = 0; L.scorch.im.visible = false; L.sparks.life.fill(0); L.sparks.pts.visible = false;
}
// the revolver's empty: it wakes on the crate and its lights pulse
function laserWake() { const L = LASER; if (!L.ready || L.state !== "crate" || L.awake) return; L.awake = true; } // (v43: its lights pulse, and that's all: no hum)
// a tap on the stage: was it on the gun lying on the crate? (a generous ring round where it is on screen)
function laserTap(e) {
  const L = LASER, S = SIEGE; if (!L.ready || L.state !== "crate" || !L.crate.visible || S.phase === "won" || S.phase === "dead" || S.phase === "cut") return false;
  const r = $("scene").getBoundingClientRect(), p = _l1.copy(L.crate.position).project(R.camera); if (p.z > 1 || Math.abs(p.x) > 1.05 || Math.abs(p.y) > 1.05) return false;
  const sx = r.left + (p.x * 0.5 + 0.5) * r.width, sy = r.top + (-p.y * 0.5 + 0.5) * r.height, rad = Math.max(46, 0.13 / Math.max(0.3, L.crate.position.distanceTo(R.camera.position)) * r.height);
  if (hyp2(e.clientX - sx, e.clientY - sy) > rad) return false;
  if (S.run) return true;
  if (S.cover !== 1) { const C = S.covers[1]; S.run = { from: CAM.pos.clone(), to: C.stand.clone(), t: 0, dur: Math.max(0.5, CAM.pos.distanceTo(C.stand) / SIEGE_CFG.runSpeed), to_i: 1, pick: true }; S.crouch = true; return true; }
  laserTake(); return true;
}
// v55: what's left on the crate when you take the laser is what you were holding: the revolver, or the weapon from the gunsmith's range
// (its own model, lying on its side as the laser lay; it used to be the revolver whatever you had), and that's what a tap gives you back
function laserCrateGun() {
  const L = LASER, want = ARMS.cur || "rev"; if (L.revShows === want) return; L.revShows = want; for (const c of L.rev.children.slice()) L.rev.remove(c);
  if (want === "rev") { L.rev.add(L.revGun); return; }
  const m = (ARMS.crate || (ARMS.crate = {}))[want] || (ARMS.crate[want] = armsBuild(want)); m.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = true; } });
  m.scale.setScalar(want === "gatling" ? 0.75 : 1); m.position.set(0, 0, want === "winchester" || want === "sharps" || want === "shotgun" ? -0.12 : 0); L.rev.add(m);
  if (m.userData.string) { m.updateMatrixWorld(true); armsBowString(m, 0); m.userData.arrow.visible = false; } if (m.userData.stick) m.visible = true;
}
// taking it up: it rises off the crate into your hand, lights up, and the fight's back on
function laserTake() {
  const L = LASER, S = SIEGE; if (L.state !== "crate") return; laserCrateGun(); L.state = "lift"; L.lift = { t: 0, p: L.crate.position.clone(), q: L.crate.quaternion.clone() }; L.crate.visible = false; L.hudKey = "";
  Sound.laserWake(null, false); Sound.laserPick(); S.vm.gun.visible = false;
  S.flanker = null; if (S.phase === "doomed") { S.phase = "fight"; $("doomMsg").hidden = true; S.nextShot = 1.6; S.doomFirst = S.doomGap = null;
    for (const E of S.enemies) if (E.alive && E.state === "pause" && E.t > 50) E.t = rnd(0.3, 1.2); }
  const t = $("siegeTip"); t.textContent = "Hold Fire for the beam · 20 s, then it charges itself"; t.hidden = false; S.tip = 3.2; siegeHud();
}
function laserTrigger(on) { const L = LASER, S = SIEGE; L.hold = on; if (on && laserHeld() && !CHASE.on && (S.crouch || S.run || S.cv > 0.5)) nudgeAim(); }
// v39: the revolver you left on the crate. A tap on it (a run to it from the other cover) and it's back in your hand, the laser back on the crate
function revTap(e) {
  const L = LASER, S = SIEGE; if (!L.ready || !laserHeld() || !L.rev.visible || S.phase === "won" || S.phase === "dead" || S.phase === "cut") return false;
  const r = $("scene").getBoundingClientRect(), c = L.rev.localToWorld(_l2.set(0, 0.02, 0.05)), p = _l1.copy(c).project(R.camera); if (p.z > 1 || Math.abs(p.x) > 1.05 || Math.abs(p.y) > 1.05) return false;
  const sx = r.left + (p.x * 0.5 + 0.5) * r.width, sy = r.top + (-p.y * 0.5 + 0.5) * r.height, rad = Math.max(46, 0.13 / Math.max(0.3, c.distanceTo(R.camera.position)) * r.height);
  if (hyp2(e.clientX - sx, e.clientY - sy) > rad) return false;
  if (S.run) return true;
  if (S.cover !== 1) { const C = S.covers[1]; S.run = { from: CAM.pos.clone(), to: C.stand.clone(), t: 0, dur: Math.max(0.5, CAM.pos.distanceTo(C.stand) / SIEGE_CFG.runSpeed), to_i: 1, pick: "rev" }; S.crouch = true; return true; }
  revTake(); return true;
}
function revTake() {
  const L = LASER, S = SIEGE; if (!laserHeld()) return; L.state = "crate"; L.lift = null; L.hold = L.firing = false; L.hudKey = ""; L.awake = false;
  Sound.laser(false); L.beam.visible = false; L.glowA.visible = L.glowB.visible = false; L.vm.visible = false; L.mat.emissiveIntensity = L.e0 * 0.3;
  S.vm.lift = { t: 0, p: L.rev.position.clone(), q: L.rev.quaternion.clone() }; L.rev.visible = false; Sound.clip("cock0", null, 0.9, 0, 0.05); // (off the crate and into your hand: 12d siegeLate)
  gunHud.key = null; const rb = $("reloads"); if (rb) rb.style.display = ""; $("gun").classList.remove("reloading"); siegeHud();
  const The = `The ${ARMS.cur ? ARMS_DEF[ARMS.cur].short : "revolver"}`; // (v55: whatever it is)
  const t = $("siegeTip"); t.textContent = S.bullets + S.reloads > 0 ? `${The} again · the laser waits on the crate` : `${The}'s empty · the laser's on the crate`; t.hidden = false; S.tip = 2.6;
}

// ---- per frame ----
function updateLaser(rdt, dt) {
  const L = LASER, S = SIEGE; if (!L.ready) return; L.t += rdt;
  const chase = CHASE.on && CHASE.laser, live = chase ? CHASE.state === "combat" : S.on && (S.phase === "fight" || S.phase === "doomed" || S.phase === "cleared");
  // (v43: the wake makes no sound now, but in case: no hum left running where it has no business. The wake on the crate is only while you're out of bullets in the fight with it
  // still there to take; once you were dead, or the round was over, it hummed on into the next round, for good. And the recharge's rising
  // tone only while there's a fight it's for)
  if (L.awake && !(S.on && S.phase === "doomed" && L.state === "crate")) { L.awake = false; Sound.laserWake(null, false); }
  if (!L.awake) Sound.laserWake(null, false);
  if (!(L.rechargeT > 0 && (chase || (S.on && S.phase !== "chase")))) Sound.laserCharge(false);
  if (!L.firing && !ARMS.beam) Sound.laser(false); // (v55: nor while the range's laser is firing, 12t)
  L.crate.visible = S.on && L.state === "crate" && S.phase !== "chase" && S.covers[1].grp.visible;
  L.rev.visible = S.on && laserHeld() && S.phase !== "chase" && S.covers[1].grp.visible && !S.vm.lift; // (the revolver where the laser lay: v39)
  if (L.rechargeT > 0) { L.rechargeT -= dt; L.charge = LASER_CFG.charge * clamp(1 - L.rechargeT / LASER_CFG.recharge, 0, 1); // (it charges on the crate too)
    if (L.rechargeT <= 0) { L.rechargeT = 0; L.charge = LASER_CFG.charge; Sound.laserCharge(false); if (L.state !== "crate") Sound.laserReady(); } }
  if (L.state === "crate") { if (L.awake) L.mat.emissiveIntensity = L.e0 * (0.55 + 0.35 * Math.sin(L.t * 5.2)); return; } // (awake on the crate: its lights pulse)
  const up = chase || (!S.crouch && !S.run && S.cv < 0.5), on = live && L.state === "held" && L.hold && up && L.rechargeT <= 0 && L.charge > 0 && $("menu").hidden && (chase || STATE.ts > 0);
  if (on !== L.firing) { L.firing = on; Sound.laser(on); if (on) { if (chase) CHASE.stats.shots++; else S.shots++; } }
  L.mat.emissiveIntensity = L.e0 * (L.rechargeT > 0 ? 0.15 + 0.25 * (0.5 + 0.5 * Math.sin(L.t * 9)) : 0.35 + 0.65 * L.charge / LASER_CFG.charge) * (L.firing ? 1.2 + 0.2 * Math.sin(L.t * 47) : 1);
  L.dtNow = dt; if (L.firing) { L.charge = Math.max(0, L.charge - dt); // (the beam itself is drawn and does its work after the camera has moved: laserLate, or 12g chaseLate)
    if (L.charge <= 0) { L.firing = false; L.rechargeT = LASER_CFG.recharge; Sound.laser(false); Sound.laserEmpty(); Sound.laserCharge(true);
      if (chase) chaseTip("Charge spent · recharging (7 s)", 2.4); else { const t = $("siegeTip"); t.textContent = "Charge spent · recharging (7 s)"; t.hidden = false; S.tip = 2.4; } } }
  updatePoints(L.sparks, dt, true, 0.8);
  if (!chase) laserHud(); // (the getaway draws its own top bar: 12g chaseHud)
}
// the beam this frame: what it touches first, and what that does
function laserBeam(dt) {
  const L = LASER, S = SIEGE; R.camera.updateMatrixWorld(); const ro = R.camera.position.clone(), rd = V3(0, 0, -1).applyQuaternion(R.camera.quaternion).normalize();
  let man = null; for (const E of S.enemies) { if (!E.alive) continue; const far = E.a.ch.bones.Spine2.getWorldPosition(_l1).distanceTo(ro), h = rayActor(E.a, ro, rd, E.female, clamp((far - 12) * 0.007, 0, 0.12)); if (h && (!man || h.t < man.t)) man = Object.assign(h, { E }); }
  const env = sceneryRay(ro, rd, 80), bt = bellRay(ro, rd), cr = crowRay(ro, rd), tg = targetRay(ro, rd), hr = townHorseRay(ro, rd), mt = meatRay(ro, rd), bd = bodyRay(S.hostE ? [...S.enemies, S.hostE] : S.enemies, ro, rd), cands = [];
  if (bt > 0) cands.push([bt, "bell"]); if (man) cands.push([man.t, "man"]); if (cr) cands.push([cr.t, "crow"]); if (tg) cands.push([tg.t, "tgt"]); if (hr) cands.push([hr.t, "horse"]); if (mt) cands.push([mt.t, "meat"]); if (bd) cands.push([bd.t, "body"]); if (env) cands.push([env.distance, "env"]);
  cands.sort((a, b) => a[0] - b[0]); const first = cands[0], at = first ? ro.clone().addScaledVector(rd, first[0]) : ro.clone().addScaledVector(rd, 80);
  L.bellT -= dt; L.envT -= dt; L.scorchT -= dt; L.smokeT -= dt;
  for (const E of S.enemies) if ((!man || man.E !== E) && (!bd || bd.E !== E)) E.laserT = 0;
  if (first) { const k = first[1];
    if (k === "man") { const E = man.E; E.laserT = (E.laserT || 0) + dt; if (E.laserT >= LASER_CFG.kill) { ashHit(E, at, rd); if (!S.enemies.some(q => q.alive) && (S.phase === "fight" || S.phase === "doomed")) siegeWin(); } }
    else if (k === "crow") crowLaser(cr.c, at, rd);
    else if (k === "horse") horseLaser(hr.H, at, rd);
    else if (k === "meat") meatLaser(mt.M, at, rd, dt); // (a drumstick or a steak on the ground: to ash, 12o)
    else if (k === "body") bodyLaser(bd, at, rd, dt, goreFloor); // (v42: one of them already down: to ash where he lies, 12o)
    else if (k === "tgt") { if (tg.weed) weedIgnite(tg.weed, at); /* (v42: a tumbleweed catches fire, 12o) */ else { const T = tg.T; if (T.kind === "bottle") bottleLase(T, at, dt); /* (v56: it melts, as the range's do: 12j) */ else if ((T.laserT || 0) <= L.t) { T.laserT = L.t + 0.3; targetShot(tg, at, rd); } } }
    else if (k === "bell") { if (L.bellT <= 0) { L.bellT = 0.7; bellShot(at, rd); } }
    else { const n = env.face ? _l2.copy(env.face.normal).transformDirection(env.object.matrixWorld) : _l2.set(0, 1, 0); if (n.dot(rd) > 0) n.negate();
      const bk = brkFromHit(env); if (bk) brkHit(bk, dt * 4, at, rd, true); // (a thing that breaks burns through in under a second: 12m)
      if (L.scorchT <= 0 && !(env.object.material === WORLD.winMat) && (!bk || bk.alive)) { L.scorchT = LASER_CFG.scorchGap; const di = decal(L.scorch, at, n, rnd(0.7, 1.2)); if (bk) bk.decals.push([L.scorch, di]); L.scorch.im.visible = true; }
      if (L.envT <= 0) { L.envT = LASER_CFG.envGap; envShot(env, rd, true); } } }
  // sparks and smoke where it strikes; the beam itself and its glow
  for (let i = 0; i < 3; i++) emit(L.sparks, at, _l3.copy(rd).multiplyScalar(-rnd(0.6, 2.2)).add(_l4.set(rnd(-1.4, 1.4), rnd(-0.3, 1.8), rnd(-1.4, 1.4))), rnd(0.12, 0.35));
  if (L.smokeT <= 0 && first) { L.smokeT = 0.12; puff(at.clone().addScaledVector(rd, -0.05), 3, 0.25, 0.14, 1.2, 0.35, 0x8a8682); }
  L.muz.copy(LASER_MUZZLE).applyMatrix4(L.vm.matrixWorld); L.end.copy(at); const fl = 0.85 + 0.15 * Math.sin(L.t * 61);
  setBeam(L.muz, L.end, fl); L.glowA.position.copy(L.muz); L.glowA.scale.setScalar(0.07 * fl); L.glowA.visible = true;
  L.glowB.position.copy(at).addScaledVector(rd, -0.04); L.glowB.scale.setScalar((0.32 + 0.12 * Math.sin(L.t * 37)) * Math.max(1, ro.distanceTo(at) * 0.04)); L.glowB.visible = true;
  CAM.shake = Math.max(CAM.shake, reduceMotion() ? 0 : 0.05);
}
// after the camera's moved (after siegeLate): the gun in your hand, and the blue light the beam throws
function laserLate(rdt) {
  const L = LASER, S = SIEGE; if (!L.ready) return;
  const show = laserHeld() && S.on && (S.phase === "fight" || S.phase === "doomed" || S.phase === "cleared") && !S.run;
  if (!laserHeld() || !S.on || S.phase === "chase") { L.vm.visible = false; L.beam.visible = false; L.glowA.visible = L.glowB.visible = false; return; }
  S.vm.gun.visible = false; if (!show) { L.vm.visible = false; L.beam.visible = false; L.glowA.visible = L.glowB.visible = false; return; }
  const cam = R.camera, th = Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2), hw = d => d * th * cam.aspect, hh = d => d * th, toW = (x, y, z) => _l1.set(x, y, z).applyMatrix4(cam.matrixWorld);
  const down = Ease.inOut(clamp(S.cv, 0, 1)) * 0.22, j = L.firing ? 0.004 : 0, vm = L.vm;
  // v53: held just as the revolver is (12d siegeLate): the same place low on the right, the barrel straight down the line of sight to the
  // crosshair, its bore where the revolver's is (the laser's runs through its origin, the revolver's 3.5 cm above). It used to be turned
  // 15 degrees out to show its side and tipped over, which had it pointing off to the right of where you aimed
  vm.position.copy(toW(Math.min(0.2, hw(0.62) * 0.46) + rnd(-j, j), -hh(0.62) * 0.56 - down + rnd(-j, j), -0.62)); vm.lookAt(toW(0, 0, -25)); vm.translateY(LASER_BORE); vm.scale.setScalar(LASER_CFG.hold);
  vm.visible = S.cv < 0.85;
  if (L.state === "lift") { const T = L.lift; T.t = Math.min(1, T.t + rdt / 0.4); const e = Ease.inOut(T.t); // (off the crate and up into your hand)
    _lq.copy(T.q).slerp(vm.quaternion, e); vm.position.lerpVectors(T.p, _l2.copy(vm.position), e); vm.quaternion.copy(_lq); vm.scale.setScalar(lerp(1, LASER_CFG.hold, e)); vm.visible = true;
    if (T.t >= 1) { L.state = "held"; L.lift = null; } }
  vm.updateMatrixWorld(true);
  if (L.firing) laserBeam(L.dtNow || rdt); else { L.beam.visible = false; L.glowA.visible = L.glowB.visible = false; }
  if (L.firing && KEY_LIGHT) { KEY_LIGHT.color.setRGB(0.35, 0.6, 1); KEY_LIGHT.distance = 7; KEY_LIGHT.intensity = 3.2 + Math.sin(L.t * 53) * 0.6; KEY_LIGHT.position.copy(L.muz); }
}
// the charge, where the revolver's cylinder was: a ring of blue running down as you fire; amber filling back up while it recharges
function laserHud() {
  const L = LASER, S = SIEGE; if (!laserHeld()) return; const k = L.charge / LASER_CFG.charge, rech = L.rechargeT > 0, key = `${Math.round(k * 48)}|${rech}`;
  if (L.hudKey !== key) { L.hudKey = key; const col = rech ? "#d8a246" : "#5ec8ff", a = k * TAU, x = Math.sin(a) * 36, y = -Math.cos(a) * 36;
    const arc = k >= 0.999 ? `<circle r="36" fill="none" stroke="${col}" stroke-width="8"/>` : k > 0.004 ? `<path d="M0 -36 A36 36 0 ${k > 0.5 ? 1 : 0} 1 ${x.toFixed(1)} ${y.toFixed(1)}" fill="none" stroke="${col}" stroke-width="8" stroke-linecap="round"/>` : "";
    $("cyl").innerHTML = `<circle r="46" fill="#1b222c" stroke="#0b0e14" stroke-width="3"/><circle r="36" fill="none" stroke="#2c3747" stroke-width="8"/>${arc}<path d="M5 -25 L-13 4 L-1 4 L-5 25 L13 -6 L1 -6 Z" fill="${rech ? "#d8a246" : "#cfefff"}"/>`;
    const rb = $("reloads"); if (rb) rb.style.display = "none"; $("gun").classList.remove("reloading");
    $("gun").title = rech ? "Laser recharging" : `Laser: ${Math.ceil(L.charge)} s of charge`; $("gun").setAttribute("aria-label", $("gun").title); }
  const secs = rech ? -1 : Math.ceil(L.charge - 1e-6); if (secs !== L.lastSecs) { L.lastSecs = secs; if (!CHASE.on) siegeHud(); }
}
function laserMeta(n2) { const L = LASER, narrow = narrowHud(); return L.rechargeT > 0 ? (narrow ? "Charging" : "Recharging…") : (narrow ? `${Math.ceil(L.charge)} s · ${n2} left` : `${Math.ceil(L.charge)} s of charge · ${n2} gunm${n2 === 1 ? "a" : "e"}n left`); }
