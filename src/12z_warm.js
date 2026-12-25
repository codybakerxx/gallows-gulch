// ---------- WARM-UP (v59): everything the game will show is drawn once behind the loading screen ----------
// The first time a graphics chip meets a new thing it has to be told how to draw it, and be handed its shape and its pictures. In the middle of a
// shootout that's a stutter. So before the menu opens the whole game is drawn once with nothing left out: the gunmen in full, every weapon as it's
// held, the getaway, the gunsmith's range
const WARM = { keep: null };
function warmDraw(roots) { // one picture with all of it in, wherever it is and whether it's showing or not
  const hid = [], cull = []; for (const r of roots) r.traverse(o => { if (o.isLight) return; if (!o.visible) { let lit = false; o.traverse(q => { if (q.isLight) lit = true; }); if (!lit) { hid.push(o); o.visible = true; } } if (o.frustumCulled) { cull.push(o); o.frustumCulled = false; } });
  LEAN.all = true; for (const t of LEAN.tiny) { t.off = false; t.o.layers.mask = t.mask; }
  try { renderFrame(T); } catch (e) { console.warn("warm-up", e); } LEAN.all = false; for (const o of hid) o.visible = false; for (const o of cull) o.frustumCulled = true;
}
// the plainer shapes that stand in for things further off (04e): handed to the graphics chip now, not as you come up to them
async function warmShapes() {
  const seen = new Set(); for (const m of LEAN.lods) { seen.add(m.lod.full); for (const s of m.lod.steps) seen.add(s.geo); } for (const E of LEAN_OF.values()) for (const s of E) seen.add(s.geo); WARM.shapes = seen.size;
  const mat = new THREE.MeshBasicMaterial(), sc = new THREE.Scene(), rt = new THREE.WebGLRenderTarget(4, 4), L = [...seen], r = R.renderer, was = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false;
  for (let i = 0; i < L.length; i += 250) { sc.clear(); for (const g of L.slice(i, i + 250)) { const m = new THREE.Mesh(g, mat); m.frustumCulled = false; sc.add(m); } r.setRenderTarget(rt); r.render(sc, R.camera); r.setRenderTarget(null); await nextFrame(); }
  r.shadowMap.autoUpdate = was; mat.dispose(); rt.dispose();
}
async function warmUp() {
  const S = SIEGE, folk = [...LIFE.crowd.slice(0, 6), EXEC, ...S.roofActors], vm = S.vm.gun, kids = vm.children.slice();
  for (const id of ARMS_LIST) { if (!ARMS.models[id]) ARMS.models[id] = armsBuild(id); if (!ARMS.models[id].parent) vm.add(ARMS.models[id]); }
  // (a puff of dust and one of grit are made as they're wanted and thrown away after: one of each is kept back, out of sight, or the chip forgets how between them)
  if (!WARM.keep) { const n = LIFE.puffs.length; puff(V3(0, -40, 0), 1, 0.1, 0.3); puff(V3(0, -40, 0), 1, 0.1, 0.05); WARM.keep = LIFE.puffs.splice(n).map(p => p.pts); for (const p of WARM.keep) p.visible = false; }
  siegePrecompile(true); ashPrecompile(true); meatPrecompile(true); for (const a of folk) setDetail(a.ch, true);
  warmDraw([R.scene]); await nextFrame(); await warmShapes();
  for (const a of folk) setDetail(a.ch, false); meatPrecompile(false); ashPrecompile(false); siegePrecompile(false); for (const c of vm.children.slice()) if (!kids.includes(c)) vm.remove(c);
  FAR.dirty = true;
}
// what came in late (a slow connection): drawn once while the menu's up
async function warmLate(roots) { for (const r of roots) { await nextFrame(); const up = []; for (let p = r.parent; p; p = p.parent) if (!p.visible) { up.push(p); p.visible = true; } warmDraw([r]); for (const p of up) p.visible = false; } }
