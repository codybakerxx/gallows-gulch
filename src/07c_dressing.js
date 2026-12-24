// ---------- SET DRESSING (v33): the small things that make the town lived in ----------
// Porch props on every building (lanterns that light at dusk, benches, shutters, crates, sacks, barrels, a step, wanted posters),
// the litter of the street (stones, broken boards, bottles, cans, horseshoes) and tumbleweeds rolling through on the wind.
// How much there is follows the quality tier (TIERS.clutter). All of it is either baked into the town's merged meshes or instanced.
const DRESS = { weeds: null, rng: null };

// a barrel as a group (body, two hoops), standing on y = 0, for anything that bakes it
function barrelMesh(s = 1) {
  barrelGeos(); const grp = new THREE.Group(); for (const [g, m] of [[DRESS.barrelGeo, MAT.wood], [DRESS.hoopGeo, MAT.iron]]) { const o = shadowed(new THREE.Mesh(g, m)); o.position.y = 0.43; grp.add(o); }
  grp.scale.setScalar(s); return grp;
}
// a lantern (05b): tin body, glass globe that glows at dusk (WORLD.windows drives it, 06), a wire bail
function lanternMesh() {
  if (!WORLD.lampMat) { WORLD.lampMat = new THREE.MeshStandardMaterial({ color: 0x2a2014, emissive: 0xffa040, emissiveIntensity: 0, emissiveMap: lampGlow(), roughness: 0.06, metalness: 0, envMapIntensity: 1.5 }); WORLD.windows.push(WORLD.lampMat); }
  const grp = new THREE.Group(); grp.add(lampGlass(WORLD.lampMat), lampParts(MAT.iron)); return grp;
}
// a wall bracket a lantern hangs from: a plate, an arm with its end turned up into a hook, a scroll beneath, all forged from square bar
function bracketMesh(len = 0.32) {
  const g = new THREE.Group(), L = [], tube = (pts, r, n) => L.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V3(0, p[0], p[1]))), n, r, 5, false)); const pl = new THREE.BoxGeometry(0.05, 0.3, 0.012); pl.translate(0, -0.1, 0.006); L.push(pl);
  tube([[0.02, 0.01], [0.022, len * 0.5], [0.012, len - 0.04], [-0.006, len], [0.012, len + 0.028], [0.036, len + 0.03]], 0.0095, 14); const sc = []; for (let i = 0; i <= 16; i++) { const t = i / 16, a = 0.3 + t * 4.9, q = 0.085 * (1 - t * 0.72); sc.push([-0.085 + Math.cos(a) * q, len * 0.42 + Math.sin(a) * q]); } tube([[-0.22, 0.012], [-0.17, len * 0.2], [-0.085, len * 0.36 + 0.09], ...sc], 0.0075, 26);
  for (const y of [0.02, -0.22]) { const b = new THREE.SphereGeometry(0.011, 7, 5); b.scale(1, 1, 0.6); b.translate(0, y, 0.014); L.push(b); } g.add(shadowed(new THREE.Mesh(weldGeos(L), MAT.iron))); return g;
}
// a burlap sack, slumped under its own weight: it bulges at the foot, the cloth folds in to the neck, a twist of twine and a ruffled mouth
function sackMesh(r) {
  if (!MAT.burlap) MAT.burlap = new THREE.MeshStandardMaterial({ color: 0xa88e66, map: TEX.fabric.map, normalMap: TEX.fabric.normalMap, normalScale: new THREE.Vector2(1.6, 1.6), roughness: 0.97 });
  const seg = 28, rows = 22, pos = [], uv = [], ix = [], ph = r() * 9, tilt = (r() - 0.5) * 0.12, fat = 0.94 + r() * 0.12; const prof = [[0.05, 0], [0.24, 0], [0.31, 0.04], [0.33, 0.11], [0.31, 0.2], [0.265, 0.29], [0.19, 0.365], [0.1, 0.42], [0.048, 0.455], [0.045, 0.47], [0.075, 0.5], [0.1, 0.545]], cv = new THREE.CatmullRomCurve3(prof.map(p => V3(p[0], p[1], 0)));
  for (let j = 0; j <= rows; j++) { const t = j / rows, c = cv.getPoint(t), fold = smoothstep(0.38, 0.75, t); for (let i = 0; i <= seg; i++) { const a = i / seg * TAU, cx = Math.cos(a), sz = Math.sin(a), k = 1 + 0.1 * tfbm(cx * 1.3 + ph, sz * 1.3 + c.y * 3, 3) + fold * 0.17 * Math.pow(Math.abs(Math.sin(a * 5 + ph + 1.4 * tfbm(cx + ph, sz, 2))), 0.8) - fold * 0.08 + (1 - fold) * 0.02 * Math.sin(a * 9 + c.y * 24);
    pos.push(cx * c.x * k * fat + tilt * c.y, c.y, sz * c.x * k * 0.84 + tilt * 0.6 * c.y); uv.push(i / seg * 5, c.y * 4 + 0.1); } }
  for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) { const a = j * (seg + 1) + i, b = a + seg + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); { const n = g.attributes.normal; for (let j = 0; j <= rows; j++) { const a = j * (seg + 1), b = a + seg, x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), l = Math.hypot(x, y, z) || 1; n.setXYZ(a, x / l, y / l, z / l); n.setXYZ(b, x / l, y / l, z / l); } }
  const cap = new THREE.CircleGeometry(0.09, 14); cap.rotateX(-Math.PI / 2); cap.translate(tilt * 0.53, 0.522, tilt * 0.32); const m = shadowed(new THREE.Mesh(weldGeos([g, cap]), MAT.burlap)), tw = []; for (const y of [0.452, 0.464]) { const t = new THREE.TorusGeometry(0.05, 0.007, 5, 16); t.rotateX(Math.PI / 2 + 0.1); t.translate(tilt * y, y, tilt * 0.6 * y); tw.push(t); }
  const grp = new THREE.Group(); grp.add(m, shadowed(new THREE.Mesh(weldGeos(tw), MAT.rope))); return grp;
}
// a bench: a two-board seat, slab legs let through it and wedged, a stretcher between
function benchMesh(len) { const W = [], D = []; for (const e of [-1, 1]) { W.push(putAt(woodBox(len, 0.045, 0.158, MAT.wood, true), 0, 0.4575, e * 0.081)); D.push(putAt(woodBox(0.045, 0.44, 0.29, MAT.woodDark), e * (len / 2 - 0.17), 0.218, 0, 0, 0, e * -0.09), putAt(woodBox(0.03, 0.09, 0.3, MAT.woodDark), e * (len / 2 - 0.13), 0.4, 0)); }
  D.push(putAt(woodBox(len - 0.3, 0.075, 0.03, MAT.woodDark, true), 0, 0.2, 0)); const g = new THREE.Group(); g.add(joined(W, MAT.wood), joined(D, MAT.woodDark)); return g; }
// wanted posters: each its own face, name and price, a sketch over aged paper with torn corners and the nail holes
function posterMat(i) {
  DRESS.posters = DRESS.posters || [];
  if (DRESS.posters[i]) return DRESS.posters[i];
  const c = document.createElement("canvas"); c.width = 256; c.height = 360; const g = c.getContext("2d"), r = rng(300 + i);
  g.fillStyle = "#d9c79c"; g.fillRect(0, 0, 256, 360);
  for (let k = 0; k < 500; k++) { g.fillStyle = `rgba(${90 + r() * 40 | 0},${60 + r() * 30 | 0},${20},${r() * 0.1})`; g.fillRect(r() * 256, r() * 360, r() * 14, r() * 14); }
  const vg = g.createRadialGradient(128, 180, 60, 128, 180, 230); vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(80,50,10,0.45)"); g.fillStyle = vg; g.fillRect(0, 0, 256, 360);
  g.fillStyle = "#2a1a10"; g.textAlign = "center"; g.font = '64px "Sancreek","Rye",Georgia,serif'; g.fillText("WANTED", 128, 66);
  g.font = '700 17px "Zilla Slab",Georgia,serif'; g.fillText("DEAD OR ALIVE", 128, 92);
  // the sketch: a face in hatching, under a hat
  g.save(); g.translate(128, 175); g.strokeStyle = "rgba(40,25,12,0.85)"; g.lineWidth = 1.2;
  g.beginPath(); g.ellipse(0, 6, 34, 44, 0, 0, TAU); g.stroke();
  for (let k = 0; k < 40; k++) { const y = -30 + k * 1.8, w = Math.sqrt(Math.max(0, 1 - Math.pow((y - 6) / 44, 2))) * 34; g.beginPath(); g.moveTo(-w, y); g.lineTo(-w + 8 + r() * 6, y + 3); g.stroke(); }
  g.fillStyle = "rgba(40,25,12,0.9)"; g.beginPath(); g.ellipse(0, -36, 58, 9, 0, 0, TAU); g.fill(); g.fillRect(-30, -66, 60, 32);
  g.beginPath(); g.arc(-13, 0, 3, 0, TAU); g.arc(13, 0, 3, 0, TAU); g.fill();
  if (r() < 0.6) { g.beginPath(); g.moveTo(-22, 22); g.quadraticCurveTo(0, 14 + r() * 6, 22, 22); g.lineTo(18, 34); g.quadraticCurveTo(0, 28, -18, 34); g.closePath(); g.fill(); } // (a moustache)
  else { g.beginPath(); g.moveTo(-10, 26); g.lineTo(10, 26); g.stroke(); }
  for (let k = 0; k < 24; k++) { g.beginPath(); g.moveTo(-34 + r() * 68, 24 + r() * 26); g.lineTo(-34 + r() * 68, 30 + r() * 26); g.stroke(); } // (stubble and jaw)
  g.restore();
  const names = ["BLACK JACK KETCHUM", "DUTCH HENRY", "KID CURRY", "BIG NOSE GEORGE", "DIRTY DAVE", "SNAKE-EYE PETE", "CALICO JOE", "THE TULSA JACK"], price = ["$500", "$1,000", "$250", "$750", "$2,000"];
  g.font = '700 18px "Zilla Slab",Georgia,serif'; g.fillText(names[i % names.length], 128, 262);
  g.font = '15px Georgia,serif'; g.fillText("for robbery & murder", 128, 284);
  g.font = '48px "Sancreek","Rye",Georgia,serif'; g.fillText(price[(i * 3) % price.length], 128, 334); g.font = '700 12px Georgia,serif'; g.fillText("REWARD", 128, 352);
  g.globalCompositeOperation = "destination-out"; // torn corners
  for (const [x, y] of [[0, 0], [256, 0], [0, 360], [256, 360]]) if (r() < 0.6) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + (x ? -1 : 1) * (6 + r() * 22), y); g.lineTo(x, y + (y ? -1 : 1) * (6 + r() * 26)); g.closePath(); g.fill(); }
  const m = new THREE.MeshStandardMaterial({ map: canvasTex(c), roughness: 0.95, alphaTest: 0.5, side: THREE.DoubleSide });
  DRESS.posters[i] = m; return m;
}

// ---- on every building: called by building() (06) with the group it's building, before the town is baked ----
function buildingProps(grp, w, h, d, pd, name, opt) {
  const k = TIERS[R.tier].clutter; if (!k) return;
  let seed = 0; for (const ch of name || "x") seed = (seed * 31 + ch.charCodeAt(0)) | 0; const r = rng(seed);
  const deckY = 0.25, front = d / 2 + 0.2;
  // lanterns either side of the door on iron brackets
  for (const e of [-1, 1]) { const b = bracketMesh(); b.position.set(e * 0.95, 2.45, front); grp.add(b); const l = brkTag(lanternMesh(), "lantern"); l.position.set(e * 0.95, 2.22, front + 0.3); grp.add(l); }
  // a step up onto the porch, in front of the door
  { const st = woodBox(1.7, 0.13, 0.36, MAT.plank, true); st.position.set(0, 0.065, d / 2 + pd + 0.36); grp.add(st); }
  // shutters beside the ground-floor windows, some hanging open at an angle
  if (!opt.brick && r() < 0.75) for (const sx of [-1, 1]) for (const e of [-1, 1]) { const sh = brkTag(shutterMesh(0.42, 1.34, (DRESS_OF()[name] || [])[2] || MAT.trimGreen), "shutter"); const open = r() < 0.25 ? (0.4 + r() * 0.5) * e * sx : 0;
    sh.position.set(sx * w * 0.3 + e * 0.83, 1.7, front + 0.012); if (open) { sh.rotation.y = open; sh.position.z += 0.12; } grp.add(sh); }
  // a bench against the wall
  if (r() < 0.7) { const b = brkTag(benchMesh(1.3 + r() * 0.4), "bench"), side = r() < 0.5 ? -1 : 1; b.position.set(side * (w * 0.3), deckY, front + 0.32); grp.add(b); }
  // things stacked at the ends of the porch: crates, sacks, a barrel
  for (const side of [-1, 1]) { if (r() > 0.75 * Math.min(1, k)) continue; const x0 = side * (w / 2 - 0.55), z0 = d / 2 + 0.75 + r() * 0.8, kind = r();
    if (kind < 0.4) { const s = 0.5 + r() * 0.2, c = brkTag(crateBox(s, s, s, MAT.woodDark), "crate", { hp: 2 }); c.position.set(x0, deckY + s / 2, z0); c.rotation.y = r() * 0.6; grp.add(c);
      if (r() < 0.6) { const s2 = s * (0.6 + r() * 0.25), c2 = brkTag(crateBox(s2, s2, s2, MAT.wood), "crate", { hp: 2 }); c2.position.set(x0 + (r() - 0.5) * 0.15, deckY + s + s2 / 2, z0); c2.rotation.y = r(); grp.add(c2); } }
    else if (kind < 0.7) { for (let i = 0; i < 2 + (r() * 2 | 0); i++) { const sk = brkTag(sackMesh(r), "sack"); sk.position.set(x0 + (r() - 0.5) * 0.6, deckY, z0 + (r() - 0.5) * 0.5); sk.rotation.y = r() * TAU; sk.scale.setScalar(0.85 + r() * 0.3); grp.add(sk); } }
    else { const b = brkTag(barrelMesh(0.9 + r() * 0.15), "barrel"); b.position.set(x0, deckY, z0); grp.add(b); } }
  // weeds along the front of the porch and at the foot of the side walls
  for (let i = 0; i < 4 + (r() * 4 | 0); i++) weedSpot(grp, (r() - 0.5) * (w + 0.4), d / 2 + pd + 0.3 + r() * 0.25, 0.25 + r() * 0.3);
  for (const e of [-1, 1]) for (let i = 0; i < 3 + (r() * 3 | 0); i++) weedSpot(grp, e * (w / 2 + 0.12 + r() * 0.2), (r() - 0.5) * d, 0.3 + r() * 0.4);
  // a rain barrel at a back corner
  if (r() < 0.6 * k) { const e = r() < 0.5 ? -1 : 1, b = brkTag(barrelMesh(1.05), "barrel"); b.position.set(e * (w / 2 + 0.45), 0, -d / 2 + 0.6); grp.add(b); }
  // wanted posters on the wall and on a porch post
  const pn = r() * 8 | 0, p1 = brkTag(new THREE.Mesh(paperGeo(0.36, 0.5, pn + 1), posterMat(pn)), "poster"); p1.position.set(-w * 0.12, 1.5 + r() * 0.2, front - 0.005); p1.rotation.z = (r() - 0.5) * 0.1; grp.add(p1); // (the NOTICE bills are at -0.42 w and 0.12 w)
  if (r() < 0.6) { const p2 = brkTag(new THREE.Mesh(paperGeo(0.14, 0.2, pn + 4), posterMat((pn + 3) % 8)), "poster"); p2.position.set(-w / 2 + 0.2 + (r() < 0.5 ? 0 : 3) * (w - 0.4) / 3, 1.55, d / 2 + pd + 0.168); p2.rotation.z = (r() - 0.5) * 0.08; grp.add(p2); } // (a handbill on a porch post)
}

// an old tin: beaded round the body, its lid cut and bent back
function canGeo() { const p = [[0, -0.054], [0.032, -0.054], [0.0345, -0.052], [0.0345, -0.048], [0.0328, -0.046], [0.0328, -0.018], [0.0342, -0.014], [0.0328, -0.01], [0.0328, 0.01], [0.0342, 0.014], [0.0328, 0.018], [0.0328, 0.046], [0.0345, 0.048], [0.0345, 0.052], [0.032, 0.054], [0.031, 0.048], [0.031, -0.04], [0, -0.042]].map(([a, b]) => new THREE.Vector2(a, b)); const g = new THREE.LatheGeometry(p, 16), l = new THREE.CircleGeometry(0.03, 14); l.translate(0, 0.03, 0); l.rotateX(-0.45); l.translate(0, 0.054, -0.028); const b = l.clone(); { const ix = b.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } } return weldGeos([g, l, b]); }
// a cast horseshoe: flat bar, wide at the toe, the fuller and nail holes down each branch, heels turned
function shoeGeo() { const s = new THREE.Shape(), out = [], inn = []; for (let i = 0; i <= 18; i++) { const a = lerp(-0.62, Math.PI + 0.62, i / 18), w = 0.021 - 0.006 * Math.abs(i / 9 - 1), rx = 0.062, ry = a < 0 || a > Math.PI ? 0.085 : 0.07; out.push([Math.cos(a) * rx, Math.sin(a) * ry]); inn.push([Math.cos(a) * (rx - w), Math.sin(a) * (ry - w)]); } out.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); inn.reverse().forEach(([x, y]) => s.lineTo(x, y)); s.closePath(); for (const e of [-1, 1]) for (const a of [0.15, 0.5, 0.85]) { const h = new THREE.Path(); h.absarc(e * Math.cos(a) * 0.053, Math.sin(a) * 0.061, 0.0028, 0, TAU, true); s.holes.push(h); }
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.008, bevelEnabled: true, bevelThickness: 0.0015, bevelSize: 0.0015, bevelSegments: 1, curveSegments: 4 }); g.rotateX(-Math.PI / 2); g.translate(0, -0.006, 0); return g; }

// ---- the street's litter: instanced, a handful of draw calls ----
function buildClutter() {
  const k = TIERS[R.tier].clutter; if (!k) return; const r = rng(4242), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3();
  const inTown = (x, z) => { const dx = x - STREET.o[0], dz = z - STREET.o[1], al = dx * STREET.a[0] + dz * STREET.a[1], sd = dx * STREET.r[0] + dz * STREET.r[1]; return { al, sd }; };
  const avoid = (x, z) => Math.abs(x - LAY.board.x) < 1.6 && Math.abs(z - LAY.board.z) < 1.6; // (not under the word board)
  const pick = (alA, alB, sdA, sdB) => { for (let t = 0; t < 20; t++) { const al = lerp(alA, alB, r()), sd = lerp(sdA, sdB, r()), [x, z] = streetPt(al, sd); if (!avoid(x, z)) return [x, z]; } return streetPt(alA, sdA); };
  const put = (geo, mat, n, place, shadow) => { if (n <= 0) return null; const im = new THREE.InstancedMesh(geo, mat, n);
    for (let i = 0; i < n; i++) { const o = place(i); m4.compose(V3(o.x, groundVis(o.x, o.z) + (o.y || 0), o.z), q.setFromEuler(e.set(o.rx || 0, o.ry || 0, o.rz || 0)), sc.set(o.sx, o.sy ?? o.sx, o.sz ?? o.sx)); im.setMatrixAt(i, m4); if (o.col) im.setColorAt(i, o.col); }
    im.castShadow = !!shadow; im.receiveShadow = true; R.scene.add(im); return im; };
  // stones: a lot of little ones all over, some bigger at the edges of the street and round the porches
  const pg = [rockGeo(23, RICH() ? 2 : 1), rockGeo(31, RICH() ? 2 : 1)];
  pg.forEach((g, gi) => put(g, MAT.rock, Math.round(380 * k), () => { const [x, z] = r() < 0.75 ? pick(-14, 62, -12, 12) : pick(-14, 62, (r() < 0.5 ? -1 : 1) * 8, (r() < 0.5 ? -1 : 1) * 12); const s = 0.018 + Math.pow(r(), 3) * (gi ? 0.16 : 0.09);
    return { x, z, y: -s * 0.2, sx: s * (0.8 + r() * 0.5), sy: s, sz: s * (0.8 + r() * 0.5), ry: r() * TAU, rx: (r() - 0.5) * 0.5 }; }, gi === 1));
  // broken boards and sticks, near the buildings and the gallows
  { const g = boxUV(new THREE.BoxGeometry(1, 1, 1), 1, 0.03, 0.12); put(g, MAT.woodDark, Math.round(34 * k), () => { const near = r() < 0.3, [x, z] = near ? [LAY.plat.x + (r() - 0.5) * 9, LAY.plat.z + (r() - 0.5) * 7] : pick(-4, 60, (r() < 0.5 ? -1 : 1) * 7.5, (r() < 0.5 ? -1 : 1) * 10.5);
    const len = 0.25 + r() * 1.1, wd = 0.04 + r() * 0.1; return { x, z, y: 0.012, sx: len, sy: 0.022 + r() * 0.012, sz: wd, ry: r() * TAU, rz: (r() - 0.5) * 0.08 }; }, true); }
  // bottles outside the saloon (some standing, most lying), cans, a few horseshoes
  { const prof = [[0, 0.012], [0.02, 0.004], [0.031, 0], [0.036, 0.006], [0.0365, 0.02], [0.0365, 0.145], [0.034, 0.163], [0.024, 0.181], [0.0145, 0.197], [0.0122, 0.215], [0.0115, 0.236], [0.0155, 0.238], [0.0155, 0.25], [0.0115, 0.251], [0.0095, 0.244], [0, 0.23]].map(([a, b]) => new THREE.Vector2(a, b));
    const g = new THREE.LatheGeometry(prof, 16), mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.06, metalness: 0.0, envMapIntensity: 1.7 }), cols = [0x1c2a10, 0x351a08, 0x16241e, 0x4a2c10].map(c => new THREE.Color(c).multiplyScalar(0.55));
    put(g, mat, Math.round(16 * k), () => { const [x, z] = pick(14, 24, -9.5, -6.5), lying = r() < 0.7; return { x, z, y: lying ? 0.034 : 0, sx: 1, ry: r() * TAU, rz: lying ? Math.PI / 2 : 0, col: cols[r() * 4 | 0] }; }); }
  { const g = canGeo(), mat = photoMat(PH.iron, 0xffffff, { metalness: 0.55 }), col = [0xffe8c8, 0xd0a888, 0xfff4e0].map(c => new THREE.Color(c));
    put(g, mat, Math.round(12 * k), () => { const [x, z] = pick(4, 50, -10, 10); return { x, z, y: 0.034, sx: 1, ry: r() * TAU, rz: Math.PI / 2, rx: (r() - 0.5) * 0.3, col: col[r() * 3 | 0] }; }); }
  { const g = shoeGeo(); put(g, MAT.iron, Math.round(7 * k), () => { const [x, z] = pick(30, 44, 5, 9.5); return { x, z, y: 0.008, sx: 1, sy: 1.6, ry: r() * TAU }; }); }
}

// ---- tumbleweeds: a tangle of dry twigs rolling and bouncing through on the wind, from upwind of the town and out the other side ----
function tumbleweedGeo(seed) {
  const r = rng(seed), parts = [], tube = (pts, r0, n) => { const tg = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n, r0, 3, false), p = tg.attributes.position, path = tg.parameters.path; for (let i = 0; i <= n; i++) { const c = path.getPointAt(i / n), k = 1 - 0.7 * i / n; for (let j = 0; j < 4; j++) { const q = i * 4 + j; p.setXYZ(q, c.x + (p.getX(q) - c.x) * k, c.y + (p.getY(q) - c.y) * k, c.z + (p.getZ(q) - c.z) * k); } } parts.push({ geo: tg.toNonIndexed() }); };
  const N = RICH() ? 74 : 44; for (let i = 0; i < N; i++) { const y = 1 - 2 * (i + 0.5) / N, a = i * 2.39996, s = Math.sqrt(1 - y * y), d = V3(Math.cos(a) * s, y, Math.sin(a) * s), side = V3(r() - 0.5, r() - 0.5, r() - 0.5).cross(d).normalize(), R1 = 0.3 + r() * 0.09, pts = []; for (let k = 0; k <= 5; k++) { const t = k / 5, rr = R1 * Math.sin(Math.min(1, t * 1.25) * Math.PI / 2), w = d.clone().applyAxisAngle(side, 1.9 * t * t * (0.6 + r() * 0.5)); pts.push(w.multiplyScalar(rr * (1 - 0.12 * t * t)).addScaledVector(side, (r() - 0.5) * 0.02)); } tube(pts, 0.0042 + r() * 0.0022, 6);
    for (let b = 0; b < 2; b++) { const at = pts[2 + b * 2], e = at.clone().normalize().multiplyScalar(0.07 + r() * 0.08).add(V3((r() - 0.5) * 0.16, (r() - 0.5) * 0.16, (r() - 0.5) * 0.16)); const q1 = at.clone().addScaledVector(e, 0.5), q2 = at.clone().add(e); if (q2.length() > 0.4) q2.setLength(0.4); tube([at, q1.add(V3((r() - 0.5) * 0.03, (r() - 0.5) * 0.03, 0)), q2], 0.0026, 3); } }
  for (const p of parts) for (const k of Object.keys(p.geo.attributes)) if (!["position", "normal", "uv"].includes(k)) p.geo.deleteAttribute(k);
  const g = mergeGeos(parts); g.clearGroups(); return g;
}
function buildTumbleweeds() {
  const k = TIERS[R.tier].clutter; if (!k) return; const n = Math.max(2, Math.round(3 * k)), mat = new THREE.MeshStandardMaterial({ color: 0xa4835a, roughness: 0.95, side: THREE.DoubleSide });
  const geo = tumbleweedGeo(77), glowA = new THREE.InstancedBufferAttribute(new Float32Array(n), 1); geo.setAttribute("aGlow", glowA); weedGlowPatch(mat); /* (v48: the twigs glow hot where they burn: 12o) */
  const im = new THREE.InstancedMesh(geo, mat, n); im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false; R.scene.add(im);
  const r = rng(91), weeds = []; for (let i = 0; i < n; i++) weeds.push(tumbleSpawn({ r, rad: 0.32 + r() * 0.12, q: new THREE.Quaternion(), ph: r() * TAU }, true));
  DRESS.weeds = { im, weeds, glowA, m4: new THREE.Matrix4(), ax: new THREE.Vector3(), dq: new THREE.Quaternion(), s: new THREE.Vector3(), col: new THREE.Color() };
  const white = new THREE.Color(1, 1, 1); for (let i = 0; i < n; i++) im.setColorAt(i, white); /* (v42: a weed that burns blackens through its colour) */
}
// start one upwind of the street (or anywhere along it, at first)
// v53: never inside a building: from upwind it comes in only along a line nothing stands on (out of an alley, or past the end of a row);
// where there's none, it comes up just in front of the porches on that side, fading in. (In v52 it started behind the buildings and blew
// straight through them)
function tumbleSpawn(w, anywhere) { const r = w.r, al = lerp(16, 62, r()), wd = WIND.v.clone().setY(0).normalize(), [x, z] = streetPt(al, 0), solid = SOLID.fps.length > 0;
  let sd = anywhere ? lerp(-14, 14, r()) : -16 - r() * 8;
  if (solid && anywhere) { for (let k = 0; k < 12 && solidHit(x + wd.x * sd, z + wd.z * sd, w.rad); k++) sd = lerp(-8, 8, r()); }
  else if (solid) { let s = sd; while (s < 0 && (solidHit(x + wd.x * s, z + wd.z * s, w.rad) || !solidClear(x + wd.x * s, z + wd.z * s, x, z, w.rad))) s += 0.5; sd = Math.min(s, -1); }
  w.p = V3(x, 0, z).addScaledVector(wd, sd); w.v = 0; w.life = 0; w.hop = 0; w.vy = 0; w.y = 0; w.held = 0; w.fade = anywhere && !solid ? 1 : 0; return w; }
function updateTumbleweeds(dt) {
  const D = DRESS.weeds; if (!D || !D.im.visible) return; const wind = WIND.v, ws = Math.hypot(wind.x, wind.z) || 1, dir = _v1.set(wind.x / ws, 0, wind.z / ws);
  let tint = false, glowing = false; D.weeds.forEach((w, i) => { const gl = w.fire ? w.glow || 0 : 0; if (D.glowA.getX(i) !== gl) { D.glowA.setX(i, gl); glowing = true; }
    if (w.gone > 0) { w.gone -= dt; D.m4.makeScale(0, 0, 0); D.im.setMatrixAt(i, D.m4); if (w.gone <= 0) { w.gone = 0; tumbleSpawn(w); D.im.setColorAt(i, D.col.setRGB(1, 1, 1)); tint = true; } return; } /* (v42: burned to ash; another blows in later) */
    const target = (0.9 + 0.5 * Math.sin(w.ph + w.life * 0.7)) * Math.min(3.2, ws * 1.4) * (1 + WIND.gust * 0.8); w.v += (target - w.v) * Math.min(1, dt * 1.5); w.life += dt;
    const step = w.v * dt; w.p.addScaledVector(dir, step); if (w.kick) { w.p.addScaledVector(w.kick, dt); w.kick.multiplyScalar(Math.max(0, 1 - 2.2 * dt)); } /* (a shot knocked it on: 12j) */ w.p.addScaledVector(V3(-dir.z, 0, dir.x), Math.sin(w.life * 0.9 + w.ph) * 0.15 * dt); // (a little drift across the wind)
    // (v53: against a wall or a porch it stops there, or rolls along it if the wind has it; held there a while, a gust takes it off: it fades)
    if (SOLID.fps.length) { const hit = solidPush(w.p, w.rad); w.held = hit ? w.held + dt : Math.max(0, w.held - dt * 0.5); if (hit) w.v *= 0.9; }
    w.fade = w.held > 2.6 ? Math.max(0, w.fade - dt / 0.6) : Math.min(1, w.fade + dt / 0.6); if (w.held > 2.6 && w.fade <= 0) { tumbleSpawn(w); return; }
    w.vy -= 9.8 * dt; w.y += w.vy * dt; if (w.y <= 0) { w.y = 0; w.vy = w.v > 0.8 && w.r() < dt * (0.5 + 0.35 * w.v) ? 1.0 + w.r() * 1.6 : 0; } // (it hops now and then on a stone)
    D.ax.set(dir.z, 0, -dir.x); D.dq.setFromAxisAngle(D.ax, step / w.rad); w.q.premultiply(D.dq); // (rolling: turned by the distance over its radius)
    const gy = groundVis(w.p.x, w.p.z); w.c = (w.c || V3()).set(w.p.x, gy + w.rad * 0.9 + w.y, w.p.z); let k = 1; if (w.fire) { k = weedFireStep(w, dt, D.col); D.im.setColorAt(i, D.col); tint = true; } /* (v42: alight: 12o) */
    D.s.setScalar(w.rad / 0.38 * Math.max(0.001, k * (w.fade ?? 1))); D.m4.compose(_v2.set(w.p.x, gy + w.rad * (0.9 * k) + w.y, w.p.z), w.q, D.s); D.im.setMatrixAt(i, D.m4);
    const dx = w.p.x - STREET.o[0], dz = w.p.z - STREET.o[1], sd = dx * STREET.r[0] + dz * STREET.r[1], al = dx * STREET.a[0] + dz * STREET.a[1];
    if (!w.fire && (Math.abs(sd) > 30 || al < 8 || al > 90)) tumbleSpawn(w); });
  D.im.instanceMatrix.needsUpdate = true; if (tint && D.im.instanceColor) D.im.instanceColor.needsUpdate = true; if (glowing) D.glowA.needsUpdate = true;
}

// ---- painted advertisements on the side walls, faded to ghosts: sun-bleached lettering with the boards showing through ----
const GHOST_ADS = [["DR. HARTLEY'S", "ELIXIR", "CURES ALL ILLS", "#e8dcc0", "#7a2418"], ["BULL DURHAM", "TOBACCO", "SMOKE & CHEW", "#2a2018", "#e0c890"], ["COLD BEER", "5¢", "FREE LUNCH", "#e4d6b8", "#2a3a5a"],
  ["OATS · HAY", "GRAIN", "SOLD HERE", "#d8c8a0", "#3a2a18"], ["SARSAPARILLA", "", "FOR THE THIRSTY", "#6a2018", "#ecdcb4"], ["GUNS", "& AMMUNITION", "REPAIRS DONE", "#1e1c1a", "#d8b264"]];
function ghostAdMat(i) {
  DRESS.ads = DRESS.ads || []; if (DRESS.ads[i]) return DRESS.ads[i];
  const [a, b, c2, bg, fg] = GHOST_ADS[i % GHOST_ADS.length], W = 512, H = 320, c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d"), r = rng(500 + i);
  g.fillStyle = bg; g.fillRect(0, 0, W, H); g.strokeStyle = fg; g.lineWidth = 8; g.strokeRect(14, 14, W - 28, H - 28);
  g.fillStyle = fg; g.textAlign = "center"; g.textBaseline = "middle";
  g.font = `${b ? 58 : 70}px "Sancreek","Rye",Georgia,serif`; g.fillText(a, W / 2, b ? 74 : 120, W - 60);
  if (b) { g.font = `700 ${b.length > 6 ? 70 : 110}px "Zilla Slab",Georgia,serif`; g.fillText(b, W / 2, 168, W - 60); }
  g.font = `italic 34px Georgia,serif`; g.fillText(c2, W / 2, 262, W - 80);
  // weathering: the paint gone in streaks along the grain and at the laps of the boards, flaked patches, washed out toward the bottom
  g.globalCompositeOperation = "destination-out";
  for (let k = 0; k < 900; k++) { g.fillStyle = `rgba(0,0,0,${0.2 + r() * 0.6})`; g.fillRect(r() * W - 40, r() * H, 20 + r() * 110, 0.6 + r() * 1.5); } for (let y = r() * 14; y < H; y += H / 21) { g.fillStyle = `rgba(0,0,0,${0.35 + r() * 0.4})`; g.fillRect(0, y, W, 1.6); }
  for (let k = 0; k < 160; k++) { g.fillStyle = `rgba(0,0,0,${0.4 + r() * 0.6})`; g.beginPath(); g.ellipse(r() * W, r() * H, 3 + r() * 18, 2 + r() * 10, r() * 3, 0, TAU); g.fill(); }
  const fade = g.createLinearGradient(0, 0, 0, H); fade.addColorStop(0, "rgba(0,0,0,0.25)"); fade.addColorStop(1, "rgba(0,0,0,0.6)"); g.fillStyle = fade; g.fillRect(0, 0, W, H);
  const m = new THREE.MeshStandardMaterial({ map: canvasTex(c), transparent: true, opacity: 0.85, roughness: 0.95, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  DRESS.ads[i] = m; return m;
}
// put one on whichever side wall of a building looks back up the street toward the gallows (where the game's camera is)
function buildingAd(grp, x, z, ry, w, h, d, idx) {
  if (!TIERS[R.tier].clutter) return; const lx = Math.cos(ry), lz = -Math.sin(ry), side = lx * -STREET.a[0] + lz * -STREET.a[1] > 0 ? 1 : -1; // (the local +x side faces down the street if this is positive)
  const bottom = 2.65, ph = h - 0.25 - bottom, pw = Math.min(d * 0.72, ph * 1.6); if (ph < 1.2) return; const m = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), ghostAdMat(idx)); // (above the side windows, under the eaves)
  m.position.set(side * (w / 2 + 0.012), bottom + ph / 2, -d * 0.08); m.rotation.y = side * Math.PI / 2; m.renderOrder = 2; grp.add(m);
}

// ---- dry grass and weeds where feet and wheels don't go: along the porches and walls, round posts, at the street's edges ----
DRESS.weedSpots = [];
function weedSpot(grp, lx, lz, s) { DRESS.weedSpots.push({ grp, lx, lz, s }); } // (in a building's own frame; made world once it's placed)
function buildTownWeeds() {
  const k = TIERS[R.tier].clutter; if (!k) return; const r = rng(777), pts = [];
  for (const W of DRESS.weedSpots) { W.grp.updateMatrixWorld(true); const p = W.grp.localToWorld(V3(W.lx, 0, W.lz)); pts.push([p.x, p.z, W.s]); }
  for (const px of LAY.postX) for (const dz of [-1.6, 1.6]) for (let i = 0; i < 3; i++) pts.push([px + (r() - 0.5) * 0.6, LAY.plat.z + dz + (r() - 0.5) * 0.5, 0.35 + r() * 0.3]); // (round the gallows' feet)
  for (let i = 0; i < Math.round(90 * k); i++) { const side = r() < 0.5 ? -1 : 1, [x, z] = streetPt(lerp(8, 60, r()), side * (8.6 + r() * 1.6)); pts.push([x, z, 0.3 + r() * 0.45]); } // (along the edges of the street)
  const K = plantKit(), L = [[], [], []]; pts.forEach(([x, z, s], i) => L[i % 5 === 0 ? 1 : i % 7 === 0 ? 2 : 0].push({ x, z, r: r(), s: clamp(s * 1.6 - 0.25, 0, 1) })); // (bunchgrass mostly, some gone to seed, a dead weed here and there)
  plantField(K.geo.bunchB, K.soft, L[0], 0.72); plantField(K.geo.bunchA, K.soft, L[1], 0.62); plantField(K.geo.weed, K.mat, L[2], 0.7);
  DRESS.weedSpots = [];
}

// ---- a windmill past the end of the street: a timber tower, a wheel of steel blades that turns with the wind, a tail vane ----
function buildWindmill() {
  if (!TIERS[R.tier].clutter) return; const [x, z] = streetPt(64, 15), y0 = groundVis(x, z), grp = new THREE.Group(), H = 10.5;
  const steel = photoMat(PH.iron, 0xffffff, { metalness: 0.6, side: THREE.DoubleSide }); steel.color.setRGB(2.1, 2.05, 1.95); // (galvanised once: grey, rust coming through)
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const leg = woodBox(0.16, H + 0.4, 0.16, MAT.woodDark); leg.position.set(a * 0.95, H / 2, b * 0.95); leg.rotation.set(-b * 0.075, 0, a * 0.075); grp.add(leg); }
  for (let k = 1; k < 5; k++) { const yy = k * H / 5, half = 0.95 + (H / 2 - yy) * Math.tan(0.075); // (girts round the tower where the legs are at that height, braces across each face)
    for (const [ax, rot] of [[0, 0], [1, Math.PI / 2]]) for (const e of [-1, 1]) { const girt = woodBox(half * 2 + 0.1, 0.07, 0.05, MAT.wood); girt.position.set(ax ? e * half : 0, yy, ax ? 0 : e * half); girt.rotation.y = rot; grp.add(girt);
      const len = Math.hypot(half * 2, H / 5), br = woodBox(0.05, len, 0.04, MAT.wood); br.position.set(ax ? e * half : 0, yy - H / 10, ax ? 0 : e * half); br.rotation.set(0, rot, (k % 2 ? 1 : -1) * Math.atan2(half * 2, H / 5)); grp.add(br); } }
  const deck = woodBox(1.0, 0.08, 1.0, MAT.plank); deck.position.y = H; grp.add(deck);
  const head = new THREE.Group(); head.position.y = H + 0.35; grp.add(head);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.7, 12), steel); hub.rotation.x = Math.PI / 2; head.add(hub);
  { const sh = new THREE.Shape([[-0.62, -0.22], [0.5, -0.42], [0.66, -0.2], [0.66, 0.4], [0.5, 0.56], [-0.62, 0.3]].map(([a, b]) => new THREE.Vector2(a, b))), tg = new THREE.ExtrudeGeometry(sh, { depth: 0.012, bevelEnabled: false }); tg.rotateY(Math.PI / 2); const tail = new THREE.Mesh(tg, steel); tail.position.set(0, 0.1, -1.95); head.add(tail); } const boom = woodBox(0.06, 0.06, 1.6, MAT.iron); boom.position.set(0, 0.0, -1.0); head.add(boom);
  const bladeG = new THREE.PlaneGeometry(1, 1.35, 6, 2); { const p = bladeG.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) * 2, v = p.getY(i) / 1.35 + 0.5; p.setX(i, u * lerp(0.085, 0.16, v)); p.setZ(i, 0.05 * (1 - u * u)); } bladeG.computeVertexNormals(); } // (curved sheet, wider at the rim)
  const wheel = new THREE.Group(), parts = new THREE.Group(); // (the wheel's blades and rings merged into one mesh: one draw call, not twenty)
  for (let i = 0; i < 18; i++) { const bl = new THREE.Mesh(bladeG, steel); const a = i / 18 * TAU; bl.position.set(Math.sin(a) * 1.02, Math.cos(a) * 1.02, 0); bl.rotation.set(0, 0.45, -a, "ZYX"); parts.add(bl); } // (each blade twisted about its own length, then turned out to its place)
  for (const [rr, z] of [[0.42, 0], [1.1, -0.05], [1.62, -0.04]]) { const t = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.014, 5, 48), steel); t.position.z = z; parts.add(t); } for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, sp = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.018, 1.62, 6), steel); sp.position.set(Math.sin(a) * 0.81, Math.cos(a) * 0.81, -0.05); sp.rotation.z = -a; parts.add(sp); } { const cap = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 9), steel); cap.scale.z = 0.7; parts.add(cap); }
  parts.updateMatrixWorld(true); for (const m of bakeStatic(parts.children)) wheel.add(m); wheel.position.z = 0.42; head.add(wheel);
  head.rotation.y = Math.atan2(-WIND.v.x, -WIND.v.z); // (facing into the wind)
  grp.position.set(x, y0, z); grp.updateMatrixWorld(true);
  const tower = grp.children.filter(o => o.isMesh); for (const m of bakeStatic(tower)) R.scene.add(m); for (const m of tower) grp.remove(m); // (the tower merged by material too)
  head.position.y = H + 0.35; grp.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); R.scene.add(grp); DRESS.mill = { wheel, head, spin: 0 };
}
function updateWindmill(dt) { const M = DRESS.mill; if (!M) return; const ws = Math.hypot(WIND.v.x, WIND.v.z);
  M.spin += ((0.9 + ws * 0.9) * (1 + WIND.gust * 0.6) - M.spin) * Math.min(1, dt * 0.5); M.wheel.rotation.z -= M.spin * dt;
  const want = Math.atan2(-WIND.v.x, -WIND.v.z); M.head.rotation.y += Math.atan2(Math.sin(want - M.head.rotation.y), Math.cos(want - M.head.rotation.y)) * Math.min(1, dt * 0.3); }
