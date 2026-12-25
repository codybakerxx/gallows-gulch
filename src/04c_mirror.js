// ---------- REFLECTIONS (v58) ----------
// Glass, water and polished metal mirror the town, not only the sky. The street is drawn once into the six faces of a cube from its middle
// and what a surface sees is found by following the mirrored ray out to the street's
// walls and ground, so a shop window shows the fronts across the way from where it stands
const MIRROR = { cam: null, rt: null, out: null, on: true, mats: [], at: new THREE.Vector4(0, 0, 0, 0), box: new THREE.Vector4(), size: { ultra: 256, high: 256, medium: 256, low: 0 } };
const MIRROR_GLSL = `
  #ifdef MIRROR_BOX
    uniform vec4 mirrorAt, mirrorBox; // where the picture was taken, and whether it's in use; the street's half length and half width, and which way it runs (x, z)
    vec3 mirrorDir( vec3 d ) {
      if ( mirrorAt.w < 0.5 ) return d;
      vec3 p = cameraPosition + ( vec4( - vViewPosition, 0.0 ) * viewMatrix ).xyz - mirrorAt.xyz; vec2 a = mirrorBox.zw, s = vec2( - a.y, a.x );
      vec3 P = vec3( dot( p.xz, a ), p.y, dot( p.xz, s ) ), D = vec3( dot( d.xz, a ), d.y, dot( d.xz, s ) );
      D += vec3( equal( D, vec3( 0.0 ) ) ) * 1e-5; float tx = ( sign( D.x ) * mirrorBox.x - P.x ) / D.x, tz = ( sign( D.z ) * mirrorBox.y - P.z ) / D.z, t = min( tx, tz );
      if ( D.y < 0.0 ) t = min( t, ( - mirrorAt.y - P.y ) / D.y );
      if ( t <= 0.0 ) return d;
      vec3 q = P + D * t; q = mix( normalize( q ), normalize( D ), smoothstep( 5.5, 8.0, q.y + mirrorAt.y ) ); // (over the roofs it's the sky, far away)
      return vec3( q.x * a.x + q.z * s.x, q.y, q.x * a.y + q.z * s.y );
    }
  #endif
`;
function patchMirror() { // (before anything's compiled)
  const C = THREE.ShaderChunk, a = "reflectVec = inverseTransformDirection( reflectVec, viewMatrix );"; let e = C.envmap_physical_pars_fragment; if (!e.includes(a)) { console.warn("mirror patch skipped"); return; }
  C.envmap_physical_pars_fragment = MIRROR_GLSL + e.replace(a, a + "\n#ifdef MIRROR_BOX\nreflectVec = mirrorDir( reflectVec );\n#endif");
  for (const k of ["standard", "physical"]) Object.assign(THREE.ShaderLib[k].uniforms, { mirrorAt: { value: MIRROR.at }, mirrorBox: { value: MIRROR.box } }); MIRROR.at.clone = () => MIRROR.at; MIRROR.box.clone = () => MIRROR.box; // (shared by all)
}
// a material that mirrors the street
function mirrored(m) { if (!MIRROR.size[R.tier] || m.userData.mirror === m.uuid) return m; m.defines = Object.assign({}, m.defines, { MIRROR_BOX: "" }); m.userData.mirror = m.uuid; MIRROR.mats.push(m); if (MIRROR.out && MIRROR.on) m.envMap = MIRROR.out.texture; return m; }
// v59: the light has only one way to go, from the last of the day to dusk. So the sky's light and the street are both drawn at four points
// along that way behind the loading screen, and in play the two nearest are mixed: smoother than the steps it went in before, and
// nothing has to be drawn afresh while you're playing
const GLOW = { at: [0, 0.34, 0.67, 1], sky: [], street: [], d: -9, sc: null, cam: null, u: null };
function mirrorInit() {
  const S = MIRROR.size[R.tier], r = R.renderer, M = MIRROR, d0 = STATE.dusk;
  if (S) { const [x, z] = streetPt(16, 0), y = groundVis(x, z) + 2.3;
    M.rt = new THREE.WebGLCubeRenderTarget(S, { type: THREE.HalfFloatType }); const c = M.cam = new THREE.CubeCamera(0.2, 2500, M.rt); c.layers.set(4); c.position.set(x, y, z); c.updateMatrixWorld(true);
    M.at.set(x, y, z, 0); M.box.set(44, 11.6, STREET.a[0], STREET.a[1]); R.scene.traverse(o => { if (o.isLight) o.layers.enable(4); }); }
  const lit = d => { STATE.dusk = d; setDusk(d); setTownLights(d); setLanterns(d); FAR.dirty = true; }, env = R.scene.environment;
  GLOW.at.forEach((d, i) => { lit(d); SKY.uniforms.bake.value = 1; GLOW.sky[i] = SKY.pmrem.fromScene(SKY.scene, 0, 0.1, 100); SKY.uniforms.bake.value = 0; R.scene.environment = GLOW.sky[i].texture; if (!S) return;
    renderFrame(T); mirrorDraw(); GLOW.street[i] = SKY.pmrem.fromCubemap(M.rt.texture); if (!M.out) M.out = SKY.pmrem.fromCubemap(M.rt.texture); for (const m of M.mats) m.envMap = GLOW.street[i].texture; });
  R.scene.environment = env; for (const m of M.mats) m.envMap = M.out ? M.out.texture : null; if (M.rt) { M.rt.dispose(); M.rt = null; } SKY.pmrem.dispose(); // (what they were made with isn't needed again)
  GLOW.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); GLOW.sc = new THREE.Scene(); GLOW.u = { a: { value: null }, b: { value: null }, k: { value: 0 } };
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: GLOW.u, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }",
    fragmentShader: "uniform sampler2D a, b; uniform float k; varying vec2 vUv; void main() { gl_FragColor = mix( texture2D( a, vUv ), texture2D( b, vUv ), k ); }" })); q.frustumCulled = false; GLOW.sc.add(q);
  lit(d0); SKY.lastSet = d0;
}
function mirrorDraw() { // the street, all round
  const M = MIRROR, r = R.renderer, rt = r.getRenderTarget(), au = r.shadowMap.autoUpdate, f = SKY.mesh.position.clone(); r.shadowMap.autoUpdate = false; SKY.mesh.position.copy(M.cam.position); SKY.mesh.updateMatrixWorld();
  for (let i = 0; i < 6; i++) { r.setRenderTarget(M.rt, i); r.clear(); r.render(R.scene, M.cam.children[i]); }
  SKY.mesh.position.copy(f); SKY.mesh.updateMatrixWorld(); r.shadowMap.autoUpdate = au; r.setRenderTarget(rt);
}
// the light and the reflections at dusk d, mixed from the two nearest
function glowSet(d) {
  const G = GLOW, A = G.at; if (!G.u || Math.abs(d - G.d) < 0.006) return; G.d = d; let i = 0; while (i < A.length - 2 && d > A[i + 1]) i++;
  const r = R.renderer, rt = r.getRenderTarget(); G.u.k.value = clamp((d - A[i]) / (A[i + 1] - A[i]), 0, 1);
  for (const [out, set] of [[SKY.envRT, G.sky], [MIRROR.out, G.street]]) if (out && set.length) { G.u.a.value = set[i].texture; G.u.b.value = set[i + 1].texture; r.setRenderTarget(out); r.render(G.sc, G.cam); }
  G.u.a.value = G.u.b.value = null; r.setRenderTarget(rt);
}
// each frame: away from town (the getaway, the range) it's the sky alone
function updateMirror() {
  const M = MIRROR; if (!M.out) return; const on = !CHASE.on && !(RANGE.on); M.at.w = on ? 1 : 0;
  if (on !== M.on) { M.on = on; for (const m of M.mats) m.envMap = on ? M.out.texture : null; }
}
