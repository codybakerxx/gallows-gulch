// ---------- WARM-UP (v59): everything the game will show is drawn once behind the loading screen ----------
// The first time a graphics chip meets a new thing it has to be told how to draw it, and be handed its shape and its pictures. In the middle of a
// shootout that's a stutter. So before the menu opens the whole game is drawn once with nothing left out: the gunmen in full, every weapon as it's
// held, the getaway, the gunsmith's range
const WARM = { keep: null };
async function warmDraw(roots, parts = 1, tell) { // all of it drawn, wherever it is and whether it's showing or not. In parts, so no one picture is more than a phone can take at once and the loading bar keeps moving
  const hid = [], cull = []; for (const r of roots) r.traverse(o => { if (o.isLight) return; if (!o.visible) { let lit = false; o.traverse(q => { if (q.isLight) lit = true; }); if (!lit) { hid.push(o); o.visible = true; } } if (o.frustumCulled) { cull.push(o); o.frustumCulled = false; } });
  LEAN.all = true; for (const t of LEAN.tiny) { t.off = false; t.o.layers.mask = t.mask; }
  if (parts > 1) { // (each part: what isn't in it is kept off every layer. The lights stay as they are, since how a thing's drawn depends on how many there are)
    const L = [], seen = new Set(); let all = 0; R.scene.traverse(o => { if (!o.isMesh && !o.isPoints && !o.isLine && !o.isSprite) return; const g = o.geometry, n = g ? (g.index ? g.index.count : g.attributes.position ? g.attributes.position.count : 0) * (o.isInstancedMesh ? o.count : 1) : 0, M = Array.isArray(o.material) ? o.material : [o.material]; let c = 1 + n / 60000; for (const m of M) if (m && !seen.has(m)) { seen.add(m); c += 4; } L.push([o, o.layers.mask, c]); o.layers.mask = 0; all += c; });
    let i = 0, sum = 0; for (let k = 1; k <= parts; k++) { const from = i; while (i < L.length && (k === parts || sum < all * k / parts)) { L[i][0].layers.mask = L[i][1]; sum += L[i++][2]; }
      FAR.dirty = true; try { renderFrame(T); } catch (e) { console.warn("warm-up", e); } for (let j = from; j < i; j++) L[j][0].layers.mask = 0; if (tell) tell(k / parts); await nextFrame(); }
    for (const [o, m] of L) o.layers.mask = m; FAR.dirty = true;
  } else try { renderFrame(T); } catch (e) { console.warn("warm-up", e); }
  LEAN.all = false; for (const o of hid) o.visible = false; for (const o of cull) o.frustumCulled = true;
}
// the plainer shapes that stand in for things further off (04e): handed to the graphics chip now, not as you come up to them
async function warmShapes() {
  const seen = new Set(); for (const m of LEAN.lods) { seen.add(m.lod.full); for (const s of m.lod.steps) seen.add(s.geo); } for (const E of LEAN_OF.values()) for (const s of E) seen.add(s.geo); WARM.shapes = seen.size;
  const mat = new THREE.MeshBasicMaterial(), sc = new THREE.Scene(), rt = new THREE.WebGLRenderTarget(4, 4), L = [...seen], r = R.renderer, was = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false;
  for (let i = 0; i < L.length; i += 250) { sc.clear(); for (const g of L.slice(i, i + 250)) { const m = new THREE.Mesh(g, mat); m.frustumCulled = false; sc.add(m); } r.setRenderTarget(rt); r.render(sc, R.camera); r.setRenderTarget(null); await nextFrame(); }
  r.shadowMap.autoUpdate = was; mat.dispose(); rt.dispose();
}
async function warmUp(tell) {
  const S = SIEGE, folk = [...LIFE.crowd.slice(0, 6), EXEC, ...S.roofActors], vm = S.vm.gun, kids = vm.children.slice();
  for (const id of ARMS_LIST) { if (!ARMS.models[id]) ARMS.models[id] = armsBuild(id); if (!ARMS.models[id].parent) vm.add(ARMS.models[id]); }
  // (a puff of dust and one of grit are made as they're wanted and thrown away after: one of each is kept back, out of sight, or the chip forgets how between them)
  if (!WARM.keep) { const n = LIFE.puffs.length; puff(V3(0, -40, 0), 1, 0.1, 0.3); puff(V3(0, -40, 0), 1, 0.1, 0.05); WARM.keep = LIFE.puffs.splice(n).map(p => p.pts); for (const p of WARM.keep) p.visible = false; }
  siegePrecompile(true); ashPrecompile(true); meatPrecompile(true); for (const a of folk) setDetail(a.ch, true);
  await warmDraw([R.scene], 12, tell); await warmShapes();
  for (const a of folk) setDetail(a.ch, false); meatPrecompile(false); ashPrecompile(false); siegePrecompile(false); for (const c of vm.children.slice()) if (!kids.includes(c)) vm.remove(c);
  FAR.dirty = true;
}
// what came in late (a slow connection): drawn once while the menu's up
async function warmLate(roots) { for (const r of roots) { await nextFrame(); const up = []; for (let p = r.parent; p; p = p.parent) if (!p.visible) { up.push(p); p.visible = true; } await warmDraw([r]); for (const p of up) p.visible = false; } }
