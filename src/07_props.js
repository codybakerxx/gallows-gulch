// ---------- PROPS: gallows, trap, lever, rope + noose, easel whiteboard, set dressing ----------
const GAL = { group: null, doors: [], lever: null, leverPivot: null, rope: null, anchor: new THREE.Vector3(), lanterns: [] };
function place(m, x, y, z, parent) { m.position.set(x, y, z); (parent || GAL.group).add(m); return m; }
function buildGallows() {
  const P = LAY.plat, g = new THREE.Group(); GAL.group = g; R.scene.add(g);
  const x0 = P.x - P.w / 2, x1 = P.x + P.w / 2, z0 = P.z - P.d / 2, z1 = P.z + P.d / 2, H = P.h;
  const T = LAY.trap, tx0 = T.x - T.w / 2, tx1 = T.x + T.w / 2, tz0 = T.z - T.d / 2, tz1 = T.z + T.d / 2;
  // legs + joists
  for (const x of [x0 + 0.08, P.x - 0.95, P.x + 0.95, x1 - 0.08]) for (const z of [z0 + 0.08, z1 - 0.08]) place(woodBox(0.16, H - 0.06, 0.16), x, (H - 0.06) / 2, z);
  for (const z of [z0 + 0.08, tz0 - 0.08, tz1 + 0.08, z1 - 0.08]) place(woodBox(P.w, 0.2, 0.12, MAT.woodDark, true), P.x, H - 0.16, z);
  for (const x of [tx0 - 0.07, tx1 + 0.07]) place(woodBox(0.12, 0.2, P.d, MAT.woodDark), x, H - 0.16, P.z);
  // X braces between legs (front pair outside the drop zone, sides)
  const brace = (ax, az, bx, bz) => { const len = hyp3(bx - ax, bz - az, H - 0.5); const m = woodBox(0.09, len, 0.06, MAT.woodDark);
    m.position.set((ax + bx) / 2, H / 2 - 0.1, (az + bz) / 2); m.lookAt(bx, H - 0.35, bz); m.rotateX(Math.PI / 2); g.add(m); };
  brace(x0 + 0.08, z0 + 0.08, x0 + 0.08, z1 - 0.08); brace(x0 + 0.08, z1 - 0.08, x0 + 0.08, z0 + 0.08);
  brace(x0 + 0.08, z0 + 0.08, P.x - 0.95, z0 + 0.08); brace(P.x - 0.95, z0 + 0.08, x0 + 0.08, z0 + 0.08);
  // skirt on back + left sides
  for (let x = x0; x < x1; x += 0.2) place(woodBox(0.19, H - 0.4, 0.04, MAT.woodDark), x + 0.1, (H - 0.4) / 2, z0 - 0.02).rotation.z = (Math.random() - 0.5) * 0.01;
  for (let z = z0; z < z1; z += 0.2) place(woodBox(0.04, H - 0.4, 0.19, MAT.woodDark), x0 - 0.02, (H - 0.4) / 2, z + 0.1);
  // deck planks running along x, with the trap opening cut out
  const pw = 0.19, rr = rng(3);
  for (let z = z0 + pw / 2; z < z1; z += pw + 0.006) {
    const shade = rr() < 0.3 ? MAT.woodDark : MAT.wood, dy = (rr() - 0.5) * 0.008;
    if (z > tz0 && z < tz1) {
      place(woodBox(tx0 - x0, 0.055, pw, shade, true), (x0 + tx0) / 2, H + dy, z); place(woodBox(x1 - tx1, 0.055, pw, shade, true), (x1 + tx1) / 2, H + dy, z);
    } else place(woodBox(P.w, 0.055, pw, shade, true), P.x, H + dy, z);
  }
  // trap doors: two leaves hinged on their outer edges
  for (const side of [-1, 1]) {
    const pivot = new THREE.Group(); pivot.position.set(side < 0 ? tx0 : tx1, H + 0.0, T.z); g.add(pivot);
    for (let z = -T.d / 2 + pw / 2; z < T.d / 2; z += pw + 0.006) { const b = woodBox(T.w / 2 - 0.01, 0.055, pw, MAT.wood, true); b.position.set(-side * (T.w / 4), 0, z); pivot.add(b); }
    // long strap hinges let into the boards, a batten beneath, an iron lip where the leaves meet
    for (const z of [-0.3, 0.3]) { const hinge = new THREE.Mesh(strapHinge(T.w / 2 * 0.74, -side), MAT.iron); hinge.position.set(0, 0.0285, z); pivot.add(hinge); const bt = woodBox(T.w / 2 - 0.09, 0.05, 0.1, MAT.woodDark, true); bt.position.set(-side * (T.w / 4), -0.052, z); pivot.add(bt); }
    const lip = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.05, T.d - 0.03), MAT.iron); lip.position.set(-side * (T.w / 2 - 0.007), -0.002, 0); pivot.add(lip);
    for (const mt of new Set(pivot.children.map(m => m.material))) { const own = pivot.children.filter(m => m.material === mt); if (own.length > 1) { pivot.remove(...own); pivot.add(joined(own, mt)); } } // (v59: a leaf's boards swing as one, so they're drawn as one)
    GAL.doors.push({ pivot, side, ang: 0, vel: 0, slams: 0 });
  }
  // uprights, crossbeam, knee braces
  for (const x of LAY.postX) place(woodBox(0.24, LAY.beamY + 0.35, 0.24), x, (LAY.beamY + 0.35) / 2, P.z);
  place(woodBox(4.0, 0.26, 0.26, MAT.wood, true), P.x, LAY.beamY, P.z);
  for (const [x, s] of [[LAY.postX[0], 1], [LAY.postX[1], -1]]) { const b = woodBox(0.14, 1.05, 0.14, MAT.woodDark); b.position.set(x + s * 0.37, LAY.beamY - 0.42, P.z); b.rotation.z = -s * Math.PI / 4; g.add(b); }
  { // strap iron over the joints, bolted through; bolts through the braces, the stringers and the legs; nails wherever a board crosses a joist
    const B = [], I = [], N = [], by = LAY.beamY, pl = (w, h, d, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), MAT.iron); m.position.set(x, y, z); I.push(m); };
    for (const x of LAY.postX) { for (const e of [-1, 1]) { const f = e > 0 ? "z" : "-z", zf = P.z + e * 0.134; pl(0.075, 0.5, 0.007, x, by - 0.12, zf); pl(0.44, 0.075, 0.007, x, by, zf + e * 0.001); for (const [dx, dy] of [[0, -0.31], [0, -0.2], [-0.17, 0], [0.17, 0]]) B.push([x + dx, by + dy, zf + e * 0.0045, f]); } pl(0.26, 0.007, 0.075, x, by + 0.3535, P.z); }
    for (const [x, s] of [[LAY.postX[0], 1], [LAY.postX[1], -1]]) for (const e of [-1, 1]) for (const [dx, dy] of [[0.1, -0.7], [0.64, -0.15]]) B.push([x + s * dx, by + dy, P.z + e * 0.071, e > 0 ? "z" : "-z"]);
    for (const x of [x0 + 0.08, P.x - 0.95, P.x + 0.95, x1 - 0.08]) for (const y of [H - 0.21, H - 0.12]) B.push([x, y, z1 - 0.018, "z"], [x, y, z0 + 0.018, "-z"]);
    for (const x of LAY.postX) for (const e of [-1, 1]) { pl(0.26, 0.05, 0.007, x, 0.42, P.z + e * 0.1235); B.push([x - 0.07, 0.42, P.z + e * 0.127, e > 0 ? "z" : "-z"], [x + 0.07, 0.42, P.z + e * 0.127, e > 0 ? "z" : "-z"]); }
    for (let z = z0 + pw / 2; z < z1; z += pw + 0.006) for (const x of [x0 + 0.06, tx0 - 0.07, tx1 + 0.07, x1 - 0.06, P.x - 1.5, P.x + 1.5]) { if (x < x0 || x > x1) continue; for (const e of [-0.05, 0.05]) N.push([x + (rr() - 0.5) * 0.02, H + 0.0275, z + e, "y"]); }
    for (let x = x0; x < x1; x += 0.2) for (const y of [0.22, H - 0.62]) N.push([x + 0.1 + (rr() - 0.5) * 0.06, y, z0 - 0.041, "-z"]);
    g.add(joined(I, MAT.iron), studs(boltGeo(1.15), B)); if (RICH()) g.add(studs(nailGeo(1.25), N)); }
  // rope coils round the beam
  GAL.anchor.set(P.x, LAY.beamY - 0.14, P.z);
  { const w = new THREE.Mesh(ropeGeo(wrapPts(0.147, 3.5, 0.041, 20).reverse(), 0.019, { seg: 0.75 }), MAT.rope); w.rotation.x = Math.PI; w.position.set(P.x - 0.06, LAY.beamY, P.z); g.add(w); // (taken round the beam and jammed under itself)
    const h = new THREE.Mesh(ropeGeo([V3(-0.16, -0.146, 0.09), V3(-0.1, -0.162, 0.05), V3(-0.03, -0.172, -0.02), V3(0.05, -0.165, -0.07), V3(0.1, -0.15, -0.1)], 0.019, { seg: 0.75 }), MAT.rope); h.position.set(P.x - 0.02, LAY.beamY, P.z); g.add(h); }
  // stairs
  const S = LAY.stairs, rise = H / S.n, run = (S.zBot - S.zTop) / S.n;
  for (let i = 1; i < S.n; i++) place(woodBox(S.w, 0.05, run + 0.04, MAT.wood), S.x, i * rise, S.zBot - (i - 0.5) * run);
  for (const sx of [-1, 1]) { const len = hyp2(H, S.zBot - S.zTop); const s = woodBox(0.06, 0.28, len, MAT.woodDark); s.position.set(S.x + sx * (S.w / 2 + 0.03), H / 2 - 0.1, (S.zBot + S.zTop) / 2); s.rotation.x = Math.atan2(H, S.zBot - S.zTop); g.add(s); }
  const rpb = place(woodBox(0.08, 1.0, 0.08, MAT.woodDark), S.x + 0.56, 0.5, S.zBot - 0.1), rpt = place(woodBox(0.08, 1.0, 0.08, MAT.woodDark), S.x + 0.56, H + 0.5, S.zTop + 0.05);
  { const len = hyp2(H, S.zBot - S.zTop - 0.15); const rail = woodBox(0.07, 0.07, len, MAT.wood); rail.position.set(S.x + 0.56, H / 2 + 0.98, (S.zBot + S.zTop) / 2); rail.rotation.x = Math.atan2(H, S.zBot - S.zTop - 0.15); g.add(rail); }
  // back railing
  for (let x = x0 + 0.1; x <= x1; x += 0.85) place(woodBox(0.08, 1.0, 0.08, MAT.woodDark), x, H + 0.5, z0 + 0.1);
  place(woodBox(P.w, 0.07, 0.07, MAT.wood, true), P.x, H + 1.0, z0 + 0.1);
  // lever
  const L = LAY.lever, base = place(woodBox(0.3, 0.16, 0.3, MAT.woodDark), L.x, H + 0.08, L.z);
  const lp = new THREE.Group(); lp.position.set(L.x, H + 0.16, L.z); g.add(lp); GAL.leverPivot = lp;
  { const N = []; for (let i = 1; i < S.n; i++) for (const e of [-1, 1]) for (const dz of [-0.07, 0.07]) N.push([S.x + e * (S.w / 2 - 0.05), i * rise + 0.025, S.zBot - (i - 0.5) * run + dz, "y"]); if (RICH()) g.add(studs(nailGeo(1.25), N)); }
  // the lever: a forged bar thickening to its eye, on a pin between two cheeks bolted down, a turned handle worn dark
  const lb = [[0, -0.02], [0.03, -0.02], [0.034, 0.03], [0.03, 0.06], [0.0215, 0.1], [0.0195, 0.4], [0.0175, 0.8], [0.0165, 0.91], [0.024, 0.915], [0.025, 0.925], [0.018, 0.932], [0.012, 0.94], [0.012, 1.14], [0.018, 1.142], [0.016, 1.152], [0, 1.156]].map(([a, b]) => new THREE.Vector2(a, b));
  const bar = new THREE.Mesh(new THREE.LatheGeometry(lb, 14), MAT.iron); bar.castShadow = true; lp.add(bar);
  { const eye = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.05, 16).rotateX(Math.PI / 2), MAT.iron); lp.add(eye); const I = [], sh = new THREE.Shape([[-0.075, 0], [0.075, 0], [0.05, 0.07], [0.03, 0.105], [-0.03, 0.105], [-0.05, 0.07]].map(q => new THREE.Vector2(q[0], q[1]))), ck = new THREE.ExtrudeGeometry(sh, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.0015, bevelSize: 0.0015, bevelSegments: 1 });
    for (const e of [-1, 1]) { const m = new THREE.Mesh(ck, MAT.iron); m.position.set(L.x, H + 0.1, L.z + e * 0.045 - 0.006); I.push(m); } const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.14, 10).rotateX(Math.PI / 2), MAT.iron); pin.position.set(L.x, H + 0.16, L.z); I.push(pin); const ft = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.008, 0.2), MAT.iron); ft.position.set(L.x, H + 0.163, L.z); ft.position.y = H + 0.1635 - 0.0; ft.scale.y = 0.6; I.push(ft); g.add(joined(I, MAT.iron), studs(boltGeo(1), [[L.x - 0.1, H + 0.166, L.z - 0.075, "y"], [L.x + 0.1, H + 0.166, L.z - 0.075, "y"], [L.x - 0.1, H + 0.166, L.z + 0.075, "y"], [L.x + 0.1, H + 0.166, L.z + 0.075, "y"]])); }
  const grip = new THREE.Mesh(new THREE.LatheGeometry([[0.013, -0.1], [0.026, -0.098], [0.031, -0.085], [0.028, -0.07], [0.0335, -0.03], [0.0355, 0.015], [0.0325, 0.06], [0.027, 0.08], [0.031, 0.092], [0.024, 0.1], [0.013, 0.101]].map(([a, b]) => new THREE.Vector2(a, b)), 16), MAT.woodDark); { const u = grip.geometry.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, 0.02 + Math.abs(u.getX(i) * 2 - 1) * 0.1, u.getY(i) * 0.2); } grip.position.y = 1.02; lp.add(grip);
  GAL.leverTip = grip; lp.rotation.z = -0.35; GAL.lever = 0;
  // wanted poster on the right upright
  const poster = new THREE.Mesh(paperGeo(0.42, 0.56, 9), posterMat(1)); poster.position.set(LAY.postX[1], 1.65, P.z + 0.1235); poster.rotation.z = 0.04; g.add(poster);
  // lanterns hung from the uprights
  GAL.lanternGroups = [];
  for (const x of LAY.postX) {
    const lg = new THREE.Group(); GAL.lanternGroups.push(lg); lg.position.set(x, 4.25, P.z + 0.3); g.add(lg);
    const pv = new THREE.Group(); pv.position.set(0, 0.24, 0); lg.add(pv); // the hook: the lantern swings from here
    const glass = lampGlass(mirrored(new THREE.MeshStandardMaterial({ color: 0x2a2014, emissive: 0xffa040, emissiveMap: lampGlow(), emissiveIntensity: 0.5, roughness: 0.06 }))); glass.position.y = -0.24; pv.add(glass);
    const lb = lampParts(MAT.iron); lb.position.y = -0.24; pv.add(lb); const br = bracketMesh(0.18); br.position.set(0, 0.25, -0.18); lg.add(br);
    GAL.lanterns.push(glass.material); (GAL.swingers = GAL.swingers || []).push({ pv, ax: 0, az: 0, vx: 0, vz: 0, k: 0.12 });
    if (x === LAY.postX[1] || tierAtLeast("high")) { const pl = new THREE.PointLight(0xff9a40, 0, 9, 2); pl.position.set(0, -0.24, 0.05); pv.add(pl); GAL.lanterns.push(pl); }
  }
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  GAL.doors.forEach(d => d.pivot.userData.dyn = true); lp.userData.dyn = true; GAL.lanternGroups.forEach(l => l.userData.dyn = true);
  bakeGroup(g, o => { for (let p = o; p; p = p.parent) if (p.userData.dyn) return true; return false; });
  buildRope(); buildSetDressing();
}
function setLanterns(d) { const k = smoothstep(0.1, 0.8, d); for (const l of GAL.lanterns) { if (l.isLight) l.intensity = k * 2.6 * (0.92 + 0.08 * Math.sin(performance.now() * 0.013)); else l.emissiveIntensity = 0.3 + k * 4; } }
// ---- the hanging rope: simulated (07b), with the slack coiled between the anchor and a twine tie that parts when the trap drops ----
// a long drop: he falls ~2.1 m, so he hangs clear below the deck (head under the joists, feet off the ground)
const DROP = 2.1;
function buildRope() {
  const A = GAL.anchor, P = LAY.plat, H = P.h, Tr = LAY.trap;
  const L = A.y - (H + 1.5) + DROP - 0.12, D = 1.42, S = L - D;   // anchor to the knot; noose drop below the last tie; the slack is coiled in three lashed loops
  const n = 52, sim = new RopeSim(n, L, 0.42, 0.6), NT = 3, ties = [];
  for (let t = 1; t <= NT; t++) ties.push({ i: Math.round(S / sim.rest * t / NT), at: V3(A.x + 0.125 * t, A.y, A.z) });
  const j = ties[NT - 1].i, T = ties[NT - 1].at;
  for (let i = 0; i < n; i++) { const k = i * 3;
    if (i <= j) { const t = ties.findIndex(q => i <= q.i), i0 = t ? ties[t - 1].i : 0, a = t ? ties[t - 1].at : A, b = ties[t].at, u = (i - i0) / (ties[t].i - i0), s = S / NT;
      sim.x[k] = lerp(a.x, b.x, u); sim.x[k + 1] = A.y - Math.sin(u * Math.PI) * s * 0.42; sim.x[k + 2] = A.z + Math.sin(u * Math.PI) * (0.02 + 0.015 * t); }
    else { sim.x[k] = T.x; sim.x[k + 1] = T.y - (i - j) * sim.rest; sim.x[k + 2] = T.z; } }
  sim.p.set(sim.x); sim.pin(0, A); for (const q of ties) sim.pin(q.i, q.at);
  sim.boxes.push({ min: V3(P.x - 2.0, LAY.beamY - 0.13, P.z - 0.13), max: V3(P.x + 2.0, LAY.beamY + 0.13, P.z + 0.13) });
  // the deck round the trap opening, down to the joists that frame it: once he hangs below, the rope bends round its edges
  const dy0 = H - 0.28, dy1 = H + 0.03, tx0 = Tr.x - Tr.w / 2, tx1 = Tr.x + Tr.w / 2, tz0 = Tr.z - Tr.d / 2, tz1 = Tr.z + Tr.d / 2, X0 = P.x - P.w / 2, X1 = P.x + P.w / 2, Z0 = P.z - P.d / 2, Z1 = P.z + P.d / 2;
  for (const [a, b] of [[[X0, Z0], [X1, tz0]], [[X0, tz1], [X1, Z1]], [[X0, tz0], [tx0, tz1]], [[tx1, tz0], [X1, tz1]]]) sim.boxes.push({ min: V3(a[0], dy0, a[1]), max: V3(b[0], dy1, b[1]) });
  // the closed leaves are a floor too; nothing below the deck is ever lifted up through it
  sim.top = H + 0.2; sim.floor = (x, z, py) => { const overTrap = Math.abs(x - Tr.x) < Tr.w / 2 && Math.abs(z - Tr.z) < Tr.d / 2;
    return overTrap && !STATE.trap && py > H - 0.05 ? H + 0.03 : groundHeight(x, z); };
  for (let k = 0; k < 300; k++) { updateWind(1 / 60); sim.step(1 / 60); } // settle into its hang
  const rope = { sim, tie: j, tieAt: T, ties, rest: sim.save(), onNeck: false, loopR: 0.1, side: new THREE.Vector3(1, 0, 0), yaw: 0.4, yawV: 0 };
  rope.tube = new RopeTube(n, RICH() ? 5 : 3, RICH() ? 15 : 9, 0.0195, MAT.rope); R.scene.add(rope.tube.mesh);
  // the hangman's knot: the rope doubled back on itself and bound with seven turns, the end tucked away under the last
  const kp = [], KT = 7; for (let i = 0; i <= KT * 14; i++) { const t = i / (KT * 14), a = t * KT * TAU, q = 0.0172 * (1 - 0.25 * (smoothstep(0.06, 0, t) + smoothstep(0.94, 1, t))); kp.push(V3(Math.cos(a) * q, (t - 0.5) * (KNOT_LEN - 0.02), Math.sin(a) * q)); }
  const kg = weldGeos([ropeGeo(kp, 0.0112, { seg: 0.9 }), ropeGeo([V3(0.007, -KNOT_LEN / 2 - 0.012, 0), V3(0.008, 0, 0), V3(0.004, KNOT_LEN / 2 + 0.01, 0)], 0.0115, { seg: 1.2 }), ropeGeo([V3(-0.009, -KNOT_LEN / 2 - 0.008, 0.002), V3(-0.008, 0, 0), V3(-0.006, KNOT_LEN / 2 + 0.004, 0)], 0.0115, { seg: 1.2 })]);
  rope.knot = new THREE.Mesh(kg, MAT.rope); rope.knot.castShadow = true; rope.knot.userData.dyn = true; R.scene.add(rope.knot);
  const lp = []; for (let i = 0; i < 28; i++) { const a = i / 28 * TAU; lp.push(V3(Math.cos(a), Math.sin(a), 0)); }
  rope.loop = new THREE.Mesh(ropeGeo(lp, 0.142, { closed: true, seg: 0.6 }), MAT.rope); rope.loop.castShadow = true; rope.loop.userData.dyn = true; R.scene.add(rope.loop);
  // the twine lashings that hold the coils up
  rope.twines = []; const twg = ropeGeo(wrapPts(0.1385, 3, 0.0085, 16), 0.0042, { seg: 2.4, sides: 6 });
  for (const q of ties) { const tw = new THREE.Mesh(twg, MAT.rope); tw.position.set(q.at.x, LAY.beamY, q.at.z); tw.castShadow = true; R.scene.add(tw); rope.twines.push(tw); }
  GAL.rope = rope; updateRope(0, 0, null);
}
function resetRope() { const r = GAL.rope, s = r.sim; s.load(r.rest); s.pins = []; s.pin(0, GAL.anchor); for (const q of r.ties) s.pin(q.i, q.at); r.twines.forEach(t => t.visible = true); r.onNeck = false; r.neckLocal = null; s.scale = 1; r.held = null; }
function releaseRopeCoil() { const r = GAL.rope; if (!r.sim.pinned(r.tie)) return; for (const q of r.ties) r.sim.free(q.i); r.twines.forEach(t => t.visible = false); }
const _rc = new THREE.Vector3(), _rd = new THREE.Vector3(), _re = new THREE.Vector3(), _rq = new THREE.Quaternion(), _rm = new THREE.Matrix4(), _rq2 = new THREE.Quaternion();
const KNOT_LEN = 0.12;
// where the noose sits, fixed in the neck bone's frame (captured in the standing pose). v53: fitted to his mesh (the head and neck as he stands
// on the trap, measured vertex by vertex) so the rope never cuts into him: the loop under his jaw, low at the throat and the right of his neck
// where it rests on his shirt collar, high round the back of his neck to the knot behind his left ear; the knot lying back along his head.
// (In v52 the loop was 8 cm across at the height of his jaw and ran through his beard and chin.) In his own frame, from the neck bone: x to
// his side (the knot's), y up, z forward
const NOOSE_FIT = { c: [-0.0039, 0.035, 0.0067], n: [-0.4373, 0.8708, 0.2246], R: 0.1061, attach: [0.084, 0.0867, -0.0226], top: [0.1148, 0.2012, -0.0409] };
function manPt(actor, p, out = new THREE.Vector3()) { const q = actor.root.quaternion, o = actor.ch.bones.Neck.getWorldPosition(_rk);
  return out.copy(o).addScaledVector(_rk2.set(1, 0, 0).applyQuaternion(q), p[0]).addScaledVector(V_UP, p[1]).addScaledVector(_rk2.set(0, 0, 1).applyQuaternion(q), p[2]); }
function noosePose(actor) {
  const r = GAL.rope, B = actor.ch.bones, nb = B.Neck;
  if (!r.neckLocal) {
    const q = actor.root.quaternion, NF = NOOSE_FIT, c = manPt(actor, NF.c), attach = manPt(actor, NF.attach), top = manPt(actor, NF.top), R = NF.R;
    const ringN = V3(...NF.n).applyQuaternion(q).normalize(), ringQ = new THREE.Quaternion().setFromUnitVectors(V3(0, 0, 1), ringN);
    B.Head.updateWorldMatrix(true, false); const topH = top.clone().applyMatrix4(_rm.copy(B.Head.matrixWorld).invert()); // (v53: the knot's top lies against his head and goes with it as he turns it)
    nb.updateWorldMatrix(true, false); const inv = _rm.copy(nb.matrixWorld).invert(), nq = nb.getWorldQuaternion(new THREE.Quaternion());
    r.neckLocal = { c: c.applyMatrix4(inv), attach: attach.applyMatrix4(inv), top: top.applyMatrix4(inv), topH, q: nq.invert().multiply(ringQ), R };
  }
  const L = r.neckLocal; nb.updateWorldMatrix(true, false); const M = nb.matrixWorld, nq = nb.getWorldQuaternion(_rq2);
  const top = actor.hang ? _re.copy(L.top).applyMatrix4(M) : (B.Head.updateWorldMatrix(true, false), _re.copy(L.topH).applyMatrix4(B.Head.matrixWorld));
  return { c: _rc.copy(L.c).applyMatrix4(M), attach: _rd.copy(L.attach).applyMatrix4(M), top, q: _rq.copy(nq).multiply(L.q), R: L.R };
}
const _rk = new THREE.Vector3(), _rk2 = new THREE.Vector3();
// a noose pose: ring centre c, orientation q (ring in its local XY plane), radius R; the knot runs from attach (on the ring) up to top
const newPose = () => ({ c: new THREE.Vector3(), attach: new THREE.Vector3(), top: new THREE.Vector3(), q: new THREE.Quaternion(), R: 0.1 });
const copyPose = (o, p) => { o.c.copy(p.c); o.attach.copy(p.attach); o.top.copy(p.top); o.q.copy(p.q); o.R = p.R; return o; };
const mixPose = (o, a, b, t) => { o.c.lerpVectors(a.c, b.c, t); o.attach.lerpVectors(a.attach, b.attach, t); o.top.lerpVectors(a.top, b.top, t); o.q.copy(a.q).slerp(b.q, t); o.R = lerp(a.R, b.R, t); return o; };
const _freeP = newPose();
// hanging free: knot and ring hang on below the rope's end, the ring turning slowly in the breeze
function freeNoosePose(dt) {
  const r = GAL.rope, sim = r.sim, n = sim.n, E = sim.P(n - 1, _rk), dir = _rk2.subVectors(E, sim.P(n - 4, _rd)).normalize(), P = _freeP;
  r.yawV += (-(r.yaw - 0.4 - WIND.v.z * 0.6) * 3 - r.yawV * 1.2 + (Math.random() - 0.5) * 2 * WIND.gust) * dt; r.yaw += r.yawV * dt;
  _rq.setFromUnitVectors(_rd.set(0, -1, 0), dir); P.q.setFromAxisAngle(dir, r.yaw).multiply(_rq);
  P.top.copy(E); P.attach.copy(E).addScaledVector(dir, KNOT_LEN); P.c.copy(E).addScaledVector(dir, KNOT_LEN + r.loopR - 0.01); P.R = r.loopR; return P;
}
function updateRope(dt, t, np) {
  const r = GAL.rope, sim = r.sim, n = sim.n, c = sim.cut;
  if (c < 0) { r.tube.update((i, out) => sim.P(i, out)); if (r.tube2) r.tube2.mesh.visible = false; }
  else { // cut through: the upper length hangs from the beam, the short piece below stays with the noose
    r.tube.update((i, out) => sim.P(Math.min(i, c), out));
    if (!r.tube2) { r.tube2 = new RopeTube(n, RICH() ? 5 : 3, RICH() ? 15 : 9, 0.0195, MAT.rope); R.scene.add(r.tube2.mesh); }
    r.tube2.mesh.visible = !r.lowHidden; r.tube2.update((i, out) => sim.P(Math.min(n - 1, c + 1 + i), out)); }
  r.knot.visible = r.loop.visible = !r.lowHidden; // (gone with the man once he's back on his feet: the shootout is seen through his eyes)
  const P = np || freeNoosePose(dt), E = np ? sim.P(n - 1, _rk) : P.top;
  // the knot runs from the ring up to where the rope leaves it
  const d = _rk2.subVectors(E, P.attach); const len = d.length() || 1e-6; d.divideScalar(len);
  r.knot.position.copy(P.attach).addScaledVector(d, len / 2); r.knot.quaternion.setFromUnitVectors(V_UP, d); r.knot.scale.set(1, len / KNOT_LEN, 1);
  r.loop.position.copy(P.c); r.loop.quaternion.copy(P.q); r.loop.scale.set(P.R, P.R, 0.11);
  copyPose(r.drawn || (r.drawn = newPose()), P);
}
// ---- easel + whiteboard with live marker canvas ----
const BOARD = { group: null, canvas: null, ctx: null, tex: null, W: 2048, H: 1024, slots: [], wrongSlots: [], font: 140, wfont: 90 };
function buildBoard() {
  const B = LAY.board, grp = new THREE.Group(); grp.position.set(B.x, 0, B.z); grp.rotation.y = B.yaw; R.scene.add(grp); BOARD.group = grp;
  if (R.tier === "low") { BOARD.W = 1024; BOARD.H = 512; }
  const c = document.createElement("canvas"); c.width = BOARD.W; c.height = BOARD.H; BOARD.canvas = c; BOARD.ctx = c.getContext("2d");
  BOARD.tex = canvasTex(c); BOARD.tex.anisotropy = 8;
  const surf = new THREE.Mesh(new THREE.PlaneGeometry(B.w, B.h), new THREE.MeshPhysicalMaterial({ map: BOARD.tex, emissiveMap: BOARD.tex, emissive: 0xffffff, emissiveIntensity: 0.3, roughness: 0.88, sheen: 0.3, sheenRoughness: 0.8, sheenColor: new THREE.Color(0.55, 0.5, 0.4) })); // (a sheet of old newsprint: matte, the faint sheen of paper fibres)
  surf.position.set(0, B.y, 0.035); surf.receiveShadow = true; grp.add(surf); BOARD.surface = surf;
  // a board of planks in a painted frame, its corners halved and pegged; the sheet is tacked to it, and there's a ledge with the grease pencils
  for (let k = 0; k < 6; k++) { const m = woodBox(B.w, B.h / 6 - 0.004, 0.028, MAT.wood, true); m.position.set(0, B.y - B.h / 2 + B.h / 6 * (k + 0.5), 0.0155); grp.add(m); }
  for (const [w, h, x, y, rg] of [[B.w + 0.15, 0.075, 0, B.y + B.h / 2 + 0.02, true], [B.w + 0.15, 0.075, 0, B.y - B.h / 2 - 0.02, true], [0.075, B.h, -B.w / 2 - 0.036, B.y, false], [0.075, B.h, B.w / 2 + 0.036, B.y, false]]) { const f = woodBox(w, h, 0.055, MAT.trimDark, rg); f.position.set(x, y, 0.028); grp.add(f); }
  { const N = []; for (const sx of [-1, 1]) for (const sy of [-1, 1]) { N.push([sx * (B.w / 2 - 0.03), B.y + sy * (B.h / 2 - 0.045), 0.0355, "z"]); for (const e of [-0.018, 0.018]) N.push([sx * (B.w / 2 + 0.036 + e), B.y + sy * (B.h / 2 + 0.02 + e), 0.0558, "z"]); } for (const sx of [-0.33, 0.33]) N.push([sx * B.w, B.y + B.h / 2 - 0.035, 0.0355, "z"]); grp.add(studs(nailGeo(1.9), N)); }
  const tray = woodBox(B.w * 0.9, 0.022, 0.1, MAT.trimDark, true); tray.position.set(0, B.y - B.h / 2 - 0.035, 0.1); grp.add(tray); const trl = woodBox(B.w * 0.9, 0.03, 0.012, MAT.trimDark, true); trl.position.set(0, B.y - B.h / 2 - 0.022, 0.15); grp.add(trl);
  for (const [col, x, ry, l] of [[0x1b2246, -0.6, 0.08, 0.15], [0xa3241b, -0.4, -0.05, 0.12]]) { const cm = new THREE.MeshStandardMaterial({ color: new THREE.Color(col).convertSRGBToLinear(), roughness: 0.5 }), ps = new THREE.CylinderGeometry(0.0085, 0.0085, l, 6), tp = new THREE.ConeGeometry(0.0085, 0.022, 6), by = B.y - B.h / 2 - 0.0155; ps.rotateZ(Math.PI / 2); tp.rotateZ(-Math.PI / 2); tp.translate(l / 2 + 0.011, 0, 0); for (const [gg, mt] of [[ps, MAT.woodRed], [tp, cm]]) { const m = new THREE.Mesh(gg, mt); m.position.set(x, by, 0.115); m.rotation.y = ry; grp.add(m); } }
  { const cl = new THREE.CylinderGeometry(0.0095, 0.008, 0.07, 9); cl.rotateZ(Math.PI / 2); const m = new THREE.Mesh(cl, new THREE.MeshStandardMaterial({ color: 0xcfc8b8, roughness: 1 })); m.position.set(-0.22, B.y - B.h / 2 - 0.0145, 0.11); m.rotation.y = 0.5; grp.add(m); }
  // easel legs
  const legH = B.y + B.h / 2 + 0.25;
  for (const sx of [-1, 1]) { const l = woodBox(0.06, legH + 0.1, 0.05, MAT.wood); l.position.set(sx * (B.w / 2 - 0.25), legH / 2, -0.04); l.rotation.z = sx * 0.06; l.rotation.x = 0.05; grp.add(l); }
  const bl = woodBox(0.06, legH, 0.05, MAT.wood); bl.position.set(0, legH / 2 - 0.05, -0.45); bl.rotation.x = 0.28; grp.add(bl);
  const shelf = woodBox(B.w * 0.98, 0.04, 0.1, MAT.wood, true); shelf.position.set(0, B.y - B.h / 2 - 0.08, -0.03); grp.add(shelf);
  grp.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  surf.castShadow = false; surf.userData.dyn = true;
  bakeGroup(grp, o => o === surf);
  boardLayout("", ""); boardDraw();
}
// board-local metres -> world point (slightly in front of the surface)
function boardWorld(lx, ly, out) { return BOARD.group.localToWorld((out || new THREE.Vector3()).set(lx, LAY.board.y + ly, 0.05)); }
function boardLayout(word) {
  const W = BOARD.W, H = BOARD.H, n = word.length || 1, mx = W * 0.06, rowW = W - mx * 2;
  let rows = 1, per = n, sw = Math.min(rowW / n, H * 0.2);
  if (n > 9) { rows = 2; per = Math.ceil(n / 2); sw = Math.min(rowW / per, H * 0.16); }
  BOARD.font = sw * 0.92; BOARD.slots = [];
  for (let i = 0; i < n; i++) {
    const r = rows === 2 && i >= per ? 1 : 0, j = r ? i - per : i, cnt = rows === 2 ? (r ? n - per : per) : n;
    const x = W / 2 + (j - (cnt - 1) / 2) * sw, y = rows === 1 ? H * 0.47 : H * (r ? 0.6 : 0.37);
    BOARD.slots.push({ x, y, w: sw });
  }
  BOARD.wfont = H * 0.12; BOARD.wy = H * 0.86; BOARD.wx0 = W * 0.26; BOARD.wstep = Math.min(BOARD.wfont * 1.05, (W * 0.7) / Math.max(8, (STATE && STATE.maxWrong) || 8));
}
const px2board = (x, y) => [(x / BOARD.W - 0.5) * LAY.board.w, (0.5 - y / BOARD.H) * LAY.board.h];
// the sheet the words are written on: old newsprint, yellowed to a warm off-white, darker toward its edges, with fibres, a few foxing spots
// and the ghost of the print on its other side showing through. Drawn once; each boardDraw starts from it
function boardPaper(W, H) {
  if (BOARD.paper) return BOARD.paper; const c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d"), r = rng(1888), k = W / 2048;
  g.fillStyle = "#e9d9b2"; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 70; i++) { const x = r() * W, y = r() * H, rad = (80 + r() * 380) * k, gr = g.createRadialGradient(x, y, 0, x, y, rad), dk = r() < 0.55;
    gr.addColorStop(0, dk ? `rgba(160,120,60,${0.03 + r() * 0.05})` : `rgba(255,250,235,${0.04 + r() * 0.06})`); gr.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
  g.fillStyle = "rgba(60,50,40,0.022)"; // (the print on the back: column rules and lines of type, faint and reversed)
  const cols = 5, cw = W / cols; for (let cI = 0; cI < cols; cI++) { const x0 = cI * cw + 28 * k; g.fillRect(cI * cw, 0, 2 * k, H);
    for (let y = 40 * k; y < H - 20 * k; y += 21 * k) { if (r() < 0.12) { y += 24 * k; continue; } g.fillRect(x0, y, (cw - 56 * k) * (r() < 0.15 ? 0.35 + r() * 0.5 : 1), 9 * k); } }
  for (let i = 0; i < 2600; i++) { g.strokeStyle = `rgba(${110 + r() * 50 | 0},${90 + r() * 40 | 0},${60 + r() * 20 | 0},${0.04 + r() * 0.07})`; g.lineWidth = (0.6 + r()) * k; // (fibres)
    const x = r() * W, y = r() * H, a = r() * Math.PI, l = (4 + r() * 14) * k; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
  for (let i = 0; i < 26; i++) { const x = r() * W, y = r() * H, rad = (2 + r() * 9) * k; g.fillStyle = `rgba(140,90,40,${0.12 + r() * 0.2})`; g.beginPath(); g.arc(x, y, rad, 0, TAU); g.fill(); } // (foxing)
  const vg = g.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, W * 0.62); vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(120,80,30,0.32)"); g.fillStyle = vg; g.fillRect(0, 0, W, H);
  const eg = 26 * k; for (const [x0, y0, x1, y1] of [[0, 0, 0, eg], [0, H, 0, H - eg], [0, 0, eg, 0], [W, 0, W - eg, 0]]) { // (the edges browned)
    const lg = g.createLinearGradient(x0, y0, x1, y1); lg.addColorStop(0, "rgba(110,70,25,0.28)"); lg.addColorStop(1, "rgba(110,70,25,0)"); g.fillStyle = lg; g.fillRect(0, 0, W, H); }
  BOARD.paper = c; return c;
}
// the whole sheet
function boardDraw() { boardPaint(); BOARD.todo = null; const S = STATE; BOARD.tex.needsUpdate = true; BOARD.at = S && S.word ? { word: S.word, slots: BOARD.slots, prog: S.prog.slice(), wrong: S.wrong.map(w => w.prog) } : null; }
function boardPaint() {
  const g = BOARD.ctx, W = BOARD.W, H = BOARD.H;
  g.drawImage(boardPaper(W, H), 0, 0);
  const S = STATE; if (!S || !S.word) { g.fillStyle = "rgba(60,70,90,0.18)"; g.font = `${H * 0.16}px "Permanent Marker",cursive`; g.textAlign = "center"; g.fillText("GALLOWS GULCH", W / 2, H * 0.56); return; }
  g.textAlign = "left"; g.textBaseline = "alphabetic"; g.font = `${H * 0.07}px "Permanent Marker",cursive`;
  g.fillStyle = "rgba(38,40,58,0.62)"; g.fillText(S.word.length + " LETTERS", W * 0.05, H * 0.12);
  g.textAlign = "center"; g.font = `${BOARD.font}px "Permanent Marker",cursive`;
  BOARD.slots.forEach((sl, i) => {
    g.strokeStyle = "#1b2246"; g.lineWidth = BOARD.font * 0.06; g.lineCap = "round";
    g.beginPath(); g.moveTo(sl.x - sl.w * 0.36, sl.y + BOARD.font * 0.14); g.lineTo(sl.x + sl.w * 0.36, sl.y + BOARD.font * 0.14); g.stroke();
    const p = S.prog[i]; if (p <= 0) return;
    g.save(); g.beginPath(); g.rect(sl.x - sl.w / 2, sl.y - BOARD.font, sl.w * p, BOARD.font * 1.3); g.clip();
    g.fillStyle = S.lostReveal[i] ? "#a82a1e" : "#18204a"; g.fillText(S.word[i], sl.x, sl.y); g.restore();
  });
  g.textAlign = "left"; g.font = `${BOARD.wfont * 0.5}px "Permanent Marker",cursive`; g.fillStyle = "rgba(38,40,58,0.72)"; g.fillText("MISSED", W * 0.05, BOARD.wy);
  g.textAlign = "center"; g.font = `${BOARD.wfont}px "Permanent Marker",cursive`;
  S.wrong.forEach((w, i) => { const x = BOARD.wx0 + i * BOARD.wstep + BOARD.wstep / 2; g.save(); g.beginPath(); g.rect(x - BOARD.wstep / 2, BOARD.wy - BOARD.wfont, BOARD.wstep * w.prog, BOARD.wfont * 1.3); g.clip(); g.fillStyle = "#a82a1e"; g.fillText(w.ch, x, BOARD.wy); g.restore(); });
}
// as a letter's written (v59): only what the pencil's just gone over is drawn and handed to the graphics chip, a small tile at a time. (The whole
// sheet, 8 MB, went over every frame of it before, and the game caught on it)
function boardInk() {
  const S = STATE, A = BOARD.at, r = R.renderer; if (!A || !R.webgl2 || A.word !== S.word || A.slots !== BOARD.slots || A.prog.length !== S.prog.length || BOARD.tex.version !== r.properties.get(BOARD.tex).__version) return boardDraw();
  const L = []; S.prog.forEach((p, i) => { const s = BOARD.slots[i], q = A.prog[i]; if (p === q) return; A.prog[i] = p; if (p < q) { L.push([s.x - s.w / 2, s.y - BOARD.font, s.w, BOARD.font * 1.3]); return; } L.push([s.x - s.w / 2 + s.w * q, s.y - BOARD.font, s.w * (p - q), BOARD.font * 1.3]); });
  S.wrong.forEach((w, i) => { const q = A.wrong[i] || 0; if (w.prog === q) return; A.wrong[i] = w.prog; L.push([BOARD.wx0 + i * BOARD.wstep + BOARD.wstep * q, BOARD.wy - BOARD.wfont, BOARD.wstep * (w.prog - q), BOARD.wfont * 1.3]); });
  if (!L.length) return; const g = BOARD.ctx, W = BOARD.W, H = BOARD.H, tw = BOARD_TILE, th = H / 4, at = [];
  g.save(); g.beginPath(); for (const [x, y, w, h] of L) { const x0 = Math.max(0, Math.floor(x) - 3), x1 = Math.min(W, Math.ceil(x + w) + 3), y0 = Math.max(0, Math.floor(y) - 2), y1 = Math.min(H, Math.ceil(y + h) + 2); g.rect(x0, y0, x1 - x0, y1 - y0);
    for (let v = y0; v < y1; v += th) for (let u = x0; u < x1; u += tw) at.push(Math.min(u, W - tw), Math.min(v, H - th)); }
  g.clip(); boardPaint(); g.restore(); for (let i = 0; i < at.length; i += 2) boardSend(at[i], at[i + 1], i === at.length - 2);
}
function boardSend(x, y, last) { const W = BOARD_TILE, H = BOARD.H / 4, U = BOARD.tile || (BOARD.tile = (() => { const c = document.createElement("canvas"); c.width = W; c.height = H; return { c, g: c.getContext("2d"), t: canvasTex(c) }; })()), t = BOARD.tex, mip = t.generateMipmaps;
  U.g.drawImage(BOARD.canvas, x, y, W, H, 0, 0, W, H); t.generateMipmaps = mip && last; R.renderer.copyTextureToTexture(_btp.set(x, BOARD.H - y - H), U.t, t); t.generateMipmaps = mip; }
// a new sheet for a new word: eight tiles a frame, in a quarter of a second or less
function boardSheet() { const S = STATE; if (!R.webgl2 || BOARD.tex.version !== R.renderer.properties.get(BOARD.tex).__version) return boardDraw(); boardPaint(); BOARD.at = { word: S.word, slots: BOARD.slots, prog: S.prog.slice(), wrong: S.wrong.map(w => w.prog) }; BOARD.todo = 0; }
function boardTick() { if (BOARD.todo == null) return; const nx = BOARD.W / BOARD_TILE, n = nx * 4; for (let k = 0; k < 8 && BOARD.todo < n; k++) { const i = BOARD.todo++; boardSend(Math.floor(i / 4) * BOARD_TILE, i % 4 * BOARD.H / 4, i === n - 1); } if (BOARD.todo >= n) BOARD.todo = null; }
const _btp = new THREE.Vector2(), BOARD_TILE = 128;
function slotBoardPos(i) { const s = BOARD.slots[i]; return { a: px2board(s.x - s.w * 0.35, s.y - BOARD.font * 0.35), b: px2board(s.x + s.w * 0.35, s.y - BOARD.font * 0.35), h: BOARD.font / BOARD.H * LAY.board.h }; }
function wrongBoardPos(i) { const x = BOARD.wx0 + i * BOARD.wstep + BOARD.wstep / 2; return { a: px2board(x - BOARD.wstep * 0.4, BOARD.wy - BOARD.wfont * 0.35), b: px2board(x + BOARD.wstep * 0.4, BOARD.wy - BOARD.wfont * 0.35), h: BOARD.wfont / BOARD.H * LAY.board.h }; }
// ---- set dressing ----
function barrel(x, z, s = 1) { const b = barrelMesh(s); b.position.set(x, 0, z); R.scene.add(b); return b; } // (07c)
function buildSetDressing() {
  const G0 = new THREE.Group(); R.scene.add(G0); const add0 = R.scene.add.bind(R.scene); R.scene.add = o => G0.add(o);
  try { buildSetDressingInner(); } finally { R.scene.add = add0; }
  bakeGroup(G0, o => (o.material && o.material.roughness < 0.1) || brkSkip(o)); for (const c of [...G0.children]) R.scene.attach(c); R.scene.remove(G0); // (the things that break stay out of it: 12m)
}
function buildSetDressingInner() {
  brkTag(barrel(-6.0, -3.9), "barrel"); brkTag(barrel(-6.5, -4.4, 0.95), "barrel"); brkTag(barrel(-5.95, -4.75, 1.02), "barrel");
  for (const [x, z, s, ry] of [[0.2, -6.9, 0.7, 0.3], [0.75, -7.25, 0.55, 1.1], [-6.4, -7.6, 0.8, 0.2]]) { const c = brkTag(crateBox(s), "crate"); c.position.set(x, s / 2, z); c.rotation.y = ry; R.scene.add(c); }
  // pine coffin leaning on the platform
  { const poly = k => [[-0.22, -1], [0.22, -1], [0.3, 0.45], [0.2, 1], [-0.2, 1], [-0.3, 0.45]].map(p => new THREE.Vector2(p[0] + Math.sign(p[0]) * k, p[1] + Math.sign(p[1]) * (Math.abs(p[1]) > 0.9 ? k : 0))), slab = (k, d, z) => { const g = new THREE.ExtrudeGeometry(new THREE.Shape(poly(k)), { depth: d, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 1 }); g.translate(0, 0, z); const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) { const x = p.getX(i), side = Math.abs(n.getZ(i)) < 0.5; uv.setXY(i, side ? 0.27 + (p.getZ(i) + 0.2) * 0.5 : 0.01 + (x + 0.34) * 0.33, p.getY(i) * 0.5 + 3); } return g; };
    const coffin = brkTag(new THREE.Group(), "coffin"), W = [slab(0, 0.27, -0.16), slab(0.014, 0.022, 0.116)], tr = []; // the box, and a lid that laps it by a finger's width, a strip bradded down the middle
    { const c = new THREE.BoxGeometry(0.1, 1.82, 0.012); c.translate(0, 0, 0.148); const u = c.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, 0.3 + u.getX(i) * 0.05, u.getY(i) * 0.9); W.push(c); const c2 = new THREE.BoxGeometry(0.5, 0.1, 0.012); c2.translate(0, 0.45, 0.148); const v = c2.attributes.uv; for (let i = 0; i < v.count; i++) v.setXY(i, 0.55 + v.getY(i) * 0.05, v.getX(i) * 0.25); W.push(c2); }
    coffin.add(shadowed(new THREE.Mesh(weldGeos(W), MAT.wood))); const Q = poly(-0.016), N = []; for (let i = 0; i < 6; i++) { const a = Q[i], b = Q[(i + 1) % 6], n = Math.max(1, Math.round(a.distanceTo(b) / 0.24)); for (let k = 0; k < n; k++) N.push([lerp(a.x, b.x, (k + 0.5) / n), lerp(a.y, b.y, (k + 0.5) / n), 0.142, "z"]); } coffin.add(studs(nailGeo(1.6), N));
    for (const e of [-1, 1]) for (const y of [-0.45, 0.3]) { const xx = e * (lerp(0.22, 0.3, (y + 1) / 1.45) + 0.004); tr.push(ropeGeo([V3(xx, y - 0.13, 0), V3(xx + e * 0.025, y - 0.1, 0.01), V3(xx + e * 0.05, y - 0.04, 0.03), V3(xx + e * 0.05, y + 0.04, 0.03), V3(xx + e * 0.025, y + 0.1, 0.01), V3(xx, y + 0.13, 0)], 0.011, { seg: 1 })); } coffin.add(shadowed(new THREE.Mesh(weldGeos(tr), MAT.rope))); // (rope handles)
    coffin.position.set(-5.35, 1.0, -3.85); coffin.rotation.set(-0.12, 0.35, 0); R.scene.add(coffin); }
  // water trough + hitching rail near the street
  { const tg = brkTag(new THREE.Group(), "trough"), tr = troughMesh(2.2, 0.5, 0.6); tr.position.set(6.5, 0, -7.5); tg.add(tr); R.scene.add(tg); }
  { const rg = brkTag(new THREE.Group(), "rail"); for (const x of [5.2, 7.8]) { const p = poleMesh(0.085, 0.07, 1.14, MAT.woodDark, 12); p.position.set(x, -0.02, -8.4); rg.add(p); }
    const rail = poleMesh(0.058, 0.05, 2.95, MAT.wood, 12); rail.rotation.z = -Math.PI / 2; rail.position.set(5.03, 1.05, -8.4); rg.add(rail); for (const x of [5.2, 7.8]) { const w = new THREE.Mesh(ropeGeo(wrapPts(0.09, 3, 0.016, 14).map(p => V3(p.y * 0.72, p.z, p.x)), 0.0075, { seg: 1.6, sides: 6 }), MAT.rope); w.rotation.y = 0.0; w.position.set(x, 1.05, -8.4); w.rotation.set(0, Math.PI / 2, 0.5); rg.add(shadowed(w)); } R.scene.add(rg); }
  // wagon wheel leaning against a crate
  const wheel = brkTag(wagonWheel(0.55, 12, MAT.woodDark, 5), "wheel");
  wheel.position.set(0.35, 0.56, -6.35); wheel.rotation.set(0, 0.6, 0.12); R.scene.add(wheel);
  { const [x, z] = streetPt(7, 6.8); wagon(x, z, Math.atan2(STREET.a[0], STREET.a[1]) + 0.25); }
  { const [x, z] = streetPt(33, -7.2); wagon(x, z, Math.atan2(-STREET.a[0], -STREET.a[1]) - 0.15, true); }
  // hay and sacks by the livery, barrels and crates along the boardwalks
  for (const [al, sd] of [[36.5, 8.9], [37.6, 9.3]]) { const [x, z] = streetPt(al, sd); const hb = brkTag(woodBox(1.0, 0.5, 0.6, MAT.hay), "hay"); hb.position.set(x, 0.25, z); hb.rotation.y = Math.random(); R.scene.add(hb); }
  for (const [al, sd] of [[12.5, -9.2], [19.8, 8.6], [27.2, -8.8], [22.6, -9.1]]) { const [x, z] = streetPt(al, sd); brkTag(barrel(x, z, 0.95 + Math.random() * 0.1), "barrel"); }
  for (const [al, sd, s] of [[13.4, -9.3, 0.6], [20.8, 8.9, 0.5], [21.3, 8.7, 0.42]]) { const [x, z] = streetPt(al, sd); const c = brkTag(crateBox(s), "crate", { hp: 2 }); c.position.set(x, s / 2, z); c.rotation.y = Math.random() * 2; R.scene.add(c); }
}
// a farm wagon: a plank box on bolsters, its sides stiffened with stakes and rub irons, spoked wheels on their axles, a spring seat, a brake, the
// tongue down on the ground; some carry a canvas bonnet over hoops
function wagon(x, z, ry, covered) {
  const g = new THREE.Group(), W = [], D = [], I = [], B = [], w = (a, b, c, px, py, pz, rx = 0, y = 0, rz = 0, rg = false) => W.push(putAt(woodBox(a, b, c, MAT.wood, rg), px, py, pz, rx, y, rz)), d = (a, b, c, px, py, pz, rx = 0, y = 0, rz = 0) => D.push(putAt(woodBox(a, b, c, MAT.woodDark), px, py, pz, rx, y, rz)), ir = (a, b, c, px, py, pz, rx = 0, y = 0, rz = 0) => I.push(putAt(new THREE.Mesh(new THREE.BoxGeometry(a, b, c), MAT.iron), px, py, pz, rx, y, rz));
  for (let i = 0; i < 7; i++) w(1.24 / 7 - 0.006, 0.032, 3.1, -0.62 + 1.24 / 7 * (i + 0.5), 0.998, 0); // the bed
  for (const zz of [-1.35, -0.45, 0.45, 1.35]) d(1.3, 0.07, 0.09, 0, 0.945, zz);
  for (const e of [-1, 1]) { for (const [y, h] of [[1.12, 0.205], [1.335, 0.21]]) w(0.028, h, 3.1, e * 0.622, y, 0); d(0.07, 0.09, 3.0, e * 0.42, 0.865, 0); for (const zz of [-1.42, -0.72, 0, 0.72, 1.42]) { d(0.034, 0.5, 0.055, e * 0.652, 1.2, zz); B.push([e * 0.67, 1.1, zz, e > 0 ? "x" : "-x"], [e * 0.67, 1.32, zz, e > 0 ? "x" : "-x"]); } ir(0.034, 0.007, 3.1, e * 0.622, 1.444, 0); ir(0.007, 0.05, 0.62, e * 0.6395, 1.14, 1.02); }
  for (const e of [-1, 1]) { for (const y of [1.12, 1.335]) w(1.21, 0.205, 0.028, 0, y, e * 1.53); for (const x0 of [-0.36, 0.36]) d(0.055, 0.42, 0.03, x0, 1.23, e * 1.558); }
  for (const [zz, r] of [[1.05, 0.45], [-1.05, 0.62]]) { for (const e of [-1, 1]) { const q = wagonWheel(r, r > 0.5 ? 14 : 12, MAT.woodDark, zz > 0 ? 3 + e : 7 + e), s = new THREE.Group(); q.rotation.z = Math.random() * 6; s.add(q); s.rotation.y = e * Math.PI / 2; s.position.set(e * 0.78, r, zz); g.add(s); }
    d(1.5, 0.11, 0.1, 0, r, zz); d(1.02, 0.86 - r - 0.05, 0.1, 0, (r + 0.055 + 0.82) / 2, zz); ir(1.4, 0.008, 0.06, 0, r - 0.058, zz); } // axle, bolster
  d(0.075, 0.085, 2.5, 0, 0.66, 0); d(0.075, 0.075, 2.5, 0, 0.25, 2.55, 0.17); d(1.1, 0.06, 0.07, 0, 0.42, 1.62); for (const e of [-1, 1]) { d(0.6, 0.045, 0.05, e * 0.42, 0.45, 1.78); ir(0.05, 0.05, 0.012, e * 0.7, 0.45, 1.8); }
  w(1.12, 0.04, 0.36, 0, 1.68, 1.22, 0.06, 0, 0, true); w(1.12, 0.17, 0.028, 0, 1.86, 1.03, -0.2, 0, 0, true); for (const e of [-1, 1]) { for (const [zz, a] of [[1.12, 0.45], [1.32, -0.45]]) ir(0.045, 0.28, 0.008, e * 0.46, 1.555, zz, a); ir(0.045, 0.008, 0.34, e * 0.46, 1.448, 1.22); ir(0.03, 0.26, 0.008, e * 0.46, 1.79, 1.05, -0.2); }
  { const p = new THREE.CatmullRomCurve3([V3(0.7, 0.6, -0.36), V3(0.705, 1.0, -0.33), V3(0.71, 1.5, -0.2), V3(0.71, 1.78, -0.1)]); I.push(shadowed(new THREE.Mesh(new THREE.TubeGeometry(p, 10, 0.012, 7), MAT.iron))); d(0.09, 0.16, 0.05, 0.78, 0.62, -0.385); } // the brake and its lever
  g.add(joined(W, MAT.wood), joined(D, MAT.woodDark), joined(I, MAT.iron), studs(boltGeo(0.8), B));
  if (covered) { // canvas over five hoops, sagging between them, laced down along the sides and puckered at the ends
    const N = RICH() ? 56 : 32, M = RICH() ? 60 : 30, pos = [], uv = [], ix = []; for (let i = 0; i <= M; i++) { const t = i / M * 2 - 1, hoop = Math.pow(Math.abs(Math.cos(t * Math.PI * 2)), 0.6), end = smoothstep(0.93, 1, Math.abs(t)); for (let j = 0; j <= N; j++) { const a = j / N * Math.PI, c = Math.cos(a), sn = Math.sin(a), k = 1 - 0.055 * (1 - hoop) * (0.35 + 0.65 * sn) - end * 0.05 + 0.012 * tfbm(c * 3 + 4, t * 7 + sn * 2, 3) + 0.01 * (1 - sn) * Math.sin(t * 58) + end * 0.02 * Math.sin(a * 26); pos.push(c * 0.665 * k, 1.36 + Math.pow(sn, 0.8) * 0.86 * k - (1 - sn) * 0.05, t * 1.56); uv.push(a * 0.75 * 3, t * 1.56 * 3); } }
    for (let i = 0; i < M; i++) for (let j = 0; j < N; j++) { const a = i * (N + 1) + j; ix.push(a, a + N + 1, a + 1, a + 1, a + N + 1, a + N + 2); } const cg = new THREE.BufferGeometry(); cg.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); cg.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); cg.setIndex(ix); cg.computeVertexNormals(); g.add(shadowed(new THREE.Mesh(cg, MAT.canvas)));
    const H = []; for (let k = 0; k < 5; k++) { const t = -1 + k * 0.5, p = []; for (let j = 0; j <= 16; j++) { const a = j / 16 * Math.PI; p.push(V3(Math.cos(a) * 0.65, 1.32 + Math.pow(Math.sin(a), 0.8) * 0.85, t * 1.5)); } const h = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 24, 0.014, 5); { const u = h.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, 0.1 + u.getY(i) * 0.05, u.getX(i) * 2); } H.push(h); } g.add(shadowed(new THREE.Mesh(weldGeos(H), MAT.wood))); }
  g.position.set(x, groundHeight(x, z), z); g.rotation.y = ry; R.scene.add(g);
}
