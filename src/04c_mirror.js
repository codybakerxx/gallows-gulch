// ---------- REFLECTIONS (v58) ----------
// Glass, water and polished metal mirror the town, not only the sky. The street is drawn once into the six faces of a cube from its middle
// (again when the light changes, a face a frame), and what a surface sees is found by following the mirrored ray out to the street's
// walls and ground, so a shop window shows the fronts across the way from where it stands
const MIRROR = { cam: null, rt: null, out: null, pm: null, face: -1, dusk: -9, on: true, mats: [], at: new THREE.Vector4(0, 0, 0, 0), box: new THREE.Vector4(), size: { ultra: 256, high: 256, medium: 128, low: 0 } };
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
function mirrorInit() {
  const S = MIRROR.size[R.tier]; if (!S) return; const [x, z] = streetPt(16, 0), y = groundVis(x, z) + 2.3;
  MIRROR.rt = new THREE.WebGLCubeRenderTarget(S, { type: THREE.HalfFloatType }); const c = MIRROR.cam = new THREE.CubeCamera(0.2, 2500, MIRROR.rt); c.layers.set(4); c.position.set(x, y, z); c.updateMatrixWorld(true);
  MIRROR.pm = new THREE.PMREMGenerator(R.renderer); MIRROR.at.set(x, y, z, 0); MIRROR.box.set(44, 11.6, STREET.a[0], STREET.a[1]);
  R.scene.traverse(o => { if (o.isLight) o.layers.enable(4); });
  while (MIRROR.face < 6) mirrorStep();
}
function mirrorStep() { // one face, then the lot blurred for every roughness
  const M = MIRROR, r = R.renderer; if (M.face < 0) { M.face = 0; M.dusk = SKY.dusk; }
  if (M.face < 6) { const rt = r.getRenderTarget(), au = r.shadowMap.autoUpdate, f = SKY.mesh.position.clone(); r.shadowMap.autoUpdate = false; SKY.mesh.position.copy(M.cam.position); SKY.mesh.updateMatrixWorld(); r.setRenderTarget(M.rt, M.face); r.clear(); r.render(R.scene, M.cam.children[M.face]);
    SKY.mesh.position.copy(f); SKY.mesh.updateMatrixWorld(); r.shadowMap.autoUpdate = au; r.setRenderTarget(rt); M.face++; if (M.face < 6 || M.out) return; }
  if (M.out) M.pm.fromCubemap(M.rt.texture, M.out); else { M.out = M.pm.fromCubemap(M.rt.texture); for (const m of M.mats) m.envMap = M.out.texture; }
  M.face = 7;
}
// each frame: away from town (the getaway, the range) it's the sky alone; when the light's changed, the street is drawn afresh
function updateMirror() {
  const M = MIRROR; if (!M.out) return; const on = !CHASE.on && !(RANGE.on); M.at.w = on ? 1 : 0;
  if (on !== M.on) { M.on = on; for (const m of M.mats) m.envMap = on ? M.out.texture : null; }
  if (!on) return; if (M.face < 7) mirrorStep(); else if (Math.abs(SKY.dusk - M.dusk) > (Math.abs(STATE.duskT - SKY.dusk) < 0.02 ? 0.03 : 0.2)) { M.face = -1; mirrorStep(); }
}
