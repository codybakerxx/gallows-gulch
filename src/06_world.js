// ---------- WORLD: desert terrain, mesas, rocks, cacti, scrub, frontier town ----------
const WORLD = { ground: null, lit: [], windows: [], roofs: [], mesas: [], canyonU: { on: { value: 0 }, inv: { value: new THREE.Matrix4() } } };
// play-area layout (meters). Camera looks roughly toward -x/-z, sun sets behind the town.
const LAY = {
  plat: { x: -3.2, z: -5.5, w: 3.4, d: 3.0, h: 2.4 },
  trap: { x: -3.2, z: -5.5, w: 1.1, d: 1.0 },
  beamY: 5.35, postX: [-4.85, -1.55],
  stairs: { x: -2.15, zTop: -4.0, zBot: -0.35, w: 1.0, n: 13 },
  lever: { x: -4.3, z: -4.55 }, exec: { x: -4.3, z: -5.05 },
  board: { x: 1.7, y: 1.45, z: -0.6, w: 2.1, h: 1.15, yaw: 0.8 },
  manStart: { x: -2.15, z: 0.75 }
};
function boxUV(geo, w, h, d, s = 1) { // scale BoxGeometry UVs to meters
  const uv = geo.attributes.uv, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) { const k = f * 4 + i; uv.setXY(k, uv.getX(k) * dims[f][0] * s, uv.getY(k) * dims[f][1] * s); }
  uv.needsUpdate = true; return geo;
}
// a box with its edges eased, the way sawn timber's are: 24 corners for the faces and a narrow strip along each edge whose normals turn from one
// face to the next, so an edge catches the light instead of being a knife-cut line. UVs in metres
const CHAM = { on: true };
function chamBox(w, h, d, c) {
  const H = [w / 2, h / 2, d / 2], pos = [], nor = [], uv = [], idx = [];
  const F = [[0, 1, 2, 1, -1], [0, -1, 2, 1, 1], [1, 1, 0, 2, 1], [1, -1, 0, 2, 1], [2, 1, 0, 1, 1], [2, -1, 0, 1, -1]]; // axis, side, u axis, v axis, u direction: the same faces, in the same order, as BoxGeometry
  const put = (p, n, u, v) => { pos.push(p[0], p[1], p[2]); nor.push(n[0], n[1], n[2]); uv.push(u, v); return pos.length / 3 - 1; };
  const N = (a, s) => { const n = [0, 0, 0]; n[a] = s; return n; };
  const vsgn = f => f[0] === 1 ? -f[1] : 1; // (v runs up the sides, and away from you over the top)
  const at = (f, su, sv) => { const p = [0, 0, 0]; p[f[0]] = f[1] * H[f[0]]; p[f[2]] = su * f[4] * (H[f[2]] - c); p[f[3]] = sv * vsgn(f) * (H[f[3]] - c); return p; };
  const quad = (a, b, cc, dd) => { // wound to face outward
    const A = pos.slice(a * 3, a * 3 + 3), B = pos.slice(b * 3, b * 3 + 3), C = pos.slice(cc * 3, cc * 3 + 3), ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2];
    const o = (uy * vz - uz * vy) * (A[0] + C[0]) + (uz * vx - ux * vz) * (A[1] + C[1]) + (ux * vy - uy * vx) * (A[2] + C[2]); if (o >= 0) idx.push(a, b, cc, a, cc, dd); else idx.push(a, cc, b, a, dd, cc); };
  const uvOf = (f, p) => [H[f[2]] + f[4] * p[f[2]], H[f[3]] + vsgn(f) * p[f[3]]];
  for (const f of F) { const n = N(f[0], f[1]), k = [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([su, sv]) => { const p = at(f, su, sv), q = uvOf(f, p); return put(p, n, q[0], q[1]); }); quad(k[0], k[1], k[2], k[3]); }
  if (c > 0) {
    for (let a = 0; a < 3; a++) for (let b = a + 1; b < 3; b++) { const o = 3 - a - b; for (const sa of [-1, 1]) for (const sb of [-1, 1]) { // the twelve edges
      const fa = F.find(f => f[0] === a && f[1] === sa), k = [];
      for (const [onA, so] of [[1, -1], [1, 1], [0, 1], [0, -1]]) { const p = [0, 0, 0]; p[a] = sa * (H[a] - (onA ? 0 : c)); p[b] = sb * (H[b] - (onA ? c : 0)); p[o] = so * (H[o] - c); const q = uvOf(fa, p); k.push(put(p, onA ? N(a, sa) : N(b, sb), q[0], q[1])); }
      quad(k[0], k[1], k[2], k[3]); } }
    for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) { const S = [x, y, z], k = []; for (let a = 0; a < 3; a++) { const p = S.map((s, i) => s * (H[i] - (i === a ? 0 : c))); k.push(put(p, N(a, S[a]), p[0] + H[0], p[1] + H[1])); }
      if (x * y * z > 0) idx.push(k[0], k[1], k[2]); else idx.push(k[0], k[2], k[1]); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.userData.dims = [w, h, d]; return g;
}
// lay timber's grain along the longest way of each face, and put a face no wider than a board inside one board of the photograph (they are 25 cm
// wide), so a beam is one piece of wood with its own checks and knots; anything wider is boards side by side
function grainUV(g) {
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv, D = g.userData.dims, L = D[0] >= D[1] && D[0] >= D[2] ? 0 : D[1] >= D[2] ? 1 : 2, off = {};
  for (let i = 0; i < p.count; i++) { const q = [p.getX(i), p.getY(i), p.getZ(i)], m = [n.getX(i), n.getY(i), n.getZ(i)], a = Math.abs(m[0]) > 0.5 ? 0 : Math.abs(m[1]) > 0.5 ? 1 : 2, o = [0, 1, 2].filter(k => k !== a), al = o.includes(L) ? L : D[o[0]] > D[o[1]] ? o[0] : o[1], ac = o[0] === al ? o[1] : o[0], key = a + (m[a] > 0 ? "+" : "-");
    const ext = D[ac], F = off[key] || (off[key] = ext <= 0.27 ? { k: Math.min(1, 0.236 / ext), u: (Math.floor(Math.random() * 4) + 0.5) * 0.25 + (Math.random() - 0.5) * Math.max(0, 0.236 - ext), v: Math.random() * 7, s: Math.random() < 0.5 ? -1 : 1 } : { k: 1, u: Math.floor(Math.random() * 4) * 0.25 + ext / 2, v: Math.random() * 7, s: 1 });
    uv.setXY(i, F.u + q[ac] * F.k * F.s, F.v + q[al]); }
  uv.needsUpdate = true; return g;
}
const isTimber = m => m === MAT.wood || m === MAT.woodDark || m === MAT.woodRed || m === MAT.trim || m === MAT.trimDark || m === MAT.trimGreen;
function woodBox(w, h, d, mat, rotGrain) {
  if (mat === MAT.hay) return baleMesh(w, h, d);
  const lo = Math.min(w, h, d), hi = Math.max(w, h, d), c = CHAM.on && TIERS[R.tier].cham && lo > 0.028 && hi < 9 ? Math.min(0.009, lo * 0.11) : 0;
  const g = c ? chamBox(w, h, d, c) : boxUV(new THREE.BoxGeometry(w, h, d), w, h, d); g.userData.dims = [w, h, d];
  if (isTimber(mat || MAT.wood)) grainUV(g);
  else { const uv = g.attributes.uv, ou = Math.random() * 7, ov = mat && mat.userData.lap ? 0 : Math.random() * 7;
    for (let i = 0; i < uv.count; i++) { const a = uv.getX(i), b = uv.getY(i); if (rotGrain) uv.setXY(i, b + ou, a + ov); else uv.setXY(i, a + ou, b + ov); } }
  const m = new THREE.Mesh(g, mat || MAT.wood); m.castShadow = true; m.receiveShadow = true; return m;
}
// many pieces made one mesh, each keeping its own grain: crates, doors, sashes. parts: meshes; the material is the first one's
function joined(parts, mat) {
  const gs = parts.map(m => { m.updateMatrix(); const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(); g.applyMatrix4(m.matrix); for (const k of Object.keys(g.attributes)) if (!["position", "normal", "uv"].includes(k)) g.deleteAttribute(k); return { geo: g, mat: 0 }; });
  const g = mergeGeos(gs); g.clearGroups(); const m = new THREE.Mesh(g, mat || parts[0].material); m.castShadow = true; m.receiveShadow = true; return m;
}
const putAt = (m, x, y, z, rx = 0, ry = 0, rz = 0) => { m.position.set(x, y, z); m.rotation.set(rx, ry, rz); return m; };
// a packing crate: planks nailed to corner posts, battens round the top and bottom and a brace across two sides
function crateBox(w, h = w, d = w, mat = MAT.woodDark) {
  const P = [], t = 0.022, b = Math.min(0.075, w * 0.14), hw = w / 2, hh = h / 2, hd = d / 2, put = (bw, bh, bd, x, y, z, rx, ry, rz) => P.push(putAt(woodBox(bw, bh, bd, mat), x, y, z, rx, ry, rz));
  const rows = Math.max(3, Math.round(h / 0.15)), rh = h / rows, cols = Math.max(3, Math.round(d / 0.15)), rw = d / cols;
  for (let i = 0; i < rows; i++) { const y = -hh + rh * (i + 0.5), g = rh - 0.007; for (const e of [-1, 1]) { put(w - t * 2, g, t, 0, y, e * (hd - t * 1.5)); put(t, g, d - t * 4, e * (hw - t * 1.5), y, 0); } }
  for (let i = 0; i < cols; i++) for (const e of [-1, 1]) put(w - t * 2, t, rw - 0.007, 0, e * (hh - t * 1.1), -hd + rw * (i + 0.5));
  for (const e of [-1, 1]) for (const f of [-1, 1]) { put(b, h, t, e * (hw - b / 2), 0, f * (hd - t / 2)); put(t, h, b, e * (hw - t / 2), 0, f * (hd - b / 2 - t)); // the corners
    put(w - b * 2, b, t, 0, e * (hh - b / 2), f * (hd - t / 2)); put(t, b, d - b * 2 - t * 2, f * (hw - t / 2), e * (hh - b / 2), 0); }
  const L = Math.hypot(w - b * 2, h - b * 2), a = Math.atan2(h - b * 2, w - b * 2); for (const f of [-1, 1]) put(L - b * 0.6, b * 0.9, t, 0, 0, f * (hd - t / 2 - 0.002), 0, 0, a * f);
  const m = joined(P, mat); m.userData.crate = true; return m;
}
function groundHeight(x, z) {
  const r = Math.hypot(x + 2, z + 4);
  const far = smoothstep(45, 260, r);
  return far * (6 * tfbm(x * 0.004, z * 0.004, 4) + 9 * Math.max(0, tfbm(x * 0.0017 + 3, z * 0.0017, 3))) + 0.12 * tfbm(x * 0.12, z * 0.12, 2) * smoothstep(14, 30, r) * (1 - far);
}
// the ground as it is drawn: the height field sampled on the mesh's grid and cut into its triangles, so a horse out on the plain stands on what
// you see rather than on the smooth field the grid only approximates (the getaway, 12f)
const GROUND_GRID = { size: 1400, seg: 120, h: null };
function groundVis(x, z) {
  const G = GROUND_GRID, n = G.seg + 1, c = G.size / G.seg; if (!G.h) return groundHeight(x, z);
  const fx = clamp((x + G.size / 2) / c, 0, G.seg - 1e-4), fz = clamp((z + G.size / 2) / c, 0, G.seg - 1e-4), ix = fx | 0, iz = fz | 0, u = fx - ix, v = fz - iz;
  const ha = G.h[iz * n + ix], hb = G.h[(iz + 1) * n + ix], hc = G.h[(iz + 1) * n + ix + 1], hd = G.h[iz * n + ix + 1];
  return u + v <= 1 ? ha + (hd - ha) * u + (hb - ha) * v : hc + (hb - hc) * (1 - u) + (hd - hc) * (1 - v);
}
function buildGround() {
  const size = 1400, seg = 120, g = new THREE.PlaneGeometry(size, size, seg, seg); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position, uv = g.attributes.uv; GROUND_GRID.h = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, GROUND_GRID.h[i] = groundHeight(x, z)); uv.setXY(i, x, z); }
  g.computeVertexNormals();
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 });
  { // an apron under and beyond the plain, so out on the getaway trail (12g) the ground's far edge never shows sky below the horizon; the fog colours it
    const ap = new THREE.Mesh(new THREE.RingGeometry(560, 9000, 96, 1).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: new THREE.Color(0.3, 0.21, 0.13) })); ap.position.y = -10; ap.matrixAutoUpdate = false; ap.updateMatrix(); R.scene.add(ap); }
  m.onBeforeCompile = sh => {
    sh.uniforms.macroMap = { value: TEX.macro }; sh.uniforms.gritMap = { value: TEX.grit || TEX.white }; sh.uniforms.canyonOn = WORLD.canyonU.on; sh.uniforms.canyonInv = WORLD.canyonU.inv; sh.uniforms.canyonSize = WORLD.canyonU.size;
    sh.uniforms.dirtC = { value: PH.dirt.map }; sh.uniforms.dirtN = { value: PH.dirt.normalMap }; sh.uniforms.dirtO = { value: PH.dirt.orm }; sh.uniforms.scrubC = { value: PH.scrub.map };
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vGW;").replace("#include <project_vertex>", "#include <project_vertex>\nvGW = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>
      if (canyonOn > 0.5 && inCanyon(vGW, canyonInv, canyonSize)) discard; // (the canyon at the end of the getaway cuts through the plain: 12i)`)
      .replace("#include <common>", `#include <common>
      varying vec3 vGW; uniform sampler2D macroMap, gritMap, dirtC, dirtN, dirtO, scrubC; uniform float canyonOn; uniform mat4 canyonInv; uniform vec2 canyonSize; float groundH = 0.0, gRough = 1.0, gAO = 1.0; vec2 gLean = vec2(0.0);` + CANYON_GLSL + `
      vec2 gh2(vec2 p) { return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
      // prints: cells hold at most one oval dent, sized and turned per cell
      float prints(vec2 p, float cell, vec2 size, float keep) {
        vec2 c = floor(p / cell), best = vec2(9.0); float o = 0.0;
        for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = c + vec2(float(i), float(j)), h = gh2(g); if (h.x > keep) continue;
          vec2 q = p - (g + 0.1 + 0.8 * gh2(g + 41.7)) * cell; float a = h.y * 6.2832; q = mat2(cos(a), -sin(a), sin(a), cos(a)) * q;
          o = max(o, smoothstep(1.0, 0.55, length(q / size))); }
        return o; }`)
      .replace("#include <map_fragment>", `#include <map_fragment>
        vec2 gp = vGW.xz; float far = length(vViewPosition);
        vec4 mac = texture2D(macroMap, gp * 0.011), mac2 = texture2D(macroMap, gp * 0.0019 + 0.37), mac3 = texture2D(macroMap, gp * 0.047 + 0.6);
        // the same photograph of dirt laid twice, turned and at another size, one showing through the other in patches, so it never reads as tiles
        const mat2 G2 = mat2(0.8, 0.6, -0.6, 0.8); vec2 q1 = gp / 3.2, q2 = G2 * gp / 4.9 + 0.31; float pk = smoothstep(0.38, 0.62, mac3.r * 0.6 + mac.g * 0.4);
        vec3 gc = mix(texture2D(dirtC, q1).rgb, texture2D(dirtC, q2).rgb, pk); vec2 go = mix(texture2D(dirtO, q1).rg, texture2D(dirtO, q2).rg, pk);
        gLean = mix(texture2D(dirtN, q1).xy * 2.0 - 1.0, (texture2D(dirtN, q2).xy * 2.0 - 1.0) * G2, pk);
        gc = mix(gc, texture2D(dirtC, gp / 41.0).rgb * 1.02, smoothstep(14.0, 70.0, far) * 0.6); // (far off, a wider cut of it)
        gAO = go.r; gRough = go.g;
        vec2 sd = gp - vec2(-3.5, -6.0); float al = dot(sd, vec2(-0.55, -0.835)), sdx = dot(sd, vec2(0.835, -0.55));
        float trod = exp(-pow(length((gp - vec2(-1.0, -2.6)) * vec2(1.0, 0.8)) / 7.5, 2.0)), street = smoothstep(9.0, 4.0, abs(sdx)) * smoothstep(-2.0, 3.0, al) * smoothstep(80.0, 62.0, al);
        // where nobody walks: litter, dead grass and pebbles between the brush
        float wild = (1.0 - max(trod, street)) * smoothstep(0.42, 0.7, mac3.g * 0.55 + mac.r * 0.55); gc = mix(gc, texture2D(scrubC, gp / 2.4).rgb * vec3(0.92, 0.88, 0.8), wild * 0.72);
        // and out on the plain, beyond the plants that are really there, the dark dabs of brush running to the horizon
        { float fd = smoothstep(70.0, 120.0, length(gp)); if (fd > 0.0) { vec2 c = floor(gp / 3.6); float o = 0.0; for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 k = c + vec2(float(i), float(j)), h = gh2(k); if (h.x > 0.62) continue; vec2 d = gp - (k + h.yx) * 3.6; o = max(o, smoothstep(1.0, 0.7, length(d) / (0.5 + h.y * 0.9))); }
          gc = mix(gc, vec3(0.105, 0.1, 0.055) * (0.8 + 0.5 * mac3.r), o * fd * (0.35 + 0.5 * mac.g) * smoothstep(900.0, 250.0, far)); } }
        float mm = mac.r * 0.7 + mac2.g * 0.7 - 0.7;
        gc *= 0.84 + 0.36 * mm; gc = mix(gc, gc * vec3(1.12, 0.94, 0.8), smoothstep(0.35, 0.8, mac2.r));
        gc *= 1.0 - 0.1 * trod; gc = mix(gc, dot(gc, vec3(0.3, 0.59, 0.11)) * vec3(1.25, 1.02, 0.78), 0.35 * max(trod, street)); // (trodden to fine pale dust)
        float rut = exp(-pow(abs(sdx - 0.6 + 0.25 * sin(al * 0.21)) - 0.75, 2.0) * 60.0) * smoothstep(4.0, 9.0, al) * smoothstep(78.0, 66.0, al), rut2 = exp(-pow(abs(sdx + 1.5 - 0.4 * sin(al * 0.13 + 1.0)) - 0.72, 2.0) * 70.0) * smoothstep(9.0, 16.0, al) * smoothstep(76.0, 60.0, al) * 0.7; rut = max(rut, rut2);
        gc *= 1.0 - 0.2 * rut; gc *= vec3(1.26, 1.36, 1.5); // (v58: dry desert soil gives back about a third of the light)
        // hooves along the street, boots around the gallows, ruts pressed in
        float near = 1.0 - smoothstep(18.0, 30.0, far), hoof = near > 0.0 ? prints(gp, 0.55, vec2(0.075, 0.06), 0.4) * street * near : 0.0, boot = near > 0.0 ? prints(gp + 7.3, 0.42, vec2(0.13, 0.05), 0.45) * trod * near : 0.0;
        gc *= 1.0 - 0.2 * hoof - 0.15 * boot; gLean *= 1.0 - 0.45 * max(rut, max(hoof, boot)) - 0.3 * max(trod, street);
        groundH = -0.03 * rut - 0.014 * hoof - 0.009 * boot; diffuseColor.rgb *= gc;` + (TEX.grit ? `
        { float dh = 0.0; ` + DETAIL_GLSL("gritMap", "vGW.xz * 2.0", 0.0035, 0.42, 5.0, 26.0) + ` groundH += dh; } // (close up: sand grains, grit, little stones)` : ""))
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = clamp(gRough * 1.05, 0.55, 1.0);")
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        normal = normalize(normal + (viewMatrix * vec4(gLean.x, 0.0, gLean.y, 0.0)).xyz * 0.95);
        { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx);
          float fd = dot(sx, r1) * faceDirection; vec3 gr = sign(fd) * (dFdx(groundH) * r1 + dFdy(groundH) * r2); normal = normalize(abs(fd) * normal - gr); }`)
      .replace("#include <aomap_fragment>", "#include <aomap_fragment>\n reflectedLight.indirectDiffuse *= gAO; reflectedLight.indirectSpecular *= gAO * gAO * 0.6;");
  };
  m.customProgramCacheKey = () => "gulchGround" + (TEX.grit ? "g" : "");
  const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true; R.scene.add(mesh); WORLD.ground = mesh;
}
// mesas and buttes: a concave talus apron, a shale bench, sheer sandstone cliffs in two bands with a ledge between, a hard caprock
// rim; the outline is lobed, with buttresses and alcoves where blocks have fallen away, and split top to bottom into columns
function mesaGeo(r, R0, Hh, butte) {
  const nu = TIERS[R.tier].detail > 1 ? 200 : RICH() ? 144 : 96, seed = r() * 50, pos = [], col = [], idx = [];
  const prof = [];
  for (let k = 0; k <= 6; k++) { const t = k / 6 * 0.3; prof.push([t, 1.0 + 0.62 * Math.pow(1 - t / 0.3, 1.7), 0]); }         // talus apron
  for (const [t, m] of [[0.35, 0.978], [0.43, 0.966]]) prof.push([t, m, 0.3]);                                                  // shale bench
  for (let k = 0; k <= 3; k++) { const t = 0.45 + k / 3 * 0.17; prof.push([t, 0.955 - 0.012 * k / 3, 1]); }                   // lower cliff
  prof.push([0.625, 0.925, 0.5], [0.64, 0.905, 0.3]);                                                                          // ledge
  for (let k = 0; k <= 5; k++) { const t = 0.65 + k / 5 * 0.28; prof.push([t, 0.9 - 0.008 * k / 5, 1]); }                     // upper cliff
  prof.push([0.96, 0.905, 1], [0.975, 0.89, 0.6], [0.99, 0.85, 0.2], [1.0, 0.82, 0]);                                          // caprock rim
  const lobe = th => 1 + 0.3 * tfbm(Math.cos(th) * 1.4 + seed, Math.sin(th) * 1.4, 3) * (butte ? 0.5 : 1);
  const fracture = (th, t) => { const c = Math.cos(th), s = Math.sin(th), n = tfbm(c * 7 + seed * 2, s * 7 + t * 2.2, 3), k = 1 - Math.abs(tnoise(c * 15 + seed, s * 15 + t * 0.9)) * 3.2, q = 1 - Math.abs(tnoise(c * 34 + seed * 3, s * 34 + t * 1.6)) * 3; return 0.07 * Math.max(-0.4, Math.min(0.4, n * 2.2)) - 0.045 * Math.pow(Math.max(0, k), 2) - 0.018 * Math.pow(Math.max(0, q), 2); };
  const sand = [[0.74, 0.40, 0.24], [0.80, 0.47, 0.29], [0.70, 0.35, 0.21], [0.83, 0.55, 0.37], [0.76, 0.42, 0.25]];
  for (const [ty, m, cliff] of prof) {
    const y = ty * Hh * (1 + (ty > 0.9 ? 0.02 : 0) * 0);
    for (let i = 0; i <= nu; i++) {
      const th = (i % nu) / nu * TAU, L = lobe(th);
      const fr = ty > 0.3 ? fracture(th, ty) : fracture(th, 0.3) * (ty / 0.3) + 0.05 * (1 - ty / 0.3) * Math.abs(tfbm(Math.cos(th) * 9 + seed, Math.sin(th) * 9, 2)) * 3;
      const rr = R0 * L * (m + fr + (ty < 0.3 ? 0.07 * tfbm(th * 6, seed + ty * 3, 2) : 0));
      pos.push(Math.cos(th) * rr, y + (ty > 0.93 ? Hh * 0.035 * tfbm(Math.cos(th) * 8 + seed, Math.sin(th) * 8, 2) : 0), Math.sin(th) * rr);
      const band = sand[Math.floor(ty * 14 + 0.6 * tfbm(th * 2, ty * 5, 2) + 14) % sand.length], sh = 0.86 + 0.14 * tfbm(th * 13 + seed, ty * 40, 2);
      let c = band;
      if (ty < 0.3) { const k = ty / 0.3; c = [lerp(0.62, band[0], k * 0.6), lerp(0.43, band[1], k * 0.6), lerp(0.31, band[2], k * 0.6)]; }   // talus: mixed debris
      else if (cliff < 0.4) c = [0.58, 0.42, 0.34];                                                                                 // shale: duller, purplish
      col.push(c[0] * sh, c[1] * sh, c[2] * sh);
    }
  }
  for (let k = 0; k < prof.length - 1; k++) for (let i = 0; i < nu; i++) { const a = k * (nu + 1) + i, b = a + 1, c = a + nu + 2, d = a + nu + 1; idx.push(a, d, b, b, d, c); }
  const top = pos.length / 3; pos.push(0, Hh * 1.0, 0); col.push(0.6, 0.38, 0.24);
  const last = (prof.length - 1) * (nu + 1); for (let i = 0; i < nu; i++) idx.push(last + i, last + i + 1, top);
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}
// rock faces at a distance: a photographed cliff over the bands, dark desert-varnish streaks down it, fine strata, sun-bleached tops, brush on the talus
function mesaMat() {
  return triMat(PH.cliff, 0xffffff, 26, { vertexColors: true }, { key: "mesa", bump: 1.25, pars: `
      float mh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float mn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mh(i), mh(i + vec2(1, 0)), f.x), mix(mh(i + vec2(0, 1)), mh(i + vec2(1, 1)), f.x), f.y); }`,
    color: `{ float cliff = smoothstep(0.62, 0.2, abs(tnn.y)), hc = abs(tnn.x) > abs(tnn.z) ? vTP.z : vTP.x, lum = dot(triA.rgb, vec3(0.3, 0.59, 0.11));
          diffuseColor.rgb = vec3(0.62) * mix(vec3(1.0), triA.rgb / max(lum, 0.02), 0.25) * clamp(lum / 0.27, 0.25, 1.9) * (0.8 + 0.4 * triB.r);
          float v = mn(vec2(hc * 0.22, vTP.y * 0.012)) * 0.65 + mn(vec2(hc * 0.9, vTP.y * 0.05)) * 0.35, varnish = smoothstep(0.5, 0.82, v) * cliff, strata = 0.5 + 0.5 * sin(vTP.y * 0.9 + mn(vec2(hc * 0.05, vTP.y * 0.1)) * 3.0);
          diffuseColor.rgb *= (1.0 - 0.5 * varnish) * (0.88 + 0.12 * strata) * mix(vec3(1.0), vec3(1.08, 1.04, 0.98), smoothstep(0.7, 0.95, tnn.y));
          float talus = smoothstep(0.35, 0.7, tnn.y) * smoothstep(0.5, 0.75, mn(vTP.xz * 0.16)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.16, 0.09), talus * 0.45); }` });
}
function buildMesas() {
  const r = rng(404), mat = mesaMat();
  const sunA = Math.atan2(STREET.a[1], STREET.a[0]), pl = [], geos = [];
  for (let i = 0; i < 18; i++) pl.push({ a: sunA + (i / 17 - 0.5) * 2.6 + (r() - 0.5) * 0.1, d: 520 + r() * 900, butte: r() < 0.3 });
  for (let i = 0; i < 6; i++) pl.push({ a: sunA + Math.PI * (0.55 + r() * 0.9), d: 700 + r() * 700, butte: r() < 0.4 });
  for (const P of pl) {
    if (Math.abs(((P.a - sunA + Math.PI) % TAU + TAU) % TAU - Math.PI) < 0.08) continue; // keep the setting sun clear
    const R0 = P.butte ? 30 + r() * 35 : 80 + r() * 160, Hh = P.butte ? 80 + r() * 90 : 40 + r() * 70;
    const m = new THREE.Mesh(mesaGeo(r, R0, Hh, P.butte), mat); m.position.set(Math.cos(P.a) * P.d - 2, -4, Math.sin(P.a) * P.d - 4); m.rotation.y = r() * TAU; geos.push(m);
    WORLD.mesas.push({ x: m.position.x, z: m.position.z, r: R0 * 1.7 }); // (its footprint, talus and all: the getaway's trail keeps clear of it)
  }
  for (const m of geos) { m.updateMatrixWorld(true); m.geometry.applyMatrix4(m.matrixWorld); }
  const merged = mergeGeos(geos.map(m => ({ geo: m.geometry }))); merged.clearGroups(); const mm = new THREE.Mesh(merged, mat); mm.receiveShadow = false; R.scene.add(mm);
}
function scatter(count, rMin, rMax, avoid, seed) {
  const r = rng(seed), out = [];
  let guard = 0;
  while (out.length < count && guard++ < count * 30) {
    const a = r() * TAU, d = rMin + Math.sqrt(r()) * (rMax - rMin), x = Math.cos(a) * d - 1, z = Math.sin(a) * d - 3;
    if (avoid(x, z)) continue; out.push({ x, z, r: r(), s: r() });
  }
  return out;
}
const inPlayArea = (x, z) => { if (x > -9 && x < 6.5 && z > -11 && z < 4.5) return true; if (z > 1 && Math.abs(x - 2) < 9) return true; if (nearTrail(x, z, 8)) return true;
  const dx = x - STREET.o[0], dz = z - STREET.o[1], al = dx * STREET.a[0] + dz * STREET.a[1], sd = dx * STREET.r[0] + dz * STREET.r[1];
  return al > 2 && al < 95 && Math.abs(sd) < 26; };
function buildRocks() {
  const geos = [rockGeo(1), rockGeo(7), rockGeo(13)], pts = scatter(70, 9, 140, inPlayArea, 77);
  geos.forEach((g, gi) => {
    const list = pts.filter((_, i) => i % 3 === gi), im = new THREE.InstancedMesh(g, MAT.rock, list.length), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3();
    list.forEach((p, i) => { const sc = 0.25 + Math.pow(p.s, 3) * 2.2; q.setFromEuler(new THREE.Euler(0, p.r * TAU, 0)); s.set(sc, sc, sc); m4.compose(V3(p.x, groundHeight(p.x, p.z) - sc * 0.15, p.z), q, s); im.setMatrixAt(i, m4); });
    im.castShadow = true; im.receiveShadow = true; R.scene.add(im);
  });
}
function buildCacti() {
  const mat = saguaroMat(), geos = [saguaroGeo(3), saguaroGeo(11), saguaroGeo(29)], pts = scatter(18, 14, 110, inPlayArea, 91);
  geos.forEach((g, gi) => { const list = pts.filter((_, i) => i % 3 === gi), im = new THREE.InstancedMesh(g, mat, list.length), m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
    list.forEach((p, i) => { const sc = 0.8 + p.s * 0.5; q.setFromEuler(new THREE.Euler(0, p.r * TAU, 0)); m4.compose(V3(p.x, groundHeight(p.x, p.z) - 0.1, p.z), q, V3(sc, sc, sc)); im.setMatrixAt(i, m4); });
    im.castShadow = true; im.receiveShadow = true; R.scene.add(im); });
}
// brush, creosote, bunchgrass, grass gone to seed and dead weeds, each a clump of cut stems (05b), growing the way they do: thick in places, bare in others
const PLANTS = { mat: null, soft: null, geo: {}, fields: [] };
function plantKit() {
  if (PLANTS.mat) return PLANTS; const k = RICH() ? 1 : 0.6, n = x => Math.max(3, Math.round(x * k)); PLANTS.mat = plantMat(0.3); PLANTS.soft = plantMat(0.75); PLANTS.soft.color.setRGB(0.74, 0.75, 0.98);
  Object.assign(PLANTS.geo, { sageA: plantGeo(1, [[0, n(10), 0.6, 0.62, 0.05, 1.2, 0.1], [1, n(6), 0.5, 0.5, 0.3, 1.35, 0.12]]), sageB: plantGeo(2, [[1, n(10), 0.62, 0.66, 0.05, 1.15, 0.1], [0, n(5), 0.5, 0.52, 0.4, 1.35, 0.12], [3, 2, 0.5, 0.6, 0.2, 0.7, 0.05]]), creosote: plantGeo(3, [[2, n(10), 0.85, 1.35, 0.05, 0.8, 0.14], [3, n(4), 0.7, 1.0, 0.1, 0.9, 0.06]]), brush: plantGeo(4, [[3, n(10), 0.62, 0.62, 0.1, 1.2, 0.08], [7, 2, 0.4, 0.5, 0, 0.6, 0.05]]),
    bunchA: plantGeo(5, [[4, n(11), 0.5, 0.6, 0, 0.6, 0.07]]), bunchB: plantGeo(6, [[5, n(10), 0.5, 0.42, 0, 0.62, 0.08]]), seed: plantGeo(7, [[6, n(5), 0.5, 0.78, 0, 0.32, 0.05], [5, n(4), 0.5, 0.3, 0.2, 0.7, 0.06]]), weed: plantGeo(8, [[7, n(6), 0.5, 0.58, 0, 0.7, 0.05]]) }); return PLANTS;
}
function buildScrub() {
  const T = TIERS[R.tier], K = plantKit(), avoid = (x, z) => (x > -5.6 && x < 3.2 && z > -7.2 && z < 2.6) || (Math.abs(x - LAY.board.x) < 2.5 && Math.abs(z - LAY.board.z) < 2.5);
  const inStreet = (x, z) => { const dx = x - STREET.o[0], dz = z - STREET.o[1], al = dx * STREET.a[0] + dz * STREET.a[1], sd = dx * STREET.r[0] + dz * STREET.r[1]; return al > 0 && al < 70 && Math.abs(sd) < 24; }, patchy = (x, z) => tfbm(x * 0.045 + 9, z * 0.045, 2) < -0.12;
  const bushes = [], grass = []; for (const p of scatter(Math.round(260 * T.grass), 3.5, 95, (x, z) => avoid(x, z) || inStreet(x, z) || nearTrail(x, z, 3) && Math.hypot(x, z) > 25, 5)) if (!(nearTrail(p.x, p.z, 5.4) && Math.hypot(p.x, p.z) > 12)) bushes.push(p); // (none on the trail the horses take)
  for (const p of scatter(Math.round(520 * T.grass), 3.5, 90, (x, z) => avoid(x, z) || inStreet(x, z) || patchy(x, z), 6)) grass.push(p);
  const pick = (L, a, b) => L.filter((p, i) => { const t = (i * 0.618034) % 1; return t >= a && t < b; }), big = p => Math.hypot(p.x + 2, p.z + 3) > 7; const B = bushes.filter(big), sh = RICH();
  plantField(K.geo.sageA, K.mat, pick(B, 0, 0.34), 1.05, sh); plantField(K.geo.sageB, K.mat, pick(B, 0.34, 0.62), 1.05, sh); plantField(K.geo.creosote, K.mat, pick(B, 0.62, 0.78), 1.1, sh); plantField(K.geo.brush, K.mat, pick(B, 0.78, 1), 0.9, sh);
  plantField(K.geo.bunchA, K.soft, pick(grass, 0, 0.36), 0.8); plantField(K.geo.bunchB, K.soft, pick(grass, 0.36, 0.7), 0.85); plantField(K.geo.seed, K.soft, pick(grass, 0.7, 0.88), 0.8); plantField(K.geo.weed, K.mat, pick(grass, 0.88, 1), 0.85);
}
// ---- frontier town ----
function bakeGroup(group, skip) {
  group.updateMatrixWorld(true);
  const meshes = []; group.traverse(o => { if (o.isMesh && !(skip && skip(o))) meshes.push(o); });
  const baked = bakeStatic(meshes); for (const m of meshes) m.parent.remove(m); for (const b of baked) R.scene.add(b); return baked;
}
// split shakes laid in courses on a slope `len` wide and `run` long: each course laps the one below it, each shake its own width, length and lift.
// It lies in the xz plane, eaves toward +z, and rises only as much as the shakes are thick
function shakeSlope(len, run, fine) {
  const ex = 0.19, n = Math.max(2, Math.round(run / ex)), dz = run / n, r = rng((len * 100 | 0) + (run * 37 | 0)), pos = [], nor = [], uv = [], t = 0.019, put = (x, y, z, nx, ny, nz, u, v) => { pos.push(x, y, z); nor.push(nx, ny, nz); uv.push(u, v); };
  for (let j = 0; j < n; j++) { const z1 = run / 2 - j * dz, z0 = z1 - dz, y1 = t, y0 = 0.004; let x = -len / 2 - (fine ? r() * 0.1 : 0);
    while (x < len / 2 - 1e-3) { const w = fine ? 0.09 + r() * 0.13 : len, a = Math.max(-len / 2, x) + (fine ? 0.002 : 0), b = Math.min(len / 2, x + w) - (fine ? 0.002 : 0); x += w; if (b - a < 0.01) continue; const o = fine ? (r() - 0.5) * 0.03 : 0, up = fine ? r() * 0.006 : 0, Z = z1 + o, U = fine ? r() * 0.4 : 0, V = -z1, sk = fine ? (r() - 0.5) * 0.01 : 0;
      put(a, y1 + up, Z, 0, 1, 0.1, a + U, V); put(b, y1 + up, Z + sk, 0, 1, 0.1, b + U, V); put(b, y0, z0 - 0.02, 0, 1, 0.1, b + U, V + dz); put(a, y1 + up, Z, 0, 1, 0.1, a + U, V); put(b, y0, z0 - 0.02, 0, 1, 0.1, b + U, V + dz); put(a, y0, z0 - 0.02, 0, 1, 0.1, a + U, V + dz);
      put(a, 0, Z, 0, 0, 1, a + U, V - 0.02); put(b, 0, Z + sk, 0, 0, 1, b + U, V - 0.02); put(b, y1 + up, Z + sk, 0, 0, 1, b + U, V); put(a, 0, Z, 0, 0, 1, a + U, V - 0.02); put(b, y1 + up, Z + sk, 0, 0, 1, b + U, V); put(a, y1 + up, Z, 0, 0, 1, a + U, V); } }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); return shadowed(new THREE.Mesh(g, MAT.shingle));
}
// a round pole with the bark off: tapered, a little crooked, checked along its length. Stands on y = 0
function poleMesh(r0, r1, h, mat = MAT.wood, seg = 10) {
  const rows = Math.max(2, Math.round(h / 0.9)), g = new THREE.CylinderGeometry(r1, r0, h, seg, rows), p = g.attributes.position, uv = g.attributes.uv, sd = Math.random() * 50, u0 = (Math.random() * 4 | 0) * 0.25 + 0.01, c = Math.min(0.23, TAU * r0); g.translate(0, h / 2, 0);
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + 0.04 * tfbm(Math.cos(a) + sd, Math.sin(a) + y * 0.6, 2), bx = 0.012 * h * 0.3 * Math.sin(y * 0.8 + sd) * smoothstep(0, h, y); p.setX(i, p.getX(i) * k + bx); p.setZ(i, p.getZ(i) * k); if (i < (rows + 1) * (seg + 1)) uv.setXY(i, u0 + Math.abs(uv.getX(i) * 2 - 1) * c, y + sd); else uv.setXY(i, u0 + 0.1 + p.getX(i), p.getZ(i)); }
  return shadowed(new THREE.Mesh(g, mat));
}
// a sheet of paper tacked at its corners: it bellies off the wall and its loose corners curl
function paperGeo(w, h, seed = 1) { const g = new THREE.PlaneGeometry(w, h, 6, 7), p = g.attributes.position, r = rng(seed * 131 + 7), c = [r(), r(), r(), r()]; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / w + 0.5, y = p.getY(i) / h + 0.5; let z = 0.004 + 0.006 * Math.sin(x * 5 + seed) * Math.sin(y * 4 + seed * 2) * h; [[0, 0], [1, 0], [0, 1], [1, 1]].forEach(([a, b], k) => { const d = Math.max(0, 0.34 - Math.hypot(x - a, y - b)); if (c[k] < 0.55) z += d * d * 0.55 * w * (b ? 0.5 : 1); }); p.setZ(i, Math.max(0.002, z)); } g.computeVertexNormals(); return g; }
// what each house is wearing: bare silvered boards, or what the sun has left of a coat of paint
const DRESS_OF = () => ({ SHERIFF: [MAT.siding, MAT.trimDark, MAT.trimDark, "panel"], SALOON: [MAT.sidingGreen, MAT.trim, MAT.trimDark, "bat"], HOTEL: [MAT.sidingRed, MAT.trim, MAT.trimGreen, "glass"], BARBER: [MAT.sidingWhite, MAT.trimGreen, MAT.trimGreen, "glass"], UNDERTAKER: [MAT.sidingDark, MAT.trimDark, MAT.trimDark, "panel"],
  "GENERAL STORE": [MAT.sidingOchre, MAT.trimDark, MAT.trimGreen, "glass"], BANK: [MAT.siding, MAT.trim, MAT.trimDark, "panel"], "ASSAY OFFICE": [MAT.sidingRed, MAT.trimDark, MAT.trimDark, "glass"], LIVERY: [MAT.sidingDark, MAT.trimDark, MAT.trimDark, "plank"] });
function building(x, z, ry, w, h, d, name, opt = {}) {
  const look = DRESS_OF()[name] || [opt.mat === MAT.woodRed ? MAT.sidingRed : MAT.siding, MAT.trimDark, MAT.trimDark, "panel"], grp = new THREE.Group(), mat = look[0], trim = look[1], rich = RICH(), ff = d / 2 + 0.18; // (ff: the face of the front wall)
  const add = m => { grp.add(m); return m; }, T = [], K = [], tb = (bw, bh, bd, px, py, pz, rx = 0, ry2 = 0, rz = 0) => T.push(putAt(woodBox(bw, bh, bd, trim), px, py, pz, rx, ry2, rz)), kb = (bw, bh, bd, px, py, pz, rx = 0, ry2 = 0, rz = 0) => K.push(putAt(woodBox(bw, bh, bd, MAT.woodDark), px, py, pz, rx, ry2, rz));
  const body = add(woodBox(w, h, d, mat)); body.position.y = h / 2;
  const front = add(woodBox(w, h + 1.6, 0.18, opt.brick ? MAT.brick : mat)); front.position.set(0, (h + 1.6) / 2, d / 2 + 0.09);
  // the back of the false front: studs and a brace, seen from the roofs
  for (const e of [-0.32, 0, 0.32]) kb(0.09, 1.45, 0.06, e * w, h + 0.8, d / 2 - 0.03);
  // cornice: the cap, a crown moulding stepping in beneath it, brackets, dentils between, a frieze
  tb(w + 0.3, 0.09, 0.4, 0, h + 1.715, d / 2 + 0.1); tb(w + 0.22, 0.07, 0.34, 0, h + 1.64, d / 2 + 0.1); tb(w + 0.14, 0.07, 0.28, 0, h + 1.575, d / 2 + 0.1);
  const nb = Math.max(3, Math.round(w / 1.3)); for (let i = 0; i <= nb; i++) { const bx = -w / 2 + 0.25 + i * (w - 0.5) / nb; tb(0.1, 0.12, 0.2, bx, h + 1.49, ff + 0.1); tb(0.085, 0.14, 0.13, bx, h + 1.37, ff + 0.065); tb(0.07, 0.1, 0.07, bx, h + 1.26, ff + 0.035);
    if (rich && i < nb) { const L = (w - 0.5) / nb, m = Math.round(L / 0.16); for (let k = 1; k < m; k++) tb(0.07, 0.07, 0.06, bx + L * k / m, h + 1.5, ff + 0.03); } }
  tb(w - 0.2, 0.14, 0.035, 0, h + 1.2, ff + 0.017); if (rich) tb(w - 0.2, 0.035, 0.06, 0, h + 1.115, ff + 0.03);
  for (const e of [-1, 1]) { tb(0.17, h + 1.52, 0.05, e * (w / 2 - 0.085), (h + 1.52) / 2, ff + 0.022); tb(0.05, h, 0.15, e * (w / 2 + 0.022), h / 2, d / 2 - 0.075 + 0.18); tb(0.05, h, 0.14, e * (w / 2 + 0.022), h / 2, -d / 2 + 0.07); tb(0.14, h, 0.05, e * (w / 2 - 0.07), h / 2, -d / 2 - 0.022); }
  if (!opt.brick) for (const e of [-1, 1]) tb(0.045, 0.2, d, e * (w / 2 + 0.02), 0.1, 0); // (skirt boards along the sides)
  // the porch: boards laid across joists, their ends over a rim board; rich tiers lay every board
  const pd = 2.4, pz = d / 2 + pd / 2 + 0.18, deckTop = 0.245;
  if (rich) { const n = Math.round(w / 0.152), bw = w / n, q = rng(name ? name.length * 7 + name.charCodeAt(0) : 3), D = []; for (let i = 0; i < n; i++) D.push(putAt(woodBox(bw - 0.006, 0.036, pd + 0.02 + q() * 0.03, MAT.wood), -w / 2 + bw * (i + 0.5), deckTop - 0.018 - q() * 0.004, pz + 0.01, 0, 0, (q() - 0.5) * 0.008)); add(joined(D, MAT.wood)); kb(w - 0.02, 0.2, pd - 0.03, 0, 0.1, pz); kb(w + 0.01, 0.17, 0.04, 0, 0.11, d / 2 + pd + 0.17); }
  else { const deck = add(woodBox(w, 0.25, pd, MAT.plank)); deck.position.set(0, 0.12, pz); }
  // its roof: rafters, a fascia, boards, shakes
  const tilt = opt.balcony ? 0 : 0.12, py = opt.balcony ? 3.24 : 3.15, rz0 = d / 2 + pd / 2 + 0.15, roof = new THREE.Group(); roof.position.set(0, py, rz0); roof.rotation.x = tilt; grp.add(roof);
  { const under = woodBox(w + 0.2, 0.045, pd + 0.2, MAT.plank, true); under.position.y = -0.0275; roof.add(under); const RB = []; const nr = Math.round(w / 0.8); for (let i = 0; i <= nr; i++) RB.push(putAt(woodBox(0.055, 0.11, pd + 0.1, MAT.woodDark), -w / 2 + 0.06 + i * (w - 0.12) / nr, -0.105, 0)); roof.add(joined(RB, MAT.woodDark));
    if (!opt.balcony) { const sk = shakeSlope(w + 0.22, pd + 0.24, rich); sk.position.set(0, 0.022, 0.02); roof.add(sk); } else { const top = woodBox(w + 0.2, 0.05, pd + 0.2, MAT.woodDark); top.position.y = 0.022; roof.add(top); }
    const fa = woodBox(w + 0.24, 0.15, 0.035, trim); fa.position.set(0, -0.06, pd / 2 + 0.115); roof.add(fa); for (const e of [-1, 1]) { const fs = woodBox(0.035, 0.15, pd + 0.24, trim); fs.position.set(e * (w / 2 + 0.115), -0.06, 0); roof.add(fs); } }
  const beamY = py - 0.16 - Math.tan(tilt) * (pd / 2 - 0.05) - 0.075; tb(w, 0.15, 0.12, 0, beamY, d / 2 + pd + 0.1); // the beam the posts carry
  for (let i = 0; i <= 3; i++) { const px = -w / 2 + 0.2 + i * (w - 0.4) / 3, zz = d / 2 + pd + 0.1, ph = beamY - 0.075 - deckTop; tb(0.13, ph, 0.13, px, deckTop + ph / 2, zz); tb(0.17, 0.24, 0.17, px, deckTop + 0.12, zz); tb(0.155, 0.03, 0.155, px, deckTop + 0.255, zz); tb(0.17, 0.035, 0.17, px, beamY - 0.1, zz); tb(0.15, 0.03, 0.15, px, beamY - 0.2, zz);
    for (const e of [-1, 1]) if (px * e < w / 2 - 0.3) { tb(0.05, 0.5, 0.07, px + e * 0.24, beamY - 0.26, zz, 0, 0, -e * 0.8); if (rich) tb(0.04, 0.16, 0.05, px + e * 0.12, beamY - 0.16, zz, 0, 0, e * 0.75); } }
  // windows and doors. The glass glows at dusk (WORLD.windows)
  const win = (ww, wh, px, py2, pz2 = ff, yaw = 0, t = trim, o) => { const u = windowUnit(ww, wh, t, o); u.position.set(px, py2, pz2); u.rotation.y = yaw; grp.add(u); return u; };
  { const dr = doorUnit(1.1, 2.2, look[3], look[2] === trim ? MAT.trimDark : look[2], trim); dr.position.set(0, deckTop + 0.005, ff); grp.add(dr); }
  for (const sx of [-1, 1]) { win(1.0, 1.3, sx * w * 0.3, 1.7); win(0.9, 1.0, sx * w * 0.25, h - 1.2); for (const zz of [-d * 0.22, d * 0.18]) win(0.8, 1.1, sx * (w / 2), 1.85, zz, sx * Math.PI / 2, trim); }
  if (name) { const sg = signBoard(name, w * 0.82, 0.86, opt.signBg || "#d9c8a4", opt.signFg || "#3a2214", trim === MAT.trim ? MAT.trimDark : trim); sg.position.set(0, h + 0.55, ff); grp.add(sg); }
  // the real roof behind the false front: a low gable of shakes, ridge running back from the street, rafter tails under the eaves
  const pitch = Math.min(0.42, Math.atan(1.3 / (w / 2))), rw = (w / 2 + 0.3) / Math.cos(pitch);
  for (const e of [-1, 1]) { const g2 = new THREE.Group(); g2.position.set(e * (w / 4 + 0.07), h + Math.tan(pitch) * w / 4 + 0.06, -0.1); g2.rotation.order = "YXZ"; g2.rotation.y = e * Math.PI / 2; g2.rotation.x = pitch; const bd = woodBox(d + 0.4, 0.05, rw, MAT.woodDark); bd.position.y = -0.015; g2.add(bd); const sk = shakeSlope(d + 0.42, rw + 0.03, false); sk.position.y = 0.012; g2.add(sk); grp.add(g2);
    if (rich) for (let i = 0, n = Math.round(d / 0.7); i <= n; i++) kb(0.34, 0.1, 0.055, e * (w / 2 + 0.13), h - 0.045, -d / 2 + 0.05 + i * (d - 0.1) / n, 0, 0, -e * pitch); }
  { const ry0 = h + Math.tan(pitch) * w / 2 + 0.115; for (const e of [-1, 1]) kb(0.17, 0.022, d + 0.42, e * 0.075, ry0 - 0.02, -0.1, 0, 0, -e * pitch); }
  { const gs = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, Math.tan(pitch) * w / 2)]), gg = new THREE.ExtrudeGeometry(gs, { depth: 0.08, bevelEnabled: false });
    const uv = gg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 1.0 + 3.3, uv.getY(i) * 1.0 + h % 1.1); const gm = new THREE.Mesh(gg, mat); gm.position.set(0, h, -d / 2 - 0.04); add(gm); }
  { // stove pipe: lengths of sheet iron slipped together, a flashing, a storm collar and a cap on three straps
    const px = w * 0.22, pz3 = -d * 0.25, y0 = h + Math.tan(pitch) * (w / 2 - px) + 0.1, P = [new THREE.LatheGeometry([[0.24, -0.02], [0.13, 0.07], [0.09, 0.16], [0.08, 0.17], [0.08, 0.6], [0.086, 0.6], [0.086, 0.63], [0.08, 0.64], [0.08, 1.12], [0.086, 1.12], [0.086, 1.15], [0.08, 1.16], [0.08, 1.3]].map(([a, b]) => new THREE.Vector2(a, b)), 14), new THREE.ConeGeometry(0.17, 0.11, 14)]; P[1].translate(0, 1.45, 0);
    for (let i = 0; i < 3; i++) { const s = new THREE.BoxGeometry(0.015, 0.16, 0.004); s.translate(0, 1.36, 0.082); s.rotateY(i * TAU / 3); P.push(s); } const pipe = shadowed(new THREE.Mesh(weldGeos(P), MAT.iron)); pipe.position.set(px, y0, pz3); add(pipe); if (opt.smoke) grp.userData.smokeAt = V3(px, y0 + 1.25, pz3); }
  // two-storey houses get a balcony over the porch: boards on the porch roof line, turned posts and rails, glazed doors onto it
  if (opt.balcony) { const by = 3.35, zf = d / 2 + pd - 0.05, n = Math.round((w - 0.3) / 0.15), bw = (w - 0.3) / n, B = []; if (rich) { for (let i = 0; i < n; i++) B.push(putAt(woodBox(bw - 0.006, 0.05, pd - 0.18, MAT.wood), -w / 2 + 0.15 + bw * (i + 0.5), by + 0.035, d / 2 + pd / 2 + 0.1)); add(joined(B, MAT.wood)); kb(w - 0.32, 0.08, pd - 0.22, 0, by - 0.03, d / 2 + pd / 2 + 0.1); } else { const bal = add(woodBox(w - 0.3, 0.12, pd - 0.2, MAT.plank)); bal.position.set(0, by, d / 2 + pd / 2 + 0.1); }
    const pr = [[0.024, 0], [0.024, 0.1], [0.016, 0.12], [0.026, 0.16], [0.03, 0.26], [0.02, 0.42], [0.015, 0.52], [0.024, 0.6], [0.018, 0.63], [0.024, 0.66], [0.024, 0.78]].map(([a, b]) => new THREE.Vector2(a, b)), turn = (px, pz4) => { const g3 = new THREE.LatheGeometry(pr, rich ? 8 : 5), u = g3.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 0.15 + 0.05, u.getY(i) * 0.8 + px); const m = shadowed(new THREE.Mesh(g3, trim)); m.position.set(px, by + 0.12, pz4); T.push(m); };
    const nb2 = Math.round((w - 0.6) / 0.17); for (let i = 0; i <= nb2; i++) turn(-w / 2 + 0.3 + i * (w - 0.6) / nb2, zf); for (const e of [-1, 1]) { const m = Math.round((pd - 0.4) / 0.17); for (let i = 1; i < m; i++) turn(e * (w / 2 - 0.2), zf - i * (pd - 0.3) / m); }
    tb(w - 0.4, 0.05, 0.08, 0, by + 0.93, zf); tb(w - 0.44, 0.04, 0.05, 0, by + 0.11, zf); for (const e of [-1, 1]) { tb(0.08, 0.05, pd - 0.3, e * (w / 2 - 0.2), by + 0.93, d / 2 + pd / 2 + 0.1); tb(0.05, 0.04, pd - 0.3, e * (w / 2 - 0.2), by + 0.11, d / 2 + pd / 2 + 0.1); for (const zz of [zf, d / 2 + 0.26]) { tb(0.1, 0.98, 0.1, e * (w / 2 - 0.2), by + 0.53, zz); tb(0.13, 0.03, 0.13, e * (w / 2 - 0.2), by + 1.03, zz); } }
    for (const sx of [-1, 1]) { const dr = doorUnit(0.8, 2.0, "glass", look[2] === trim ? MAT.trimDark : look[2], trim, { knob: -sx }); dr.position.set(sx * w * 0.08, by + 0.06, ff); grp.add(dr); } }
  // a painted board swinging under the porch roof on two chains, and a few bills tacked to the wall
  if (opt.hang) { const sm = new THREE.MeshStandardMaterial({ map: signTex(opt.hang, 512, 172, "#d6c49c", "#3a2214", null, { m: 1.25, keep: 0.8 }), roughness: 0.88 }), hs = shadowed(new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.42, 0.036), sm)); hs.position.set(w / 2 - 0.9, 2.42, d / 2 + pd - 0.25 - 0.35); hs.rotation.y = Math.PI / 2; hs.updateMatrix(); const uv = hs.geometry.attributes.uv; for (let i = 0; i < 16; i++) uv.setXY(i, 0.01, 0.02 + (i % 4) * 0.004); grp.add(hs); // (its edges take the colour of the border)
    const C = []; for (const e of [-0.45, 0.45]) { for (let k = 0; k < 9; k++) { const l = new THREE.TorusGeometry(0.016, 0.0035, 5, 9); l.scale(0.7, 1.25, 1); l.rotateY(k % 2 ? 0 : Math.PI / 2); l.translate(w / 2 - 0.9, 2.65 + k * 0.032, d / 2 + pd - 0.6 + e); C.push(l); } } add(shadowed(new THREE.Mesh(weldGeos(C), MAT.iron))); }
  if (!WORLD.billMat) { const c = document.createElement("canvas"); c.width = 256; c.height = 340; const g = c.getContext("2d");
    g.fillStyle = "#cfbd93"; g.fillRect(0, 0, 256, 340); g.fillStyle = "#2a1a10"; g.textAlign = "center"; g.font = '700 40px "Zilla Slab",Georgia,serif'; g.fillText("NOTICE", 128, 56);
    g.font = '18px Georgia,serif'; ["No firearms", "within town", "limits", "", "by order of", "the Marshal"].forEach((t, i) => g.fillText(t, 128, 110 + i * 34)); g.fillRect(40, 74, 176, 2); g.fillRect(40, 306, 176, 2);
    for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(70,50,20,${Math.random() * 0.1})`; g.beginPath(); g.ellipse(Math.random() * 256, Math.random() * 340, Math.random() * 14, Math.random() * 9, Math.random() * 3, 0, TAU); g.fill(); } g.strokeStyle = "rgba(60,40,20,.16)"; for (const y of [113, 226]) { g.beginPath(); g.moveTo(0, y); g.lineTo(256, y + 2); g.stroke(); } // (it was folded in three)
    for (const [a, b] of [[14, 14], [242, 14], [14, 326], [242, 326]]) { g.fillStyle = "#2a2622"; g.beginPath(); g.arc(a, b, 4, 0, TAU); g.fill(); g.fillStyle = "rgba(110,60,20,.4)"; g.fillRect(a - 2, b, 4, 16); }
    WORLD.billMat = new THREE.MeshStandardMaterial({ map: canvasTex(c), roughness: 0.95, side: THREE.DoubleSide }); }
  for (const bx of [-w * 0.42, w * 0.12]) { const b = shadowed(new THREE.Mesh(paperGeo(0.34, 0.45, bx * 10 | 0), WORLD.billMat)); b.position.set(bx, 1.55 + Math.random() * 0.2, ff + 0.004); b.rotation.z = (Math.random() - 0.5) * 0.12; grp.add(b); }
  // a rail out front to tie horses to: a peeled pole on two posts, worn where the reins go
  if (opt.rail !== false) { for (const e of [-1, 1]) { const hp = poleMesh(0.075, 0.066, 1.03, MAT.woodDark); hp.position.set(e * w * 0.3, 0, d / 2 + pd + 1.0); add(hp); }
    const hr = poleMesh(0.05, 0.044, w * 0.6 + 0.4, MAT.wood); hr.rotation.z = Math.PI / 2; hr.position.set(w * 0.3 + 0.2, 0.95, d / 2 + pd + 1.0); add(hr); }
  add(joined(T, trim)); add(joined(K, MAT.woodDark));
  buildingProps(grp, w, h, d, pd, name, opt); // (lanterns, a step, shutters, a bench, things on the porch, posters: 07c)
  grp.position.set(x, groundHeight(x, z), z); grp.rotation.y = ry; (WORLD.town || R.scene).add(grp);
  if (grp.userData.smokeAt) { grp.updateMatrixWorld(true); (WORLD.chimneys = WORLD.chimneys || []).push(grp.localToWorld(grp.userData.smokeAt.clone())); }
  return grp;
}
// ---- the roofs a gunman climbs onto in the shootout (12d): where the building stands and its measurements (the same as building() draws),
// so a man can stand behind the false front (floorAt), a falling body lands on the roof, the porch roof or the street (the ragdoll's solids),
// and a drop of blood or a dropped gun comes to rest on whichever it reaches first (surfaceAt)
function roofInfo(x, z, ry, w, h, d, name, opt) {
  const Rf = { name, x, z, y0: groundHeight(x, z), c: Math.cos(ry), s: Math.sin(ry), w, h, d, pd: 2.4, pitch: Math.min(0.42, Math.atan(1.3 / (w / 2))),
    porchY: opt.balcony ? 3.24 : 3.15, porchTilt: opt.balcony ? 0 : 0.12, top: h + 1.76 }; // (top: the cap on the false front)
  Rf.solids = roofSolids(Rf); return Rf;
}
const _rl = [0, 0];
function roofLocal(Rf, x, z, out = _rl) { const dx = x - Rf.x, dz = z - Rf.z; out[0] = dx * Rf.c - dz * Rf.s; out[1] = dx * Rf.s + dz * Rf.c; return out; } // world -> the building's own x (along the front) and z (toward the street)
function roofWorld(Rf, lx, ly, lz, out = V3()) { return out.set(Rf.x + lx * Rf.c + lz * Rf.s, Rf.y0 + ly, Rf.z - lx * Rf.s + lz * Rf.c); }
function roofTop(Rf, lx) { return Rf.y0 + Rf.h + 0.1 + Math.tan(Rf.pitch) * (Rf.w / 2 + 0.07 - Math.abs(lx)); } // the shingles: eaves low at the sides, ridge running back from the street
function onRoof(Rf, l) { return Math.abs(l[0]) < Rf.w / 2 + 0.07 && l[1] > -Rf.d / 2 - 0.3 && l[1] < Rf.d / 2; }
function porchTop(Rf, l) { const { w, d, pd } = Rf; if (Math.abs(l[0]) > w / 2 + 0.1 || l[1] < d / 2 + 0.05 || l[1] > d / 2 + pd + 0.25) return -1e9;
  return Rf.y0 + Rf.porchY + 0.05 - (l[1] - (d / 2 + pd / 2 + 0.15)) * Math.tan(Rf.porchTilt); }
// the top of whatever is under (x, z) at height y or a little below: a roof, a porch roof, the gallows deck, the street
function surfaceAt(x, z, y) {
  let f = floorAt(x, z); if (!WORLD.roofs.length || y === undefined) return f;
  for (const Rf of WORLD.roofs) { const py = porchTop(Rf, roofLocal(Rf, x, z)); if (py > f && y >= py - 0.25) f = py; }
  return f;
}
// the building as boxes a body can't pass through, in world space: [centre, its three axes, half sizes]. The roof slabs and the porch roof are
// thickened downward so a falling body can't slip through them in a step
function roofSolids(Rf) {
  const { w, h, d, pd, pitch } = Rf, out = [], ax = (x, y, z) => V3(x * Rf.c + z * Rf.s, y, -x * Rf.s + z * Rf.c);
  const box = (cx, cy, cz, hx, hy, hz, rz = 0, rx = 0) => { // a box in the building's frame, turned rz about its z axis or rx about its x axis
    const ux = V3(Math.cos(rz), Math.sin(rz), 0), uy = V3(-Math.sin(rz) * Math.cos(rx), Math.cos(rz) * Math.cos(rx), Math.sin(rx)), uz = V3(0, -Math.sin(rx), Math.cos(rx));
    out.push({ c: roofWorld(Rf, cx, cy, cz), u: [ax(ux.x, ux.y, ux.z), ax(uy.x, uy.y, uy.z), ax(uz.x, uz.y, uz.z)], h: [hx, hy, hz] }); };
  box(0, h / 2, 0, w / 2, h / 2, d / 2); // the walls
  const rw = (w / 2 + 0.3) / Math.cos(pitch);
  for (const e of [-1, 1]) { const r = -e * pitch, cy = h + Math.tan(pitch) * w / 4 + 0.06, cx = e * (w / 4 + 0.07); // the two roof slabs, 0.58 thick below the shingles
    box(cx + Math.sin(r) * 0.25, cy - Math.cos(r) * 0.25, -0.1, rw / 2, 0.29, (d + 0.4) / 2, r); }
  box(0, (h + 1.6) / 2, d / 2 + 0.09, w / 2, (h + 1.6) / 2, 0.09); // the false front
  box(0, h + 1.65, d / 2 + 0.1, (w + 0.3) / 2, 0.11, 0.2); // its cap
  box(0, Rf.porchY - 0.1 * Math.cos(Rf.porchTilt), d / 2 + pd / 2 + 0.15 - 0.1 * Math.sin(Rf.porchTilt), w / 2 + 0.1, 0.15, (pd + 0.2) / 2, 0, Rf.porchTilt); // the porch roof
  box(0, 0.12, d / 2 + pd / 2 + 0.18, w / 2, 0.125, pd / 2); // the porch deck
  for (let i = 0; i <= 3; i++) box(-w / 2 + 0.2 + i * (w - 0.4) / 3, 1.6, d / 2 + pd + 0.1, 0.08, 1.5, 0.08); // its posts
  return out;
}
const STREET = { o: [-3.5, -6.0], a: [-0.55, -0.835], r: [0.835, -0.55] };
function streetPt(along, side) { return [STREET.o[0] + STREET.a[0] * along + STREET.r[0] * side, STREET.o[1] + STREET.a[1] * along + STREET.r[1] * side]; }
// ---- the trail out of town for the getaway (12f): out the back of the street past the hay bales, away from the sunset, then a long bend
// that slowly opens out (a spiral, so it never comes back round on itself). Points every 2 m: position, heading and the cumulative distance
const TRAIL = { step: 2, x: null, z: null, hx: null, hz: null, len: 0, turn: 1, R0: 120, R1: 180, straight: 300, total: 1700 }; // (stays 200 m from town once past 300 m, and 250 m clear of every mesa)
function buildTrail() {
  const T = TRAIL, n = Math.ceil(T.total / T.step) + 1; T.x = new Float32Array(n); T.z = new Float32Array(n); T.hx = new Float32Array(n); T.hz = new Float32Array(n);
  let [x, z] = streetPt(-12, 5.5), th = Math.atan2(-STREET.a[0], -STREET.a[1]); // heading: away from town, back down the street
  for (let i = 0; i < n; i++) { const s = i * T.step; T.x[i] = x; T.z[i] = z; T.hx[i] = Math.sin(th); T.hz[i] = Math.cos(th);
    const k = s < T.straight ? 0 : T.turn / lerp(T.R0, T.R1, clamp((s - T.straight) / (T.total - T.straight), 0, 1)) * smoothstep(T.straight, T.straight + 40, s);
    th += k * T.step; x += Math.sin(th) * T.step; z += Math.cos(th) * T.step; }
  T.len = (n - 1) * T.step; T.n = n;
}
// a point on the trail s metres along it, `lat` metres to its right: position (y on the drawn ground), heading and the right-hand normal
function trailAt(s, lat = 0, out = {}) {
  const T = TRAIL; if (!T.x) buildTrail();
  if (s < 0 || s > T.len) { const e = s < 0 ? 0 : T.n - 1, d = s < 0 ? s : s - T.len; // (before its start, back up the street; past its end, straight on)
    out.hx = T.hx[e]; out.hz = T.hz[e]; out.nx = -out.hz; out.nz = out.hx; out.x = T.x[e] + out.hx * d + out.nx * lat; out.z = T.z[e] + out.hz * d + out.nz * lat;
    out.y = groundVis(out.x, out.z); out.yaw = Math.atan2(out.hx, out.hz); return out; }
  const f = clamp(s / T.step, 0, T.n - 1.001), i = f | 0, u = f - i;
  const hx = lerp(T.hx[i], T.hx[i + 1], u), hz = lerp(T.hz[i], T.hz[i + 1], u), hl = Math.hypot(hx, hz) || 1;
  out.hx = hx / hl; out.hz = hz / hl; out.nx = -out.hz; out.nz = out.hx; // (right of the heading: x = -hz... turned clockwise seen from above)
  out.x = lerp(T.x[i], T.x[i + 1], u) + out.nx * lat; out.z = lerp(T.z[i], T.z[i + 1], u) + out.nz * lat; out.y = groundVis(out.x, out.z); out.yaw = Math.atan2(out.hx, out.hz); return out;
}
function nearTrail(x, z, m) { const T = TRAIL; if (!T.x) buildTrail(); const m2 = m * m; for (let i = 0; i < T.n; i += 2) { const dx = x - T.x[i], dz = z - T.z[i]; if (dx * dx + dz * dz < m2) return true; } return false; }
function buildTown() {
  WORLD.town = new THREE.Group(); R.scene.add(WORLD.town);
  const yawL = Math.atan2(STREET.r[0], STREET.r[1]), yawR = Math.atan2(-STREET.r[0], -STREET.r[1]);
  const B = [
    [9, -1, 8, 5.5, 9, "SHERIFF", { smoke: true, hang: "JAIL", roofGun: true }], [18.5, -1, 9, 7.5, 10, "SALOON", { signBg: "#7a2418", signFg: "#f0dcae", smoke: true, balcony: true }], [28, -1, 8, 6.5, 9, "HOTEL", { mat: MAT.woodRed, balcony: true }],
    [37, -1, 7, 5, 8, "BARBER", { hang: "BATHS 25c" }], [45.5, -1, 8, 6, 9, "UNDERTAKER"],
    [11, 1, 8, 6, 9, "GENERAL STORE", { smoke: true, hang: "DRY GOODS", roofGun: true }], [20, 1, 7, 5.5, 8, "BANK", { signBg: "#2b2a28", signFg: "#d8b264", brick: true }], [29, 1, 9, 6, 9, "ASSAY OFFICE", { mat: MAT.woodRed, hang: "GUNSMITH" }], [38.5, 1, 8, 5.5, 9, "LIVERY"]
  ];
  B.forEach(([along, side, w, h, d, name, opt], bi) => { const [x, z] = streetPt(along, side * (11.5 + d / 2)), ry = side < 0 ? yawL : yawR; const grp = building(x, z, ry, w, h, d, name, opt);
    if (bi % 3 !== 1) buildingAd(grp, x, z, ry, w, h, d, bi); // (a faded painted advertisement on the side wall that faces up the street: 07c)
    if (opt && opt.roofGun) WORLD.roofs.push(roofInfo(x, z, ry, w, h, d, name, opt));
    (WORLD.blds = WORLD.blds || []).push({ name, along, x, z, y0: groundHeight(x, z), c: Math.cos(ry), s: Math.sin(ry), w, h, d, pd: 2.4, roofGun: !!(opt && opt.roofGun), rail: !(opt && opt.rail === false), opt: opt || {} }); }); // (where each stands: the crows perch on them, 10c)
  WORLD.town.add(churchMesh(yawR + 0.4)); WORLD.town.add(waterTower());
  // telegraph line heading out of town: peeled poles, a crossarm on braces, glass insulators
  const wireMat = new THREE.LineBasicMaterial({ color: 0x1b1410 }), wp = [], insG = new THREE.LatheGeometry([[0, 0.12], [0.02, 0.118], [0.026, 0.1], [0.024, 0.085], [0.033, 0.07], [0.036, 0.03], [0.03, 0.028], [0.012, 0.05]].map(([a, b]) => new THREE.Vector2(a, b)), 10), insM = mirrored(new THREE.MeshStandardMaterial({ color: toLin(0x3f7068), roughness: 0.08 }));
  for (let i = 0; i < 14; i++) { const [x, z] = streetPt(56 + i * 26, 13 + i * 0.4), y = groundHeight(x, z); const p = poleMesh(0.14, 0.095, 7.1, MAT.woodDark, 9); p.position.set(x, y - 0.05, z); WORLD.town.add(p);
    const arm = woodBox(1.6, 0.14, 0.1, MAT.wood); arm.position.set(x, y + 6.6, z + 0.11); WORLD.town.add(arm); for (const e of [-1, 1]) { const br = woodBox(0.03, 0.62, 0.012, MAT.iron); br.position.set(x + e * 0.23, y + 6.36, z + 0.1); br.rotation.z = e * -0.8; WORLD.town.add(br); const im = shadowed(new THREE.Mesh(insG, insM)); im.position.set(x + e * 0.6, y + 6.66, z + 0.11); WORLD.town.add(im); }
    wp.push(V3(x - 0.6, y + 6.745, z + 0.11), V3(x + 0.6, y + 6.745, z + 0.11));
    if (i < 3) WORLD.farPerches.push(V3(x + (i % 2 ? 0.45 : -0.45), y + 6.67, z + 0.11)); }
  { const [fx, fz] = streetPt(16.5, -10.2); buildFlag(fx, fz); }
  bakeGroup(WORLD.town, brkSkip); for (const o of brkCollect(WORLD.town)) R.scene.attach(o); R.scene.remove(WORLD.town); // (the things on the porches that break stay whole and separate: 12m)
  for (let s = 0; s < 2; s++) { const pts = []; for (let i = 0; i < wp.length / 2 - 1; i++) { const a = wp[i * 2 + s], b = wp[i * 2 + 2 + s]; for (let k = 0; k <= 8; k++) { const t = k / 8; pts.push(V3(lerp(a.x, b.x, t), lerp(a.y, b.y, t) - Math.sin(t * Math.PI) * 0.45, lerp(a.z, b.z, t))); } }
    R.scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), wireMat)); }
}
// the church at the end of the street: whitewashed boards gone thin, a steep roof of shakes, pointed windows, a louvred belfry and a shingled spire
function churchMesh(yaw) {
  const ch = new THREE.Group(), W = 8, H = 6, D = 14, T = [], tb = (w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) => T.push(putAt(woodBox(w, h, d, MAT.trim), x, y, z, rx, ry, rz)), add = m => { ch.add(m); return m; }, rich = RICH();
  const body = add(woodBox(W, H, D, MAT.sidingWhite)); body.position.y = H / 2; const pitch = Math.atan(3.4 / 4), run = 4 / Math.cos(pitch) + 0.4;
  for (const e of [-1, 1]) { const g = new THREE.Group(); g.rotation.order = "YXZ"; g.rotation.y = e * Math.PI / 2; g.rotation.x = pitch; const mid = run / 2 - 0.02; g.position.set(e * Math.cos(pitch) * mid, 9.45 - Math.sin(pitch) * mid, 0); const bd = woodBox(D + 0.5, 0.06, run, MAT.woodDark); g.add(bd); const sk = shakeSlope(D + 0.54, run + 0.04, false); sk.position.y = 0.03; g.add(sk); add(g);
    for (const z of [-1, 1]) tb(0.05, 0.2, run, e * Math.cos(pitch) * mid, 9.4 - Math.sin(pitch) * mid - 0.1, z * (D / 2 + 0.24), pitch, e * Math.PI / 2, 0); }
  for (const s of [-1, 1]) { const gs = new THREE.Shape([new THREE.Vector2(-W / 2, 0), new THREE.Vector2(W / 2, 0), new THREE.Vector2(0, 3.4)]), gg = new THREE.ExtrudeGeometry(gs, { depth: 0.1, bevelEnabled: false }), uv = gg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) + 2.2, uv.getY(i) + H % 1.1); const gm = shadowed(new THREE.Mesh(gg, MAT.sidingWhite)); gm.position.set(0, H, s * (D / 2) - (s > 0 ? 0.1 : 0)); add(gm); }
  T.forEach(m => { if (m.rotation.x === pitch) m.rotation.order = "YXZ"; });
  for (const e of [-1, 1]) for (const z of [-1, 1]) tb(0.2, H, 0.2, e * (W / 2 - 0.08), H / 2, z * (D / 2 - 0.08)); for (const e of [-1, 1]) { tb(0.05, 0.28, D, e * (W / 2 + 0.02), 0.14, 0); tb(0.06, 0.24, D, e * (W / 2 + 0.03), H - 0.12, 0); }
  // pointed windows down the sides and beside the tower
  const gothic = (x, y, z, ry, w, h) => { const g = new THREE.Group(), sh = (k) => { const s = new THREE.Shape(), a = w / 2 + k; s.moveTo(-a, -h / 2 - k); s.lineTo(a, -h / 2 - k); s.lineTo(a, h * 0.18); s.quadraticCurveTo(a, h * 0.42, 0, h / 2 + k * 1.3); s.quadraticCurveTo(-a, h * 0.42, -a, h * 0.18); s.closePath(); return s; };
    const fr = sh(0.13); fr.holes.push(sh(0)); const fg = new THREE.ExtrudeGeometry(fr, { depth: 0.06, bevelEnabled: false, curveSegments: 6 }); g.add(shadowed(new THREE.Mesh(fg, MAT.trim))); const gg = new THREE.ShapeGeometry(sh(0.01), 6), u = gg.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, (0.1 + 0.8 * (u.getX(i) / w + 0.5) + 1) / 4, clamp(u.getY(i) / h + 0.5, 0.02, 0.98)); const gm = new THREE.Mesh(gg, townGlass()); gm.position.z = 0.012; g.add(gm);
    const M = [putAt(woodBox(0.035, h * 0.92, 0.03, MAT.trim), 0, -0.02, 0.03)]; for (const k of [-0.24, 0.02, 0.26]) M.push(putAt(woodBox(w, 0.03, 0.028, MAT.trim), 0, k * h, 0.03)); M.push(putAt(woodBox(w + 0.42, 0.07, 0.16, MAT.trim), 0, -h / 2 - 0.15, 0.06)); g.add(joined(M, MAT.trim)); g.position.set(x, y, z); g.rotation.y = ry; add(g); };
  for (const e of [-1, 1]) { for (const z of [-4.6, -1.5, 1.6, 4.4]) gothic(e * (W / 2), 3.1, z, e * Math.PI / 2, 0.95, 2.7); gothic(e * 2.7, 3.1, D / 2, 0, 0.8, 2.3); }
  // the tower, from the ground: doors up two steps, a round of louvres where the bell hangs, a spire
  const tz = 6.5, tw = add(woodBox(2.6, 11, 2.6, MAT.sidingWhite)); tw.position.set(0, 5.5, tz); for (const e of [-1, 1]) for (const f of [-1, 1]) tb(0.18, 11, 0.18, e * 1.24, 5.5, tz + f * 1.24); for (const y of [6.6, 8.2, 10.9]) { tb(2.84, 0.16, 0.08, 0, y, tz + 1.35); for (const e of [-1, 1]) tb(0.08, 0.16, 2.84, e * 1.35, y, tz); } tb(3.1, 0.12, 3.1, 0, 11.02, tz);
  for (let s = 0; s < 4; s++) { const g = new THREE.Group(), dk = woodBox(1.1, 1.8, 0.02, MAT.woodDark); dk.position.z = 0.012; g.add(dk); const L = []; for (let i = 0; i < 12; i++) L.push(putAt(woodBox(1.1, 0.15, 0.02, MAT.trim), 0, -0.82 + i * 0.15, 0.06, 0.7)); for (const e of [-1, 1]) L.push(putAt(woodBox(0.11, 1.95, 0.12, MAT.trim), e * 0.6, 0, 0.05)); L.push(putAt(woodBox(1.4, 0.12, 0.14, MAT.trim), 0, 1.0, 0.06), putAt(woodBox(1.4, 0.08, 0.18, MAT.trim), 0, -0.98, 0.08)); g.add(joined(L, MAT.trim)); g.position.set(Math.sin(s * Math.PI / 2) * 1.3, 9.55, tz + Math.cos(s * Math.PI / 2) * 1.3); g.rotation.y = s * Math.PI / 2; add(g); }
  { const dr = doorUnit(1.5, 2.5, "plank", MAT.trimDark, MAT.trim); dr.position.set(0, 0.36, tz + 1.3); add(dr); for (const [y, z, h] of [[0.09, 0.8, 0.18], [0.27, 0.62, 0.18]]) { const st = woodBox(2.3, h, z * 1.2, MAT.plank); st.position.set(0, y, tz + 1.3 + z * 0.6); add(st); } gothic(0, 5.3, tz + 1.3, 0, 0.7, 1.7); }
  { const N = 8, pr = [[1.6, 11.08], [1.36, 11.35], [1.2, 11.7], [0.05, 17]], pos = [], uv = [], ix = []; pr.forEach(([r, y]) => { for (let i = 0; i <= 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; pos.push(Math.sin(a) * r * 1.0, y, Math.cos(a) * r); } }); const pp = [], uu = []; let v0 = 0; for (let k = 0; k < pr.length - 1; k++) { const L = Math.hypot(pr[k + 1][0] - pr[k][0], pr[k + 1][1] - pr[k][1]); for (let i = 0; i < 4; i++) { const A = k * 5 + i, q = j => pos.slice(j * 3, j * 3 + 3), h0 = pr[k][0] * 0.707, h1 = pr[k + 1][0] * 0.707; pp.push(...q(A), ...q(A + 1), ...q(A + 6), ...q(A), ...q(A + 6), ...q(A + 5)); uu.push(-h0, v0, h0, v0, h1, v0 + L, -h0, v0, h1, v0 + L, -h1, v0 + L); } v0 += L; }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pp, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uu, 2)); g.computeVertexNormals(); const sp = shadowed(new THREE.Mesh(g, MAT.shingle)); sp.position.z = tz; add(sp); }
  { const c = woodBox(0.09, 1.5, 0.09, MAT.iron); c.position.set(0, 17.6, tz); add(c); const c2 = woodBox(0.8, 0.09, 0.09, MAT.iron); c2.position.set(0, 17.85, tz); add(c2); const b = shadowed(new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 9), MAT.iron)); b.position.set(0, 16.95, tz); add(b); }
  add(joined(T, MAT.trim)); const [cx, cz] = streetPt(78, -9); ch.position.set(cx, groundHeight(cx, cz), cz); ch.rotation.y = yaw; WORLD.church = { position: ch.position.clone(), yaw }; return ch;
}
// the water tower: a tank of redwood staves drawn up tight with iron rods, wet where it weeps, on a braced trestle, with a ladder and a spout
function waterTower() {
  const wt = new THREE.Group(), n = 32, RR = 2.4, y0 = 5.9, y1 = 9.12, pos = [], nor = [], uv = [], r = rng(17), K = [], kb = (w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) => K.push(putAt(woodBox(w, h, d, MAT.woodDark), x, y, z, rx, ry, rz)), add = m => { wt.add(m); return m; };
  for (let s = 0; s < n; s++) { const a0 = s / n * TAU, a1 = (s + 1) / n * TAU, e = 0.012 / RR, dr = (r() - 0.5) * 0.012, u0 = (r() * 4 | 0) * 0.25 + 0.01, v0 = r() * 5, top = y1 - r() * 0.02, C = [[a0, -0.02], [a0 + e, dr], [a1 - e, dr], [a1, -0.02]];
    for (let c = 0; c < 3; c++) { const [A, da] = C[c], [B, db] = C[c + 1], na = c === 1 ? 0 : c === 0 ? -0.7 : 0.7, P = (a, d, y) => { pos.push(Math.cos(a) * (RR + d), y, Math.sin(a) * (RR + d)); nor.push(Math.cos(a + na), 0, Math.sin(a + na)); uv.push(u0 + (a - a0) * RR * 0.48, v0 + y); }; P(A, da, y0); P(A, da, top); P(B, db, top); P(A, da, y0); P(B, db, top); P(B, db, y0); } }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); add(shadowed(new THREE.Mesh(g, MAT.wood)));
  for (const [y, f] of [[y1 - 0.03, 1], [y0, -1]]) { const c = new THREE.CircleGeometry(RR, 32), u = c.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 4.8, u.getY(i) * 4.8); c.rotateX(-f * Math.PI / 2); c.translate(0, y, 0); add(shadowed(new THREE.Mesh(c, MAT.plank))); }
  { const H = []; for (const y of [6.05, 6.3, 6.6, 6.95, 7.4, 7.95, 8.6, 9.0]) { const t = new THREE.TorusGeometry(RR + 0.012, 0.014, 5, 48); t.rotateX(Math.PI / 2); t.translate(0, y, 0); H.push(t); const lug = new THREE.BoxGeometry(0.05, 0.05, 0.12); lug.translate(RR + 0.03, y, 0); lug.rotateY(y * 0.9); H.push(lug); } add(shadowed(new THREE.Mesh(weldGeos(H), MAT.iron))); }
  { const cg = new THREE.ConeGeometry(2.2, 1.4, 16, 1, true), u = cg.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 12, u.getY(i) * 2.6); cg.translate(0, 9.82, 0); add(shadowed(new THREE.Mesh(cg, MAT.shingle))); const fb = new THREE.SphereGeometry(0.12, 10, 8); fb.translate(0, 10.55, 0); add(shadowed(new THREE.Mesh(fb, MAT.iron))); }
  for (let i = 0; i < 9; i++) kb(0.1, 0.18, 4.3 * Math.sqrt(1 - Math.pow((i - 4) / 5.2, 2)), -1.9 + i * 0.475, y0 - 0.09, 0); for (const e of [-1, 1]) { kb(4.2, 0.24, 0.2, 0, y0 - 0.3, e * 1.8); for (const f of [-1, 1]) kb(0.25, 5.5, 0.25, e * 1.8, 2.75, f * 1.8); }
  for (const y of [1.9, 4.0]) for (const e of [-1, 1]) { kb(3.6, 0.16, 0.08, 0, y, e * 1.93); kb(0.08, 0.16, 3.6, e * 1.93, y, 0); }
  { const L = Math.hypot(3.6, 2.05), a = Math.atan2(2.05, 3.6); for (const y of [0.92, 2.95]) for (const e of [-1, 1]) for (const f of [-1, 1]) { kb(L, 0.11, 0.045, 0, y, e * (1.95 + f * 0.024), 0, 0, f * a); K.push(putAt(woodBox(L, 0.11, 0.045, MAT.woodDark), e * (1.95 + f * 0.024), y, 0, 0, Math.PI / 2, f * a)); } }
  for (const e of [-1, 1]) kb(0.06, 9.2, 0.05, 0.9 + e * 0.2, 4.6, 2.45); for (let i = 0; i < 28; i++) kb(0.36, 0.035, 0.035, 0.9, 0.35 + i * 0.32, 2.45);
  { const sp = new THREE.CatmullRomCurve3([V3(-2.3, 6.2, 0.6), V3(-2.8, 6.2, 0.6), V3(-3.3, 5.7, 0.6), V3(-3.6, 5.0, 0.6)]); add(shadowed(new THREE.Mesh(new THREE.TubeGeometry(sp, 14, 0.12, 12), MAT.iron))); }
  add(joined(K, MAT.woodDark)); const [wx, wz] = streetPt(52, 20); wt.position.set(wx, groundHeight(wx, wz), wz); WORLD.tower = wt.position.clone();
  WORLD.farPerches = [0, 2.1, 4.2].map(a => wt.position.clone().add(V3(Math.cos(a) * 2.35, 9.12, Math.sin(a) * 2.35))); // (the rim of the tank: somewhere for a crow to go)
  return wt;
}
function setTownLights(d) { const k = smoothstep(0.15, 0.9, d) * 2.2; for (const m of WORLD.windows) m.emissiveIntensity = k; }
