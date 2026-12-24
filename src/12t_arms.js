// ---------- THE GUNSMITH'S WEAPONS (v54) ----------
// Picked at the range behind the gunsmith (12u). Nine: a Colt Peacemaker, a Derringer, a Winchester '73, a coach gun, a scoped Sharps
// buffalo rifle, a bow, throwing knives, a Gatling gun and dynamite (and, v55, the laser, which stays at the range: armsBeamLate).
// The one you leave the range with is yours: it's in your hand back in
// the round (the Aim | Fire pad, as with the revolver from the barrel, 12q: shoot one of the townsfolk and the town draws on you) and it's
// the gun you fight the town shootout with (12d), from there or from the sword. The getaway is still the revolver (or the laser).
//   - ARMS.cur: the weapon in your hand (null: the barrel's revolver, and the code that was there before, untouched). ARMS.own: the one
//     you left the range with, which Draw takes up again.
//   - Each fires its own way: bullets (one, or a shotgun's nine pellets in a spread; the Gatling while Fire's held), arrows and knives
//     that fly and drop, dynamite that's thrown, lands and goes off. What they hit is worked out the same for all, per place: the town
//     with the revolver's rules (armsHit "town"), the shootout's (armsHit "siege"), the range's targets (12u rangeRay).
//   - Its model is put in the first-person gun's place (SIEGE.vm.gun), held its own way (a pistol low on the right, a long gun to the
//     shoulder, the bow upright on the left), and the cylinder at the top left shows its own sign and count.
const ARMS_LIST = ["colt", "derringer", "winchester", "shotgun", "sharps", "bow", "knives", "gatling", "dynamite"];
const ARMS_DEF = {
  colt: { name: "Colt Peacemaker", short: "Colt", blurb: "Six in the cylinder: the gun that won the West", kind: "shot", mag: 6, reloads: 2, reload: 1.6, cool: 0.28, spread: 0.0015, box: 1, unit: "rounds", sound: "pistol", hold: "pistol", muz: [0, 0.035, 0.21] },
  derringer: { name: "Derringer", short: "Derringer", blurb: "Two barrels in your palm: close up, it's enough", kind: "shot", mag: 2, reloads: 6, reload: 0.9, cool: 0.22, spread: 0.01, box: 3, unit: "rounds", sound: "small", hold: "pistol", muz: [0, 0.043, 0.088], view: 1.3 },
  winchester: { name: "Winchester '73", short: "Winchester", blurb: "Fourteen in the tube; work the lever between shots", kind: "shot", mag: 14, reloads: 1, reload: 2.8, cool: 0.5, spread: 0.0008, box: 1, unit: "rounds", sound: "rifle", hold: "rifle", muz: [0, 0.035, 0.72] },
  shotgun: { name: "Coach Gun", short: "Shotgun", blurb: "Both barrels of buckshot: close, and wide", kind: "shot", mag: 2, reloads: 6, reload: 1.3, cool: 0.3, pellets: 9, spread: 0.045, range: 38, box: 3, unit: "shells", sound: "shotgun", hold: "rifle", muz: [0, 0.035, 0.56] },
  sharps: { name: "Sharps Buffalo Rifle", short: "Sharps", blurb: "One heavy round at a time, and a long brass scope", kind: "shot", mag: 1, reloads: 11, reload: 1.2, cool: 0.2, spread: 0, zoom: 3.2, box: 5, unit: "rounds", sound: "big", hold: "rifle", muz: [0, 0.035, 0.82] },
  bow: { name: "Bow and Arrows", short: "Bow", blurb: "Silent; the arrow drops as it flies: aim high far off", kind: "arrow", mag: 1, reloads: 14, reload: 0.5, cool: 0.1, speed: 50, grav: 9.8, box: 6, unit: "arrows", hold: "bow", muz: [0, 0, 0.13] },
  knives: { name: "Throwing Knives", short: "Knives", blurb: "End over end: lob them at the far ones", kind: "knife", mag: 1, reloads: 11, reload: 0.35, cool: 0.1, speed: 24, grav: 9.8, box: 6, unit: "knives", unit1: "knife", hold: "knife", muz: [0, 0, 0.17] },
  gatling: { name: "Gatling Gun", short: "Gatling", blurb: "Hold Fire and it cranks: a storm of lead, none of it careful", kind: "shot", auto: true, rate: 9, mag: 50, reloads: 1, reload: 3.2, cool: 0, spread: 0.018, box: 1, unit: "rounds", sound: "gatling", hold: "gatling", muz: [0, 0.04, 0.64] },
  dynamite: { name: "Dynamite", short: "Dynamite", blurb: "Light it, throw it, and it does the rest", kind: "bomb", mag: 1, reloads: 5, reload: 0.7, cool: 0.2, speed: 14, grav: 9.8, fuse: 1.7, radius: 3.8, box: 3, unit: "sticks", hold: "stick", muz: [0, 0.1, 0.02] },
  // v55: the laser from the shootout's crate, on the gunsmith's bench too: a beam while Fire's held that burns what it touches. The range's only
  laser: { name: "ARC-09 Laser", short: "laser", blurb: "Hold Fire: the beam burns whatever it touches", kind: "beam", mag: 1, reloads: 0, reload: 0, cool: 0, box: 0, unit: "charge", hold: "pistol", muz: [0, 0.035, 0.246], rangeOnly: true },
};
const ARMS = { cur: null, own: null, models: {}, revKids: null, trig: false, autoT: 0, spin: 0, proj: [], stuck: [], drawT: 1, zoom: false, mode: "town", hudKey: "", ammo: {}, beam: false, beamT: 0 };
const _am3 = new THREE.Vector3(), _am4 = new THREE.Vector3(), _am5 = new THREE.Vector3(), _amq = new THREE.Quaternion();
const armsDef = () => ARMS.cur ? ARMS_DEF[ARMS.cur] : null;
function armsMag() { const d = armsDef(); return d ? d.mag : SIEGE_ROUNDS; }
function armsReloads() { const d = armsDef(); return d ? d.reloads : GUN.reloads; }
function armsReload() { const d = armsDef(); return d ? d.reload : GUN.reload; }

// ---- the models: barrel (or blade, or arrow) along +z, your hand at the origin ----
// (v58: all rebuilt from drawings of the real ones: a Remington over-under, an 1873 Winchester, a coach gun with outside hammers, an 1874
// Sharps with a Malcolm scope, an Osage bow, double-edged throwing knives, a brass-cased Gatling and a giant-powder stick. The muzzles,
// the bow's tips and every place they're held are where they were)
function armsMats() { if (ARMS.mat) return ARMS.mat; const ash = walnut({ base: [0.42, 0.27, 0.13], dark: [0.2, 0.11, 0.045], pale: [0.55, 0.4, 0.22], rough: 0.55, key: "ash" }); ARMS.mat = {
  iron: wornMetal("iron"), steel: wornMetal("steel"), blued: wornMetal("blued"), brass: wornMetal("brass"), nickel: wornMetal("nickel"), cased: wornMetal("cased"),
  walnut: walnut(), rosewood: walnut({ base: [0.13, 0.04, 0.02], dark: [0.028, 0.008, 0.005], pale: [0.25, 0.1, 0.05], rough: 0.34 }), ash, osage: walnut({ base: [0.34, 0.17, 0.05], dark: [0.15, 0.06, 0.018], pale: [0.5, 0.3, 0.12], rough: 0.4, along: "y", key: "osage" }),
  bore: new THREE.MeshBasicMaterial({ color: 0x020202 }), glass: new THREE.MeshStandardMaterial({ color: 0x05070a, roughness: 0.04, metalness: 0, envMapIntensity: 2 }), leather: leatherMat(0x3a2114, 0.72), sinew: new THREE.MeshStandardMaterial({ color: toLin(0xb39a6c), roughness: 0.7 }),
  paper: new THREE.MeshStandardMaterial({ map: armsStickTex(), roughness: 0.62 }), feather: new THREE.MeshStandardMaterial({ map: armsFeatherTex(), roughness: 0.85, side: THREE.DoubleSide, alphaTest: 0.4 }), fuse: new THREE.MeshStandardMaterial({ color: toLin(0x4a4032), roughness: 1 }) };
  return ARMS.mat; }
// giant powder's wrapper: waxed paper gone dark at the folds, stencilled in black; and a barred turkey feather
function armsStickTex() { const c = document.createElement("canvas"); c.width = 512; c.height = 512; const x = c.getContext("2d"), r = rng(17); x.fillStyle = "#9c3226"; x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(${r() < 0.5 ? "50,14,8" : "205,120,90"},${0.03 + r() * 0.05})`; x.beginPath(); x.ellipse(r() * 512, r() * 512, 8 + r() * 50, 3 + r() * 14, (r() - 0.5) * 0.7, 0, TAU); x.fill(); }
  for (let i = 0; i < 26; i++) { const y = r() * 512; x.strokeStyle = `rgba(${i % 2 ? "255,190,160" : "30,8,4"},0.13)`; x.lineWidth = 1 + r() * 1.6; x.beginPath(); x.moveTo(r() * 512, y); for (let k = 0; k < 5; k++) x.lineTo(r() * 512, y + (r() - 0.5) * 46); x.stroke(); }
  x.fillStyle = "rgba(24,14,10,0.86)"; x.textAlign = "center"; for (const cx of [128, 384]) { x.save(); x.translate(cx, 256); x.rotate(-Math.PI / 2); x.font = "700 60px 'Zilla Slab', serif"; x.fillText("DYNAMITE", 0, -14); x.font = "700 27px 'Zilla Slab', serif"; x.fillText("GIANT POWDER NO. 1", 0, 26); x.fillText("HANDLE WITH CARE", 0, 60); x.restore(); }
  x.globalCompositeOperation = "destination-out"; for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(0,0,0,${r() * 0.25})`; x.fillRect(r() * 512, r() * 512, 1 + r() * 3, 1 + r() * 3); } x.globalCompositeOperation = "destination-over"; x.fillStyle = "#a8503c"; x.fillRect(0, 0, 512, 512); return canvasTex(c); }
function armsFeatherTex() { const c = document.createElement("canvas"); c.width = 256; c.height = 64; const x = c.getContext("2d"), r = rng(5); // (its quill along the bottom edge, 0 at the nock)
  for (let i = 0; i < 256; i++) { const u = i / 255, h = 58 * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.62)), 0.55) * (1 - 0.35 * u) * (0.93 + r() * 0.07), bar = Math.sin(u * 40 + 1.2 * Math.sin(u * 9)) > 0.1; for (let y = 0; y < h; y += 2) { const q = bar ? 44 + r() * 22 : 168 + r() * 34; x.fillStyle = `rgb(${q},${q * 0.86 | 0},${q * 0.68 | 0})`; x.fillRect(i + y * 0.28, 63 - y - 2, 1.5, 3); } } x.fillStyle = "#c9b68c"; x.fillRect(0, 60, 250, 4); return canvasTex(c); }
function armsPart(g, geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; g.add(m); return m; }
// (v58: a part that moves by itself, on its own pin: the levers, the shotgun's barrels, the Sharps' block, the Gatling's magazine and crank. What's put in it is drawn in the gun's frame)
function armsPivot(g, name, z, y) { const p = new THREE.Group(), q = new THREE.Group(); p.position.set(0, y, z); q.position.set(0, -y, -z); p.add(q); g.add(p); (g.userData.parts || (g.userData.parts = {}))[name] = p; return q; }
const CYL = (r, l, n = 10, r2 = r) => new THREE.CylinderGeometry(r2, r, l, n).rotateX(Math.PI / 2); // (along z)
const armsBore = (r, z, x = 0, y = 0.035) => { const g = new THREE.CircleGeometry(r, 14); g.translate(x, y, z); return g; };
const armsBox = (w, h, d, x, y, z, rx = 0, ry = 0, rz = 0, c = 0.0012) => { const g = loft([{ y: 0, z: -d / 2, w: w - 2 * c, h: h - 2 * c, p: 14 }, { y: 0, z: -d / 2 + c, w, h, p: 14 }, { y: 0, z: d / 2 - c, w, h, p: 14 }, { y: 0, z: d / 2, w: w - 2 * c, h: h - 2 * c, p: 14 }], { n: 20, crease: 30 }); if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); if (rz) g.rotateZ(rz); g.translate(x, y, z); return g; };
// a gunstock from the wrist back to its butt plate (at z = b): straight along the top, deepening below; c how hollow the plate is
function armsStock(K, wood, plate, b, { w = 0.041, h = 0.108, drop = 0.034, c = 0.012, z0 = -0.056, wy = 0.02, wh = 0.046, ww = 0.028 } = {}) { const L = z0 - b, at = t => z0 - L * t;
  K.add(wood, loft([{ z: at(0), y: wy, w: ww, h: wh, p: 3 }, { z: at(0.07), y: wy - 0.006, w: ww * 1.03, h: wh * 0.93, p: 2.5 }, { z: at(0.18), y: wy - 0.016, w: ww * 1.06, h: wh * 0.87, p: 2.15 }, { z: at(0.32), y: wy - 0.026, w: w * 0.8, h: wh * 1.08, p: 2.1 },
    { z: at(0.55), y: wy - drop * 1.18, w: w * 0.92, h: h * 0.74, p: 2.15 }, { z: at(0.8), y: wy - drop * 1.5, w: w * 0.99, h: h * 0.92, p: 2.3 }, { z: at(1), y: wy - drop * 1.72, w, h, p: 2.5 }], { n: 26, sub: 5, crease: 60 }));
  const y = wy - drop * 1.72, hh = h / 2 + 0.001, e = b - 0.001; K.add(plate, sil([[e + 0.004, y + hh, 1], [e - 0.004 - c * 0.2, y + hh, 1], [e - 0.006 - c * 0.1, y + hh * 0.55], [e - 0.005 + c * 0.45, y - hh * 0.05], [e - 0.006 - c * 0.2, y - hh * 0.65], [e - 0.007 - c * 0.75, y - hh, 1], [e + 0.004, y - hh, 1]], w + 0.001, 0.0022)); }
function armsBuild(id) {
  const M = armsMats(), g = new THREE.Group(), K = gunKit(), Y = 0.035;
  if (id === "colt") g.add(revHolder({ cocked: true, blued: true })); // (the barrel's revolver: v56 the detailed one, 12v; the simple one until it's in)
  else if (id === "derringer") { // (v55: a Remington over-under, nickel, rosewood bird's-head grips; held straight down the line as the Colt is, its upper bore on the revolver's)
    for (const y of [0.043, 0.027]) { K.add("nickel", gunBarrel(0.0082, 0.0076, 0.0052, 0.004, 0.088, { y })); K.add("bore", armsBore(0.0053, 0.076, 0, y)); }
    K.add("nickel", loft([[0.006, 0.0118], [0.02, 0.0112], [0.083, 0.0098]].map(([z, w]) => ({ y: Y, z, w, h: 0.014, p: 6 })), { crease: 30 }), sil([[0.004, 0.0505, 1], [0.084, 0.0496, 1], [0.084, 0.0512, 1], [0.004, 0.0532, 1]], 0.0052, 0.0006), sil([[0.076, 0.051], [0.081, 0.0565], [0.0845, 0.0565], [0.085, 0.051]], 0.0022, 0.0006)); // (its rib and front sight)
    K.add("nickel", sil([[0.006, 0.0535, 1], [0.006, 0.0165, 1], [-0.002, 0.012], [-0.016, 0.0085], [-0.03, 0.006], [-0.041, 0.008], [-0.047, 0.022], [-0.043, 0.04], [-0.03, 0.05], [-0.014, 0.0525]], 0.019, 0.0028), screws([[-0.014, 0.034], [-0.029, 0.016]], 0.0096, 0.0021));
    K.add("nickel", strap([[-0.004, 0.0095], [-0.006, 0.002], [-0.011, -0.003], [-0.02, -0.0025], [-0.026, 0.004]], 0.0092, 0.0045), sil([[-0.0085, 0.001], [-0.0105, -0.011], [-0.0068, -0.0125], [-0.0045, 0.001]], 0.0042, 0.0009)); // (the sheath and its spur trigger)
    K.add("nickel", sil([[-0.028, 0.046], [-0.0315, 0.0585], [-0.041, 0.0665], [-0.0505, 0.0668], [-0.0495, 0.0628], [-0.0405, 0.0575], [-0.0385, 0.044]], 0.0062, 0.0012), strap([[0.004, 0.0165], [-0.006, 0.0215], [-0.013, 0.0215]], 0.0034, 0.004, { x: 0.0112 })); // (hammer; the lever that lets the barrels tip up)
    const G = [[-0.034, 0.027, 0.034, 0.0186], [-0.045, 0.014, 0.034, 0.0196], [-0.056, -0.002, 0.03, 0.0206], [-0.065, -0.018, 0.0275, 0.0208], [-0.0725, -0.032, 0.0285, 0.021], [-0.077, -0.0425, 0.025, 0.0185], [-0.0795, -0.0485, 0.012, 0.009]];
    K.add("rosewood", loft(G.map(([z, y, h, w]) => ({ z, y, h, w, a: 2.18, p: 2.5 })), { n: 24, sub: 4, crease: 60 })); K.add("nickel", strap([[-0.045, 0.029], [-0.058, 0.0135], [-0.069, -0.004], [-0.079, -0.02], [-0.0865, -0.034], [-0.087, -0.045], [-0.0795, -0.0505]], 0.0076, 0.0022), screws([[-0.06, -0.008]], 0.0104, 0.0028)); K.into(g, M); }
  else if (id === "laser") { if (LASER.geo) { const mat = LASER.mat.clone(); mat.emissiveIntensity = LASER.e0 * 0.6; const m = new THREE.Mesh(LASER.geo, mat); m.position.y = 0.035; m.castShadow = true; g.add(m); g.userData.laserMat = mat; } } // (12k's model; up so its bore is on the revolver's line)
  else if (id === "winchester") { const y = 0.037;
    K.add("blued", gunBarrel(0.0108, 0.0092, 0.0055, 0.095, 0.716, { y }), turned([[0, 0.31], [0.0077, 0.31], [0.0077, 0.622], [0.0066, 0.6245], [0, 0.6245]], 18, { y: 0.0168 })); K.add("bore", armsBore(0.0056, 0.703, 0, y));
    K.add("cased", sil([[0.1, 0.0512, 1], [0.1, 0.0015, 1], [0.074, -0.004], [0.0, -0.0062], [-0.046, -0.009], [-0.064, -0.004], [-0.0665, 0.012], [-0.0645, 0.03], [-0.056, 0.0435], [-0.036, 0.0512, 1]], 0.0295, 0.0026)); // (the receiver, its side plates, the cover that slides back over the top)
    K.add("cased", sil([[0.052, 0.0425, 1], [0.052, 0.0035, 1], [0.0, -0.001], [-0.042, -0.0015], [-0.054, 0.008], [-0.0535, 0.026], [-0.044, 0.038], [-0.03, 0.0425]], 0.0318, 0.0008), sil([[0.045, 0.0505, 1], [0.045, 0.0538, 1], [-0.018, 0.0538, 1], [-0.022, 0.0505, 1]], 0.0152, 0.0008), screws([[0.024, 0.032], [-0.036, 0.004], [0.086, 0.0105]], 0.016, 0.0028));
    K.add("steel", sil([[0.093, 0.029], [0.082, 0.0345], [0.066, 0.031], [0.063, 0.023], [0.075, 0.017], [0.09, 0.0205]], 0.0022, 0.0008, { x: 0.0146 })); K.add("brass", armsBox(0.0165, 0.007, 0.036, 0, -0.0035, 0.052)); // (the loading gate; the brass lifter underneath)
    K.add("walnut", loft([{ z: 0.1, y: 0.0192, w: 0.0306, h: 0.0345, p: 2.7 }, { z: 0.15, y: 0.0188, w: 0.0312, h: 0.034, p: 2.5 }, { z: 0.315, y: 0.0192, w: 0.0276, h: 0.031, p: 2.4 }], { n: 26, sub: 4, crease: 50 })); K.add("blued", loft([[0.313, 0.0282, 0.0316], [0.3165, 0.0294, 0.0328], [0.332, 0.0288, 0.0322], [0.335, 0.027, 0.0304]].map(([z, w, h]) => ({ z, y: 0.0192, w, h, p: 2.4 })), { n: 26, crease: 40 }));
    K.add("blued", loft([[0.572, 0.0218], [0.574, 0.0232], [0.584, 0.0232], [0.586, 0.0218]].map(([z, w]) => ({ z, y: 0.0275, w, h: w + 0.0208, p: 2.5 })), { n: 24, crease: 40 }), sil([[0.704, 0.045, 1], [0.681, 0.045, 1], [0.6835, 0.0485], [0.701, 0.0485, 1]], 0.0074, 0.0008)); K.add("brass", sil([[0.702, 0.0482, 1], [0.6855, 0.0482, 1], [0.689, 0.0548], [0.6965, 0.0562]], 0.0018, 0.0004)); // (the band; the front sight)
    K.add("blued", sil([[0.268, 0.0455, 1], [0.2, 0.0462, 1], [0.196, 0.0525, 1], [0.206, 0.0505], [0.268, 0.048, 1]], 0.0098, 0.0006), ...[-1, 1].map(e => sil([[0.201, 0.0515, 1], [0.196, 0.0515, 1], [0.1955, 0.0595], [0.2, 0.0605]], 0.0038, 0.0008, { x: e * 0.0042 }))); // (the buckhorn sight)
    K.add("cased", sil([[-0.034, 0.045], [-0.0395, 0.0585], [-0.0475, 0.0655], [-0.06, 0.0745], [-0.0735, 0.0755], [-0.073, 0.0705], [-0.0615, 0.0655], [-0.0555, 0.056], [-0.0535, 0.042]], 0.0072, 0.0014), sil([[-0.0135, -0.005], [-0.017, -0.017], [-0.013, -0.0285], [-0.0165, -0.0295], [-0.0222, -0.017], [-0.02, -0.005]], 0.005, 0.0011));
    const lv = gunKit(); lv.add("cased", strap([[0.028, -0.0055], [0.016, -0.0095], [0.0075, -0.021], [0.002, -0.034], [-0.012, -0.042], [-0.032, -0.0405], [-0.043, -0.029], [-0.05, -0.0175], [-0.075, -0.0152], [-0.112, -0.0215], [-0.1375, -0.033], [-0.1425, -0.0465], [-0.13, -0.058], [-0.102, -0.062], [-0.071, -0.0515], [-0.054, -0.0335], [-0.0475, -0.0205]], 0.0108, 0.0046, { k: 5 })); lv.into(armsPivot(g, 'lever', 0.02, -0.004), M); // (the lever: the trigger's guard and the loop for three fingers)
    armsStock(K, "walnut", "cased", -0.405, { h: 0.106, c: 0.016 }); K.add("cased", strap([[-0.052, 0.0435], [-0.075, 0.0375], [-0.105, 0.0295], [-0.128, 0.0245]], 0.0112, 0.0026)); K.into(g, M); }
  else if (id === "shotgun") { // (twin barrels on one breech, a sideplate and an outside hammer to each)
    const bk = gunKit(); for (const x of [-0.0115, 0.0115]) { bk.add("blued", gunBarrel(0.0136, 0.0109, 0.0091, 0.056, 0.56, { x, n: 26 })); bk.add("bore", armsBore(0.0092, 0.545, x), armsBore(0.0094, 0, 0, 0).rotateY(Math.PI).translate(x, 0.035, 0.0558)); }
    bk.add("blued", sil([[0.056, 0.0475, 1], [0.556, 0.0435, 1], [0.556, 0.046, 1], [0.056, 0.0508, 1]], 0.0062, 0.0006), sil([[0.24, 0.0215, 1], [0.5, 0.0255, 1], [0.5, 0.0285, 1], [0.24, 0.0265, 1]], 0.0056, 0.0006)); { const b = new THREE.SphereGeometry(0.0021, 10, 7); b.translate(0, 0.0472, 0.55); bk.add("brass", b); }
    K.add("cased", loft([{ z: 0.0565, y: 0.0255, w: 0.0505, h: 0.044, p: 4 }, { z: 0.053, y: 0.0255, w: 0.0525, h: 0.0465, p: 4 }, { z: 0.02, y: 0.0245, w: 0.0522, h: 0.047, p: 4.4 }, { z: -0.006, y: 0.0235, w: 0.047, h: 0.0475, p: 4 }, { z: -0.03, y: 0.0215, w: 0.037, h: 0.0465, p: 3.4 }, { z: -0.058, y: 0.0185, w: 0.0305, h: 0.044, p: 3 }], { n: 28, sub: 4, crease: 30 }));
    for (const e of [-1, 1]) { K.add("cased", sil([[0.036, 0.034], [0.04, 0.019], [0.012, 0.0085], [-0.03, 0.003], [-0.078, 0.002], [-0.096, 0.0085], [-0.075, 0.0185], [-0.035, 0.0285], [0.0, 0.037]], 0.0032, 0.0011, { x: e * 0.0248 }).applyMatrix4(new THREE.Matrix4().makeShear(0, 0, 0, 0, e * 0.075, 0)));
      K.add("cased", sil([[0.004, 0.021], [-0.0035, 0.0335], [-0.009, 0.048], [-0.0035, 0.059], [0.005, 0.0605], [0.002, 0.0655], [-0.012, 0.067], [-0.0265, 0.077], [-0.0375, 0.0785], [-0.036, 0.0735], [-0.0245, 0.066], [-0.0195, 0.052], [-0.0185, 0.036], [-0.0135, 0.022]], 0.0066, 0.0017, { x: e * 0.0245 }), screws([[-0.007, 0.0275], [0.027, 0.0245], [-0.066, 0.0095]], 0.0255, 0.0028, e)); }
    K.add("cased", loft([{ z: 0.012, y: 0.0505, w: 0.0105, h: 0.0045, p: 3 }, { z: -0.01, y: 0.0505, w: 0.0125, h: 0.0052, p: 3 }, { z: -0.035, y: 0.0465, w: 0.0098, h: 0.0052, p: 3 }, { z: -0.053, y: 0.0445, w: 0.0142, h: 0.0062, p: 2.6 }, { z: -0.058, y: 0.0445, w: 0.008, h: 0.004, p: 2.2 }], { n: 16, sub: 3, crease: 50 }));
    for (const [z, x] of [[-0.002, 0.004], [-0.021, -0.004]]) K.add("steel", sil([[z + 0.003, 0.003], [z - 0.001, -0.01], [z + 0.004, -0.0205], [z + 0.0005, -0.0215], [z - 0.0062, -0.01], [z - 0.004, 0.003]], 0.0044, 0.001, { x }));
    K.add("blued", strap([[0.028, 0.0015], [0.016, -0.0035], [0.0115, -0.0165], [0.0025, -0.0275], [-0.017, -0.032], [-0.037, -0.0275], [-0.0475, -0.0145], [-0.0585, -0.0065], [-0.085, -0.0105], [-0.118, -0.0175]], 0.0125, 0.0028, { taper: t => t < 0.2 || t > 0.72 ? 0.72 : 1 }));
    bk.add("walnut", loft([{ z: 0.064, y: 0.0175, w: 0.0455, h: 0.031, p: 2.6 }, { z: 0.1, y: 0.0155, w: 0.046, h: 0.0305, p: 2.4 }, { z: 0.2, y: 0.017, w: 0.0385, h: 0.0235, p: 2.3 }, { z: 0.246, y: 0.0205, w: 0.027, h: 0.0135, p: 2.1 }, { z: 0.254, y: 0.0225, w: 0.012, h: 0.006, p: 2 }], { n: 26, sub: 5, crease: 60 }));
    armsStock(K, "walnut", "blued", -0.36, { z0: -0.054, wy: 0.018, wh: 0.043, ww: 0.0302, w: 0.043, h: 0.112, c: 0.004, drop: 0.031 }); K.into(g, M); bk.into(armsPivot(g, 'brk', 0.052, 0.008), M); }
  else if (id === "sharps") {
    K.add("blued", gunBarrel(0.0142, 0.0118, 0.0062, 0.062, 0.82, { oct: 1 })); K.add("bore", armsBore(0.0063, 0.806));
    K.add("cased", sil([[0.066, 0.05, 1], [0.066, -0.0065, 1], [0.052, -0.0125], [0.0, -0.0128], [-0.044, -0.012], [-0.061, -0.0035], [-0.0655, 0.018], [-0.061, 0.036], [-0.044, 0.0462], [-0.026, 0.0508], [-0.004, 0.0535, 1]], 0.032, 0.003), screws([[0.05, 0.004]], 0.016, 0.003)); const lv = gunKit(), bl = gunKit(); bl.add("cased", sil([[0.005, 0.0555, 1], [-0.0125, 0.0555, 1], [-0.018, 0.018, 1], [-0.018, -0.0142, 1], [0.005, -0.0142, 1]], 0.0212, 0.0015)); // (the receiver; the block that drops to load it)
    K.add("cased", sil([[0.032, 0.026], [0.034, 0.013], [0.01, 0.0045], [-0.04, -0.0005], [-0.094, -0.003], [-0.112, 0.0045], [-0.092, 0.0145], [-0.045, 0.0235], [0.0, 0.031]], 0.0042, 0.0013, { x: 0.0172 }), sil([[-0.0245, 0.012], [-0.03, 0.026], [-0.0365, 0.044], [-0.0275, 0.0585], [-0.0155, 0.0625], [-0.0185, 0.069], [-0.036, 0.0725], [-0.053, 0.0835], [-0.0655, 0.084], [-0.0635, 0.078], [-0.05, 0.0705], [-0.0475, 0.054], [-0.0465, 0.034], [-0.043, 0.0135]], 0.0082, 0.002, { x: 0.0222 }), screws([[-0.035, 0.0205], [0.02, 0.0165], [-0.088, 0.0035]], 0.0186, 0.003, 1)); // (the big side hammer and its lock)
    K.add("steel", sil([[-0.018, -0.011], [-0.0215, -0.0215], [-0.0165, -0.032], [-0.02, -0.0332], [-0.027, -0.0215], [-0.025, -0.011]], 0.0052, 0.0011)); lv.add("cased", strap([[0.044, -0.0125], [0.028, -0.0165], [0.0155, -0.0245], [0.004, -0.0365], [-0.013, -0.0425], [-0.034, -0.0395], [-0.047, -0.027], [-0.06, -0.0185], [-0.084, -0.0195], [-0.107, -0.0275], [-0.1215, -0.0295], [-0.1255, -0.024], [-0.115, -0.0195]], 0.0112, 0.0042));
    K.add("walnut", loft([{ z: 0.067, y: 0.0185, w: 0.034, h: 0.0385, p: 2.8 }, { z: 0.12, y: 0.0178, w: 0.035, h: 0.0365, p: 2.4 }, { z: 0.29, y: 0.021, w: 0.0305, h: 0.0295, p: 2.3 }], { n: 26, sub: 4, crease: 60 })); K.add("nickel", loft([{ z: 0.288, y: 0.021, w: 0.0305, h: 0.0295, p: 2.3 }, { z: 0.302, y: 0.0215, w: 0.0296, h: 0.0282, p: 2.3 }, { z: 0.311, y: 0.0235, w: 0.024, h: 0.0215, p: 2.2 }, { z: 0.316, y: 0.026, w: 0.01, h: 0.009, p: 2 }], { n: 26, sub: 3, crease: 60 })); // (its pewter tip)
    const S = 0.0785; K.add("brass", turned([[0.0132, -0.128], [0.0148, -0.1275], [0.0152, -0.125], [0.0152, -0.1], [0.0144, -0.097], [0.0108, -0.0945], [0.0101, -0.09], [0.0101, 0.5], [0.0112, 0.5035], [0.0112, 0.508], [0.0122, 0.512], [0.0122, 0.553], [0.0128, 0.5545], [0.0128, 0.558], [0.0106, 0.558], [0.0104, 0.552]], 26, { y: S })); { const a = armsBore(0.0104, 0.5525, 0, S), b = armsBore(0.0132, 0, 0, 0).rotateY(Math.PI); b.translate(0, S, -0.1262); K.add("glass", a, b); } // (a Malcolm scope the length of the barrel's first half and more)
    for (const [z, h] of [[-0.012, 1], [0.392, 0]]) { K.add("blued", turned([[0.0103, z - 0.007], [0.0126, z - 0.0065], [0.0126, z + 0.0065], [0.0103, z + 0.007]], 22, { y: S }), armsBox(0.0135, 0.024, 0.0125, 0, 0.0565, z), armsBox(0.0175, 0.006, 0.026, 0, 0.0495, z)); if (h) { const t = turned([[0.0032, 0], [0.0034, 0.002], [0.0034, 0.0095], [0.003, 0.011], [0, 0.011]], 14); t.rotateX(-Math.PI / 2); t.translate(0, S + 0.0118, z); const u = t.clone(); u.translate(0, -S, -z); u.rotateZ(-Math.PI / 2); u.translate(0, S, z); K.add("brass", t, u); } } // (its mounts, thumbscrews on the rear one)
    K.add("blued", sil([[0.794, 0.0455, 1], [0.772, 0.0455, 1], [0.777, 0.0535], [0.787, 0.0555]], 0.002, 0.0004)); armsStock(K, "walnut", "cased", -0.39, { z0: -0.057, wy: 0.0185, wh: 0.0475, ww: 0.0305, w: 0.0425, h: 0.112, c: 0.007 }); K.add("cased", strap([[-0.05, 0.0452], [-0.075, 0.039], [-0.11, 0.0305], [-0.13, 0.0262]], 0.0115, 0.0026)); K.into(g, M); lv.into(armsPivot(g, 'lever', 0.044, -0.01), M); bl.into(armsPivot(g, 'block', 0, 0), M); }
  else if (id === "bow") { // (one stave of Osage orange: flat limbs narrowing to nocks bound in sinew, leather on the grip)
    const S = []; for (let i = 0; i <= 44; i++) { const t = (i / 44 - 0.5) * 1.262, k = Math.abs(t) / 0.631, grip = smoothstep(0.2, 0.05, k), rec = Math.pow(Math.max(0, k - 0.8) / 0.2, 2) * 0.012; S.push({ y: Math.sin(t) * (0.9 + rec), z: -0.9 + Math.cos(t) * (0.9 + rec) + rec * 0.8, a: Math.PI / 2 - t, w: lerp(lerp(0.036, 0.0125, Math.pow(k, 1.5)), 0.0255, grip), h: lerp(lerp(0.0142, 0.0085, k), 0.025, grip), p: 2.6 }); }
    K.add("osage", loft(S, { n: 14, crease: 60 })); const at = t => ({ y: Math.sin(t) * 0.9, z: -0.9 + Math.cos(t) * 0.9, a: Math.PI / 2 - t });
    const lap = (t0, t1, w, h, n, bulge) => { const o = []; for (let i = 0; i <= n * 4; i++) { const t = lerp(t0, t1, i / (n * 4)), b = 1 + bulge * Math.abs(Math.sin(i / 4 * Math.PI)); o.push({ ...at(t), w: w * b, h: h * b, p: 2.3 }); } return loft(o, { n: 14, crease: 70 }); };
    K.add("leather", lap(-0.066, 0.066, 0.0285, 0.0282, 11, 0.05)); for (const e of [-1, 1]) { K.add("sinew", lap(e * 0.069, e * 0.083, 0.0292, 0.0245, 5, 0.06), lap(e * 0.585, e * 0.605, 0.0152, 0.0112, 7, 0.09), lap(e * 0.3, e * 0.308, 0.0312, 0.0132, 3, 0.05)); }
    K.into(g, M); const s = g.userData, str = () => { const q = []; for (let i = 0; i <= 3; i++) q.push([0.00165, i / 3 - 0.5]); return turned(q, 7); }; s.string = [armsPart(g, str(), M.sinew, 0, 0, 0), armsPart(g, str(), M.sinew, 0, 0, 0)];
    const arrow = new THREE.Group(); armsArrowParts(arrow, M); arrow.position.set(0.012, 0.004, -0.6); g.add(arrow); s.arrow = arrow; armsBowString(g, 1); }
  else if (id === "knives") { const k = armsKnife(M); g.add(k); }
  else if (id === "gatling") { const spin = new THREE.Group(); spin.position.set(0, 0.04, 0.12); g.add(spin); const Q = gunKit(), ring = (R0, z, d) => turned([[0.008, z], [R0 - 0.002, z], [R0, z + 0.002], [R0, z + d - 0.002], [R0 - 0.002, z + d], [0.008, z + d]], 34);
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, x = Math.cos(a) * 0.03, y = Math.sin(a) * 0.03; Q.add("blued", gunBarrel(0.0105, 0.0088, 0.0056, -0.02, 0.52, { x, y, n: 16 })); Q.add("bore", armsBore(0.0057, 0.506, x, y)); }
    Q.add("brass", ring(0.0465, 0.455, 0.014), ring(0.0465, 0.115, 0.012), ring(0.0475, -0.012, 0.014)); Q.add("steel", turned([[0.0085, -0.02], [0.0085, 0.49], [0.0062, 0.5], [0, 0.502]], 14)); Q.into(spin, M); g.userData.spin = spin;
    K.add("brass", turned([[0, -0.112], [0.009, -0.112], [0.0145, -0.106], [0.0145, -0.098], [0.0085, -0.092], [0.0085, -0.084], [0.03, -0.079], [0.052, -0.069], [0.0615, -0.055], [0.0615, -0.05], [0.0655, -0.048], [0.0655, -0.04], [0.0625, -0.038], [0.0625, 0.052], [0.0665, 0.054], [0.0665, 0.064], [0.062, 0.067], [0.057, 0.094], [0.0605, 0.097], [0.0605, 0.104], [0.053, 0.106], [0.05, 0.104]], 44, { y: 0.04 })); // (the brass breech: its cascabel, bands and flare)
    for (const e of [-1, 1]) { K.add("iron", armsBox(0.0105, 0.016, 0.5, e * 0.0605, 0.036, 0.352)); } K.add("iron", loft([{ z: 0.592, y: 0.038, w: 0.134, h: 0.024, p: 5 }, { z: 0.606, y: 0.038, w: 0.134, h: 0.024, p: 5 }], { n: 24, crease: 30 }).clone()); { const fr = turned([[0.0535, 0.588], [0.0605, 0.588], [0.0605, 0.61], [0.0535, 0.61], [0.0535, 0.588]], 34, { y: 0.04 }); K.add("iron", fr); }
    K.add("brass", armsBox(0.036, 0.022, 0.06, 0, 0.108, 0.012)); const mg = gunKit(), ck = gunKit(); mg.add("steel", armsBox(0.0275, 0.165, 0.05, 0, 0.192, 0.012, -0.05, 0, 0)); for (let i = 0; i < 7; i++) { const c = turned([[0, 0], [0.0062, 0], [0.0062, 0.0012], [0.0056, 0.002], [0.0056, 0.034], [0.0052, 0.036], [0.0046, 0.043], [0, 0.0465]], 10); c.translate(0, 0.136 + i * 0.0205, -0.009 - i * 0.001); mg.add("brass", c); } // (the stick magazine, open down one side: seven of its rounds show)
    { const sh = CYL(0.0062, 0.05, 12); sh.rotateY(Math.PI / 2); sh.translate(0.082, 0.04, -0.02); ck.add("steel", sh, sil([[-0.012, 0.052], [-0.028, 0.052], [-0.03, 0.03], [-0.026, -0.008], [-0.014, -0.008], [-0.01, 0.03]], 0.0085, 0.0015, { x: 0.111 })); const h = turned([[0, 0], [0.0058, 0], [0.0072, 0.006], [0.0085, 0.02], [0.0078, 0.036], [0.0062, 0.046], [0, 0.049]], 16); h.rotateY(Math.PI / 2); h.translate(0.116, 0, -0.02); ck.add("ash", h); mg.into(armsPivot(g, 'mag', 0, 0), M); ck.into(armsPivot(g, 'crank', -0.02, 0.04), M); } // (the crank)
    for (const x of [-0.035, 0.035]) { K.add("iron", strap([[-0.066, 0.04], [-0.092, 0.03], [-0.118, 0.004], [-0.128, -0.03], [-0.128, -0.062]], 0.0075, 0.006, { x })); K.add("ash", loft([[0.0, 0.0145], [-0.008, 0.0185], [-0.028, 0.0215], [-0.048, 0.0195], [-0.0585, 0.0145]].map(([y, w]) => ({ y: y, z: -0.124 - (0 - y) * 0.09, a: Math.PI / 2, w, h: w * 1.12, p: 2 })), { n: 16, sub: 3, x, crease: 60 })); } K.into(g, M); }
  else if (id === "dynamite") { const st = armsStick(M); g.add(st); g.userData.stick = st; }
  g.traverse(o => { if (o.isMesh) { o.frustumCulled = false; o.userData.dyn = true; } }); return g;
}
// an arrow: a shaft of ash with an iron trade point bound into it, three barred turkey feathers, a nock cut for the string
function armsArrowParts(a, M) { const K = gunKit(); K.add("ash", turned([[0.0036, 0], [0.0052, 0.003], [0.0052, 0.02], [0.0046, 0.05], [0.0046, 0.7], [0.0038, 0.712], [0, 0.712]], 10)); K.add("iron", loft([[0.7, 0.0055, 0.0032], [0.712, 0.0075, 0.0034], [0.7155, 0.0185, 0.0028], [0.735, 0.0125, 0.0024], [0.7655, 0.0008, 0.0008]].map(([z, w, h]) => ({ y: 0, z, w, h, p: 1.15 })), { n: 12, crease: 30 })); K.add("sinew", turned([[0.0046, 0.677], ...Array.from({ length: 13 }, (_, i) => [i % 2 ? 0.0059 : 0.0053, 0.68 + i * 0.002]), [0.0046, 0.708]], 10), ...[0.0215, 0.103].map(z => turned([[0.0047, z], [0.0055, z + 0.001], [0.0051, z + 0.003], [0.0055, z + 0.005], [0.0051, z + 0.007], [0.0046, z + 0.009]], 10)));
  for (let i = 0; i < 3; i++) { const f = new THREE.PlaneGeometry(0.0155, 0.082, 1, 6), p = f.attributes.position, uv = f.attributes.uv; for (let k = 0; k < p.count; k++) { const o = p.getX(k) / 0.0155 + 0.5, l = p.getY(k) / 0.082 + 0.5; uv.setXY(k, l, o); p.setXYZ(k, 0.0044 + o * 0.0155, o * 0.0022 * Math.sin(l * 3), 0.026 + l * 0.082); } f.rotateZ(i / 3 * TAU + Math.PI / 2); f.computeVertexNormals(); K.add("feather", f); }
  K.into(a, M); return a; }
// a throwing knife: a double-edged blade with a ridge down its middle, a flat guard, leather washers on the tang and a steel cap
function armsKnife(M) { const k = new THREE.Group(), K = gunKit(), rd = [[1, 0], [0.12, 0.92], [-0.12, 0.92], [-1, 0], [-0.12, -0.92], [0.12, -0.92]];
  K.add("steel", loft([[0.008, 0.021, 0.0056], [0.016, 0.0215, 0.0056], [0.022, 0.0272, 0.0054], [0.06, 0.0285, 0.005], [0.11, 0.0255, 0.0042], [0.148, 0.0165, 0.003], [0.168, 0.0075, 0.0018], [0.18, 0.0004, 0.0004]].map(([z, w, h]) => ({ y: 0, z, w, h, c: rd })), { crease: 18 }));
  K.add("iron", loft([{ y: 0, z: 0.001, w: 0.041, h: 0.0095, p: 2.6 }, { y: 0, z: 0.0035, w: 0.0435, h: 0.0115, p: 2.6 }, { y: 0, z: 0.0065, w: 0.0435, h: 0.0115, p: 2.6 }, { y: 0, z: 0.009, w: 0.041, h: 0.0095, p: 2.6 }], { n: 22, crease: 40 }), turned([[0, -0.112], [0.0062, -0.112], [0.0092, -0.1085], [0.0098, -0.103], [0.0086, -0.0985]], 18));
  const W = []; for (let i = 0; i <= 40; i++) { const t = i / 40, z = 0.001 - t * 0.1, b = 0.0086 + 0.0016 * Math.sin(Math.min(1, t * 1.15) * Math.PI); W.push({ y: 0, z, w: (b * 2.15) * (i % 2 ? 1 : 0.95), h: (b * 1.72) * (i % 2 ? 1 : 0.94), p: 2.2 }); } K.add("leather", loft(W, { n: 16, crease: 75 })); K.into(k, M); return k; }
// a stick of giant powder: rolled in waxed paper, its ends folded in, a cord of black match let into the top
function armsStick(M) { const s = new THREE.Group(), r = rng(4), n = 30, P = [[0, 0.0045], [0.006, 0.002], [0.0125, 0.0006], [0.0166, 0.0022], [0.0176, 0.007], [0.0174, 0.03], [0.0177, 0.07], [0.0173, 0.11], [0.0176, 0.16], [0.0175, 0.193], [0.0165, 0.198], [0.012, 0.1995], [0.006, 0.198], [0.0024, 0.196], [0, 0.1955]], g = new THREE.LatheGeometry(P.map(p => new THREE.Vector2(p[0], p[1])), n), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), a = (i / P.length | 0) % n / n * TAU, end = Math.max(smoothstep(0.014, 0.001, y), smoothstep(0.188, 0.1985, y)), k = 1 + 0.018 * Math.sin(a * 3 + y * 60) + 0.012 * Math.sin(a * 5 - y * 90) - end * 0.09 * Math.max(0, Math.sin(a * 9)); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); uv.setXY(i, uv.getX(i) * 2, y / 0.2); }
  const sg = softNormals(g, 60); armsPart(s, sg, M.paper, 0, 0, 0); armsPart(s, ropeGeo([V3(0, 0.188, 0), V3(0.0005, 0.206, 0), V3(0.004, 0.224, 0.001), V3(0.0105, 0.24, 0.0005), V3(0.012, 0.257, -0.002)], 0.0024, { sides: 9, seg: 0.8 }), M.fuse, 0, 0, 0);
  for (const y of [0.024, 0.176]) armsPart(s, ropeGeo(Array.from({ length: 14 }, (_, i) => { const a = i / 14 * TAU; return V3(Math.cos(a) * 0.0181, y + 0.0008 * Math.sin(a * 2), Math.sin(a) * 0.0181); }), 0.0011, { closed: true, sides: 7, seg: 1 }), M.sinew, 0, 0, 0); return s; }
// the bow's string: straight, or drawn back to the arrow's nock
function armsBowString(g, drawn) { const S = g.userData, tipU = V3(0, 0.548, -0.188), tipD = V3(0, -0.548, -0.188), nock = V3(0, 0, lerp(-0.2, -0.6, drawn));
  [[tipU, nock], [tipD, nock]].forEach(([a, b], i) => { const m = S.string[i], d = _am3.subVectors(b, a), L = d.length(); m.position.copy(a).addScaledVector(d, 0.5); m.scale.set(1, 1, L); m.quaternion.setFromUnitVectors(_am4.set(0, 0, 1), d.divideScalar(L)); });
  if (S.arrow) S.arrow.position.z = lerp(-0.2, -0.6, drawn); }

// ---- taking one up: its model in the first-person gun's place ----
function armsEquip(id) {
  const vm = SIEGE.vm.gun; if (!ARMS.revKids) ARMS.revKids = vm.children.slice();
  for (const c of vm.children.slice()) vm.remove(c);
  if (id) { const m = ARMS.models[id] || (ARMS.models[id] = armsBuild(id)); vm.add(m); if (m.userData.string) { m.updateMatrixWorld(true); armsBowString(m, 1); } }
  else for (const c of ARMS.revKids) vm.add(c);
  ARMS.cur = id || null; ARMS.trig = false; ARMS.zoom = false; ARMS.hudKey = ""; gunHud.key = null; armsScope(false); SIEGE.occ = null; armsBeamOff();
}
// the revolver back in its place; whatever's flying or stuck in things cleared
function armsReset() { if (ARMS.revKids && ARMS.cur) armsEquip(null); ARMS.cur = null; ARMS.trig = false; armsScope(false);
  for (const p of ARMS.proj) { if (p.mesh) R.scene.remove(p.mesh); if (p.spark) R.scene.remove(p.spark); } ARMS.proj = []; for (const s of ARMS.stuck) R.scene.remove(s.mesh); ARMS.stuck = []; }
// a full load of it (in hand from the range, or drawn, or at the start of a shootout)
function armsLoad(o) { const d = armsDef(); if (!d) return; o.bullets = d.mag; o.reloads = d.reloads; o.reloadT = 0; }
// what's left in it when it's put away (holstered, or the revolver put back on the barrel), for when it's taken up again in the same
// round; each its own (ARMS.ammo: by weapon, "rev" the barrel's revolver). A new round, a full load
function armsStash() { const A = ARMED; ARMS.ammo[ARMS.cur || "rev"] = { b: A.bullets, r: A.reloads, rt: A.reloadT, round: STATE.roundId }; }
function armsUnstash(id) { const A = ARMED, s = ARMS.ammo[id || "rev"];
  if (s && s.round === STATE.roundId) { A.bullets = s.b; A.reloads = s.r; A.reloadT = s.rt; } else if (id) { const d = ARMS_DEF[id]; A.bullets = d.mag; A.reloads = d.reloads; A.reloadT = 0; }
  else { A.bullets = SIEGE_ROUNDS; A.reloads = GUN.reloads; A.reloadT = 0; } }

// ---- where it's held: called after the gun's been placed the revolver's way (12d siegeLate, 12q armedLate) ----
function armsVmPose(vm, cam, down) {
  const d = armsDef(); if (!d) return; const th = Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2), hw = q => q * th * cam.aspect, hh = q => q * th, toW = (x, y, z) => _am3.set(x, y, z).applyMatrix4(cam.matrixWorld);
  const draw = 1 - Ease.inOut(clamp(ARMS.drawT, 0, 1)), dip = down + draw * 0.35, m = vm.children[0], H = d.hold;
  // where the hand is: across (a part of the half-width, capped for a wide screen), down (a part of the half-height), how far in front, and how big.
  // A phone held upright has little width: a long gun comes up from the foot of the screen to the sight, so it doesn't stand in front of it
  const P = { pistol: [0.46, 0.2, -0.56, 0.62, 0.8], rifle: [0.55, 0.16, -0.95, 0.5, 1], gatling: [0.4, 0.14, -1.12, 0.62, 0.88], bow: [-0.3, -0.12, -0.18, 0.9, 0.72],
    knife: [0.62, 0.16, -0.75, 0.45, 1.05], stick: [0.55, 0.15, -0.72, 0.48, 0.8] }[H], [sx, cap, sy, z, sc] = P;
  vm.scale.setScalar(sc * (d.view || 1)); const x = sx >= 0 ? Math.min(cap, hw(z) * sx) : Math.max(cap, hw(z) * sx);
  vm.position.copy(toW(x, hh(z) * sy - dip, -z)); vm.lookAt(toW(0, 0, -25)); // (v58: its kick and its loading: 12v gunMotion, after this)
  if (H === "bow") vm.rotateZ(-0.2); else if (H === "knife") { vm.rotateX(-0.95); vm.rotateZ(0.5); } else if (H === "stick") { vm.rotateX(-0.9); vm.rotateZ(-0.4); }
  if (m && m.userData.spin) m.userData.spin.rotation.z = ARMS.spin;
  if (m && m.userData.string) { const a = m.userData.arrow; a.visible = armsReady() || GUNM.rp > 0.4; armsBowString(m, a.visible ? (GUNM.rp > 0 ? smoothstep(0.55, 1, GUNM.rp) : 1 - Math.max(0, ARMS.snap)) : 0); }
  if ((H === "knife" || H === "stick") && m) m.visible = armsReady() || GUNM.rp > 0.5; // (the next one comes up from the belt)
  if (ARMS.zoom) vm.visible = false;
}
// something in hand to throw or loose (not mid-reload)
function armsReady() { const o = armsAmmo(); return !!o && o.bullets > 0 && !(o.reloadT > 0); }
function armsAmmo() { return ARMS.mode === "siege" ? SIEGE : ARMED; }

// ---- firing ----
// Fire pressed (and, for the Gatling, held: armsTrigger)
function armsFire(mode) {
  const d = armsDef(); if (!d) return; if (mode === "range" && !rangeCanFire()) return; ARMS.mode = mode; // (not with a panel up, or in a challenge's count-in: 12u)
  if (d.kind === "beam") { if (mode === "range") ARMS.trig = true; return; } // (held: 12t armsBeamLate)
  if (d.auto) { ARMS.trig = true; if (ARMS.autoT <= 0) armsShoot(mode); return; }
  armsShoot(mode);
}
function armsTrigger(on) { if (!on) ARMS.trig = false; }
function armsShoot(mode) {
  const d = armsDef(), o = armsAmmo(), S = SIEGE; if (!d) return false;
  if (o.reloadT > 0) return false;
  if (o.bullets <= 0) { if (o.cool <= 0) { Sound.clip("dry0", null, 0.9, 0, 0.05); o.cool = 0.3; } ARMS.trig = false; return false; }
  if (o.cool > 0) return false;
  o.bullets--; o.shots = (o.shots || 0) + 1; o.cool = d.cool; ARMS.autoT = d.auto ? 1 / d.rate : 0; S.recoil = d.hold === "rifle" ? 1.25 : d.auto ? 0.35 : d.kind === "shot" ? 1 : 0.3; S.vm.kick = d.kind === "shot" ? 1 : 0.4; gunKick(d.hold, d.kind); if (ARMS.cur === "colt") revShot(); /* (v56: the hammer falls and is thumbed back, 12v) */
  R.camera.updateMatrixWorld(); const ro = R.camera.position.clone(), rd = V3(0, 0, -1).applyQuaternion(R.camera.quaternion).normalize(), vm = S.vm.gun; vm.updateMatrixWorld(true);
  const muz = vm.localToWorld(V3(...d.muz));
  armsSound(d, muz);
  if (d.kind === "shot") { muzzleFlash(muz, d.hold === "pistol" ? (ARMS.cur === "derringer" ? 0.2 : 0.32) : d.pellets ? 0.55 : 0.42); CAM.shake = Math.max(CAM.shake, d.hold === "rifle" ? 0.5 : d.auto ? 0.15 : 0.35);
    const n = d.pellets || 1, killed = new Set();
    for (let i = 0; i < n; i++) { const dir = rd.clone(); if (d.spread) { const a = Math.random() * TAU, r = d.spread * Math.sqrt(Math.random()), u = _am3.set(1, 0, 0).applyQuaternion(R.camera.quaternion), w = _am4.set(0, 1, 0).applyQuaternion(R.camera.quaternion);
        dir.addScaledVector(u, Math.cos(a) * r).addScaledVector(w, Math.sin(a) * r).normalize(); }
      const h = armsHit(mode, ro, dir, d.range || 140, killed); if (h) h.apply(); if (mode === "town" && !ARMED.on) break; } // (a townsman shot: the shootout's begun, the rest of the shot's gone with it)
    if (ARMS.cur === "winchester") setTimeout(() => Sound.clip(siegePick("cock", 2), null, 0.55, 0, 0.05, 1.15), 220);
    if (ARMS.cur === "sharps" || ARMS.cur === "shotgun") setTimeout(() => Sound.hammer(), 260); }
  else { const h = armsHit(mode, ro, rd, 80), aim = ro.clone().addScaledVector(rd, h ? Math.max(3, h.t) : 40); armsThrow(d, mode, muz, aim.sub(muz).normalize()); } // (thrown from the hand at what's under the sight)
  crowsStartle(ro, d.kind === "shot" ? 30 : 8, d.kind === "shot" ? 0.45 : 0.2);
  armsAfterShot(mode); return true;
}
// what happens once it's fired: a reload when it's empty and there's one; the shootout decided; the town startled
function armsAfterShot(mode) {
  const d = armsDef(), S = SIEGE; if (S.on) mode = ARMS.mode = "siege"; const o = armsAmmo(); // (a townsman shot: it's the shootout now, with what's left in the gun)
  if (mode === "town" && ARMED.on && !ARMED.range && d.kind === "shot") armedStartle();
  if (o.bullets <= 0 && o.reloads > 0) { if (mode === "siege") siegeReload(); else { if (!ARMED.range) o.reloads--; o.reloadT = d.reload; Sound.cap(null); } }
  if (mode === "siege") { siegeHud(); armsSiegeCheck(); } else if (ARMED.on) armedHud();
}
function armsSiegeCheck() { const S = SIEGE; if (S.phase !== "fight" && S.phase !== "doomed") return; const left = S.enemies.filter(E => E.alive).length;
  if (!left) { siegeWin(); return; } if (S.bullets <= 0 && S.reloads <= 0 && S.reloadT <= 0 && S.phase === "fight" && !ARMS.proj.some(p => p.live && p.mode === "siege")) siegeDoomed(); }
function armsSound(d, at) {
  const id = ARMS.cur, sh = (r, g, w = 0.32) => Sound.clip(siegePick("shot", 3), null, g, 0, w, r * rnd(0.97, 1.03));
  if (id === "colt") sh(1, 1.15); else if (id === "derringer") sh(1.3, 0.75, 0.2); else if (id === "winchester") { sh(0.86, 1.25, 0.4); Sound.crack(null, 0.5); } else if (id === "shotgun") { sh(0.7, 1.35, 0.45); sh(0.78, 0.8, 0.45); }
  else if (id === "sharps") { sh(0.62, 1.45, 0.55); Sound.crack(null, 0.8); } else if (id === "gatling") { sh(1.12, 0.7, 0.25); Sound.click(); }
  else if (id === "bow") { Sound.swish(at, 0.6, 0.25); Sound.knock(at, 0.25); } else if (id === "knives") Sound.swish(at, 0.9, 0.3); else if (id === "dynamite") { Sound.swish(at, 0.7, 0.35); Sound.sizzle(at, 0.4); }
}
// the first thing a shot along ro + t rd (t up to far) meets, and what to do about it. "town": the round, with the revolver's rules (the
// townsfolk, the executioner and the host start the shootout; the condemned man is never hit); "siege": the shootout; "range": 12u
function armsHit(mode, ro, rd, far, killed) {
  if (mode === "range") return rangeHit(ro, rd, far, killed);
  const S = SIEGE, cands = [], add = (t, f) => { if (t > 0 && t <= far) cands.push([t, f]); };
  if (mode === "siege") { for (const E of S.enemies) { if (!E.alive || (killed && killed.has(E))) continue; const dist = E.a.ch.bones.Spine2.getWorldPosition(_am5).distanceTo(ro), h = rayActor(E.a, ro, rd, E.female, clamp((dist - 12) * 0.007, 0, 0.12));
      if (h) add(h.t, at => { if (killed) killed.add(E); shotHits(E, h.part, at, rd); }); }
    const tg = targetRay(ro, rd); if (tg) add(tg.t, at => targetShot(tg, at, rd)); }
  else { for (const a of [...LIFE.crowd.filter(q => q.root.visible), EXEC, ...(HOST.root.visible && !HOST.hang ? [HOST] : [])]) { const dist = a.ch.bones.Spine2.getWorldPosition(_am5).distanceTo(ro), h = rayActor(a, ro, rd, armedFemale(a), clamp((dist - 12) * 0.007, 0, 0.12));
      if (h) add(h.t, at => { if (ARMED.on) armedShootout(a, h.part, at, rd); }); } }
  const bt = bellRay(ro, rd); add(bt, at => bellShot(at, rd)); const cr = crowRay(ro, rd); if (cr) add(cr.t, at => crowShot(cr.c, at, rd));
  const hr = townHorseRay(ro, rd); if (hr) add(hr.t, at => horseShot(hr.H, at, rd)); const env = sceneryRay(ro, rd, far); if (env) add(env.distance, () => envShot(env, rd));
  cands.sort((a, b) => a[0] - b[0]); const c = cands[0]; if (!c) return null; const at = ro.clone().addScaledVector(rd, c[0]);
  return { t: c[0], at, apply: () => { c[1](at); crowsStartle(at, 5, 1.2); } };
}

// ---- arrows, knives and dynamite: they fly, drop, and strike (or land and go off) ----
function armsThrow(d, mode, muz, rd) {
  const M = armsMats(), mesh = new THREE.Group(); let spinAx = null;
  if (d.kind === "arrow") armsArrowParts(mesh, M); else if (d.kind === "knife") { mesh.add(armsKnife(M)); spinAx = V3(1, 0, 0); } else { mesh.add(armsStick(M)); spinAx = V3(rnd(-1, 1), 1, 0.3).normalize(); }
  mesh.traverse(q => { if (q.isMesh) { q.castShadow = true; q.userData.dyn = true; } }); R.scene.add(mesh);
  const lift = d.kind === "arrow" ? 0.02 : d.kind === "knife" ? 0.06 : 0.18, v = rd.clone().multiplyScalar(d.speed); v.y += d.speed * lift;
  const p = { kind: d.kind, mode, mesh, pos: muz.clone(), vel: v, t: 0, live: true, spinAx, spin: 0, fuse: d.fuse || 0, landed: false, def: d };
  if (d.kind === "bomb") { p.spark = armsSpark(); }
  mesh.position.copy(p.pos); ARMS.proj.push(p); ARMS.snap = 1;
}
function armsSpark() { const s = new THREE.Sprite(new THREE.SpriteMaterial({ fog: false, map: starTex(), color: new THREE.Color(1.6, 1.1, 0.5), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); s.renderOrder = 6; R.scene.add(s); return s; }
function armsProjStep(p, dt) {
  const d = p.def; if (!p.live) return; p.t += dt;
  if (p.kind === "bomb") { p.fuse -= dt; if (p.spark) { const tip = p.mesh.localToWorld(_am3.set(0.008, 0.26, 0)); p.spark.position.copy(tip); p.spark.scale.setScalar(rnd(0.06, 0.14)); p.spark.material.rotation += dt * 9; }
    if (p.fuse <= 0) { armsBlast(p.mode, p.pos.clone(), d.radius); armsProjEnd(p); return; } if (p.landed) return; }
  const prev = _am4.copy(p.pos); p.vel.y -= d.grav * dt; p.pos.addScaledVector(p.vel, dt); const seg = _am5.subVectors(p.pos, prev), L = seg.length(); if (L < 1e-6) return; const dir = seg.clone().divideScalar(L);
  let h = p.kind === "bomb" && p.t < 0.06 ? null : armsHit(p.mode, prev.clone(), dir, L);
  const gy = groundVis(p.pos.x, p.pos.z); if (!h && p.pos.y < gy + 0.02) h = { t: L, at: V3(p.pos.x, gy + 0.02, p.pos.z), ground: true, apply: () => {} };
  if (h) { const at = h.at;
    if (p.kind === "bomb") { p.pos.copy(at).addScaledVector(dir, -0.05); p.pos.y = Math.max(p.pos.y, groundVis(p.pos.x, p.pos.z) + 0.03); p.landed = true; p.vel.set(0, 0, 0); Sound.knock(at, 0.4); p.mesh.position.copy(p.pos); p.mesh.rotation.set(0, Math.random() * TAU, Math.PI / 2); return; }
    h.apply(); Sound.thud(at, 0.35); if (p.kind === "knife") Sound.tinTick(at, 0.5);
    p.mesh.position.copy(at).addScaledVector(dir, p.kind === "arrow" ? -0.62 : -0.08); p.mesh.quaternion.setFromUnitVectors(V3(0, 0, 1), dir); ARMS.stuck.push({ mesh: p.mesh, t: 9, mode: p.mode }); p.live = false; p.mesh = null;
    if (p.mode === "siege") armsSiegeCheck(); return; }
  p.mesh.position.copy(p.pos);
  if (p.kind === "arrow") p.mesh.quaternion.setFromUnitVectors(V3(0, 0, 1), dir); else { p.spin += dt * (p.kind === "knife" ? 18 : 7); _amq.setFromUnitVectors(V3(0, 0, 1), dir); p.mesh.quaternion.copy(_amq).multiply(new THREE.Quaternion().setFromAxisAngle(p.spinAx, p.spin)); }
  if (p.t > 6) armsProjEnd(p);
}
// whatever's in the air or stuck in things from one place (the range, left behind): gone
function armsDropProj(mode) { for (const p of ARMS.proj) if (p.mode === mode) { p.live = false; if (p.mesh) R.scene.remove(p.mesh); if (p.spark) R.scene.remove(p.spark); p.mesh = p.spark = null; }
  ARMS.proj = ARMS.proj.filter(p => p.live); for (const s of ARMS.stuck) if (s.mode === mode) { R.scene.remove(s.mesh); s.t = 0; } ARMS.stuck = ARMS.stuck.filter(s => s.t > 0); }
function armsProjEnd(p) { p.live = false; if (p.mesh) R.scene.remove(p.mesh); if (p.spark) R.scene.remove(p.spark); p.mesh = p.spark = null; if (p.mode === "siege") armsSiegeCheck(); }
// dynamite going off: everyone and everything within its reach
function armsBlast(mode, at, rad) {
  Sound.bang(at); Sound.clip(siegePick("shot", 3), at, 1.4, 0, 0.6, 0.5); CAM.shake = Math.max(CAM.shake, clamp(1.6 - at.distanceTo(R.camera.position) / 25, 0.3, 1.4));
  muzzleFlash(at.clone().add(V3(0, 0.4, 0)), 2.6); for (let i = 0; i < 3; i++) puff(at.clone().add(V3(rnd(-0.4, 0.4), 0.2, rnd(-0.4, 0.4))), 30, 1.6, 0.9, 2.6, 0.75, i ? 0x6a5a4a : 0x8a7058);
  const S = SIEGE, dirFrom = p => p.clone().sub(at).setY(0.3).normalize();
  if (mode === "range") { rangeBlast(at, rad); return; }
  if (mode === "town") { const hit = [...LIFE.crowd.filter(q => q.root.visible), EXEC, ...(HOST.root.visible && !HOST.hang ? [HOST] : [])].filter(a => a.ch.bones.Spine2.getWorldPosition(_am3).distanceTo(at) < rad);
    if (hit.length && ARMED.on) { const first = hit.find(a => a !== HOST) || hit[0], sp = first.ch.bones.Spine2.getWorldPosition(V3()); armedShootout(first, SIEGE_PARTS[2], sp, dirFrom(sp)); mode = "siege"; } }
  if (mode === "siege") for (const E of S.enemies) { if (!E.alive) continue; const sp = E.a.ch.bones.Spine2.getWorldPosition(V3()); if (sp.distanceTo(at) < rad) shotHits(E, SIEGE_PARTS[2], sp, dirFrom(sp)); }
  for (const c of CROWS.list) { if (c.state === "away" || c.state === "meat" || !c.root.visible) continue; const cp = c.body.getWorldPosition(V3()); if (cp.distanceTo(at) < rad * 1.3) crowShot(c, cp, dirFrom(cp)); }
  crowsStartle(at, 40, 1.5); if (mode === "siege") armsSiegeCheck();
}
// each frame: projectiles, the Gatling's crank, reloads in the range, what's stuck in things fading, the draw
function updateArms(rdt) {
  const d = armsDef(); ARMS.drawT = Math.min(1, ARMS.drawT + rdt / 0.35); ARMS.snap = Math.max(0, (ARMS.snap || 0) - rdt / 0.3);
  for (const p of ARMS.proj) armsProjStep(p, Math.min(rdt, 0.05)); ARMS.proj = ARMS.proj.filter(p => p.live || p.mesh);
  for (const s of ARMS.stuck) { s.t -= rdt; if (s.t <= 0) R.scene.remove(s.mesh); } ARMS.stuck = ARMS.stuck.filter(s => s.t > 0);
  if (!d) return; const live = (ARMS.mode === "siege" && SIEGE.on) || ARMED.on;
  if (d.auto) { ARMS.autoT -= rdt; const spinning = ARMS.trig && live; ARMS.spinV = lerp(ARMS.spinV || 0, spinning ? 22 : 0, Math.min(1, rdt * (spinning ? 6 : 2))); ARMS.spin += ARMS.spinV * rdt;
    if (spinning && ARMS.autoT <= 0) { if (ARMS.mode === "siege") { const S = SIEGE; if (S.crouch || S.run || S.cv > 0.5) { ARMS.trig = false; nudgeAim(); } else armsShoot("siege"); } else armsShoot(ARMS.mode); } }
}
// the Sharps' scope: a tap of Scope looks down it (the view narrowed, a dark round edge, the gun gone from view)
function armsScope(on) { ARMS.zoom = !!on && ARMS.cur === "sharps"; const sc = $("scope"); if (sc) sc.hidden = !ARMS.zoom; const b = $("scopeBtn"); if (b) b.classList.toggle("on", ARMS.zoom); }
function armsFov(fov) { const d = armsDef(); return ARMS.zoom && d && d.zoom ? fov / d.zoom : fov; }

// ---- the laser at the range (v55): while Fire's held, the beam from its mouth to whatever's under the sight, heating it till it burns
// (12u rangeHeat). Its look is the shootout's laser's (12k: the beam, the glow at each end, the blue sparks, the hum, the blue light);
// drawn after the camera's moved (12q armedLate), after 12k's laserLate has put the shootout's beam away for the frame
function armsBeamLate(rdt) {
  const L = LASER, vm = SIEGE.vm.gun, m = vm.children[0], mat = m && m.userData.laserMat; if (ARMS.cur !== "laser" || !L.beam) return;
  const on = ARMS.trig && ARMED.on && ARMED.range && !ARMED.lift && !ARMED.back && rangeCanFire() && $("menu").hidden;
  if (on !== ARMS.beam) { ARMS.beam = on; Sound.laser(on); if (on) ARMED.shots = (ARMED.shots || 0) + 1; }
  ARMS.beamT += rdt; if (mat) mat.emissiveIntensity = LASER.e0 * (on ? 1.2 + 0.2 * Math.sin(ARMS.beamT * 47) : 0.6);
  if (L.sparks) updatePoints(L.sparks, rdt, true, 0.8); // (12k moves them only while its own laser's in hand)
  if (!on) return;
  R.camera.updateMatrixWorld(); vm.updateMatrixWorld(true); const ro = R.camera.position.clone(), rd = V3(0, 0, -1).applyQuaternion(R.camera.quaternion).normalize();
  const h = rangeHit(ro, rd, 80), at = h ? h.at : ro.clone().addScaledVector(rd, 80); RANGE.beamOn = rdt;
  if (h && h.g) rangeHeat(h.g, rdt, at, rd); else if (h && (ARMS.smokeT = (ARMS.smokeT || 0) - rdt) <= 0) { ARMS.smokeT = 0.12; puff(at.clone().addScaledVector(rd, -0.05), 3, 0.25, 0.14, 1.2, 0.35, 0x8a8682); }
  if (L.sparks) for (let i = 0; i < 3; i++) emit(L.sparks, at, _am3.copy(rd).multiplyScalar(-rnd(0.6, 2.2)).add(_am4.set(rnd(-1.4, 1.4), rnd(-0.3, 1.8), rnd(-1.4, 1.4))), rnd(0.12, 0.35));
  const muz = vm.localToWorld(_am5.set(...ARMS_DEF.laser.muz)), fl = 0.85 + 0.15 * Math.sin(ARMS.beamT * 61);
  setBeam(muz, at, fl); L.glowA.position.copy(muz); L.glowA.scale.setScalar(0.07 * fl); L.glowA.visible = true;
  L.glowB.position.copy(at).addScaledVector(rd, -0.04); L.glowB.scale.setScalar((0.32 + 0.12 * Math.sin(ARMS.beamT * 37)) * Math.max(1, ro.distanceTo(at) * 0.04)); L.glowB.visible = true;
  if (KEY_LIGHT) { KEY_LIGHT.color.setRGB(0.35, 0.6, 1); KEY_LIGHT.distance = 7; KEY_LIGHT.intensity = 3.2 + Math.sin(ARMS.beamT * 53) * 0.6; KEY_LIGHT.position.copy(muz); }
  CAM.shake = Math.max(CAM.shake, reduceMotion() ? 0 : 0.04);
}
function armsBeamOff() { ARMS.trig = false; if (ARMS.beam) { ARMS.beam = false; Sound.laser(false); } const L = LASER; if (L.beam && !laserHeld()) { L.beam.visible = false; L.glowA.visible = L.glowB.visible = false; } }

// ---- the cylinder at the top left: the weapon's own sign and what's in it ----
const ARMS_GLYPH = { colt: "M-26 -6h40v8h-24l-6 18h-10l4-18z", derringer: "M-14 -6h26v7h-14l-4 13h-8l3-13z", winchester: "M-34 -4h68v5h-46l-8 9h-14v-5h10z", shotgun: "M-34 -7h68v4h-68zM-34 -1h68v4h-48l-8 8h-12z",
  sharps: "M-34 -2h68v5h-48l-8 8h-12zM-16 -12h34v5h-34z", bow: "M-6 -32Q22 0 -6 32M-6 -32L-6 32M-14 0h40", knives: "M-28 3h22v-6h-22zM-6 -4l34 4-34 4z", gatling: "M-30 -10h52v20h-52zM22 -6h12M22 0h12M22 6h12", dynamite: "M-24 -8h40v16h-40zM16 0q8-10 16-4", laser: "M5 -25L-13 4h12l-4 21 18-31h-12z" };
function armsHud(o) {
  const d = armsDef(); if (!d || !o) return; const key = `${ARMS.cur}|${o.bullets}|${o.reloads}|${o.reloadT > 0}|${ARMED.range}`; if (ARMS.hudKey === key) return; ARMS.hudKey = key;
  const beam = d.kind === "beam", thin = ARMS.cur === "bow" ? `fill="none" stroke="#e8d8b0" stroke-width="5" stroke-linecap="round"` : `fill="${beam ? "#cfefff" : "#e8d8b0"}"`;
  $("cyl").innerHTML = `<circle r="46" fill="${beam ? "#1b222c" : "#3a3430"}" stroke="#14110f" stroke-width="3"/><circle r="40" fill="none" stroke="${beam ? "#2c3747" : "#5b524a"}" stroke-width="1.5"/><g transform="translate(0 -12) scale(0.8)"><path d="${ARMS_GLYPH[ARMS.cur]}" ${thin}/></g>`
    + `<text y="30" text-anchor="middle" font-size="26" font-weight="700" fill="${beam ? "#5ec8ff" : o.bullets ? "#d8a246" : "#8a4a3a"}" font-family="system-ui,sans-serif">${beam ? "∞" : o.reloadT > 0 ? "…" : o.bullets}</text>`;
  const rb = $("reloads"); rb.style.display = beam ? "none" : ""; rb.style.visibility = ""; rb.classList.remove("many", "used"); const spare = ARMED.range && ARMED.on ? "∞" : `+${o.reloads * d.mag}`;
  rb.innerHTML = `<span class="armsSpare">${spare}</span>`; $("gun").classList.toggle("reloading", o.reloadT > 0);
  $("gun").title = beam ? `${d.name}: hold Fire for the beam` : `${d.name}: ${o.bullets} loaded, ${ARMED.range && ARMED.on ? "plenty more" : `${o.reloads * d.mag} more ${d.unit}`}`; $("gun").setAttribute("aria-label", $("gun").title);
}
