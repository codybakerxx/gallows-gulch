# a light copy of the owner's revolver for hands seen from across the street and for shadows: RevolverLow.glb-like base64-free .bin glb with colour, metal and roughness per vertex
# also: Revolver.glb thinned to about 60,000 triangles where the eye can't tell
import json, struct, sys, numpy as np, io, subprocess
from PIL import Image
src, dstLow, dstMain, target_low, keep = sys.argv[1], sys.argv[2], sys.argv[3], int(sys.argv[4]), float(sys.argv[5])
b = open(src, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; J = json.loads(b[20:20 + n]); o = 20 + n; BIN = b[o + 8:o + 8 + struct.unpack('<I', b[o:o + 4])[0]]
CT = {5122: np.int16, 5120: np.int8, 5123: np.uint16, 5125: np.uint32}; NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}
def acc(i):
    a = J['accessors'][i]; bv = J['bufferViews'][a['bufferView']]; dt = np.dtype(CT[a['componentType']]); nc = NC[a['type']]; st = bv.get('byteStride') or dt.itemsize * nc
    raw = np.frombuffer(BIN, np.uint8, count=bv['byteLength'], offset=bv['byteOffset']).reshape(-1, st)[:, :dt.itemsize * nc].copy(); return raw.reshape(-1).view(dt).reshape(-1, nc)
imgs = [Image.open(io.BytesIO(BIN[J['bufferViews'][i['bufferView']]['byteOffset']:][:J['bufferViews'][i['bufferView']]['byteLength']])).convert('RGB') for i in J['images']]
tx = lambda t: imgs[J['textures'][t['index']]['source']]
nodes = J['nodes']; parts = []
def walk(i, off):
    nd = nodes[i]; off = off + np.array(nd.get('translation', [0, 0, 0])); 
    if 'mesh' in nd:
        for p in J['meshes'][nd['mesh']]['primitives']:
            A = p['attributes']; e = p['extras']; P = acc(A['POSITION']) * nd['scale'][0] + off; N = acc(A['NORMAL']) / 127.; uv = np.array(e['uvo']) + np.array(e['uvs']) * acc(A['TEXCOORD_0']) / 32767.; ao = acc(A['TEXCOORD_1']) / 65535.
            parts.append((p['material'], P, N, uv, ao, acc(p['indices']).reshape(-1, 3).astype(np.int64), nd['name']))
    for c in nd.get('children', []): walk(c, off)
walk(J['scenes'][0]['nodes'][0], np.zeros(3))
def samp(im, uv): a = np.asarray(im).astype(np.float64) / 255; h, w = a.shape[:2]; x = (np.mod(uv[:, 0], 1) * w).astype(int) % w; y = (np.mod(uv[:, 1], 1) * h).astype(int) % h; return a[y, x]
Ps, Cs, Ms, Is, base = [], [], [], [], 0; aoI = None
for m, P, N, uv, ao, I, nm in parts:
    M = J['materials'][m]; pb = M['pbrMetallicRoughness']; aoI = tx(M['occlusionTexture']); a = samp(aoI, np.clip(ao, 0, .9999))[:, 0]
    if 'baseColorTexture' in pb: c = np.repeat((np.asarray(tx(pb['baseColorTexture'])).astype(np.float64) / 255).reshape(-1, 3).mean(0)[None] ** 2.2, len(P), 0)
    else: c = np.repeat(np.array(pb['baseColorFactor'][:3])[None], len(P), 0)
    if 'metallicRoughnessTexture' in pb: mr = (np.asarray(tx(pb['metallicRoughnessTexture'])).astype(np.float64) / 255).reshape(-1, 3).mean(0); r, me = mr[1], mr[2]
    else: r, me = pb.get('roughnessFactor', 1), pb.get('metallicFactor', 1)
    print(nm, M['name'], np.round(c[0], 3), round(r, 2), round(me, 2), len(I)); Ps.append(P); Cs.append(c * (0.35 + .65 * a[:, None])); Ms.append(np.stack([np.full(len(P), r), np.full(len(P), me)], 1)); Is.append(I + base); base += len(P)
P, C, M, I = map(np.concatenate, (Ps, Cs, Ms, Is))
# weld by place and material
k = np.concatenate([np.round(P / 2e-5), np.round(M * 50)], 1).astype(np.int64); _, u, inv = np.unique(k, axis=0, return_index=True, return_inverse=True); inv = inv.ravel(); P, C, M = P[u], C[u], M[u]; I = inv[I]; I = I[(I[:, 0] != I[:, 1]) & (I[:, 1] != I[:, 2]) & (I[:, 0] != I[:, 2])]
P.astype(np.float32).tofile('/tmp/rv.bin'); I.astype(np.uint32).tofile('/tmp/ri.bin'); open('/tmp/r.mjs', 'w').write('''import { createRequire } from "module"; import fs from "fs"; const rq = createRequire("/home/claude/mo/x.js"); const { MeshoptSimplifier: M } = await import("file:///home/claude/mo/node_modules/meshoptimizer/index.js").catch(() => rq("meshoptimizer")); await M.ready;
const f = p => { const b = fs.readFileSync(p); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); }; const V = new Float32Array(f("/tmp/rv.bin")), I = new Uint32Array(f("/tmp/ri.bin")); const [x, e] = M.simplifySloppy && process.argv[3] ? M.simplifySloppy(I, V, 3, null, +process.argv[2] * 3, 1) : M.simplify(I, V, 3, +process.argv[2] * 3, 1, ["Prune", "Permissive"]); console.log(x.length / 3, e); fs.writeFileSync("/tmp/ro.bin", Buffer.from(Uint32Array.from(x).buffer));''')
print(subprocess.run(['node', '/tmp/r.mjs', str(target_low)], capture_output=True, text=True)); T = np.fromfile('/tmp/ro.bin', np.uint32).reshape(-1, 3)
used, t = np.unique(T, return_inverse=True); t = t.reshape(-1, 3); P, C, M = P[used], C[used], M[used]
# normals: split where faces meet at more than 40 degrees
fn = np.cross(P[t[:, 1]] - P[t[:, 0]], P[t[:, 2]] - P[t[:, 0]]); ar = np.linalg.norm(fn, axis=1, keepdims=True); fu = fn / np.maximum(ar, 1e-12)
inc = [[] for _ in P]; [inc[v].append(f) for f in range(len(t)) for v in t[f]]; out = {}; VP, VN, VC, VM, VI = [], [], [], [], []
for f in range(len(t)):
    for v in t[f]:
        nb = [g for g in inc[v] if fu[g] @ fu[f] > .77]; q = fn[nb].sum(0); q /= max(np.linalg.norm(q), 1e-12); key = (v, *np.round(q * 60).astype(int))
        if key not in out: out[key] = len(VP); VP.append(P[v]); VN.append(q); VC.append(C[v]); VM.append(M[v])
        VI.append(out[key])
VP, VN, VC, VM = map(np.array, (VP, VN, VC, VM)); print('low', len(VP), len(VI) // 3)
# in the game's frame: barrel along +z, bore on (0, .035), muzzle at .2 (12v)
S = .9; G = np.stack([-VP[:, 2] * -1, VP[:, 1], VP[:, 0]], 1); G = np.stack([-VP[:, 2], VP[:, 1], VP[:, 0]], 1) * S + np.array([0, .035 - .0593 * S, .2 - .2749 * S]); GN = np.stack([-VN[:, 2], VN[:, 1], VN[:, 0]], 1)
lo, hi = G.min(0), G.max(0); print(lo, hi); sc = (hi - lo).max() / 65000; ctr = (lo + hi) / 2


# written as a plain glTF binary: POSITION int16 (the node's scale and place), NORMAL int8, COLOR_0 (linear colour's square root), _RM (roughness, metal)
def glb(path):
    out = bytearray(); V = []; A = []
    def put(a, tgt, stride=None): 
        while len(out) % 4: out.append(0)
        V.append({'buffer': 0, 'byteOffset': len(out), 'byteLength': a.nbytes, 'target': tgt, **({'byteStride': stride} if stride else {})}); out.extend(a.tobytes()); return len(V) - 1
    n = len(VP); q = np.zeros((n, 4), '<i2'); q[:, :3] = np.round((G - ctr) / sc); nn = np.zeros((n, 4), 'i1'); nn[:, :3] = np.round(GN * 127); cc = np.full((n, 4), 255, 'u1'); cc[:, :3] = np.round(np.clip(VC, 0, 1) ** .5 * 255); rm = np.zeros((n, 4), 'u1'); rm[:, :2] = np.round(np.clip(VM, 0, 1) * 255)
    A += [{'bufferView': put(q, 34962, 8), 'componentType': 5122, 'count': n, 'type': 'VEC3', 'min': q[:, :3].min(0).tolist(), 'max': q[:, :3].max(0).tolist()}, {'bufferView': put(nn, 34962, 4), 'componentType': 5120, 'normalized': True, 'count': n, 'type': 'VEC3'},
          {'bufferView': put(cc, 34962, 4), 'componentType': 5121, 'normalized': True, 'count': n, 'type': 'VEC4'}, {'bufferView': put(rm, 34962, 4), 'componentType': 5121, 'normalized': True, 'count': n, 'type': 'VEC4'}, {'bufferView': put(np.array(VI, '<u2'), 34963), 'componentType': 5123, 'count': len(VI), 'type': 'SCALAR'}]
    js = {'asset': {'version': '2.0', 'generator': 'gallows-gulch art/revlow.py'}, 'extensionsUsed': ['KHR_mesh_quantization'], 'extensionsRequired': ['KHR_mesh_quantization'], 'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [{'name': 'RevolverLow', 'mesh': 0, 'translation': ctr.tolist(), 'scale': [sc] * 3}],
          'meshes': [{'primitives': [{'attributes': {'POSITION': 0, 'NORMAL': 1, 'COLOR_0': 2, '_RM': 3}, 'indices': 4}]}], 'accessors': A, 'bufferViews': V, 'buffers': [{'byteLength': len(out)}]}
    s = json.dumps(js, separators=(',', ':')).encode(); s += b' ' * (-len(s) % 4)
    while len(out) % 4: out.append(0)
    open(path, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(s) + len(out)) + struct.pack('<I4s', len(s), b'JSON') + s + struct.pack('<I4s', len(out), b'BIN\0') + bytes(out))
glb(dstLow)
