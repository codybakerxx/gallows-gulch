// ---------- LONG SHADOWS (v58) ----------
// The sun's own shadow map is sharp but only 30 m across. A second, wide one takes in the whole town: it holds the things that never move
// (buildings, rocks, plants, the gallows), so it's drawn once, and again only when the sun drops or the view moves on. Where the near one
// ends, every lit surface (and the dusty air) reads the wide one instead
const SUN_AT = 150, SUN_FAR = 240; // (how far up the light the near map's camera stands, and how far it sees: the church's spire is in it)
const FAR = { light: null, tex: null, m: new Float32Array(16), v: new THREE.Vector4(1, 1, 1, 0.16), at: new THREE.Vector3(1e9, 0, 0), dusk: -9, t: -9, on: false, dirty: true, half: 90, lo: -14, hi: 32 };
// (its picture and its place in space are shared by every material: see HAZE in 05_sky)
function patchFar(tier) {
  const S = tier === "ultra" || tier === "high" ? 2048 : 1024, L = FAR.light = new THREE.DirectionalLight(0xffffff, 1), sh = L.shadow, n = tier === "ultra" ? 10 : tier === "high" ? 8 : tier === "medium" ? 6 : 4;
  sh.mapSize.set(S, S); const c = sh.camera; c.left = -FAR.half; c.right = FAR.half; c.bottom = FAR.lo; c.top = FAR.hi; c.near = 1; c.far = 520; c.updateProjectionMatrix();
  sh.map = new THREE.WebGLRenderTarget(S, S, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); FAR.tex = sh.map.texture; FAR.tex.clone = () => FAR.tex; // (one picture for all: three clones the textures in a shader's stock settings)
  FAR.m.fill(0); FAR.m[12] = FAR.m[13] = 9; // (nothing's drawn yet: everywhere's past its edge)
  FAR.v.set(1 / (FAR.hi - FAR.lo), 1 / (FAR.half * 2), 0, 0.3 / 519); // (metres to its own measure, up and across; how far a surface stands off itself)
  const C = THREE.ShaderChunk, src = C.shadowmap_pars_fragment, g = src.indexOf("float getShadow("), r = src.indexOf("return shadow;", g);
  C.shadowmap_pars_fragment = src.slice(0, g) + `uniform sampler2D farShade; uniform mat4 farMat; uniform vec4 farV;
    float farShadow( vec3 nc ) {
      vec3 q = ( farMat * vec4( nc, 1.0 ) ).xyz; vec2 e = min( q.xy, 1.0 - q.xy ); float ins = smoothstep( 0.0, 0.04, min( e.x, e.y ) );
      if ( ins <= 0.0 || q.z >= 1.0 || q.z <= 0.0 ) return 1.0;
      float rot = 6.2832 * fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ), s = 0.0;
      for ( int i = 0; i < ${n}; i ++ ) { float an = float( i ) * 2.39996 + rot;
        s += step( q.z - farV.w, unpackRGBAToDepth( texture2D( farShade, q.xy + vec2( cos( an ), sin( an ) ) * sqrt( ( float( i ) + 0.5 ) / ${n}.0 ) * 0.17 * farV.yx ) ) ); }
      return mix( 1.0, s / ${n}.0, ins );
    }
    ` + src.slice(g, r) + `{ vec2 ne = abs( shadowCoord.xy - 0.5 ) * 2.0; float k = shadowCoord.z > 1.0 || shadowCoord.z < 0.0 ? 1.0 : smoothstep( 0.84, 0.98, max( ne.x, ne.y ) );
      if ( k > 0.0 ) shadow = mix( shadow, farShadow( shadowCoord.xyz ), k ); }
    ` + src.slice(r);
  for (const k in THREE.ShaderLib) if (THREE.ShaderLib[k].uniforms.directionalShadowMap) Object.assign(THREE.ShaderLib[k].uniforms, { farShade: { value: FAR.tex }, farMat: { value: FAR.m }, farV: { value: FAR.v } });
  // drawn with the near one, from inside the scene's own pass (three keeps its lights to itself)
  const SM = R.renderer.shadowMap, base = SM.render, cam = new THREE.PerspectiveCamera(); cam.layers.set(3);
  SM.render = function (lights, scene, camera) {
    if (!lights.length || scene !== R.scene || !SKY.sun) { base.call(this, lights, scene, camera); return; }
    leanSwap(0.012); if (CHASE.on || !LEAN.n) base.call(this, lights, scene, camera); else leanNear(this, base, lights, scene, camera, cam); // (what stands still is kept from frame to frame: 04e)
    if (FAR.due) { FAR.due = false; leanSwap(0.05); base.call(this, [L], scene, cam); FAR.on = true; } leanSwap(-1);
    if (FAR.on) _shm.copy(SKY.sun.shadow.matrix).invert().premultiply(L.shadow.matrix).toArray(FAR.m);
  };
}
const _shm = new THREE.Matrix4(), _shp = new THREE.Vector3(), _shq = new THREE.Vector3();
// what stands still casts in the wide one (a second look round, late in the loading, finds what was built after)
function markStill(root, skip) { root.traverse(o => { if (!o.isMesh && !o.isLine) return; for (let p = o; p && p !== root.parent; p = p.parent) if (p.userData.dyn || (skip && skip.has(p))) return; if (o.castShadow) o.layers.enable(3); o.layers.enable(4); /* (and shows in the shop windows: 04c) */ }); FAR.dirty = true; }
// each frame, before the scene's drawn: the near shadows stay on the gallows while you're about it, and go where you look once you're off;
// moved only by whole dots of the map, so that no edge crawls
function aimSun(t) {
  const S = SKY.sun; if (!S || CHASE.on) return; const cam = R.camera, d = SKY.sunDir, l = hyp2(d.x, d.z) || 1, hx = d.x / l, hz = d.z / l, sinE = Math.max(0.02, d.y);
  cam.getWorldDirection(_shq); _shp.copy(cam.position).addScaledVector(_shq, 9 * hyp2(_shq.x, _shq.z)); const dx = _shp.x + 1.2, dz = _shp.z + 3.2;
  const tx = 30 / S.shadow.mapSize.x, ease = (v, r) => Math.sign(v) * Math.max(0, Math.abs(v) - r), a = Math.round(ease(dx * hz - dz * hx, 7) / tx) * tx, b = Math.round(ease(dx * hx + dz * hz, 45) * sinE / tx) * tx / sinE;
  const px = -1.2 + hz * a + hx * b, pz = -3.2 - hx * a + hz * b; S.target.position.set(px, 0, pz); S.position.copy(S.target.position).addScaledVector(d, SUN_AT); S.target.updateMatrixWorld();
  // the wide one
  const cx = Math.round(px / 40) * 40, cz = Math.round(pz / 40) * 40, moved = Math.abs(cx - FAR.at.x) + Math.abs(cz - FAR.at.z) > 1, sunk = Math.abs(SKY.dusk - FAR.dusk);
  if (FAR.light && (moved || FAR.dirty || sunk > 0.05 || (sunk > 0.004 && t - FAR.t > 0.35))) { FAR.at.set(cx, 0, cz); FAR.dusk = SKY.dusk; FAR.t = t; if (FAR.dirty) LEAN.n++; FAR.dirty = false; FAR.due = true;
    const L = FAR.light; L.target.position.copy(FAR.at); L.position.copy(FAR.at).addScaledVector(d, 300); L.updateMatrixWorld(); L.target.updateMatrixWorld(); }
}
