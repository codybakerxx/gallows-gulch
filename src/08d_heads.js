// ---------- HEADS: eight more faces on the scan's own mesh, real hair, beards, hats, the hood and the bandana (heads.glb, v58) ----------
// Every face shares the scan's points and picture layout, so the eyes, lids, lips and fear all work on each of them. A face is stored as
// how far each point of the scan moves; its skin is a photographed one. Hair and beards are sheets of strands fitted to those heads.
const FACES = { shift: {}, lod: {}, made: {}, tex: {}, hair: {}, wear: {} };
const FACE_TONE = { scan: 0xb89286, w1: 0xd7aa8f, w2: 0xd9ad94, w3: 0x653a2a, m1: 0xe6ad87, m2: 0xd3a081, m3: 0x5b3625, m4: 0xd5a282, m5: 0xdda07f }; // each skin's own colour at the neck
const BEARD_OF = { m1: "beard_m1", m2: "stache_m2", m3: "beard_m3", m4: "stache_m4", m5: "chops_m5", scan: "beard_scan" };
const toLin = hex => new THREE.Color(hex).convertSRGBToLinear();
function prepareHeads(buf, tex) {
  const W = readWear(buf, (name, raw) => { if (name[0] === "l") FACES.lod[name.slice(4)] = raw; else FACES.shift[name.slice(5)] = raw; });
  for (const k in W) { const g = W[k], u = /^hat_/.test(k), m = /^(holster|spur|wrist)/.test(k); // (hats about their own middle, the rest about the head: both in scan units; what hangs on the body stays in metres)
    if (!m) { if (!u) g.translate(-HEAD_O.x, -HEAD_O.y, -HEAD_O.z); g.scale(1 / HEAD_S, 1 / HEAD_S, 1 / HEAD_S); }
    g.deleteAttribute("skinIndex"); g.deleteAttribute("skinWeight"); g.computeBoundingSphere(); FACES.wear[k] = g; }
  for (const k in tex) { const t = tex[k]; t.encoding = THREE.sRGBEncoding; t.anisotropy = Math.min(8, R.maxAniso || 1); t.flipY = !!(CHAR.headTex.col && /^skin_[wm]/.test(k) ? CHAR.headTex.col.flipY : true); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; FACES.tex[k] = t; }
}
// smooth normals from the faces themselves
function faceNormals(P, idx) { const N = new Float32Array(P.length);
  for (let t = 0; t < idx.length; t += 3) { const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2],
    x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const i of [a, b, c]) { N[i] += x; N[i + 1] += y; N[i + 2] += z; } }
  for (let i = 0; i < N.length; i += 3) { const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; } return N; }
const FACE_LOD = { ultra: "a", high: "b", medium: "b", low: "c" }; // how fine a townsman's head is, by graphics tier
const lodHead = (g, idx) => { const o = new THREE.BufferGeometry(); for (const k in g.attributes) o.setAttribute(k, g.attributes[k]); o.setIndex(new THREE.BufferAttribute(idx, 1)); o.boundingSphere = g.boundingSphere; return o; };
// the scan's neck is wider than the one under the clothes: below the jaw it narrows to meet it, and its cut edge ends inside it
function neckTable(kind) { const M = CHAR.neckR || (CHAR.neckR = {}); if (M[kind]) return M[kind]; const p = CHAR.wear[kind].attributes.position, NA = 24, y0 = 1.464, dy = 0.012, NY = 6, T = new Float32Array(NA * NY), cz = -0.028;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y < y0 - dy || y > y0 + NY * dy) continue; const x = p.getX(i), z = p.getZ(i) - cz, a = Math.round((Math.atan2(x, z) / TAU + 1) * NA) % NA, q = clamp(Math.round((y - y0) / dy), 0, NY - 1), r = Math.min(0.085, Math.hypot(x, z)); if (r > T[q * NA + a]) T[q * NA + a] = r; }
  for (let k = 0; k < 40; k++) { const S = T.slice(); let any = 0; for (let q = 0; q < NY; q++) for (let a = 0; a < NA; a++) if (!S[q * NA + a]) { let s = 0, n = 0; for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const v = q + j < 0 || q + j >= NY ? 0 : S[(q + j) * NA + (a + i + NA) % NA]; if (v) { s += v; n++; } } if (n) T[q * NA + a] = s / n; else any = 1; } if (!any) break; }
  for (let k = 0; k < 2; k++) { const S = T.slice(); for (let q = 0; q < NY; q++) for (let a = 0; a < NA; a++) { const g = (i, j) => S[clamp(q + j, 0, NY - 1) * NA + (a + i + NA) % NA]; T[q * NA + a] = 0.4 * g(0, 0) + 0.15 * (g(1, 0) + g(-1, 0) + g(0, 1) + g(0, -1)); } }
  const at = (x, y, z) => { const f = (Math.atan2(x, z) / TAU + 1) * NA, h = clamp((y - y0) / dy, 0, NY - 1.001), a = Math.floor(f), b = Math.floor(h), i = f - a, j = h - b, g = (u, v) => T[v * NA + u % NA]; return lerp(lerp(g(a, b), g(a + 1, b), i), lerp(g(a, b + 1), g(a + 1, b + 1), i), j); };
  for (const k in CHAR.wear) if (kind === "skinf" ? /^skinf/.test(k) : /^skin[no]/.test(k)) { const q = CHAR.wear[k].attributes.position; for (let i = 0; i < q.count; i++) { const y = q.getY(i); if (y < 1.476) continue; const x = q.getX(i), z = q.getZ(i) - cz, r = Math.hypot(x, z), top = y > 1.492, w = Math.min(r, at(x, Math.min(y, 1.492), z) - (top ? 0.004 : 0.001)), f = w / Math.max(r, 1e-5); q.setXYZ(i, x * f, Math.min(y, 1.492), z * f + cz); } } // (and the body's own neck ends just inside the head's)
  return M[kind] = { at, cz }; }
function seatNeck(g, kind) { const T = neckTable(kind), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y > 1.556) continue; const x = p.getX(i), z = p.getZ(i) - T.cz, r = Math.hypot(x, z), t = smoothstep(1.556, 1.524, y);
    const want = T.at(x, y, z) + lerp(0.0012, -0.007, smoothstep(1.489, 1.474, y)), q = lerp(r, want, t) / Math.max(r, 1e-5); p.setX(i, x * q); p.setZ(i, z * q + T.cz); } return g; }
// the scan is cut off ragged a little below the jaw: its cut edge is drawn down, straight, to just inside the collar
function neckHem(g, kind) { const T = neckTable(kind), idx = g.index.array, E = new Map(), key = new Map(), p0 = g.attributes.position, id = new Int32Array(p0.count), n = p0.count, k3 = i => Math.round(p0.getX(i) * 1e5) + "," + Math.round(p0.getY(i) * 1e5) + "," + Math.round(p0.getZ(i) * 1e5);
  for (const i of idx) { const k = k3(i); let v = key.get(k); if (v === undefined) key.set(k, v = key.size); id[i] = v; } for (let t = 0; t < idx.length; t += 3) for (let k = 0; k < 3; k++) { const a = id[idx[t + k]], b = id[idx[t + (k + 1) % 3]], e = a < b ? a * n + b : b * n + a; E.set(e, (E.get(e) || 0) + 1); }
  const rim = new Set(); for (const [e, c] of E) if (c === 1) { rim.add(Math.floor(e / n)); rim.add(e % n); }
  const p = p0.clone(), w = g.attributes.skinWeight.clone(), done = new Uint8Array(n); for (const i of idx) { if (done[i] || !rim.has(id[i])) continue; done[i] = 1; const y = p.getY(i); if (y > 1.56) continue; const x = p.getX(i), z = p.getZ(i) - T.cz, r = Math.hypot(x, z) || 1e-5, q = (T.at(x, 1.482, z) + 0.0012) / r; p.setXYZ(i, x * q, 1.482, z * q + T.cz); w.setXYZW(i, 0, 1, 0, 0); }
  g.setAttribute("position", p); g.setAttribute("skinWeight", w); return g; }
function faceGeo(name) {
  name = FACES.shift[name] ? name : "scan"; if (FACES.made[name]) return FACES.made[name];
  let geo = CHAR.headGeo; const lady = name[0] === "w";
  if (name !== "scan") { const src = CHAR.headGeo, P = src.attributes.position, S = FACES.shift[name], n = P.count, old = src.attributes.normal, Q = new Float32Array(n * 3), idx = src.index.array;
    for (let i = 0; i < n * 3; i++) Q[i] = P.array[i] + S[i]; if (lady) softenFace(Q, 1); const na = CHAR.headN || (CHAR.headN = faceNormals(P.array, idx)), nb = faceNormals(Q, idx), N = new Float32Array(n * 3);
    for (let i = 0; i < n * 3; i += 3) { const x = old.array[i] + nb[i] - na[i], y = old.array[i + 1] + nb[i + 1] - na[i + 1], z = old.array[i + 2] + nb[i + 2] - na[i + 2], l = Math.hypot(x, y, z) || 1; N[i] = x / l; N[i + 1] = y / l; N[i + 2] = z / l; }
    geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(Q, 3)); geo.setAttribute("normal", new THREE.BufferAttribute(N, 3)); for (const a of ["uv", "aOcc"]) if (src.attributes[a]) geo.setAttribute(a, src.attributes[a]); geo.setIndex(src.index); }
  const NK = lady ? "skinf" : "skino", F = FACES.made[name] = { name, geo, skin: seatNeck(skinHeadGeo(geo), NK), tone: FACE_TONE[name] }, raw = lodHead(F.skin, F.skin.index.array); neckHem(F.skin, NK); let low = null;
  Object.defineProperty(F, "lowSkin", { get: () => low || (low = neckHem(lodHead(raw, FACES.lod[FACE_LOD[R.tier]]), NK)) });
  return F;
}
// ---- hair: the strands' own picture, tinted; light runs along them (a bright band near the crown, a second softer coloured one) ----
function strandMat(color, women, U) {
  const key = color + (women ? "w" : "m"), t = women ? strandTile() : FACES.tex.hair_m;
  const m = new THREE.MeshStandardMaterial({ map: t, color: 0xffffff, roughness: 0.55, side: THREE.DoubleSide, alphaTest: 0.3, alphaToCoverage: true });
  if (women) m.defines = { SOFT_EDGE: 1 }; const H = { strand: { value: furCol(color, 2.1, 0.55).addScalar(0.008) } }; m.userData.H = H; H.brim = { value: new THREE.Vector3(9, 0, 0) };
  m.onBeforeCompile = sh => { Object.assign(sh.uniforms, H, { fear: U.fear, jaw: U.jaw });
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\n#ifdef SOFT_EDGE\nattribute float aEdge; varying float vHE;\n#endif\nattribute float aAO; varying float vHA; varying vec3 vHQ; uniform float fear, jaw;" + MORPH_GLSL).replace("#include <begin_vertex>", "#include <begin_vertex>\n#ifdef SOFT_EDGE\nvHE = aEdge;\n#endif\nvHA = aAO; vHQ = position; transformed = faceMorph(position, fear, jaw);");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\n#ifdef SOFT_EDGE\nvarying float vHE;\n#endif\nuniform vec3 strand, brim; varying float vHA; varying vec3 vHQ; float hairA = 1.0;")
      .replace("#include <map_fragment>", `#include <map_fragment>
        float hl = dot(diffuseColor.rgb, vec3(0.333)); hairA = clamp((diffuseColor.a - 0.3) / max(fwidth(diffuseColor.a), 0.08) + 0.5, 0.0, 1.0);
        #ifdef SOFT_EDGE
        { float th = smoothstep(0.05, 0.30, hl) * 0.75 + 0.25 * fract(sin(floor(vUv.x * 900.0) * 12.9898) * 43758.5453); hairA *= smoothstep(-0.12, 0.12, vHE * 1.15 - (1.0 - th) * 0.95); if (hairA < 0.12) discard; }
        #endif
        if (brim.x < 8.0) { if (vHQ.y > brim.x + brim.y * vHQ.z) discard;
          if (brim.z > 0.5) { float zh = mix(0.60, 0.94, smoothstep(0.9, 2.5, vHQ.y)) + 0.07 * sin(vHQ.y * 5.1 + 1.0) + 0.045 * sin(vHQ.y * 11.0 + vHQ.x * 2.0), fr = (zh - vHQ.z) / 0.2 + (hl - 0.28) * 2.2 + (fract(sin(floor(vUv.x * 640.0) * 12.9898) * 43758.5453) - 0.5) * 1.1; hairA *= clamp(fr + 0.5, 0.0, 1.0); if (vHQ.y > 0.2 && hairA < 0.35) discard; } }
        diffuseColor.rgb = strand * (0.35 + 2.6 * hl) * mix(0.35, 1.0, vHA);`)
      .replace("#include <lights_fragment_begin>", `
        vec3 hT; { vec3 dp1 = dFdx(-vViewPosition), dp2 = dFdy(-vViewPosition); vec2 d1 = dFdx(vUv), d2 = dFdy(vUv); hT = normalize(dp1 * d2.x - dp2 * d1.x + vec3(1e-6)); }
        #include <lights_fragment_begin>
        #if NUM_DIR_LIGHTS > 0
        { vec3 hL = directionalLights[0].direction, hH = normalize(hL + geometry.viewDir); float sh1 = dot(normalize(hT + normal * (0.12 * (hl - 0.4))), hH), sh2 = dot(normalize(hT - normal * 0.18), hH), lit = clamp(dot(normal, hL) * 0.7 + 0.45, 0.0, 1.0) * vHA;
          float k1 = pow(max(1.0 - sh1 * sh1, 0.0), 60.0), k2 = pow(max(1.0 - sh2 * sh2, 0.0), 12.0);
          #if NUM_DIR_LIGHT_SHADOWS > 0
            lit *= length(directLight.color) / max(length(directionalLights[0].color), 1e-3);
          #endif
          reflectedLight.directSpecular += directionalLights[0].color * lit * (k1 * 0.03 + k1 * 0.5 * strand + k2 * 0.32 * strand * (0.5 + hl)); }
        #endif`)
      .replace("#include <aomap_fragment>", "#include <aomap_fragment>\nreflectedLight.indirectSpecular *= 0.35 * vHA; reflectedLight.indirectDiffuse *= mix(0.4, 1.0, vHA);")
      .replace("#include <lights_fragment_end>", "#include <lights_fragment_end>\n{ float pk = max(reflectedLight.directSpecular.r, max(reflectedLight.directSpecular.g, reflectedLight.directSpecular.b)); reflectedLight.directSpecular *= (0.25 + strand * 2.0) / (1.0 + 0.9 * pk); }")
      .replace("#include <dithering_fragment>", "#include <dithering_fragment>\ngl_FragColor.a = max(hairA, 0.62);"); };
  m.customProgramCacheKey = () => "gulchStrand" + (women ? "w" : ""); return m;
}
// the face under a bandana is drawn in a little, so that no cheek or chin comes through the cloth
// a bandana drawn tight over this face: every level is the outline of nose, cheeks and jaw pulled straight between its high points, and below the chin it hangs
function maskGeo(face) { const W = FACES.wear, M = W.masked || (W.masked = {}); if (M[face.name]) return M[face.name];
  const cx = -0.08, cz = 0.2, NA = 72, dy = 0.1, y1 = 1.7, NY = 41, F = [], P = face.geo.attributes.position, along = (T, d) => { d = Math.abs(d); let i = 0; while (i < T.length - 2 && T[i + 1][0] < d) i++; const k = clamp((d - T[i][0]) / (T[i + 1][0] - T[i][0]), 0, 1); return lerp(T[i][1], T[i + 1][1], k * k * (3 - 2 * k) * 0.4 + k * 0.6); };
  const top = d => along([[0, 1.44], [45, 1.4], [70, 1.36], [90, 1.22], [110, 1.04], [130, 0.88], [150, 0.82], [180, 0.88]], d), low = d => along([[0, -2.24], [20, -1.85], [40, -1.5], [60, -1.2], [80, -0.9], [100, -0.48], [120, -0.03], [140, 0.28], [160, 0.36], [180, 0.36]], d);
  for (let k = 0; k < NY; k++) F.push(new Float32Array(NA)); const bin = a => (Math.round((a / TAU + 1) * NA) % NA);
  for (let i = 0; i < P.count; i++) { const x = P.getX(i) - cx, y = P.getY(i), z = P.getZ(i) - cz, k = Math.round((y1 - y) / dy), r = Math.hypot(x, z), a = Math.atan2(x, z); if (k < 0 || k >= NY || y < -1.6 || Math.abs(a) > 1.35 && Math.abs(a) < 2.0 && y > 0.3) continue; for (let e = -1; e <= 1; e++) { const q = (bin(a) + e + NA) % NA; if (r > F[k][q]) F[k][q] = r; } }
  for (const L of F) for (let n = 0; n < 12; n++) { const S = L.slice(); for (let a = 0; a < NA; a++) if (!S[a]) L[a] = (S[(a + 1) % NA] || S[(a + NA - 1) % NA]); }
  const pull = L => { const pt = [...L].map((r, a) => [Math.sin(a / NA * TAU) * r, Math.cos(a / NA * TAU) * r]), hull = pts => { const s = pts.slice().sort((p, q) => p[0] - q[0] || p[1] - q[1]), half = l => { const h = []; for (const p of l) { while (h.length > 1 && (h[h.length - 1][0] - h[h.length - 2][0]) * (p[1] - h[h.length - 2][1]) - (h[h.length - 1][1] - h[h.length - 2][1]) * (p[0] - h[h.length - 2][0]) <= 0) h.pop(); h.push(p); } h.pop(); return h; }; return half(s).concat(half(s.reverse())); }, h = hull(pt);
    for (let a = 0; a < NA; a++) { const dx = Math.sin(a / NA * TAU), dz = Math.cos(a / NA * TAU); let best = 0; for (let i = 0; i < h.length; i++) { const p = h[i], q = h[(i + 1) % h.length], ex = q[0] - p[0], ez = q[1] - p[1], det = dx * ez - dz * ex; if (Math.abs(det) < 1e-9) continue; const t = (p[0] * ez - p[1] * ex) / det, u = (p[0] * dz - p[1] * dx) / det; if (t > 0 && u >= -1e-6 && u <= 1 + 1e-6) best = Math.max(best, t); } L[a] = lerp(L[a], best || L[a], 0.85); } };
  for (const L of F) if (L[0]) pull(L);
  for (let k = 1; k < NY; k++) for (let a = 0; a < NA; a++) { const d = Math.min(a, NA - a) / NA * 360, give = lerp(0.028, 0.075, smoothstep(50, 110, d)); F[k][a] = Math.max(F[k][a], F[k - 1][a] - give); } // it hangs from what holds it out
  for (let n = 0; n < 3; n++) { const S = F.map(L => L.slice()); for (let k = 0; k < NY; k++) for (let a = 0; a < NA; a++) { let s = 0, w = 0; for (let e = -1; e <= 1; e++) for (let f = -1; f <= 1; f++) { const L = S[k + e]; if (!L) continue; const v = L[(a + f + NA) % NA]; if (!v) continue; const g = (e ? 1 : 2) * (f ? 1 : 2); s += v * g; w += g; } F[k][a] = Math.max(S[k][a] * 0.985, s / w); } }
  const at = (a, y) => { const f = (a / TAU + 1) * NA, i = Math.floor(f), g = clamp((y1 - y) / dy, 0, NY - 1.001), k = Math.floor(g), u = f - i, v = g - k, q = (K, I) => F[K][I % NA]; return lerp(lerp(q(k, i), q(k, i + 1), u), lerp(q(k + 1, i), q(k + 1, i + 1), u), v); };
  const NU = 120, NV = 30, pos = [], uv = [], ao = [], hem = [], idx = [], part = W.bandana.attributes.aPart.getX(0);
  for (let j = -1; j <= NV + 1; j++) for (let i = 0; i <= NU; i++) { const a = (i / NU * 2 - 1) * Math.PI, d = a / Math.PI * 180, yt = top(d), yb = low(d), v = clamp(j / NV, 0, 1), y = lerp(yt, yb, v), edge = smoothstep(0, 0.12, v), hang = smoothstep(-0.7, -1.9, y), side = smoothstep(35, 95, Math.abs(d));
    const tug = Math.sin(y * 7.5 + 1.6 * Math.cos(a * 1.5) + 0.9 * Math.sin(a * 4 + y)) * 0.026 * (0.35 + side) + Math.sin((y - 0.6) * 15 / (0.6 + 1.6 * (1 - side)) + a * 3) * 0.016 * side, flute = Math.sin(a * 13 + y * 1.2 + 1.7 * Math.sin(a * 3)) * 0.045 * hang, turn = j < 0 || j > NV ? 0.07 : 0, r = at(a, y) + 0.075 + (tug + flute) * edge - turn;
    pos.push(cx + Math.sin(a) * r, y, cz + Math.cos(a) * r); uv.push((i / NU) * 2.4, (yt - y) / 2.3); hem.push(turn ? 0 : 1 - (y - yb) / 2.3); ao.push(turn ? 0.4 : clamp(0.82 + (tug + flute) * 6, 0.45, 1) * lerp(1, 0.8, hang)); }
  const R1 = NU + 1; for (let j = 0; j < NV + 2; j++) for (let i = 0; i < NU; i++) { const s = j * R1 + i; idx.push(s, s + R1, s + 1, s + 1, s + R1, s + R1 + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute("aAO", new THREE.Float32BufferAttribute(ao, 1)); g.setAttribute("aHem", new THREE.Float32BufferAttribute(hem, 1)); g.setAttribute("aPart", new THREE.Float32BufferAttribute(new Float32Array(ao.length).fill(part), 1)); g.setIndex(idx); g.computeVertexNormals();
  { const n = g.attributes.normal; let s = 0; for (let i = 0; i < n.count; i++) s += n.getX(i) * (pos[i * 3] - cx) + n.getZ(i) * (pos[i * 3 + 2] - cz); if (s < 0) { for (let t = 0; t < idx.length; t += 3) { const q = idx[t]; idx[t] = idx[t + 1]; idx[t + 1] = q; } g.setIndex(idx); g.computeVertexNormals(); } for (let j = 0; j < NV + 3; j++) { const A = j * R1, B = A + NU, v = V3(n.getX(A) + n.getX(B), n.getY(A) + n.getY(B), n.getZ(A) + n.getZ(B)).normalize(); n.setXYZ(A, v.x, v.y, v.z); n.setXYZ(B, v.x, v.y, v.z); } }
  return (M[face.name] = g); }
function headFor(face, spec, low) { const skin = low ? face.lowSkin : face.skin; if (!spec.mask) return skin; const K = low ? "maskLow" : "maskFull"; if (face[K]) return face[K];
  const B = maskGeo(face), p = B.attributes.position, ix = B.index ? B.index.array : [...Array(p.count).keys()], NA = 72, NY = 48, y0 = -2.6, dy = 0.085, cx = -0.08, cz = 0.2, T = new Float32Array(NA * NY).fill(99), a = V3(0, 0, 0), b = V3(0, 0, 0), c = V3(0, 0, 0);
  for (let t = 0; t < ix.length; t += 3) { a.fromBufferAttribute(p, ix[t]); b.fromBufferAttribute(p, ix[t + 1]); c.fromBufferAttribute(p, ix[t + 2]); const n = Math.min(24, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), a.distanceTo(c)) / 0.05)) || 1;
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) { const u = i / n, v = j / n, w = 1 - u - v, x = a.x * u + b.x * v + c.x * w - cx, y = a.y * u + b.y * v + c.y * w, z = a.z * u + b.z * v + c.z * w - cz, k = Math.floor((y - y0) / dy); if (k < 0 || k >= NY) continue; const q = k * NA + (Math.round((Math.atan2(x, z) / TAU + 1) * NA) % NA), r = Math.hypot(x, z); if (r < T[q]) T[q] = r; } }
  const S = T.slice(); for (let k = 0; k < NY; k++) for (let i = 0; i < NA; i++) { let m = 99, hit = 0; for (let e = -1; e <= 1; e++) for (let f = -1; f <= 1; f++) { const kk = k + e; if (kk < 0 || kk >= NY) continue; const v = S[kk * NA + (i + f + NA) % NA]; if (v < 98) { hit++; m = Math.min(m, v); } } T[k * NA + i] = hit >= 4 ? m : 99; }
  const g = skin.clone(), q = g.attributes.position, HO = V3(0, 1.578, -0.008), HS = 0.0555; let moved = 0;
  for (let i = 0; i < q.count; i++) { const x = (q.getX(i) - HO.x) / HS - cx, y = (q.getY(i) - HO.y) / HS, z = (q.getZ(i) - HO.z) / HS - cz, k = Math.floor((y - y0) / dy); if (k < 0 || k >= NY) continue; const R0 = T[k * NA + (Math.round((Math.atan2(x, z) / TAU + 1) * NA) % NA)]; if (R0 > 98) continue; const r = Math.hypot(x, z), to = R0 - 0.09; if (r <= to) continue; const f = to / r; q.setX(i, HO.x + (x * f + cx) * HS); q.setZ(i, HO.z + (z * f + cz) * HS); moved++; }
  g.userData = { moved }; return (face[K] = g); }
// what a hat covers is left off (a thick head of hair would stand through the crown); once the hat's off, all of it shows
function hairUnderHat(ch, mat, lady) { const h = ch.hat, m = h.children[0], c = Math.cos(h.rotation.x), t = -Math.sin(h.rotation.x) / c; // the underside of the brim: y = a + t z
  mat.userData.H.brim.value.set(h.position.y + (m.position.y - 0.03) / c - t * h.position.z + 0.07, t, lady ? 0 : 1); }
// ---- a felt or straw hat, its ribbon and its sweatband: one piece, told apart by aPart ----
function hatMat(spec) {
  const straw = spec.kind === "boater", m = new THREE.MeshPhysicalMaterial({ normalMap: clothTex("felt", 1.2), roughness: 0.95, side: THREE.DoubleSide, normalScale: new THREE.Vector2(straw ? 0.2 : 1.2, straw ? 0.2 : 1.2), specularIntensity: straw ? 0.7 : 0.35, sheen: straw ? 0 : 0.35, sheenRoughness: 0.5, sheenColor: new THREE.Color(0.16, 0.14, 0.12) });
  const U = { feltC: { value: dye(spec.color || 0x6b5236).multiplyScalar(1.25) }, bandC: { value: dye(spec.band || 0x24170f) }, straw: { value: straw ? 1 : 0 } };
  m.onBeforeCompile = sh => { Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute float aPart, aAO; varying float vPart, vAO; varying vec3 vHQ;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvPart = aPart; vAO = aAO; vHQ = position;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform vec3 feltC, bandC; uniform float straw; varying float vPart, vAO; varying vec3 vHQ; float hrB = 0.0;\n" + LEAN_GLSL + CLOTH_GLSL)
      .replace("#include <map_fragment>", `#include <map_fragment>
        float hb = step(20.5, vPart) * step(vPart, 21.5), hs = step(21.5, vPart), r = length(vHQ.xz), n1 = cn3(vHQ * 1.7 + 3.0), n2 = cn3(vHQ * 5.3);
        vec3 hc = feltC * mix(0.78, 1.16, n1 * 0.6 + n2 * 0.4);
        hc = mix(hc, hc * 0.55 + vec3(0.006, 0.0045, 0.003), smoothstep(0.35, 0.0, vHQ.y) * smoothstep(0.5, 0.8, n1 + 0.2) * step(r, 2.4) * (1.0 - straw)); // sweat soaked up from the band
        hc = mix(hc, vec3(0.27, 0.19, 0.12), (0.25 * smoothstep(2.2, 3.6, r) + 0.18 * smoothstep(1.4, 2.2, vHQ.y)) * (0.4 + 0.8 * n2) * (1.0 - straw)); // the road's dust on the brim and crown
        if (straw > 0.5) { float a = atan(vHQ.x, vHQ.z), w = vHQ.y > 0.12 && r < 2.6 ? vHQ.y * 5.5 : r * 5.5, st = sin(w * 6.283) * 0.5 + 0.5, pl = sin(a * 190.0 + floor(w) * 3.14) * 0.5 + 0.5; hc *= 0.62 + 0.3 * st + 0.22 * pl; }
        vec3 clT = texture2D(normalMap, vUv).xyz; diffuseColor.rgb *= hc * 1.1 * mix(1.0, clT.z * 1.667, straw > 0.5 ? 0.4 : 1.6); hrB = max(hb, hs);
        if (hb > 0.5) diffuseColor.rgb = bandC * (0.8 + 0.4 * abs(sin(vHQ.y * 60.0)));
        if (hs > 0.5) diffuseColor.rgb = vec3(0.085, 0.04, 0.02);
        diffuseColor.rgb *= mix(0.45, 1.0, vAO);`)
      .replace("#include <normal_fragment_maps>", CLOTH_NORMAL("(clT.xy * 2.0 - 1.0) * normalScale * (1.0 - hrB)"))
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(mix(roughnessFactor, 0.7, straw), 0.5, hrB);")
      .replace("#include <aomap_fragment>", "#include <aomap_fragment>\n{ float o = mix(0.3, 1.0, vAO); reflectedLight.indirectDiffuse *= o; reflectedLight.indirectSpecular *= o * o; }"); };
  m.customProgramCacheKey = () => "gulchHat"; return m;
}
// ---- holster and gun butt, spurs, the cord at the hood's neck, the rope at his wrists ----
let KIT_MAT = null;
function kitMat() { if (KIT_MAT) return KIT_MAT;
  const m = KIT_MAT = new THREE.MeshStandardMaterial({ map: hideTex(1.4).map, normalMap: hideTex(1.4).normalMap, roughness: 0.6, side: THREE.DoubleSide });
  m.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute float aPart, aAO; varying float vPart, vAO;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvPart = aPart; vAO = aAO;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vPart, vAO; float kW = 0.0, kM = 0.0;")
      .replace("#include <map_fragment>", `#include <map_fragment>
        kW = step(26.5, vPart) * step(vPart, 27.5); kM = step(27.5, vPart);
        vec3 lc = diffuseColor.rgb * vec3(0.27, 0.12, 0.055) * 1.6; diffuseColor.rgb = kM > 0.5 ? vec3(0.44, 0.42, 0.39) * (0.6 + 0.8 * diffuseColor.r) : kW > 0.5 ? vec3(0.17, 0.075, 0.035) * (0.7 + 1.2 * diffuseColor.r) : lc; diffuseColor.rgb *= mix(0.4, 1.0, vAO);`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = kM > 0.5 ? 0.36 : kW > 0.5 ? 0.38 : 0.62;").replace("#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\nmetalnessFactor = kM;"); };
  m.customProgramCacheKey = () => "gulchKit"; return m; }
let CORD_MAT = null;
function cordMat() { if (CORD_MAT) return CORD_MAT; const m = CORD_MAT = MAT.rope.clone(); m.onBeforeCompile = MAT.rope.onBeforeCompile; return m; }
// ---- put on a head: hair, beard, hat, hood, bandana ----
function dressHead(ch, spec) {
  const W = FACES.wear, head = ch.head, U = ch.skin.userData.U, face = ch.face.name, hairC = spec.skin && spec.skin.hair || 0x2a1d14, cast = o => (o.userData.cast = true, o);
  if (spec.hat) { const H = spec.hat, hat = new THREE.Group(), kind = H.kind || "cattle", m = cast(new THREE.Mesh(W["hat_" + kind + (spec.lod && R.tier !== "ultra" ? "_l" : "")], hatMat(H)));
    m.position.set(-0.08, -0.31, 0.07); hat.add(m); hat.position.set(0, H.y || 2.95, 0.05); hat.rotation.x = H.tilt ?? -0.08; head.add(hat); ch.hat = hat; }
  if (spec.hairStyle === true && !W.lady) W.lady = womanHair(); const kind = spec.hairStyle === true ? "lady" : spec.hairStyle || (spec.hat ? "hair_m1" : spec.hood ? null : null);
  if (kind) { const mat = strandMat(hairC, kind === "lady", U), h = new THREE.Mesh(W[kind], mat); head.add(h); ch.hair = h;
    if (spec.hat) { const y0 = ch.hat.position.y, B = mat.userData.H.brim.value; hairUnderHat(ch, mat, kind === "lady"); const on = B.x; h.onBeforeRender = () => { B.x = ch.hat.parent === head && ch.hat.visible && ch.hat.position.y < y0 + 0.2 ? on : 9; }; } }
  const b = spec.beard === false || spec.hood || spec.mask ? null : spec.beard && BEARD_OF[face]; if (b && W[b]) { const m = new THREE.Mesh(W[b], strandMat(spec.beard === true ? hairC : spec.beard, false, U)); head.add(m); ch.beard = m; }
  if (spec.hood) { const h = cast(new THREE.Mesh(W.hood, hoodMat())); head.add(h); ch.hood = h; head.add(new THREE.Mesh(W.hoodcord, cordMat())); }
  if (spec.mask) { const mm = bandanaMat(spec.mask), MU = mm.userData.U; ch.maskTalk = MU.talk; ch.maskU = MU; head.add(cast(new THREE.Mesh(maskGeo(ch.face), mm)), new THREE.Mesh(W.knot, mm)); }
}
function dressKit(ch, spec) { const W = FACES.wear, one = V3(0, 0, 0);
  if (spec.gun) attachBone(ch, "RightUpLeg", new THREE.Mesh(W.holster, kitMat()), V3(-0.158, 0.985, 0.0), 1, new THREE.Euler(0, 0, -0.08));
  if (spec.spurs) for (const s of ["Left", "Right"]) attachBone(ch, s + "Foot", new THREE.Mesh(W.spur, kitMat()), V3(s === "Left" ? 0.082 : -0.082, 0.062, -0.07), 1);
  if (spec.bound) for (const s of ["Left", "Right"]) attachBone(ch, s + "Hand", new THREE.Mesh(W.wrist, cordMat()), V3(s === "Left" ? 0.69 : -0.69, 1.438, -0.05), 1);
}
