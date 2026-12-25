import { MeshoptSimplifier as M } from "meshoptimizer"; import fs from "fs"; await M.ready;
const f = p => { const b = fs.readFileSync(p); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
const V = new Float32Array(f("/tmp/hv.bin")), I = new Uint32Array(f("/tmp/hf.bin")), n = V.length / 3, UV = fs.existsSync("/tmp/huv.bin") ? new Float32Array(f("/tmp/huv.bin")) : null;
const lock = new Uint8Array(n), near = (x, y, z, cx, cy, rx, ry) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 1;
for (const [name, target, k] of [["a", 7000, 1.15], ["b", 3200, 0], ["c", 1500, 0]]) { lock.fill(0);
  if (k) for (let i = 0; i < n; i++) { const x = V[i * 3], y = V[i * 3 + 1], z = V[i * 3 + 2]; if (z > 1.5 && (near(x, y, z, -0.72, 1.63, 0.34 * k, 0.16 * k) || near(x, y, z, 0.53, 1.63, 0.34 * k, 0.16 * k) || near(x, y, z, -0.06, 0.44, 0.44, 0.05))) lock[i] = 1; }
  const [idx, err] = M.simplifyWithAttributes(I, V, 3, UV || new Float32Array(n), UV ? 2 : 1, UV ? [0.6, 0.6] : [0], lock, target * 3, 1.0, []);
  fs.writeFileSync(`/tmp/lod_${name}.bin`, Buffer.from(Uint16Array.from(idx).buffer)); console.log(name, idx.length / 3, err, new Set(idx).size); }
