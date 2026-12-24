// ---------- CHARACTER GEOMETRY: clothes cut and draped on a real body, then worn by the mocap skeleton (bind space, metres) ----------
const CHAR = { gltf: null, clips: {}, add: {}, bind: {}, boneIdx: {}, boneInv: {}, partGeo: {}, headGeo: null, headTex: {}, bodyCache: {}, wear: null };
// people.glb: garments simulated as cloth over a body in Blender (see ASSETS.md), each at two sizes ("_l" for townsfolk further off).
// aPart says what a point is made of: 0 shirt, 1 trousers, 2 coat, 3 vest, 4 boots, 5 belt and braces, 6 skirt, 7 kerchief, 8 skin, 9 horn buttons, 10 brass
const PARTS = 11;
function readWear(buf, onFace) {
  const dv = new DataView(buf), jl = dv.getUint32(12, true), J = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, jl))), o0 = 28 + jl, out = {};
  const T = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array }, N = { VEC4: 4, VEC2: 2, SCALAR: 1 };
  const raw = i => { const a = J.accessors[i], b = J.bufferViews[a.bufferView]; return new T[a.componentType](buf.slice(o0 + b.byteOffset, o0 + b.byteOffset + b.byteLength), 0, a.count * N[a.type]); };
  for (const m of J.meshes) { const p = m.primitives[0], A = p.attributes, P = raw(A.POSITION);
    if (/^(face|lod)_/.test(m.name)) { if (/^lod_/.test(m.name)) { if (onFace) onFace(m.name, P); continue; } const n = P.length / 4, S = new Float32Array(n * 3); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) S[i * 3 + k] = P[i * 4 + k] / 32767; if (onFace) onFace(m.name, S); continue; }
    const Q = raw(A._NRM), U = raw(A._UV), I = raw(A._SI), W = raw(A._SW), E = raw(A._EX), n = P.length / 4;
    const pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3), uv = new Float32Array(n * 2), si = new Uint16Array(I), sw = new Float32Array(n * 4), part = new Float32Array(n), ao = new Float32Array(n);
    for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) { pos[i * 3 + k] = P[i * 4 + k] / 32767 * 2; nrm[i * 3 + k] = Q[i * 4 + k] / 127; } uv[i * 2] = U[i * 2] / 32767 * 8; uv[i * 2 + 1] = U[i * 2 + 1] / 32767 * 8;
      for (let k = 0; k < 4; k++) sw[i * 4 + k] = W[i * 4 + k] / 255; ao[i] = E[i * 4] / 255; part[i] = E[i * 4 + 1]; }
    const g = new THREE.BufferGeometry(); for (const [k, a, z] of [["position", pos, 3], ["normal", nrm, 3], ["uv", uv, 2], ["skinIndex", si, 4], ["skinWeight", sw, 4], ["aPart", part, 1], ["aAO", ao, 1]]) g.setAttribute(k, new THREE.BufferAttribute(a, z));
    g.setIndex(new THREE.BufferAttribute(raw(p.indices), 1)); out[m.name] = g; }
  return out;
}
// which pieces a person wears; what another garment covers is already cut away
function outfit(t) {
  const L = [];
  if (t.skirt) L.push("shirtf", "t_shirtf", "skirt", "waist", "skinf");
  else if (t.coat) L.push("shirtc", "t_shirtc", "coat", "trousersc", "belt", "skinn");
  else if (t.vest) L.push(t.openCollar ? "shirto" : "shirtv", t.openCollar ? "t_shirto" : "t_shirtv", "vest", "t_vest", "trousers", "beltv", t.openCollar ? "skino" : "skinn");
  else { L.push("shirt", "t_shirt", "trousers", "belt", "skinn"); if (t.braces) L.push("braces"); }
  L.push("boots"); if (t.kerchief) L.push("kerch"); return L;
}
function buildBodyGeo(type, lod) {
  const key = JSON.stringify(type) + (lod ? "|lod" : ""); if (CHAR.bodyCache[key]) return CHAR.bodyCache[key];
  const g = mergeGeos(outfit(type).map(n => ({ geo: CHAR.wear[lod && CHAR.wear[n + "_l"] ? n + "_l" : n] }))); g.clearGroups(); g.computeBoundingSphere(); return (CHAR.bodyCache[key] = g);
}
// keep only triangles whose vertices pass a test; groups for each test in order
function splitGeo(g, tests) {
  const p = g.attributes.position, idx = g.index.array, lists = tests.map(() => []);
  for (let i = 0; i < idx.length; i += 3) {
    for (let t = 0; t < tests.length; t++) { let ok = true; for (let k = 0; k < 3; k++) { const v = idx[i + k]; if (!tests[t](p.getX(v), p.getY(v), p.getZ(v))) { ok = false; break; } } if (ok) { lists[t].push(idx[i], idx[i + 1], idx[i + 2]); break; } }
  }
  const out = new THREE.BufferGeometry(); for (const k in g.attributes) out.setAttribute(k, g.attributes[k]);
  const all = []; let start = 0; lists.forEach((l, i) => { out.addGroup(start, l.length, i); start += l.length; for (const v of l) all.push(v); });
  out.setIndex(all); out.computeBoundingSphere(); return out;
}
