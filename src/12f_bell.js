// ---------- THE BELL: a brass bell hung off the gallows, and what ringing it sets going ----------
// It hangs from an iron arm at the top of the right-hand upright and stirs in the wind; now and then the brass catches the light. In the
// shootout it can be shot like anything else, and the bullet is spent either way. A hit rings it and marks the round (BELL.unlocked):
// win the fight and the getaway starts (12g). Win without it and the street stays yours, gun in hand, for as long as you like; ring it
// then and the getaway starts on the spot. Nothing on screen says any of this.
const BELL = { pivot: null, ang: 0, angV: 0, ext: 0, gT: 4, glint: null, unlocked: false, pending: false, L: 0.24, r: 0.215, at: new THREE.Vector3(), lastDir: 0, strikes: 0 };
const BELL_CFG = { swingKick: 3.2, damp: 0.35, wind: 0.05, glintEvery: [1.4, 2.6], ringAgain: 0.12 }; // (rad/s a hit gives it, how fast the swing dies, the breeze, a big glint every 1.4-2.6 s, how big a swing still rings)
function buildBell() {
  const x = LAY.postX[1], z = LAY.plat.z, top = LAY.beamY + 0.35, arm = 0.62, iron = MAT.iron;
  const brass = bellBrass(), clap = wornMetal("iron", { s: 5 });
  const base = new THREE.Group(); base.position.set(x, top - 0.08, z); R.scene.add(base);
  const add = (geo, m, p = base) => { const o = new THREE.Mesh(geo, m); o.castShadow = true; o.receiveShadow = true; o.userData.dyn = true; p.add(o); return o; };
  // the bracket (v58): blacksmith's work. A bar out from the post toward the stairs side, its end turned up in a scroll, a curved stay
  // under it, both riveted to a band clasped round the post and bolted through
  const bar = [strap([[0.12, 0, 1], [arm + 0.05, 0], [arm + 0.095, 0.012], [arm + 0.108, 0.036], [arm + 0.088, 0.054], [arm + 0.066, 0.044]], 0.05, 0.016, { n: 14, p: 5 }), strap([[0.136, -0.3, 1], [0.15, -0.2], [0.23, -0.1], [0.38, -0.045], [0.53, -0.018], [0.58, -0.014]], 0.032, 0.013, { n: 12, p: 5 })];
  for (const g of bar) g.rotateY(Math.PI / 2); for (const g of bar) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, -p.getZ(i)); } // (drawn along z, turned to run along x)
  const band = []; for (const y of [0, -0.27]) for (const [w, d, px, pz] of [[0.012, 0.274, 0.131, 0], [0.012, 0.274, -0.131, 0], [0.274, 0.012, 0, 0.131], [0.274, 0.012, 0, -0.131]]) { const g = new THREE.BoxGeometry(w, 0.055, d); g.translate(px, y, pz); band.push(g); }
  add(weldGeos([...bar, ...band]), iron); base.add(studs(boltGeo(0.9), [[0.137, 0, 0.07, "x"], [0.137, 0, -0.07, "x"], [0.137, -0.27, 0, "x"], [0, 0, 0.137, "z"], [0, 0, -0.137, "-z"], [0.25, 0.008, 0, "y"], [0.5, 0.008, 0, "y"]], iron)); base.children[base.children.length - 1].userData.dyn = true;
  // the bell swings from an eye through the bar's end: a shackle, the crown's loop, the clapper on its own staple inside
  const pivot = new THREE.Group(); pivot.position.set(arm + 0.03, -0.03, 0); base.add(pivot); BELL.pivot = pivot; const y0 = -BELL.L - 0.07;
  add(bellGeo().translate(0, y0, 0), brass, pivot);
  { const ring = new THREE.TorusGeometry(0.026, 0.0075, 10, 26), eye = new THREE.TorusGeometry(0.02, 0.007, 10, 22, Math.PI), leg = [-1, 1].map(e => { const g = new THREE.CylinderGeometry(0.007, 0.0095, 0.036, 10); g.translate(e * 0.02, -0.018, 0); return g; }), E = weldGeos([eye, ...leg]); ring.rotateY(Math.PI / 2); ring.translate(0, -0.006, 0); E.translate(0, y0 + 0.334, 0); add(weldGeos([ring, E]), iron, pivot); }
  { const rod = new THREE.CylinderGeometry(0.006, 0.007, 0.27, 8); rod.translate(0.012, y0 + 0.14, 0); const ball = new THREE.LatheGeometry([[0, -0.062], [0.012, -0.06], [0.013, -0.05], [0.026, -0.042], [0.0345, -0.028], [0.036, -0.012], [0.03, 0.004], [0.018, 0.016], [0.0085, 0.03], [0, 0.032]].map(p => new THREE.Vector2(p[0], p[1])), 18); ball.translate(0.012, y0 + 0.002, 0); add(weldGeos([rod, ball]), clap, pivot); }
  // a big glint that moves over the brass every couple of seconds (the same star the sword uses), and small twinkles round its lip and shoulder
  const star = starTex(), spr = (c, o) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ fog: false, map: star, color: c, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 }));
    s.visible = false; s.renderOrder = 5; R.scene.add(s); return s; };
  BELL.glint = { s: spr(new THREE.Color(1.5, 1.35, 1.0)), t: 1, ox: 0, oy: 0 };
  BELL.twinkles = Array.from({ length: 3 }, () => ({ s: spr(new THREE.Color(1.4, 1.25, 0.9)), t: 1, wait: Math.random(), x: 0, y: 0, life: 0.4 }));
}
// bell bronze: rubbed bright where hands and weather keep it so, brown in its beads and corners (05c wornMetal), and a band of light that
// slides down it every couple of seconds, so it catches the eye from anywhere in the street
function bellBrass() {
  BELL.shine = { t: { value: 0 } };
  return wornMetal("bell", { s: 6, side: THREE.DoubleSide, key: "gulchBell", hook: sh => { sh.uniforms.bellT = BELL.shine.t;
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform float bellT;")
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        { float ph = fract(bellT / 2.2) * 1.6 - 0.25, y = (-0.01 - vGnP.y) / 0.36 + vGnP.x * 0.4; // (0 at the crown, 1 at the lip, tilted)
          float band = smoothstep(0.09, 0.0, abs(y - ph)) * step(ph, 1.15), nv = abs(dot(normalize(vNormal), normalize(vViewPosition)));
          totalEmissiveRadiance += vec3(1.0, 0.7, 0.34) * (band * 0.55 * (0.4 + 0.6 * nv) + 0.018); }`); } });
}
function bellCentre(out = BELL.at) { return BELL.pivot.localToWorld(out.set(0, -BELL.L - 0.02, 0)); }
// a shot at it: the distance along the ray to the bell, or -1
function bellRay(ro, rd) {
  if (!BELL.pivot) return -1; const c = bellCentre(_s3), ox = ro.x - c.x, oy = ro.y - c.y, oz = ro.z - c.z, b = ox * rd.x + oy * rd.y + oz * rd.z, cc = ox * ox + oy * oy + oz * oz - BELL.r * BELL.r, h = b * b - cc;
  if (h < 0) return -1; const t = -b - Math.sqrt(h); return t > 0 ? t : -1;
}
// hit: it rings and swings, a spark flies off the brass, and the round is marked. In the cleared street, that starts the getaway now
function bellShot(at, rd) {
  const side = rd.x >= 0 ? 1 : -1; BELL.angV += side * BELL_CFG.swingKick; BELL.lastDir = 0; BELL.strikes = 0;
  Sound.bell(bellCentre(), 1); crowsStartle(bellCentre(), 20, 1.2); muzzleFlash(at, 0.14); puff(at, 6, 0.4, 0.04, 0.6, 0.5, 0xf0d9a0);
  if (!BELL.unlocked) { Sound.preloadClips(CHASE_CLIPS); Sound.warmGallop(); } BELL.unlocked = true;
  if (SIEGE.phase === "cleared" && !BELL.pending) { BELL.pending = true; setTimeout(() => { if (SIEGE.on && SIEGE.phase === "cleared") clearedToGetaway(); else BELL.pending = false; }, 900); }
}
function updateBell(rdt, dt) {
  if (!BELL.pivot) return; const B = BELL, C = BELL_CFG, g0 = 9.81 / (B.L + 0.12);
  // a damped pendulum stirred by the wind; each time it reaches the end of a swing big enough, the clapper strikes again (fainter each time)
  const wind = C.wind * Math.sin(T * 0.7) * (WIND.gust || 0.5);
  B.angV += (-g0 * Math.sin(B.ang) - C.damp * B.angV + wind) * dt; B.ang += B.angV * dt; B.pivot.rotation.z = B.ang;
  const dir = Math.sign(B.angV); if (B.lastDir && dir && dir !== B.lastDir && Math.abs(B.ang) > C.ringAgain && B.strikes < 6) { B.strikes++; Sound.bell(bellCentre(), Math.min(0.75, Math.abs(B.ang) * 1.6) / (1 + B.strikes * 0.4)); }
  if (dir) B.lastDir = dir;
  // the glint: brief, now and then, somewhere on the bell's face
  const G = B.glint; B.gT -= rdt; if (B.gT <= 0) { B.gT = rnd(C.glintEvery[0], C.glintEvery[1]); G.t = 0; G.ox = rnd(-0.12, 0.12); G.oy = rnd(-0.12, 0.05); G.s.visible = true; }
  if (G.t < 1) { G.t = Math.min(1, G.t + rdt / 0.8); const k = Math.sin(G.t * Math.PI); G.s.material.opacity = k; G.s.scale.setScalar(0.16 + 0.36 * k); G.s.material.rotation = G.t * 1.5;
    G.s.position.copy(B.pivot.localToWorld(_s1.set(G.ox, -B.L - 0.07 + G.oy, 0.2))); if (G.t >= 1) G.s.visible = false; }
  if (B.shine) B.shine.t.value += rdt;
  for (const p of B.twinkles || []) { // (small sparkles popping on the lip and shoulder now and then)
    if (p.t < 1) { p.t = Math.min(1, p.t + rdt / p.life); const k = Math.sin(p.t * Math.PI); p.s.material.opacity = k * 0.9; p.s.scale.setScalar(0.04 + 0.12 * k); p.s.material.rotation += rdt * 2.5;
      p.s.position.copy(B.pivot.localToWorld(_s1.set(p.x, p.y, 0.19))); if (p.t >= 1) { p.s.visible = false; p.wait = rnd(0.25, 1.1); } }
    else if ((p.wait -= rdt) <= 0) { const lip = Math.random() < 0.6; p.t = 0; p.life = rnd(0.25, 0.5); p.x = rnd(-0.17, 0.17) * (lip ? 1 : 0.55); p.y = -B.L - 0.07 + (lip ? rnd(-0.06, -0.02) : rnd(0.12, 0.24)); p.s.visible = true; } }
}
// a new shootout: the bell's mark is cleared (and any getaway it had queued)
function bellReset() { BELL.unlocked = false; BELL.pending = false; }

// ---- the cleared street: every gunman down and the bell not rung. You keep the gun and the street; a banner says you survived, and
// Done takes you to the usual sign ----
function enterCleared() {
  const S = SIEGE; S.phase = "cleared"; $("siegeTip").hidden = true; $("doomMsg").hidden = true; $("hitMsg").hidden = true;
  const n = S.enemies.length, N = NUM_WORDS[n] || String(n), m = $("clearMsg");
  $("clearLine").textContent = `${S.shots <= n ? `${N} shots, ${N.toLowerCase()} down` : `${N} down in ${S.shots} shots`} · Streak: ${STATE.streak} · Best: ${STATE.best}`;
  m.hidden = false; m.classList.remove("show"); void m.offsetWidth; m.classList.add("show");
  setTimeout(() => { if (S.on && S.phase === "cleared") { manCough("cough0", 0.7); if (!S.hostE) say(null, SIEGE_LINES.win); } }, 1200);
}
async function finishCleared() { // Done: the old ending, the camera on the cut rope and the sign
  const S = SIEGE; if (S.phase !== "cleared") return; S.phase = "won"; $("clearMsg").hidden = true; showSiegeUI("end"); $("xhair").hidden = true; S.holding = S.keyAim = false;
  const sim = GAL.rope.sim, k = Math.max(0, sim.cut), end = V3(sim.x[k * 3], sim.x[k * 3 + 1], sim.x[k * 3 + 2]), look = GAL.anchor.clone().lerp(end, 0.65);
  camTo(upEye(V3()), look, 50, 1.8); await wait(1.9); if (!S.on || S.phase !== "won") return; showSiegeSign(true);
}
function clearedToGetaway() { const S = SIEGE; if (S.phase !== "cleared") return; $("clearMsg").hidden = true; S.holding = S.keyAim = false; startGetaway(); }
