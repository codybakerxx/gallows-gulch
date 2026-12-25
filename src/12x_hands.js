// ---------- YOUR OWN HANDS (v58) ----------
// What you hold in the first person is held in a gloved hand, with a shirt sleeve behind it (both hands on a long gun, the bow in the left,
// the left on the reins in the getaway). Each is the same glove and sleeve the townsfolk wear, on the same bones: only the forearm and the
// hand of it are drawn. It's placed after the gun has been (12v gunMotion), from where that gun is gripped, so it goes with every kick,
// sway and reload; the forearm runs back to an elbow below the edge of the view. Nothing about where a gun points or where it's held
// changes: the hands are put to the guns, not the guns to the hands.
//   - FPH_GRIP: by weapon, for each hand: at (where its grip point goes, in the gun's frame: barrel along +z, +x to the left), s (the line
//     across the knuckles, little finger to index), n (which way the palm faces), el (the elbow, in the view's frame, off the wrist), curl
//     (how far each finger closes: index, middle, ring, little, thumb).
const FPH = { R: null, L: null, act: { ch: null } };
const FPH_GRIP = {
  pistol: { R: { at: [0.004, -0.043, -0.054], s: [0, 0.95, -0.31], n: [1, 0, 0.1], el: [0.16, -0.3, 0.3], curl: [0.5, 1.1, 1.16, 1.18, 0.62] } },
  derringer: { R: { at: [0.004, 0.0, -0.05], s: [0, 0.86, -0.5], n: [1, 0, 0.12], el: [0.16, -0.3, 0.3], curl: [0.6, 1.2, 1.3, 1.3, 0.8] } },
  winchester: { R: { at: [0.0, 0.004, -0.088], s: [0, 0.32, 0.95], n: [1, 0.3, 0], el: [0.2, -0.22, 0.3], curl: [0.7, 1.12, 1.15, 1.15, 0.8] }, L: { at: [0, 0.006, 0.235], s: [0, 0, 1], n: [-0.25, 1, 0], el: [-0.24, -0.34, 0.12], curl: [0.92, 0.95, 0.95, 0.92, 0.75] } },
  shotgun: { R: { at: [0.0, 0.004, -0.088], s: [0, 0.32, 0.95], n: [1, 0.3, 0], el: [0.2, -0.22, 0.3], curl: [0.7, 1.12, 1.15, 1.15, 0.8] }, L: { at: [0, 0.004, 0.17], s: [0, 0, 1], n: [-0.25, 1, 0], el: [-0.24, -0.34, 0.12], curl: [0.82, 0.86, 0.86, 0.84, 0.6], part: "brk" } },
  sharps: { R: { at: [0.0, 0.004, -0.088], s: [0, 0.32, 0.95], n: [1, 0.3, 0], el: [0.2, -0.22, 0.3], curl: [0.7, 1.12, 1.15, 1.15, 0.8] }, L: { at: [0, 0.002, 0.2], s: [0, 0, 1], n: [-0.25, 1, 0], el: [-0.24, -0.34, 0.12], curl: [0.9, 0.93, 0.93, 0.9, 0.7] } },
  gatling: { R: { at: [-0.035, -0.028, -0.118], s: [0, 1, 0], n: [0.35, 0, 1], el: [0.16, -0.26, 0.26], curl: [1, 1.05, 1.05, 1.05, 0.8] }, L: { at: [0.035, -0.028, -0.118], s: [0, 1, 0], n: [-0.35, 0, 1], el: [-0.12, -0.26, 0.26], curl: [1, 1.05, 1.05, 1.05, 0.8] } },
  bow: { L: { at: [0, 0, -0.004], s: [0, 1, 0], n: [-0.55, 0, 1], el: [-0.14, -0.24, 0.3], curl: [0.95, 1, 1, 1, 0.75] } },
  knives: { R: { at: [0, 0, -0.03], s: [0, 0.1, 1], n: [1, 0.1, 0], el: [0.1, -0.3, 0.26], curl: [0.95, 1.12, 1.15, 1.15, 0.85] } },
  dynamite: { R: { at: [0, 0.02, 0], s: [0, 1, 0], n: [1, 0, 0.25], el: [0.14, -0.3, 0.24], curl: [0.98, 1, 1, 1, 0.75] } },
};
FPH_GRIP.colt = FPH_GRIP.pistol; FPH_GRIP.laser = FPH_GRIP.pistol;
// one hand: the townsfolk's bones, with the glove and the shirt's sleeve cut off above the elbow
function fpHand(side) {
  const S = side === "R" ? "Right" : "Left", sg = side === "R" ? -1 : 1, root = THREE.SkeletonUtils.clone(CHAR.gltf.scene), bones = {}; let surf = null, joints = null;
  root.traverse(o => { if (o.isSkinnedMesh) { if (o.name === "Beta_Surface") surf = o; else joints = o; } }); surf.skeleton.bones.forEach(b => bones[b.name.replace("mixamorig", "")] = b); joints.visible = false; joints.geometry = CHAR.partGeo.glovesLow;
  const cut = (g, x0) => { const p = g.attributes.position, ix = g.index.array, keep = []; for (let t = 0; t < ix.length; t += 3) if (p.getX(ix[t]) * sg > x0 && p.getX(ix[t + 1]) * sg > x0 && p.getX(ix[t + 2]) * sg > x0) keep.push(ix[t], ix[t + 1], ix[t + 2]); const o = new THREE.BufferGeometry(); for (const k in g.attributes) o.setAttribute(k, g.attributes[k]); o.setIndex(keep);
    // (straight at the elbow: what the upper arm would move goes with the forearm instead, so the sleeve runs on out of the view)
    const fi = CHAR.boneIdx[S + "ForeArm"], up = new Set([S + "Arm", S + "Shoulder", "Spine2", "Spine1", "Spine", "Neck", "Hips"].map(n => CHAR.boneIdx[n])), si = g.attributes.skinIndex.clone(); for (let i = 0; i < si.array.length; i++) if (up.has(si.array[i])) si.array[i] = fi; o.setAttribute("skinIndex", si); return o; };
  const low = R.tier === "low"; surf.geometry = cut(CHAR.partGeo[low ? "glovesLow" : "gloves"], 0.3); surf.material = leatherMat(0x5a3a22, 0.82);
  const w = CHAR.wear[low && CHAR.wear.shirt_l ? "shirt_l" : "shirt"], sl = new THREE.SkinnedMesh(cut(w, 0.2), bodyMat([0x8d8b80, 0x4a4038, 0x5a4330, 0x2c2420, 0x3a2516, 0x2a1a10, 0x5b3a3a, 0x8f2b1d, 0xc08a6a], { grime: 0.35 })); sl.bind(surf.skeleton, new THREE.Matrix4()); root.add(sl);
  const H = { side, S, root, ch: { bones }, rest: {}, sleeve: sl, glove: surf, d0: null };
  for (const m of [surf, sl]) { m.frustumCulled = false; m.castShadow = false; m.receiveShadow = true; m.userData.dyn = true; }
  root.traverse(o => { o.userData.dyn = true; }); root.visible = false; R.scene.add(root); root.updateMatrixWorld(true);
  for (const k in bones) if (k.startsWith(S)) H.rest[k] = bones[k].quaternion.clone();
  const fa = bones[S + "ForeArm"], hd = bones[S + "Hand"]; H.p0 = fa.getWorldPosition(V3()); H.d0 = hd.position.clone().normalize(); H.len = hd.getWorldPosition(V3()).distanceTo(H.p0); H.pq = fa.parent.getWorldQuaternion(new THREE.Quaternion());
  handAxes(H); return H;
}
const _fh = [0, 1, 2, 3, 4, 5, 6].map(() => new THREE.Vector3()), _fq = [0, 1, 2, 3].map(() => new THREE.Quaternion()), _fm = new THREE.Matrix4();
// put a hand to its grip: G (a world matrix it's gripped in), g (its grip), scale, the view the elbow's under; pull: the trigger finger
function fpPlace(H, M, g, sc, cam, pull = 0, open = 0) {
  const B = H.ch.bones, S = H.S, r = H.root; r.visible = true; r.scale.setScalar(sc); r.quaternion.set(0, 0, 0, 1);
  const s = _fh[0].set(...g.s).transformDirection(M), n = _fh[1].set(...g.n).transformDirection(M), at = _fh[2].set(...g.at).applyMatrix4(M);
  // fingers first (from the bind pose): where they close doesn't move the grip point
  const C = (CHAR.curl || (CHAR.curl = buildCurl()))[S], F = { Index: 0, Middle: 1, Ring: 2, Pinky: 3, Thumb: 4 };
  for (const c of C) { const f = c.nm.replace(S + "Hand", ""), k = F[f.slice(0, -1)], j = +f.slice(-1); let a = g.curl[k] * (1 - open * (k === 4 ? 0.5 : 0.7)); if (k === 0) a += pull * (j === 1 ? 0.12 : 0.34); B[c.nm].quaternion.copy(H.rest[c.nm]).multiply(_fq[0].setFromAxisAngle(c.ax, c.k * a)); }
  // the hand's turn, the wrist it comes to, and the forearm back from there to the elbow
  const q = handQ(H, H.side, s, n, _fq[1]), W = _fh[3].copy(handAxes(H)[H.side].off).multiplyScalar(sc).applyQuaternion(q).negate().add(at);
  const e = _fh[4].set(...g.el).applyQuaternion(cam.quaternion).normalize().negate(); // (from elbow to wrist)
  const fa = B[S + "ForeArm"], hd = B[S + "Hand"]; const d0 = _fh[5].copy(H.d0).applyQuaternion(H.rest[S + "ForeArm"]).applyQuaternion(H.pq); _fq[2].setFromUnitVectors(d0, e).multiply(H.pq).multiply(H.rest[S + "ForeArm"]); // (its world turn, no twist)
  // the twist: most of the hand's, as the two bones in a forearm give it
  { const rel = _fq[3].copy(_fq[2]).multiply(H.rest[S + "Hand"]).invert().multiply(q); /* (what the hand's turned by, from straight on) */ const ax = _fh[6].copy(H.d0).applyQuaternion(_fq[0].copy(H.rest[S + "Hand"]).invert()); let tw = 2 * Math.atan2(rel.x * ax.x + rel.y * ax.y + rel.z * ax.z, rel.w); tw = Math.atan2(Math.sin(tw), Math.cos(tw)); _fq[2].multiply(_fq[0].setFromAxisAngle(H.d0, tw * 0.8)); }
  fa.quaternion.copy(_fq[0].copy(H.pq).invert().multiply(_fq[2])); hd.quaternion.copy(_fq[0].copy(_fq[2]).invert().multiply(q));
  r.position.copy(W).addScaledVector(e, -H.len * sc).addScaledVector(H.p0, -sc); r.updateMatrixWorld(true);
}
// after the gun in your hand has been put where it is (12v gunMotion)
function fpHands(vm, cam) {
  if (!CHAR.gltf || !vm) return; const id = ARMS.cur || "pistol", G = FPH_GRIP[id], m = vm.children[0], show = vm.visible && m && m.visible !== false, sc = vm.scale.x;
  for (const side of ["R", "L"]) { const g = G && G[side]; if (!g || !show) { if (FPH[side]) FPH[side].root.visible = false; continue; }
    const H = FPH[side] || (FPH[side] = fpHand(side)); let M = vm.matrixWorld; if (g.part && m.userData.parts && m.userData.parts[g.part]) M = _fm.copy(m.userData.parts[g.part].children[0].matrixWorld);
    fpPlace(H, M, g, sc, cam, side === "R" ? 1 - smoothstep(0.05, 0.2, GUNM.fireT) : 0); }
}
function fpHandsOff() { for (const k of ["R", "L"]) if (FPH[k]) FPH[k].root.visible = false; }
