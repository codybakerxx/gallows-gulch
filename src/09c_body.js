// ---------- HOW A BODY CARRIES ITSELF: breath, weight, feet that stay where they are put (v58) ----------
// Laid over the motion-capture clips each frame (Actor.procedural), before a stance, the head and the arms are solved:
//   - he breathes: the chest fills, the shoulders ride up a little, the head stays level; faster after a run
//   - standing, he shifts his weight: the pelvis goes over one leg and tips, the spine curves back over it, the other knee gives
//   - he leans into a start, back into a stop, and into a turn; his chest and head go round before his hips do
//   - his feet stay put: planted where they came down till they lift again, stepping round when he turns on the spot, each at the height
//     of the ground under it
const _bl = Array.from({ length: 12 }, () => new THREE.Vector3()), _blq = Array.from({ length: 5 }, () => new THREE.Quaternion()), _ble = new THREE.Euler();
const angDiff = (a, b) => ((a - b + Math.PI) % TAU + TAU) % TAU - Math.PI;
function newLife(a) {
  const foot = () => ({ on: false, p: new THREE.Vector3(), off: new THREE.Vector3(), yaw: a.yaw, dy: 0, step: -1, from: new THREE.Vector3(), fy: 0, g: 0, c: new THREE.Vector3(), cv: 0 });
  return { br: Math.random() * TAU, brR: 0.9 + Math.random() * 0.25, ex: 0, side: Math.random() < 0.5 ? -1 : 1, amp: 0.7, sw: 0, swV: 0, t: Math.random() * 6, n: Math.random() * 100, pos: a.pos.clone(), v: 0, yaw: a.yaw, r: 0, lean: 0, leanV: 0, roll: 0, rollV: 0, tw: 0, drop: 0, L: foot(), R: foot(), last: 0, hy: 0, hyV: 0, hp: 0, hpV: 0 };
}
// bend a bone in its own frame (the rig's spine bones stand upright: x to his left, y up, z ahead)
function bendBone(b, pitch, yaw, roll) { b.quaternion.multiply(_blq[4].setFromEuler(_ble.set(pitch, yaw, roll))); }
function bodyLife(a, dt) {
  const B = a.ch.bones, L = a.life || (a.life = newLife(a)), h = Math.min(dt, 0.05); if (h <= 0) return;
  const ride = !!a.ride, still = ride ? 0 : 1 - a.walkW, k = a.steadyK ?? 1, t = (L.n += h), near = a.root.position.distanceToSquared(R.camera.position);
  // how he's really moving: speed, how fast it changes, how fast he turns
  const jump = L.pos.distanceToSquared(a.pos) > 1; const v = jump || ride ? 0 : Math.hypot(a.pos.x - L.pos.x, a.pos.z - L.pos.z) / Math.max(dt, 1e-3), r = jump ? 0 : angDiff(a.yaw, L.yaw) / Math.max(dt, 1e-3); L.pos.copy(a.pos); L.yaw = a.yaw;
  const v0 = L.v; L.v += (v - L.v) * Math.min(1, h * 9); L.r += (r - L.r) * Math.min(1, h * 9); const acc = (L.v - v0) / h;
  if (jump) { L.L.on = L.R.on = false; L.L.step = L.R.step = -1; L.L.off.set(0, 0, 0); L.R.off.set(0, 0, 0); }
  // breath
  L.ex += (clamp((L.v - 2) / 2.5, 0, 1) * 1.2 - L.ex) * h * (L.v > 2 ? 0.7 : 0.09); L.br += h * TAU * (0.23 + 0.33 * L.ex) * L.brR; const s0 = Math.sin(L.br - 0.35 * Math.cos(L.br)), bA = (0.011 + 0.022 * L.ex) * (a.panic > 0.05 ? 0.35 : 1) * lerp(0.4, 1, k);
  // his weight, from one leg to the other
  if (still > 0.6 && (L.t -= h) < 0) { L.t = 4 + Math.random() * 9; if (Math.random() < 0.75) L.side = -L.side; L.amp = 0.35 + Math.random() * 0.65; }
  const want = L.side * L.amp * still * k * (a.siege ? 0.25 : 1) * (a.stFeet || a.yOff ? 0 : 1); { const w = 2.6; L.swV += ((want - L.sw) * w * w - L.swV * 2 * w) * h; L.sw += L.swV * h; }
  // leaning into it
  { const wl = clamp(acc * 0.028, -0.1, 0.12) + Math.min(L.v, 4) * 0.008, wr = clamp(-L.r * L.v * 0.045, -0.11, 0.11), w = 7; L.leanV += ((ride ? 0 : wl * k - L.lean) * w * w - L.leanV * 1.7 * w) * h; L.lean += L.leanV * h; L.rollV += ((ride ? 0 : wr * k - L.roll) * w * w - L.rollV * 1.7 * w) * h; L.roll += L.rollV * h; }
  L.tw += (clamp(angDiff(a.yawTarget, a.yaw), -0.9, 0.9) * (ride ? 0 : 0.42) * k - L.tw) * Math.min(1, h * 6);
  if (a.flinchT > 0) a.flinchT -= h; L.fl = (L.fl || 0) + ((a.flinchT > 0 ? 1 : 0) - (L.fl || 0)) * Math.min(1, h * (a.flinchT > 0 ? 16 : 2.6)); if (a.recoilT > 0) a.recoilT -= h; L.rc = (L.rc || 0) + ((a.recoilT > 0 ? 1 : 0) - (L.rc || 0)) * Math.min(1, h * (a.recoilT > 0 ? 9 : 2)); const fl2 = L.fl, back = L.rc * 0.075; // (ducking from a shot; swaying back from a sight)
  const nx = (Math.sin(t * 0.83) + 0.6 * Math.sin(t * 1.37 + 2)) * 0.5 * still * k, nz = (Math.sin(t * 0.71 + 1) + 0.6 * Math.sin(t * 1.63)) * 0.5 * still * k, sw = L.sw;
  if (near > 1600) { bendBone(B.Spine1, L.lean * 0.6 - bA * s0, L.tw * 0.5, -sw * 0.05); B.Spine1.updateMatrixWorld(true); return; } // (far off: the trunk alone)
  // where the clip has his ankles, before the pelvis moves
  const feet = !ride && !a.stFeet && !a.yOff && !a.noFeet, F = [L.L, L.R], S = ["Left", "Right"], A = [_bl[0], _bl[1]], Q = [_blq[0], _blq[1]];
  if (feet) for (let i = 0; i < 2; i++) { B[S[i] + "Foot"].getWorldPosition(A[i]); B[S[i] + "Foot"].getWorldQuaternion(Q[i]); }
  // the pelvis and the spine over it
  const hp = B.Hips, c = Math.cos(a.yaw), s = Math.sin(a.yaw);
  if (!ride) { const w = hp.getWorldPosition(_bl[2]), dx = sw * 0.034 + nx * 0.005 - L.roll * 0.35, dz = nz * 0.006 + L.lean * 0.12; w.x += c * dx + s * dz; w.z += -s * dx + c * dz; w.y -= 0.006 * Math.abs(sw) + L.drop + 0.13 * fl2; if (L.rc > 0.01) { w.x -= s * back * 0.4; w.z -= c * back * 0.4; } hp.position.copy(hp.parent.worldToLocal(w));
    bendBone(hp, L.lean * 0.35, sw * 0.05, sw * 0.062 + L.roll * 0.5); }
  bendBone(B.Spine, L.lean * 0.3 + nz * 0.004 + fl2 * 0.16 - back, L.tw * 0.2 - sw * 0.03, -sw * 0.05 + L.roll * 0.3 - nx * 0.004);
  bendBone(B.Spine1, L.lean * 0.3 - bA * s0 * 0.8 + fl2 * 0.16 - back * 0.5, L.tw * 0.3 - sw * 0.03, -sw * 0.05 + L.roll * 0.15);
  bendBone(B.Spine2, -bA * s0, L.tw * 0.3, sw * 0.02);
  bendBone(B.Neck, bA * s0 * 1.1 - L.lean * 0.4 + fl2 * 0.22 + back * 0.8 + Math.sin(t * 0.57) * 0.012 * k, L.tw * 0.3 + Math.sin(t * 0.43 + 1) * 0.02 * still * k, sw * 0.03 - L.roll * 0.5);
  hp.updateMatrixWorld(true);
  if (near < 100) { const up = (0.012 + 0.02 * L.ex) * s0 * k; turnBone(B.LeftShoulder, a, 0, 0, up); turnBone(B.RightShoulder, a, 0, 0, -up); }
  if (!feet) { L.L.on = L.R.on = false; L.drop *= 1 - Math.min(1, h * 6); return; }
  // the feet
  const fl = a.pos.y, H0 = L.h0 || (L.h0 = CHAR.bind.LeftFoot.y), walking = a.walkW > 0.15; let need = 0;
  for (let i = 0; i < 2; i++) { const f = F[i], o = F[1 - i], P = A[i], hgt = P.y - fl, stretch = Math.hypot(P.x - f.p.x, P.z - f.p.z);
    let g = floorAt(P.x, P.z) - fl; if (Math.abs(g) > 0.13) g = 0; f.g += (g - f.g) * Math.min(1, h * 16);
    f.cv = Math.hypot(P.x - f.c.x, P.z - f.c.z) / h; f.c.copy(P); // (how fast the clip carries this foot over the ground: a foot passing low in its swing isn't planted)
    const down = walking ? hgt < H0 + 0.03 + 0.03 * (a.runK || 0) && f.cv < (f.on ? 1.1 : 0.6) : true; let x = P.x, z = P.z, lift = 0;
    if (f.step >= 0) { f.step += h / 0.34; const e = Ease.inOut(Math.min(1, f.step)); x = lerp(f.from.x, P.x, e); z = lerp(f.from.z, P.z, e); lift = 0.05 * Math.sin(Math.PI * Math.min(1, f.step)); f.dy = f.fy * (1 - e); if (f.step >= 1 || walking) { f.step = -1; f.on = !walking; f.p.set(x, 0, z); f.yaw = a.yaw + f.dy; f.off.set(x - P.x, 0, z - P.z); } }
    else if (f.on) { f.dy = angDiff(f.yaw, a.yaw); const far = stretch > (walking ? 0.13 : 0.085) || Math.abs(f.dy) > 0.42;
      if (stretch > 0.45) { f.on = false; f.off.set(0, 0, 0); f.dy = 0; } else if (walking ? !down || far : far && o.step < 0 && L.last !== i + 1 || Math.abs(f.dy) > 1.1) { if (walking) { f.on = false; f.off.set(f.p.x - P.x, 0, f.p.z - P.z); } else { f.step = 0; f.from.copy(f.p); f.fy = f.dy; L.last = i + 1; } x = f.p.x; z = f.p.z; } else { x = f.p.x; z = f.p.z; if (!walking && !far && L.last === i + 1 && o.step < 0) L.last = 0; } }
    else { const q = Math.exp(-h * 11); f.off.multiplyScalar(q); f.dy *= q; x += f.off.x; z += f.off.z; if (down) { f.on = true; f.p.set(x, 0, z); f.yaw = a.yaw + f.dy; } }
    P.set(x, P.y + f.g + lift, z); if (f.dy) Q[i].premultiply(_blq[2].setFromAxisAngle(V_UP, f.dy));
    // the pelvis comes down if a leg can't reach
    const u = B[S[i] + "UpLeg"].getWorldPosition(_bl[3]), kn = B[S[i] + "Leg"].getWorldPosition(_bl[4]), an = B[S[i] + "Foot"].getWorldPosition(_bl[5]), len = u.distanceTo(kn) + kn.distanceTo(an) - 0.004, d = u.distanceTo(P); if (d > len) need = Math.max(need, d - len); }
  if (need > 0.0005) { const w = hp.getWorldPosition(_bl[2]); w.y -= need * 1.08; hp.position.copy(hp.parent.worldToLocal(w)); hp.updateMatrixWorld(true); }
  for (let i = 0; i < 2; i++) { const P = A[i], f = F[i], ft = B[S[i] + "Foot"]; if (ft.getWorldPosition(_bl[3]).distanceToSquared(P) < 1e-6 && !f.dy) continue;
    const pole = B[S[i] + "Leg"].getWorldPosition(_bl[6]); pole.x += Math.sin(a.yaw + f.dy * 0.6); pole.z += Math.cos(a.yaw + f.dy * 0.6); pole.y += 0.1;
    twoBoneIK(B[S[i] + "UpLeg"], B[S[i] + "Leg"], ft, P, pole, 1); ft.quaternion.copy(ft.parent.getWorldQuaternion(_blq[3]).invert().multiply(Q[i])); ft.updateMatrixWorld(true); }
}
// the head: a spring toward what he looks at, quick to start and easing in, never dead still (the eyes get there first)
function headTurn(a, yaw, pitch, dt) { const L = a.life || (a.life = newLife(a)), h = Math.min(dt, 0.05), w = 8.5; L.hyV += ((yaw - L.hy) * w * w - L.hyV * 1.75 * w) * h; L.hy += L.hyV * h; L.hpV += ((pitch - L.hp) * w * w - L.hpV * 1.75 * w) * h; L.hp += L.hpV * h; return L; }
// ---- how he stands when his hands have nothing to do (v58): folded, on his hips, thumbs in his belt, clasped before or behind him, chin in
// hand; and what they do while he talks, claps or ducks. Wrists (metres, in the rig's bind pose, hung from a bone so they ride with him),
// the line across the knuckles and the way the palm faces, solved before the arms' real work (Actor.ik), which always comes first.
const STANCE = (() => {
  const mir = q => ({ p: [-q.p[0], q.p[1], q.p[2]], s: [-q.s[0], q.s[1], q.s[2]], n: [-q.n[0], q.n[1], q.n[2]], e: [-q.e[0], q.e[1], q.e[2]], b: q.b }), two = (L, dz = 0) => { const R0 = mir(L); R0.p[2] -= dz; return { L, R: R0 }; };
  const hips = { b: "Hips", p: [0.212, 1.075, -0.012], s: [0.1, 0.9, 0.45], n: [-1, 0, 0], e: [1, -0.1, -0.55] }, belt = { b: "Hips", p: [0.155, 1.085, 0.13], s: [-1, 0.25, 0.1], n: [0.1, 0, -1], e: [1, -0.1, -0.6] };
  const T = { folded: { L: { b: "Spine1", p: [-0.105, 1.262, 0.232], s: [0.1, 1, 0.1], n: [-0.1, 0.05, -1], e: [0.5, -1, 0.1] }, R: { b: "Spine1", p: [0.1, 1.205, 0.178], s: [0.1, 1, 0], n: [0.1, 0, -1], e: [-0.5, -1, 0.1] } },
    hips: two(hips), belt: two(belt), hipbelt: { L: hips, R: mir(belt) }, behind: two({ b: "Hips", p: [0.065, 1.04, -0.178], s: [-0.5, 0.85, 0], n: [0, 0, -1], e: [1, -0.2, -0.4] }, -0.035),
    clasp: two({ b: "Hips", p: [0.075, 1.045, 0.2], s: [-0.5, 0.85, 0.1], n: [0, 0.05, -1], e: [1, -0.6, -0.7] }, 0.035),
    chin: { L: { b: "Spine1", p: [-0.085, 1.2, 0.18], s: [0.1, 1, 0], n: [0, 0, -1], e: [0.5, -1, 0.1] }, R: { b: "Neck", p: [-0.05, 1.415, 0.15], s: [-0.95, 0.12, -0.1], n: [0.1, 0.35, -1], e: [-0.35, -1, 0.35] } },
    clap: two({ b: "Spine1", p: [0.05, 1.235, 0.285], s: [0, 0.8, -0.6], n: [-1, 0, 0], e: [0.8, -1, -0.2] }), duck: two({ b: "Neck", p: [0.135, 1.6, 0.13], s: [0.2, 0.1, -1], n: [-1, 0, -0.4], e: [0.6, -1, 0.4] }),
    offer: { L: belt, R: { b: "Spine1", p: [-0.215, 1.165, 0.3], s: [-1, 0.15, 0.1], n: [0.15, 1, -0.2], e: [-0.4, -1, -0.3] } }, spread: two({ b: "Spine1", p: [0.27, 1.17, 0.25], s: [1, 0.3, 0.1], n: [-0.3, 1, -0.1], e: [0.4, -1, -0.4] }),
    point: { L: belt, R: { b: "Spine1", p: [-0.21, 1.34, 0.28], s: [0.1, 0.45, -0.9], n: [1, 0, 0.1], e: [-0.5, -1, 0] } }, chest: { L: hips, R: { b: "Spine1", p: [-0.05, 1.27, 0.175], s: [-0.3, 0.9, 0], n: [0, 0, -1], e: [-0.8, -0.8, 0.1] } } };
  for (const k in T) for (const s of ["L", "R"]) { const q = T[k][s]; for (const j of ["p", "s", "n", "e"]) if (Array.isArray(q[j])) q[j] = new THREE.Vector3(...q[j]); q.s.normalize(); q.n.normalize(); }
  return T; })();
const STANCES = { m: ["folded", "belt", "hipbelt", "hips", "behind", "chin", "", "", "folded"], w: ["clasp", "clasp", "", "folded", "hips", "clasp"], talk: ["offer", "spread", "point", "offer", "chest", "spread"] };
const _rsM = new THREE.Matrix4(), _rsQ = Array.from({ length: 3 }, () => ({ p: new THREE.Vector3(), s: new THREE.Vector3(), n: new THREE.Vector3(), e: new THREE.Vector3() }));
function restSpot(a, q, out) { // a pose's wrist, knuckles, palm and elbow in the world
  if (q.b) { const B = a.ch.bones[q.b]; _rsM.multiplyMatrices(B.matrixWorld, CHAR.boneInv[q.b]); } else _rsM.copy(a.root.matrixWorld);
  out.p.copy(q.p); if (q.b && q.p.z > 0.1 && q.b !== "Neck") out.p.z += 0.045 * Math.max(0, a.ch.spec.build || 0) + (a.ch.spec.body && a.ch.spec.body.coat ? 0.012 : 0); if (q.b === "Hips" && Math.abs(q.p.x) > 0.2 && a.ch.spec.body && (a.ch.spec.body.coat || a.ch.spec.body.skirt)) out.p.x *= 1.08;
  out.p.applyMatrix4(_rsM); for (const j of ["s", "n", "e"]) out[j].copy(q[j]).transformDirection(_rsM); return out;
}
function restArms(a, dt) {
  if (a.bound || a.hang || a.ride) return; const h = Math.min(dt, 0.05), t = a.time, busy = a.siege || a.stair || a.stFeet || a.frozen; let name = a.rest || "";
  const X = a.restA || (a.restA = { L: { w: 0, u: 1, to: null, from: null }, R: { w: 0, u: 1, to: null, from: null }, talk: 0, tn: 0 });
  if (a.flinchT > 0) name = "duck"; else if (a.clapT > 0) { a.clapT -= h; name = "clap"; }
  else if (a.talks && (a.talkAmt || 0) > 0.03) X.talk = 0.5; if (X.talk > 0 && name !== "duck") { X.talk -= h; if ((X.tn -= h) < 0) { X.tn = 0.9 + Math.random() * 1.3; X.tp = STANCES.talk[Math.floor(Math.random() * STANCES.talk.length)]; } name = X.tp; }
  const P = !busy && STANCE[name];
  for (const side of ["L", "R"]) { const x = X[side], ik = a.ik[side], q = P && P[side], want = q && ik.goal === 0 && !(a.grip && a.grip["t" + side] > 0.1) && (a.walkW < 0.25 || name === "duck") ? 1 : 0, quick = name === "duck" ? 3 : 1;
    if (want && q !== x.to) { if (x.w > 0.05 && x.now) { const f = x.now, M = _rsM.copy(a.root.matrixWorld).invert(); x.from = { p: f.p.clone().applyMatrix4(M), s: f.s.clone().transformDirection(M), n: f.n.clone().transformDirection(M), e: f.e.clone().transformDirection(M) }; x.u = 0; } else { x.from = null; x.u = 1; } x.to = q; }
    x.w = clamp(x.w + (want ? h * 1.7 * quick : -h * 2.6), 0, 1); if (x.w <= 0 || !x.to) { x.to = x.w > 0 ? x.to : null; continue; }
    x.u = Math.min(1, x.u + h * 1.9 * quick); const o = restSpot(a, x.to, _rsQ[0]), S = side === "R" ? "Right" : "Left", B = a.ch.bones;
    if (name === "clap") { const c = Math.pow(0.5 + 0.5 * Math.sin(t * 21 * (a.life ? a.life.brR : 1)), 1.5) * 0.11; o.p.addScaledVector(o.n, -c); }
    if (X.talk > 0) o.p.y += (Math.sin(t * 6.3) * 0.018 + Math.sin(t * 9.7 + 1) * 0.01) * (a.talkAmt || 0);
    if (x.u < 1 && x.from) { const f = restSpot(a, x.from, _rsQ[1]), e = Ease.inOut(x.u); o.p.lerpVectors(f.p, o.p, e); for (const j of ["s", "n", "e"]) o[j].lerpVectors(f[j], o[j], e).normalize(); o.p.addScaledVector(_bl[7].set(0, 0, 1).applyQuaternion(a.root.quaternion), 0.05 * Math.sin(Math.PI * e)); }
    const now = x.now || (x.now = { p: new THREE.Vector3(), s: new THREE.Vector3(), n: new THREE.Vector3(), e: new THREE.Vector3() }); for (const j in now) now[j].copy(o[j]);
    const w = Ease.inOut(x.w), pole = B[S + "Arm"].getWorldPosition(_bl[8]).add(o.e); twoBoneIK(B[S + "Arm"], B[S + "ForeArm"], B[S + "Hand"], o.p, pole, w); alignHand(a, side, o.s, o.n, w); }
}
// a man in a crowd: he looks about, changes how he stands, now and then says a word to whoever's beside him
function crowdLife(a, dt, all, women) {
  if (a.restN === undefined) { a.restN = 0; a.restT = 0; a.glT = Math.random() * 6; }
  if ((a.restT -= dt) < 0) { const L = women ? STANCES.w : STANCES.m; a.rest = L[Math.floor(Math.random() * L.length)]; a.restT = 14 + Math.random() * 26; }
  const G = a.glance || (a.glance = { t: 0, p: new THREE.Vector3(), a: null }); G.t -= dt; if (G.t > 0 && G.a) G.a.ch.bones.Head.getWorldPosition(G.p);
  if ((a.glT -= dt) < 0) { a.glT = 5 + Math.random() * 11; let best = null, bd = 3.2; for (const o of all) { if (o === a || !o.root.visible) continue; const d = o.pos.distanceTo(a.pos) * (0.7 + Math.random() * 0.6), an = Math.abs(angDiff(Math.atan2(o.pos.x - a.pos.x, o.pos.z - a.pos.z), a.yaw)); if (d < bd && an < 1.7) { bd = d; best = o; } }
    G.t = 1 + Math.random() * 2.2; G.a = best; if (!best) { const y = a.yaw + (Math.random() - 0.5) * 1.8; G.p.set(a.pos.x + Math.sin(y) * 6, 1.3 + Math.random() * 1.6, a.pos.z + Math.cos(y) * 6); } }
}
