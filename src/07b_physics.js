// ---------- PHYSICS: wind field, XPBD rope with a twine-tied slack coil, swinging trap leaves, lantern pendulums ----------
const WIND = { v: new THREE.Vector3(1.2, 0, 0.2), base: 1.3, gust: 0, t: Math.random() * 100 };
const WINDU = { time: { value: 0 }, gust: { value: 0 }, dir: { value: new THREE.Vector2(1, 0) } }; // shader uniforms for plants that sway
function updateWind(dt) {
  const t = (WIND.t += dt);
  // a steady breeze down the street with slow gusts and lulls
  const g = 0.55 + 0.3 * Math.sin(t * 0.19) + 0.22 * Math.sin(t * 0.47 + 1.3) + 0.12 * Math.sin(t * 1.31 + 0.4) + 0.06 * Math.sin(t * 2.9);
  WIND.gust = Math.max(0, g); WIND.v.set(WIND.base * (0.35 + 0.95 * WIND.gust), 0, 0.35 * Math.sin(t * 0.13) + 0.12 * Math.sin(t * 0.71));
  WINDU.time.value = t; WINDU.gust.value = WIND.gust; WINDU.dir.value.set(WIND.v.x, WIND.v.z).multiplyScalar(0.5);
}
// brush and grass bend with the breeze: tips move most, each plant on its own phase, gusts roll through
function swayMat(mat, amt) {
  mat.onBeforeCompile = sh => { sh.uniforms.wTime = WINDU.time; sh.uniforms.wGust = WINDU.gust; sh.uniforms.wDir = WINDU.dir;
    sh.vertexShader = "uniform float wTime, wGust; uniform vec2 wDir;\n" + sh.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
      { float hgt = position.y * position.y; vec2 ip = instanceMatrix[3].xz; float ph = dot(ip, vec2(0.37, 0.61)) - wTime * 1.3;
        vec3 wl = (vec4(wDir.x, 0.0, wDir.y, 0.0) * instanceMatrix).xyz; float sl = length(wl); wl = sl > 1e-4 ? wl / sl * length(wDir) : vec3(0.0);
        float sway = ${amt.toFixed(3)} * ((0.4 + wGust) * (0.6 + 0.4 * sin(ph * 0.7)) + 0.35 * sin(wTime * 4.7 + ph * 3.1) * wGust);
        transformed.xz += wl.xz * sway * hgt; transformed.y -= sway * sway * hgt * 0.15; }`);
  };
  mat.customProgramCacheKey = () => "gulchSway" + amt; return mat;
}
// ---- rope: a chain of particles (positions solved with substepped XPBD), tethered so a taut rope is straight, with gentle bending stiffness ----
// (v59: rope and cloth remember how fast they're going as a distance per step, so steps that change length from frame to frame fling them about:
// on a screen that couldn't hold an even rate the noose flew up over the beam. They now always move in steps of one length, as many as the time calls for)
function evenSteps(o, dt, h) { const t = (o.owed || 0) + dt, n = Math.max(0, Math.round(t / h)); o.owed = t - n * h; return n; }
const ROPE_H = 1 / 240, FLAG_H = 1 / 180;
class RopeSim {
  constructor(n, L, kgPerM, endKg) {
    this.n = n; this.L = L; this.rest = L / (n - 1); this.scale = 1;
    this.x = new Float32Array(n * 3); this.p = new Float32Array(n * 3); this.v = new Float32Array(n * 3); this.w = new Float32Array(n); this.we = new Float32Array(n);
    for (let i = 0; i < n; i++) this.w[i] = 1 / (kgPerM * this.rest); this.w[n - 1] = 1 / endKg;
    this.pins = []; this.spheres = []; this.boxes = []; this.floor = () => 0.02; this.top = Infinity; // (top: above this there's no floor to meet)
   
    this.drag = 0.9; this.bend = 0.06; this.iters = 10; this.cut = -1; // cut: the link between particles cut and cut+1 is severed
  }
  pin(i, pos, smooth = 0) { let p = this.pins.find(q => q.i === i);
    if (!p) { p = { i, at: new THREE.Vector3(this.x[i * 3], this.x[i * 3 + 1], this.x[i * 3 + 2]), prev: new THREE.Vector3(), tgt: new THREE.Vector3() }; this.pins.push(p); p.prev.copy(p.at); p.tgt.copy(pos); }
    p.tgt.copy(pos); p.smooth = smooth; return p; }
  free(i) { this.pins = this.pins.filter(q => q.i !== i); }
  pinned(i) { return this.pins.some(q => q.i === i); }
  P(i, out) { return out.set(this.x[i * 3], this.x[i * 3 + 1], this.x[i * 3 + 2]); }
  step(dt) {
    if (dt <= 0) return; const S = evenSteps(this, dt, ROPE_H);
    const pins = this.pins; for (let i = 0; i < pins.length; i++) { const p = pins[i]; p.prev.copy(p.at); if (p.smooth > 0) p.at.lerp(p.tgt, 1 - Math.exp(-dt / p.smooth)); else p.at.copy(p.tgt); }
    for (let s = 0; s < S; s++) this.substep(ROPE_H, (s + 1) / S);
  }
  substep(h, f) {
    const n = this.n, x = this.x, p = this.p, v = this.v, w = this.w, we = this.we, Wx = WIND.v.x, Wz = WIND.v.z, kd = 1 - Math.exp(-this.drag * h), pins = this.pins, np = pins.length, cut = this.cut, bend = this.bend, iters = this.iters;
    we.set(w); for (let i = 0; i < np; i++) we[pins[i].i] = 0;
    for (let i = 0; i < n; i++) { const k = i * 3; p[k] = x[k]; p[k + 1] = x[k + 1]; p[k + 2] = x[k + 2]; if (!we[i]) continue;
      const kk = i === n - 1 ? kd * 0.35 : kd; v[k + 1] -= 9.81 * h; v[k] += (Wx - v[k]) * kk; v[k + 1] *= 1 - kk * 0.5; v[k + 2] += (Wz - v[k + 2]) * kk;
      x[k] += v[k] * h; x[k + 1] += v[k + 1] * h; x[k + 2] += v[k + 2] * h; }
    for (let i = 0; i < np; i++) { const q = pins[i], k = q.i * 3; x[k] = lerp(q.prev.x, q.at.x, f); x[k + 1] = lerp(q.prev.y, q.at.y, f); x[k + 2] = lerp(q.prev.z, q.at.z, f); }
    const r = this.rest * this.scale;
    for (let it = 0; it < iters; it++) {
      // stretch (hard) — alternate sweep direction so neither end drags
      for (let jj = 0; jj < n - 1; jj++) { const j = it & 1 ? n - 2 - jj : jj, a = j * 3, b = a + 3, ws = we[j] + we[j + 1]; if (!ws || j === cut) continue;
        const dx = x[b] - x[a], dy = x[b + 1] - x[a + 1], dz = x[b + 2] - x[a + 2], L = hyp3(dx, dy, dz) || 1e-9, c = (L - r) / L / ws;
        x[a] += dx * c * we[j]; x[a + 1] += dy * c * we[j]; x[a + 2] += dz * c * we[j]; x[b] -= dx * c * we[j + 1]; x[b + 1] -= dy * c * we[j + 1]; x[b + 2] -= dz * c * we[j + 1]; }
      // bending: soft pull toward straight over each pair of segments
      if (bend > 0) for (let j = 0; j < n - 2; j++) { const a = j * 3, b = a + 6, ws = we[j] + we[j + 2]; if (!ws || j === cut || j + 1 === cut) continue;
        const dx = x[b] - x[a], dy = x[b + 1] - x[a + 1], dz = x[b + 2] - x[a + 2], L = hyp3(dx, dy, dz) || 1e-9; if (L >= 2 * r) continue; const c = (L - 2 * r) / L / ws * bend;
        x[a] += dx * c * we[j]; x[a + 1] += dy * c * we[j]; x[a + 2] += dz * c * we[j]; x[b] -= dx * c * we[j + 2]; x[b + 1] -= dy * c * we[j + 2]; x[b + 2] -= dz * c * we[j + 2]; }
      // tethers: nothing can be farther from a pinned point than the rope between them allows (keeps a taut rope dead straight)
      for (let m = 0; m < np; m++) { const qi = pins[m].i, a = qi * 3, qs = qi <= cut;
        for (let i = 0; i < n; i++) { if (!we[i] || (cut >= 0 && (i <= cut) !== qs)) continue; const b = i * 3, lim = Math.abs(i - qi) * r, dx = x[b] - x[a], dy = x[b + 1] - x[a + 1], dz = x[b + 2] - x[a + 2], l2 = dx * dx + dy * dy + dz * dz;
          if (l2 > lim * lim) { const L = Math.sqrt(l2), c = (L - lim) / L; x[b] -= dx * c; x[b + 1] -= dy * c; x[b + 2] -= dz * c; } } }
    }
    this.collide();
    for (let i = 0; i < n; i++) { const k = i * 3; v[k] = (x[k] - p[k]) / h; v[k + 1] = (x[k + 1] - p[k + 1]) / h; v[k + 2] = (x[k + 2] - p[k + 2]) / h; }
  }
  collide() {
    const n = this.n, x = this.x, we = this.we, R = 0.02, SP = this.spheres, BX = this.boxes, p = this.p;
    for (let i = 0; i < n; i++) { if (!we[i]) continue; const k = i * 3;
      for (let j = 0; j < SP.length; j++) { const s = SP[j]; if (s.skip && i >= n - s.skip) continue; const dx = x[k] - s.c.x, dy = x[k + 1] - s.c.y, dz = x[k + 2] - s.c.z, d2 = dx * dx + dy * dy + dz * dz, rr = s.r + R;
        if (d2 < rr * rr) { const d = Math.sqrt(d2) || 1e-6, c = (rr - d) / d; x[k] += dx * c; x[k + 1] += dy * c; x[k + 2] += dz * c; } }
      for (let q = 0; q < BX.length; q++) { const b = BX[q]; if (b.off) continue; const px = x[k], py = x[k + 1], pz = x[k + 2];
        if (px > b.min.x - R && px < b.max.x + R && py > b.min.y - R && py < b.max.y + R && pz > b.min.z - R && pz < b.max.z + R) {
          let m = 0, o = px - (b.min.x - R), e; if ((e = b.max.x + R - px) < o) { o = e; m = 1; } if ((e = py - (b.min.y - R)) < o) { o = e; m = 2; } if ((e = b.max.y + R - py) < o) { o = e; m = 3; } if ((e = pz - (b.min.z - R)) < o) { o = e; m = 4; } if (b.max.z + R - pz < o) m = 5;
          if (m === 0) x[k] = b.min.x - R; else if (m === 1) x[k] = b.max.x + R; else if (m === 2) x[k + 1] = b.min.y - R; else if (m === 3) x[k + 1] = b.max.y + R; else if (m === 4) x[k + 2] = b.min.z - R; else x[k + 2] = b.max.z + R;
          // contact friction
          x[k] = lerp(x[k], p[k], 0.3); x[k + 2] = lerp(x[k + 2], p[k + 2], 0.3); } }
      if (x[k + 1] > this.top) continue; const fy = this.floor(x[k], x[k + 2], p[k + 1] - R) + R; if (x[k + 1] < fy) { x[k + 1] = fy; x[k] = lerp(x[k], p[k], 0.5); x[k + 2] = lerp(x[k + 2], p[k + 2], 0.5); } }
  }
  save() { return { x: this.x.slice(), v: this.v.slice() }; }
  load(s) { this.x.set(s.x); this.v.fill(0); this.p.set(s.x); this.cut = -1; }
}
// ---- a tube mesh with a fixed vertex budget, re-skinned onto the particle chain each frame (Catmull-Rom smoothed, parallel-transport frames) ----
// three-strand rope: how far out its surface stands at u (0..1 round it) and which way that faces: [radius, normal out, normal round]
const ROPE_LAY = 0.115, _lobes = new Map();
function ropeLobe(u) { const key = Math.round(u * 720); let q = _lobes.get(key); if (q) return q; const f = v => { const a = (((v * 3) % 1 + 1) % 1 - 0.5) * TAU / 3, c = 0.43, d = 0.57; return c * Math.cos(a) + Math.sqrt(d * d - Math.pow(c * Math.sin(a), 2)); }, r = f(u), dr = (f(u + 0.004) - f(u - 0.004)) / (0.008 * TAU), l = hyp2(r, dr); q = [r, r / l, -dr / l]; _lobes.set(key, q); return q; }
class RopeTube {
  constructor(nPts, sub, radial, radius, mat) {
    this.np = nPts; this.sub = sub; this.m = (nPts - 1) * sub + 1; this.rad = radial; this.r = radius;
    const nv = this.m * (radial + 1), g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(nv * 3), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(nv * 3), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(nv * 2), 2).setUsage(THREE.DynamicDrawUsage));
    const idx = []; for (let i = 0; i < this.m - 1; i++) for (let j = 0; j < radial; j++) { const a = i * (radial + 1) + j, b = a + radial + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    g.setIndex(idx); this.geo = g; this.mesh = new THREE.Mesh(g, mat); this.mesh.userData.fluid = true; this.mesh.frustumCulled = false; this.mesh.castShadow = true; this.mesh.receiveShadow = true;
    this.pts = Array.from({ length: this.m }, () => new THREE.Vector3()); this.lobe = new Float32Array((radial + 1) * 3); for (let j = 0; j <= radial; j++) this.lobe.set(ropeLobe(j / radial), j * 3); this.last = new Float32Array(nPts * 3).fill(1e9);
  }
  update(src) { // src(i, out) gives control point i of nPts
    const m = this.m, n = this.np, S = this.sub, pts = this.pts, last = this.last, C = this.ctl || (this.ctl = new Float64Array(n * 3)), Q = this.path || (this.path = new Float64Array(m * 3));
    // (v59: a rope that has moved less than a fifth of a millimetre keeps the mesh it has; and it's worked out in plain arrays, which leave nothing behind to be cleared away)
    let moved = 0; for (let i = 0, k = 0; i < n; i++, k += 3) { src(i, _v1); const x = C[k] = _v1.x, y = C[k + 1] = _v1.y, z = C[k + 2] = _v1.z, d = Math.max(Math.abs(x - last[k]), Math.abs(y - last[k + 1]), Math.abs(z - last[k + 2])); if (d > moved) moved = d; }
    if (moved < 0.0002) return; last.set(C);
    for (let i = 0; i < n - 1; i++) { const k1 = i * 3, k2 = k1 + 3, k0 = k1 - 3, k3 = k2 + 3;
      for (let s = 0; s < S; s++) { const t = s / S, t2 = t * t, t3 = t2 * t, w0 = -0.5 * t3 + t2 - 0.5 * t, w1 = 1.5 * t3 - 2.5 * t2 + 1, w2 = -1.5 * t3 + 2 * t2 + 0.5 * t, w3 = 0.5 * t3 - 0.5 * t2, o = (i * S + s) * 3;
        for (let c = 0; c < 3; c++) { const p1 = C[k1 + c], p2 = C[k2 + c], p0 = i > 0 ? C[k0 + c] : 2 * p1 - p2, p3 = i + 2 < n ? C[k3 + c] : 2 * p2 - p1; Q[o + c] = p0 * w0 + p1 * w1 + p2 * w2 + p3 * w3; } } }
    { const o = (m - 1) * 3, k = (n - 1) * 3; Q[o] = C[k]; Q[o + 1] = C[k + 1]; Q[o + 2] = C[k + 2]; }
    const g = this.geo.attributes, pos = g.position.array, nor = g.normal.array, uv = g.uv.array, R = this.rad, lob = this.lobe, rad = this.r, da = TAU / R, cd = Math.cos(da), sd = Math.sin(da);
    let len = 0, Nx = 0, Ny = 0, Nz = 1;
    for (let i = 0; i < m; i++) { const q = i * 3, a = i > 0 ? q - 3 : q, b = i < m - 1 ? q + 3 : q, px = Q[q], py = Q[q + 1], pz = Q[q + 2]; pts[i].x = px; pts[i].y = py; pts[i].z = pz;
      let Tx = Q[b] - Q[a], Ty = Q[b + 1] - Q[a + 1], Tz = Q[b + 2] - Q[a + 2], l = Math.sqrt(Tx * Tx + Ty * Ty + Tz * Tz) || 1; Tx /= l; Ty /= l; Tz /= l; if (i > 0) { const x = px - Q[q - 3], y = py - Q[q - 2], z = pz - Q[q - 1]; len += Math.sqrt(x * x + y * y + z * z); }
      if (i === 0 && Math.abs(Tz) > 0.9) { Nx = 1; Nz = 0; }
      let d = Nx * Tx + Ny * Ty + Nz * Tz; Nx -= Tx * d; Ny -= Ty * d; Nz -= Tz * d; if (Nx * Nx + Ny * Ny + Nz * Nz < 1e-8) { Nx = Ty; Ny = -Tx; Nz = 0.3; d = Nx * Tx + Ny * Ty + Nz * Tz; Nx -= Tx * d; Ny -= Ty * d; Nz -= Tz * d; } l = Math.sqrt(Nx * Nx + Ny * Ny + Nz * Nz); Nx /= l; Ny /= l; Nz /= l;
      const Bx = Ty * Nz - Tz * Ny, By = Tz * Nx - Tx * Nz, Bz = Tx * Ny - Ty * Nx;
      // the rings turn with the lay of the rope, so its three strands run up the mesh and stand out from it
      const tw = -len / ROPE_LAY * TAU; let c = Math.cos(tw), s = Math.sin(tw), k = i * (R + 1) * 3, u = i * (R + 1) * 2;
      for (let j = 0; j <= R; j++, k += 3, u += 2) { const q0 = lob[j * 3], q1 = lob[j * 3 + 1], q2 = lob[j * 3 + 2], rr = rad * q0;
        const ox = Nx * c + Bx * s, oy = Ny * c + By * s, oz = Nz * c + Bz * s;
        nor[k] = ox * q1 + (Bx * c - Nx * s) * q2; nor[k + 1] = oy * q1 + (By * c - Ny * s) * q2; nor[k + 2] = oz * q1 + (Bz * c - Nz * s) * q2; pos[k] = px + ox * rr; pos[k + 1] = py + oy * rr; pos[k + 2] = pz + oz * rr;
        uv[u] = j / R; uv[u + 1] = len / ROPE_LAY; const c2 = c * cd - s * sd; s = s * cd + c * sd; c = c2; }
    }
    g.position.needsUpdate = g.normal.needsUpdate = g.uv.needsUpdate = true;
    this.geo.boundingSphere = null; this.length = len;
  }
}
// ---- trap leaves: uniform planks hinged on their outer edges; gravity swings them past vertical into the stops, then they settle like pendulums ----
function setTrapOpen(dt, target) {
  const w = LAY.trap.w / 2, G = 3 * 9.81 / (2 * w), STOP = Math.PI / 2 + 0.16;
  for (const d of GAL.doors) {
    if (!target) { d.ang = 0; d.vel = 0; d.slams = 0; d.pivot.rotation.z = 0; continue; }
    const sub = 8, h = dt / sub;
    for (let s = 0; s < sub; s++) {
      d.vel += (G * Math.cos(d.ang) - 0.55 * d.vel) * h; d.ang += d.vel * h;
      if (d.ang > STOP) { d.ang = STOP; const sp = d.vel; d.vel = -d.vel * 0.32;
        if (sp > 1.2) { const at = V3(LAY.trap.x + d.side * LAY.trap.w * 0.5, LAY.plat.h - w, LAY.trap.z);
          if (!d.slams) { if (d.side > 0) { Sound.bang(at); CAM.shake = Math.max(CAM.shake || 0, 0.7); kickLanterns(1); crowsStartle(at, 25, 1.2, 3.4); } } else if (sp > 2) Sound.knock(at, Math.min(1, sp / 6)); d.slams++; } }
      if (d.ang < 0) { d.ang = 0; d.vel = Math.abs(d.vel) * 0.2; }
    }
    d.pivot.rotation.z = d.side * d.ang;
  }
}
// ---- lanterns on the uprights swing on their hooks ----
function kickLanterns(k) { for (const L of GAL.swingers || []) { L.vx += (Math.random() - 0.5) * 0.9 * k; L.vz += (Math.random() - 0.5) * 1.4 * k; } }
function updateLanterns(dt) {
  const l = 0.24, g = 9.81 / l;
  for (const L of GAL.swingers || []) {
    const fx = WIND.v.x * Math.abs(WIND.v.x) * 0.9, fz = WIND.v.z * Math.abs(WIND.v.z) * 0.9; // drag pushes the lantern downwind
    L.vx += (-g * Math.sin(L.ax) - 0.7 * L.vx - fz * L.k) * dt; L.vz += (-g * Math.sin(L.az) - 0.7 * L.vz + fx * L.k) * dt; // +x wind tips the lantern toward +x
    L.ax += L.vx * dt; L.az += L.vz * dt; L.pv.rotation.set(L.ax, 0, L.az);
  }
}

// ---- a flag on a tall pole: a little cloth simulation (Verlet + distance constraints), pushed by the wind on each face ----
const FLAG = { on: false };
function flagTexture() { // the 38-star flag of the day, sun-faded
  const c = document.createElement("canvas"); c.width = 512; c.height = 320; const g = c.getContext("2d");
  for (let i = 0; i < 13; i++) { g.fillStyle = i % 2 ? "#e8e0cc" : "#9a2a24"; g.fillRect(0, i * 320 / 13, 512, 320 / 13 + 1); }
  g.fillStyle = "#24304e"; g.fillRect(0, 0, 220, 320 * 7 / 13);
  g.fillStyle = "#e8e0cc"; for (let r = 0; r < 6; r++) for (let k = 0; k < (r % 2 ? 6 : 7); k++) { const x = 16 + k * 31 + (r % 2 ? 15 : 0), y = 14 + r * 26; if (r * 7 + k > 37) continue; g.beginPath();
    for (let j = 0; j < 10; j++) { const a = -Math.PI / 2 + j * Math.PI / 5, rr = j % 2 ? 4 : 9; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.fill(); }
  g.globalCompositeOperation = "multiply"; const gr = g.createLinearGradient(0, 0, 512, 0); gr.addColorStop(0, "#fff"); gr.addColorStop(1, "#d8cfc0"); g.fillStyle = gr; g.fillRect(0, 0, 512, 320);
  return canvasTex(c);
}
function buildFlag(x, z) {
  const NX = 15, NY = 10, W = 1.9, H = 1.2, top = 9.2, y0 = groundHeight(x, z);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.07, top + 0.2, 10), MAT.woodDark); pole.position.set(x, y0 + (top + 0.2) / 2, z); pole.castShadow = true; R.scene.add(pole);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 8), MAT.brass); ball.position.set(x, y0 + top + 0.28, z); R.scene.add(ball);
  const geo = new THREE.PlaneGeometry(W, H, NX - 1, NY - 1), n = NX * NY;
  const P = new Float32Array(n * 3), Q = new Float32Array(n * 3), pin = new Uint8Array(n), C = [];
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const k = j * NX + i; P[k * 3] = x + i / (NX - 1) * W; P[k * 3 + 1] = y0 + top - j / (NY - 1) * H; P[k * 3 + 2] = z; if (i === 0) pin[k] = 1; }
  Q.set(P); const id = (i, j) => j * NX + i, add = (a, b) => C.push([a, b, hyp3(P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2])]);
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { if (i < NX - 1) add(id(i, j), id(i + 1, j)); if (j < NY - 1) add(id(i, j), id(i, j + 1)); if (i < NX - 1 && j < NY - 1) { add(id(i, j), id(i + 1, j + 1)); add(id(i + 1, j), id(i, j + 1)); }
    if (i < NX - 2) add(id(i, j), id(i + 2, j)); if (j < NY - 2) add(id(i, j), id(i, j + 2)); }
  const mat = new THREE.MeshStandardMaterial({ map: flagTexture(), side: THREE.DoubleSide, roughness: 0.85 });
  const mesh = new THREE.Mesh(geo, mat); mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false; R.scene.add(mesh);
  Object.assign(FLAG, { on: true, NX, NY, P, Q, pin, C, mesh, geo, n, t: Math.random() * 10, x, y0, z, top, W, H });
  for (let k = 0; k < 90; k++) updateFlag(1 / 60);
}
// (v59: the same cloth, worked in plain numbers: the old loop made and threw away about a megabyte a frame, and the pauses to clear it up were a stutter)
function updateFlag(dt) {
  const F = FLAG; if (!F.on || dt <= 0) return; F.t += dt;
  const h = FLAG_H, sub = evenSteps(F, Math.min(dt, 0.05), h); if (!sub) return;
  const P = F.P, Q = F.Q, NX = F.NX, NY = F.NY, n = F.n, pin = F.pin, C = F.C, nc = C.length;
  if (!F.ca) { F.ca = new Uint16Array(nc); F.cb = new Uint16Array(nc); F.cl = new Float32Array(nc); for (let i = 0; i < nc; i++) { F.ca[i] = C[i][0]; F.cb[i] = C[i][1]; F.cl[i] = C[i][2]; } F.acc = new Float32Array(n * 3); }
  const acc = F.acc, CA = F.ca, CB = F.cb, CL = F.cl, t = F.t, Wx = WIND.v.x, Wz = WIND.v.z, hh = h * h;
  for (let s = 0; s < sub; s++) {
    // wind pressure on each little quad, along its normal, from the air moving past (gusty, with eddies coming off the pole)
    acc.fill(0);
    for (let j = 0; j < NY - 1; j++) for (let i = 0; i < NX - 1; i++) {
      const a = (j * NX + i) * 3, b = a + 3, c = a + NX * 3, d = c + 3;
      const ax = P[d] - P[a], ay = P[d + 1] - P[a + 1], az = P[d + 2] - P[a + 2], bx = P[c] - P[b], by = P[c + 1] - P[b + 1], bz = P[c + 2] - P[b + 2];
      let x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx; const l = Math.sqrt(x * x + y * y + z * z), area = l * 0.5 || 1e-6; if (l > 0) { x /= l; y /= l; z /= l; }
      const turb = 0.6 + 0.5 * Math.sin(t * 3.1 + i * 0.7 + j * 0.3) + 0.3 * Math.sin(t * 7.3 - i * 1.3);
      const wx = Wx * 2.6 * turb, wz = Wz * 2.6 * turb + Math.sin(t * 1.7 + j) * 0.4;
      const vx = (P[a] - Q[a]) / h, vz = (P[a + 2] - Q[a + 2]) / h;
      const rel = x * (wx - vx) + z * (wz - vz), f = 1.1 * rel * Math.abs(rel) * area * 4, fx = x * f, fy = y * f, fz = z * f;
      acc[a] += fx; acc[a + 1] += fy; acc[a + 2] += fz; acc[b] += fx; acc[b + 1] += fy; acc[b + 2] += fz; acc[c] += fx; acc[c + 1] += fy; acc[c + 2] += fz; acc[d] += fx; acc[d + 1] += fy; acc[d + 2] += fz;
    }
    for (let k = 0; k < n; k++) { if (pin[k]) continue; const i = k * 3, x = P[i], y = P[i + 1], z = P[i + 2];
      const nx = x + (x - Q[i]) * 0.992 + acc[i] * hh, ny = y + (y - Q[i + 1]) * 0.992 + (acc[i + 1] - 9.81) * hh, nz = z + (z - Q[i + 2]) * 0.992 + acc[i + 2] * hh;
      Q[i] = x; Q[i + 1] = y; Q[i + 2] = z; P[i] = nx; P[i + 1] = ny; P[i + 2] = nz; }
    for (let it = 0; it < 6; it++) for (let c = 0; c < nc; c++) { const a = CA[c], b = CB[c], wa = pin[a] ? 0 : 1, wb = pin[b] ? 0 : 1, ws = wa + wb; if (!ws) continue;
      const i = a * 3, j = b * 3, dx = P[j] - P[i], dy = P[j + 1] - P[i + 1], dz = P[j + 2] - P[i + 2], D = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
      const k = (D - CL[c]) / D / ws, ka = k * wa, kb = k * wb; P[i] += dx * ka; P[i + 1] += dy * ka; P[i + 2] += dz * ka; P[j] -= dx * kb; P[j + 1] -= dy * kb; P[j + 2] -= dz * kb; }
  }
  // the cloth's own normals, off its grid
  const pos = F.geo.attributes.position, nor = F.geo.attributes.normal, N = nor.array; pos.array.set(P); pos.needsUpdate = true;
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const k = (j * NX + i) * 3, l = i ? k - 3 : k, r = i < NX - 1 ? k + 3 : k, u = j ? k - NX * 3 : k, d = j < NY - 1 ? k + NX * 3 : k;
    const ax = P[r] - P[l], ay = P[r + 1] - P[l + 1], az = P[r + 2] - P[l + 2], bx = P[u] - P[d], by = P[u + 1] - P[d + 1], bz = P[u + 2] - P[d + 2];
    const x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, q = Math.sqrt(x * x + y * y + z * z) || 1; N[k] = x / q; N[k + 1] = y / q; N[k + 2] = z / q; }
  nor.needsUpdate = true;
  // the geometry is in world space: keep the mesh transform identity
}
// ---- thin smoke from the stovepipes, carried off by the breeze ----
const SMOKE = { pts: null, list: [] };
function buildSmoke() {
  const srcs = WORLD.chimneys || []; if (!srcs.length) return;
  const per = 22, n = srcs.length * per, pos = new Float32Array(n * 3), alpha = new Float32Array(n), size = new Float32Array(n);
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("alpha", new THREE.BufferAttribute(alpha, 1)); g.setAttribute("size", new THREE.BufferAttribute(size, 1));
  const m = billowMat(0xa8a49c, { attr: true, near: 1.5, floor: -99 });
  SMOKE.pts = new THREE.Points(g, m); SMOKE.pts.frustumCulled = false; R.scene.add(SMOKE.pts);
  srcs.forEach((s, si) => { for (let k = 0; k < per; k++) SMOKE.list.push({ src: s, age: k / per * 7, life: 7, p: s.clone(), v: new THREE.Vector3(0, 0.6, 0) }); });
  for (let k = 0; k < 220; k++) updateSmoke(1 / 30); // already drifting when the curtain goes up
}
function updateSmoke(dt) {
  if (!SMOKE.pts) return; const g = SMOKE.pts.geometry, pos = g.attributes.position.array, al = g.attributes.alpha.array, sz = g.attributes.size.array;
  SMOKE.list.forEach((q, i) => {
    q.age += dt; if (q.age > q.life) { q.age = 0; q.p.copy(q.src); q.v.set((Math.random() - 0.5) * 0.1, 0.55 + Math.random() * 0.2, (Math.random() - 0.5) * 0.1); }
    q.v.x += (WIND.v.x * 0.8 - q.v.x) * dt * 0.6; q.v.z += (WIND.v.z * 0.8 - q.v.z) * dt * 0.6; q.v.y *= 1 - dt * 0.12;
    q.p.addScaledVector(q.v, dt); const u = q.age / q.life;
    pos[i * 3] = q.p.x; pos[i * 3 + 1] = q.p.y; pos[i * 3 + 2] = q.p.z; al[i] = 0.34 * Math.sin(Math.min(1, u * 6) * Math.PI / 2) * (1 - u); sz[i] = 0.3 + u * 2.4;
  });
  g.attributes.position.needsUpdate = true; g.attributes.alpha.needsUpdate = true; g.attributes.size.needsUpdate = true;
}
