// ---------- PACE (v59): the picture is made as rich as the device can draw sixty times a second, and no richer ----------
// On Auto graphics, the time one picture truly takes is measured behind the loading screen, by asking the graphics chip for a dot
// back and waiting until it's done. After that the frames are watched as you play. A frame that comes late isn't blamed on the picture
// until it's been measured again: a phone saving its battery holds every page to thirty a second, and drawing less wouldn't help it.
// What's given up goes in this order, least missed first. res: how much of the screen's own sharpness the scene is drawn at (the writing and
// the film grain stay sharp); fx: the share of the looks taken by the dust, the shade, the soft focus and the skin (0: none of them);
// cost: about what the picture then costs
const PACE_STEPS = [
  { res: 1, fx: 1, cost: 1 }, { res: 0.92, fx: 0.8, cost: 0.83 }, { res: 0.84, fx: 0.65, cost: 0.69 }, { res: 0.78, fx: 0.5, cost: 0.59 },
  { res: 0.72, fx: 0.5, msaa: 2, shadow: 0.5, cost: 0.49 }, { res: 0.72, fx: 0, msaa: 2, shadow: 0.5, cost: 0.4 }, { res: 0.62, fx: 0, msaa: 2, shadow: 0.5, cost: 0.31 }, { res: 0.52, fx: 0, msaa: 2, shadow: 0.5, cost: 0.23 }];
const PACE = { on: false, level: 0, top: PACE_STEPS.length - 1, budget: 13.5, win: new Float32Array(40), n: 0, t: 0, slow: 0, good: 0, last: 0, probe: 0, sum: 0, cpu: 0, hold: 0, screen: 16.7, undo: null, log: [],
  show: false, el: null, f: { n: 0, t: 0, worst: 0 } };
const _dot = new Uint8Array(4);
function paceSync() { const gl = R.renderer.getContext(); R.renderer.state.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, _dot); } // (comes back only when everything asked for has been drawn)
// every size, count and buffer the picture is made with, for a tier and a step of the list above
function paceApply(tier, level) {
  const T = TIERS[tier], S = PACE_STEPS[level], fx = S.fx; R.tier = tier; PACE.level = level; R.resScale = S.res; R.fx = fx; R.lite = fx === 0;
  if (R.bloom) R.bloom.enabled = T.bloom;
  if (R.post) { const U = R.post.uniforms, dof = tier === "ultra" ? 40 : tier === "high" ? 32 : 20; U.dofN.value = Math.min(R.maxDof, Math.max(14, Math.round(dof * (fx || 0.5)))); U.sssN.value = Math.min(R.maxSss, Math.max(6, Math.round((T.sss || 4) * (fx || 0.5)))); }
  const sh = SKY.sun.shadow, px = Math.max(1024, T.shadow * (S.shadow || 1)); if (sh.mapSize.x !== px) { sh.mapSize.set(px, px); if (sh.map) { sh.map.dispose(); sh.map = null; } }
  const rt = R.composer.renderTarget2, n = R.webgl2 ? Math.min(T.msaa, S.msaa || 4) : 0; if (rt.samples !== n) { rt.samples = n; rt.dispose(); }
  resizeRenderer(R.w, R.h);
}
function setQuality(tier, level = 0) { if (!TIERS[tier] || (tier === R.tier && level === PACE.level)) return; paceApply(tier, level); }
function paceAuto(on) { PACE.on = on; PACE.n = PACE.slow = PACE.good = PACE.probe = 0; PACE.undo = null; PACE.hold = 0; }
// the first step of the list that should bring a picture costing gpu ms down to the budget
function pacePick(gpu, most) { const c0 = PACE_STEPS[PACE.level].cost, top = Math.min(PACE.top, most); let l = PACE.level; while (l < top && gpu * PACE_STEPS[l].cost / c0 > PACE.budget) l++; return l; }
// behind the loading screen: draw the town as it'll be played, time it, and settle on a step. Pictures drawn back to back: the clock in some browsers only ticks in whole ms
function paceTune() {
  if (!PACE.on || window.GULCH_NOTUNE) return; const look = n => { let cpu = 0; const t0 = performance.now(); for (let i = 0; i < n; i++) { const a = performance.now(); renderFrame(T); cpu += performance.now() - a; paceSync(); } return { all: (performance.now() - t0) / n, cpu: cpu / n }; };
  look(2); for (let k = 0; k < 3; k++) { const m = look(4), gpu = m.all - m.cpu * 0.5, l = pacePick(gpu, PACE.top); PACE.log.push([PACE.level, +m.all.toFixed(1), +m.cpu.toFixed(1)]); if (l === PACE.level) break; setQuality(R.tier, l); look(1); }
}
// once a frame, when it's been drawn: t0, when its work began
function paceTick(now, t0) {
  const P = PACE, dt = now - P.last; P.last = now; if (P.show) paceShow(dt);
  if (P.probe) { const a = performance.now(); paceSync(); P.probe--; if (P.probe < 3) { P.sum += performance.now() - t0; P.cpu += a - t0; } if (!P.probe) paceJudge(P.sum / 3, P.cpu / 3); return; } // (the first only clears what was still waiting to be drawn)
  if (!P.on || dt > 250 || dt <= 0) { P.n = 0; return; } if (P.hold > 0) P.hold -= dt; // (a hitch that long is something being got ready, or the page put away)
  P.win[P.n++] = dt; P.t = P.n > 1 ? P.t + dt : dt; if (P.n < P.win.length && (P.t < 1000 || P.n < 8)) return; const W = P.win.subarray(0, P.n).sort(), n = W.length - (P.n > 20 ? 3 : 1); P.n = 0; let s = 0; for (let i = 0; i < n; i++) s += W[i]; const avg = s / n; if (W[n >> 1] < P.screen) P.screen = Math.max(4, W[n >> 1]);
  if (P.undo) { const u = P.undo; P.undo = null; if (avg > u.avg * 0.94 && avg > 17.6) { P.hold = 45000; setQuality(R.tier, u.level); return; } } // (it bought nothing: the wait is somewhere else, so the picture is given back)
  const fast = P.screen < 10.5, late = avg > 17.6 || (fast && P.level < 2 && avg > 11.6 && avg > P.screen * 1.3); P.avg = avg; // (a quick screen gets a little help toward ninety and more, but not at the cost of the look)
  if (!late) { P.slow = 0; P.good += avg * W.length; if (P.good > 20000 && P.level && P.hold <= 0 && (!$("menu").hidden || !$("sign").hidden)) { P.good = 0; P.probe = 4; P.sum = P.cpu = 0; P.up = true; } return; } // (long steady: at the next sign or menu, see if it can take more)
  P.good = 0; if (++P.slow >= (avg > 24 ? 1 : 2) && P.hold <= 0 && P.level < P.top) { P.slow = 0; P.probe = 4; P.sum = P.cpu = 0; P.up = false; }
}
function paceJudge(all, cpu) {
  const P = PACE, gpu = all - cpu * 0.5; P.log.push([P.level, +all.toFixed(1), +cpu.toFixed(1)]); if (P.log.length > 40) P.log.shift();
  if (P.up) { if (gpu * PACE_STEPS[P.level - 1].cost / PACE_STEPS[P.level].cost < P.budget * 0.85) setQuality(R.tier, P.level - 1); return; }
  const quick = P.avg <= 17.6, want = quick ? 9.5 : P.budget; if (gpu <= want || all - cpu < 2.5) { P.hold = 15000; return; } // (drawn in good time: held back by something else)
  const b = P.budget; P.budget = want; const l = Math.max(P.level + 1, pacePick(gpu, quick ? 2 : P.level + 3)); P.budget = b; P.undo = { level: P.level, avg: P.avg }; setQuality(R.tier, Math.min(l, P.top));
}
// "Show frame rate" in the menu: how many pictures a second, the slowest one of the last half second, and how sharp the scene is drawn
function paceShow(dt) {
  const F = PACE.f; F.n++; F.t += dt; if (dt > F.worst) F.worst = dt; if (F.t < 500) return; const el = PACE.el || (PACE.el = $("fps"));
  el.textContent = `${Math.round(F.n * 1000 / F.t)} fps · slowest ${Math.round(F.worst)} ms · ${R.tier} ${Math.round((R.resScale || 1) * 100)}%`; F.n = F.t = F.worst = 0;
}
function paceShowSet(on) { PACE.show = on; PACE.f.n = PACE.f.t = PACE.f.worst = 0; $("fps").hidden = !on; $("fps").textContent = on ? "…" : ""; }
