// ---------- SMOKE, DUST AND FLAME (v58) ----------
// A puff used to be soft white dots. Now each is a billow: four different ones, modelled as lumps of vapour in code, each point turned its own
// way, lit by the sun from the side it's on (bright rims against the light, shade on the far side), thinning from its edges in as it ages, and
// fading out into the ground instead of being cut by it.
function billowTex() {
  if (TEX.billow) return TEX.billow; const N = RICH() ? 192 : 96, W = N * 2, h = new Float32Array(W * W), c = document.createElement("canvas"); c.width = c.height = W; const g = c.getContext("2d"), im = g.createImageData(W, W);
  for (let t = 0; t < 4; t++) { const r = rng(90 + t), B = Array.from({ length: 16 }, (_, i) => { const a = r() * TAU, q = i ? 0.12 + 0.38 * Math.sqrt(r()) : 0; return [Math.cos(a) * q, Math.sin(a) * q, i ? 0.16 + r() * 0.2 : 0.42]; });
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let u = x / N * 2 - 1, v = y / N * 2 - 1; const w = tfbm(u * 2.4 + t * 9, v * 2.4, 3) * 0.17, z = tfbm(u * 2.4, v * 2.4 + t * 7 + 40, 3) * 0.17; u += w; v += z; let k = 0; for (const b of B) { const d = 1 - ((u - b[0]) ** 2 + (v - b[1]) ** 2) / (b[2] * b[2]); if (d > 0) k = Math.max(k, Math.sqrt(d) * b[2] * 1.5) + d * b[2] * 0.12; }
      k *= 1 + 0.35 * tfbm(u * 7 + t * 3, v * 7, 3); const e = Math.max(Math.abs(x / N * 2 - 1), Math.abs(y / N * 2 - 1)); h[((t >> 1) * N + y) * W + (t & 1) * N + x] = Math.max(0, k) * smoothstep(0.98, 0.8, e); } }
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const at = (a, b) => h[clamp(b, 0, W - 1) * W + clamp(a, 0, W - 1)], q = at(x, y), dx = (at(x + 2, y) - at(x - 2, y)) * N * 0.11, dy = (at(x, y + 2) - at(x, y - 2)) * N * 0.11, l = 1 / Math.hypot(dx, dy, 0.55), o = (y * W + x) * 4; im.data[o] = 127.5 - dx * l * 127; im.data[o + 1] = 127.5 + dy * l * 127; im.data[o + 2] = Math.min(255, q * 330); im.data[o + 3] = 255; }
  g.putImageData(im, 0, 0); const t = canvasTex(c, false); t.generateMipmaps = true; return TEX.billow = t;
}
const BILLOW = { sun: { value: new THREE.Color() }, sky: { value: new THREE.Color() }, dir: { value: new THREE.Vector3() }, scale: { value: 300 } };
// each frame: where the sun is, and how strong, for everything that hangs in the air
function updateBillows() {
  const S = SKY.sun; BILLOW.dir.value.subVectors(S.position, S.target.position).normalize().transformDirection(R.camera.matrixWorldInverse); BILLOW.sun.value.copy(S.color).multiplyScalar(S.intensity * 0.2); BILLOW.sky.value.copy(SKY.hemi.color).multiplyScalar(0.34 + SKY.hemi.intensity * 0.3);
  BILLOW.scale.value = R.h * R.dpr * 0.5 * R.camera.projectionMatrix.elements[5] * 0.62;
}
// attr: size and alpha for each point (attributes); otherwise one of each for the lot (m.uniforms.uSize, uAlpha). near: fades out this close to the eye
function billowMat(color, { attr = false, near = 0.35, max = 900, floor = 0 } = {}) {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { map: { value: billowTex() }, col: { value: toLin(color) }, sunC: BILLOW.sun, skyC: BILLOW.sky, sunV: BILLOW.dir, scale: BILLOW.scale, uSize: { value: 0.3 }, uAlpha: { value: 1 }, uAge: { value: 0 }, uFloor: { value: floor } },
    vertexShader: `${attr ? "attribute float alpha, size;" : "uniform float uSize, uAlpha;"} uniform float scale, uFloor; varying float vA, vH, vSz; varying vec4 vR; void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0);
      float sz = ${attr ? "size" : "uSize"}, id = float(gl_VertexID), a = id * 2.399 + 0.7; ${attr ? "" : "sz *= 0.65 + 0.7 * fract(id * 0.618);"} vA = ${attr ? "alpha" : "uAlpha"} * smoothstep(${(near * 0.4).toFixed(3)}, ${near.toFixed(3)}, -mv.z); vR = vec4(cos(a), sin(a), mod(id, 2.0), mod(floor(id * 0.5), 2.0)); vH = (modelMatrix * vec4(position, 1.0)).y - uFloor; vSz = sz;
      gl_PointSize = min(sz * scale / max(0.05, -mv.z), ${max.toFixed(1)}); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform sampler2D map; uniform vec3 col, sunC, skyC, sunV; uniform float uAge; varying float vA, vH, vSz; varying vec4 vR; void main() {
      vec2 p = gl_PointCoord - 0.5; p.y = -p.y; vec2 q = vec2(vR.x * p.x + vR.y * p.y, -vR.y * p.x + vR.x * p.y); if (max(abs(q.x), abs(q.y)) > 0.495) discard;
      vec3 t = texture2D(map, (q + 0.5 + vR.zw) * 0.5).xyz; float d = max(0.0, t.z - uAge * 0.42) / (1.0 - uAge * 0.42), a = vA * 0.62 * smoothstep(0.5, 0.06, length(p)) * smoothstep(0.0, 1.0, d) * smoothstep(-0.02, 0.22, (vH + p.y * vSz * 0.62) / max(0.05, vSz)); if (a < 0.006) discard;
      vec2 n0 = t.xy * 2.0 - 1.0, n = vec2(vR.x * n0.x - vR.y * n0.y, vR.y * n0.x + vR.x * n0.y); vec3 N = normalize(vec3(n * 0.42 + p * 1.5, 0.75));
      float l = dot(N, sunV), rim = pow(max(0.0, -sunV.z), 3.0) * (1.0 - smoothstep(0.1, 0.9, d)); // (thin edges glow when the sun is behind)
      gl_FragColor = vec4(col * (sunC * (smoothstep(-0.55, 1.0, l) * 0.9 + rim * 1.6) + skyC * (0.75 + 0.35 * N.y)), a); }` });
}
// the flame at a muzzle: a hot white heart, a ragged tongue ahead of it and thinner ones to the sides, torn by noise
function flameTex() {
  const N = 192, c = document.createElement("canvas"); c.width = c.height = N; const g = c.getContext("2d"), im = g.createImageData(N, N), r = rng(12), T = Array.from({ length: 11 }, (_, k) => [k / 11 * TAU + r() * 0.5, 0.34 + r() * 0.5, 0.1 + r() * 0.13]);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let u = x / N * 2 - 1, v = y / N * 2 - 1; const n = tfbm(u * 4, v * 4, 4); u += n * 0.14; v += tfbm(u * 4 + 30, v * 4, 4) * 0.14; const d = Math.hypot(u, v), a = Math.atan2(v, u); let k = Math.exp(-d * d * 13) * 1.5; for (const [b, L, w] of T) { const da = Math.atan2(Math.sin(a - b), Math.cos(a - b)), s = Math.max(0, 1 - d / L); k += Math.exp(-(da * da) * d * d / (w * w * 0.055 * (0.35 + s))) * s * s * 0.85; }
    k *= clamp(1 + n * 0.9, 0.2, 1.8) * smoothstep(1, 0.8, Math.max(Math.abs(x / N * 2 - 1), Math.abs(y / N * 2 - 1))); const o = (y * N + x) * 4; im.data[o] = Math.min(255, 255 * Math.pow(k, 0.62) * 1.25); im.data[o + 1] = Math.min(255, 255 * Math.pow(k, 1.15) * 0.92); im.data[o + 2] = Math.min(255, 255 * Math.pow(k, 2.3) * 0.62); im.data[o + 3] = 255; }
  g.putImageData(im, 0, 0); return canvasTex(c);
}
