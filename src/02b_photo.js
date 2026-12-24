// ---------- PHOTO TEXTURES ----------
// scans of real timber, clapboard, split shingles, dirt, dry grass, sandstone, rock, brick, iron and leather (all CC0: CREDITS.md), packed by
// tools/pack_tex.py as three maps each: _c colour, _n normal, _o (red: ambient occlusion, green: roughness). Each set knows how many metres
// one tile covers, so everything is still laid out with UVs in metres
const PH = {};
const PHOTO = { // name: [metres across, metres up, largest side on a mid-range phone]
  dirt: [3.2, 3.2, 1024], scrub: [2.4, 2.4, 512], cliff: [5, 5, 512], stone: [1.6, 1.6, 512], wood: [1, 2, 2048], clap: [1.1, 1.1, 1024], plank: [1.2, 2.4, 1024],
  shake: [1.2, 1.2, 1024], brick: [1.15, 1.15, 512], iron: [0.5, 0.5, 512], hide: [0.35, 0.35, 512], straw: [0.5, 0.5, 512],
  linen: [0.16, 0.16, 512], wool: [0.4, 0.4, 512], felt: [0.3, 0.3, 512], folds: [0.42, 0.42, 512] };
function shrinkTex(t, max) { // (slower phones: a smaller copy, so the photographs take a quarter of the memory)
  const im = t.image, k = max / Math.max(im.width, im.height); if (k >= 1) return t;
  const c = document.createElement("canvas"); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); const g = c.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(im, 0, 0, c.width, c.height);
  t.image = c; return t;
}
function loadPhotos(tl, base, files) { // files: the names to fetch (12c lists them)
  return Promise.all(files.map(f => tl.loadAsync(base + f).then(t => {
    const [, name, kind] = /^(\w+)_([cno])\./.exec(f), P = PHOTO[name], S = PH[name] = PH[name] || {}, q = TEXQ >= 1024 ? 4096 : TEXQ >= 512 ? P[2] : P[2] / 2;
    shrinkTex(t, R.tier === "low" ? Math.min(512, q) : kind === "n" && TEXQ < 1024 ? Math.max(512, q / 2) : q);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / P[0], 1 / P[1]); t.anisotropy = kind === "o" ? 2 : TIERS[R.tier].detail ? 8 : 4;
    if (kind === "c") t.encoding = THREE.sRGBEncoding; t.needsUpdate = true;
    S[{ c: "map", n: "normalMap", o: "orm" }[kind]] = t; S.size = P; })));
}
// the occlusion in the red channel of a photo set's roughness map, without a second read or a second set of UVs: crevices, seams and the
// shadow under a lapped board stay dark in the sky's light and stop reflecting
const ORM_AO = `#include <aomap_fragment>
  #ifdef USE_ROUGHNESSMAP
  { float pao = mix(1.0, texelRoughness.r, PAO); reflectedLight.indirectDiffuse *= pao; reflectedLight.indirectSpecular *= pao * pao; reflectedLight.directDiffuse *= mix(1.0, pao, 0.45); }
  #endif`;
function photoAO(m, k = 1) {
  const before = m.onBeforeCompile; m.onBeforeCompile = function (sh, r) { if (before && before !== THREE.Material.prototype.onBeforeCompile) before.call(this, sh, r);
    sh.fragmentShader = sh.fragmentShader.replace("#include <aomap_fragment>", ORM_AO.replace("PAO", k.toFixed(2))); };
  const key = m.customProgramCacheKey ? m.customProgramCacheKey() : ""; m.customProgramCacheKey = () => key + "|pao" + k; return m;
}
// woven cloth, wool and felt come as one map each: which way the threads lean (red, green) and how light they are (blue). `folds` is laid out
// the same way: cloth pushed up into creases, with their valleys in blue
function clothTex(name, u, v = u) { const t = PH[name].normalMap.clone(); t.repeat.set(u, v); t.needsUpdate = true; return t; }
const LEAN_GLSL = `vec3 leanN(vec2 l) { return vec3(l, sqrt(max(0.0, 1.0 - min(dot(l, l), 0.95)))); }`;
const CLOTH_NORMAL = lean => `{ vec3 mapN = leanN(${lean});
    #ifdef USE_TANGENT
      normal = normalize(vTBN * mapN);
    #else
      normal = perturbNormal2Arb(-vViewPosition, normal, mapN, faceDirection);
    #endif
  }`;
// any cloth-covered thing: the weave on its UVs (repeats a unit), and creases over it. tone: how far the threads show in the colour
function clothMat(name, color, rep, { tone = 1, fold = 0, foldRep = 1, ...extra } = {}) {
  const [u, v] = Array.isArray(rep) ? rep : [rep, rep], m = new THREE.MeshPhysicalMaterial(Object.assign({ color, normalMap: clothTex(name, u, v), roughness: 0.95, side: THREE.DoubleSide, specularIntensity: 0.4, sheen: 0.35, sheenRoughness: 0.6, sheenColor: new THREE.Color(color).lerp(new THREE.Color(0.5, 0.48, 0.44), 0.4) }, extra));
  m.onBeforeCompile = sh => { if (fold) sh.uniforms.foldMap = { value: PH.folds.normalMap };
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\n" + LEAN_GLSL + (fold ? "\nuniform sampler2D foldMap; vec3 fdT;" : "") + "\nvec3 clT;")
      .replace("#include <map_fragment>", `#include <map_fragment>
        clT = texture2D(normalMap, vUv).xyz; diffuseColor.rgb *= mix(1.0, clT.z * 1.667, ${tone.toFixed(2)});
        ${fold ? `fdT = texture2D(foldMap, vUv * vec2(${(foldRep / u).toFixed(4)}, ${(foldRep / v).toFixed(4)})).xyz; diffuseColor.rgb *= mix(1.0, clamp(fdT.z * 1.5 + 0.1, 0.3, 1.1), ${(0.5 * Math.min(1, fold)).toFixed(2)});` : ""}`)
      .replace("#include <normal_fragment_maps>", CLOTH_NORMAL(`(clT.xy * 2.0 - 1.0) * normalScale${fold ? ` + (fdT.xy * 2.0 - 1.0) * ${fold.toFixed(2)}` : ""}`)); };
  m.customProgramCacheKey = () => "cloth|" + tone + "|" + fold + "|" + foldRep + "|" + u + "|" + v; return m;
}
// a cloth or hat colour as it is given (sRGB) turned into how much light the dyed stuff really gives back
function dye(c) { const k = new THREE.Color(c); return k.setRGB(...[k.r, k.g, k.b].map(x => 0.006 + 0.95 * Math.pow(x, 1.75))); }
// real leather at `rep` repeats a unit of UV (the scan is 35 cm of hide)
const HIDES = {};
function hideTex(rep = 1) { if (HIDES[rep]) return HIDES[rep]; const c = t => { const k = t.clone(); k.repeat.set(rep, rep); k.needsUpdate = true; return k; }; return (HIDES[rep] = { map: c(PH.hide.map), normalMap: c(PH.hide.normalMap), roughnessMap: c(PH.hide.orm) }); }
function photoMat(set, color, extra) { return photoAO(new THREE.MeshStandardMaterial(Object.assign({ color, map: set.map, normalMap: set.normalMap, roughnessMap: set.orm, roughness: 1, metalness: 0 }, extra || {}))); }
// a photo set laid on by world position from three sides, blended by which way the surface faces: rocks, cliffs, anything without good UVs.
// `tile` metres a repeat. The normal map is turned to each side (whiteout blend), so the light is right
function triMat(set, color, tile, extra = {}, hooks = {}) {
  const m = new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 1, metalness: 0 }, extra));
  m.onBeforeCompile = sh => {
    sh.uniforms.triC = { value: set.map }; sh.uniforms.triN = { value: set.normalMap }; sh.uniforms.triO = { value: set.orm }; sh.uniforms.triMac = { value: TEX.macro }; if (hooks.uniforms) hooks.uniforms(sh.uniforms);
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vTP; varying vec3 vTN;").replace("#include <worldpos_vertex>", `#include <worldpos_vertex>
      { vec4 tp = vec4(transformed, 1.0); vec3 tn = objectNormal;
      #ifdef USE_INSTANCING
        tp = instanceMatrix * tp; tn = mat3(instanceMatrix) * tn;
      #endif
      vTP = (modelMatrix * tp).xyz; vTN = mat3(modelMatrix) * tn; }`);
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>
      varying vec3 vTP; varying vec3 vTN; uniform sampler2D triC, triN, triO, triMac; vec3 triW; vec2 triORM = vec2(1.0); ${hooks.pars || ""}`)
      .replace("#include <map_fragment>", `#include <map_fragment>
        vec3 tq = vTP * ${(1 / tile).toFixed(5)}, tnn = normalize(vTN); triW = pow(abs(tnn), vec3(6.0)); triW /= triW.x + triW.y + triW.z;
        vec4 triA = texture2D(triC, tq.zy) * triW.x + texture2D(triC, tq.xz) * triW.y + texture2D(triC, tq.xy) * triW.z;
        vec3 triB = texture2D(triMac, tq.xz * 0.13 + tq.y * 0.09).rgb;
        diffuseColor.rgb *= triA.rgb * (0.78 + 0.44 * triB.r);
        triORM = (texture2D(triO, tq.zy) * triW.x + texture2D(triO, tq.xz) * triW.y + texture2D(triO, tq.xy) * triW.z).rg; ${hooks.color || ""}`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = roughness * triORM.g;")
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        { vec3 ax = texture2D(triN, tq.zy).xyz * 2.0 - 1.0, ay = texture2D(triN, tq.xz).xyz * 2.0 - 1.0, az = texture2D(triN, tq.xy).xyz * 2.0 - 1.0; float ns = ${(hooks.bump || 1).toFixed(2)};
          vec3 off = vec3(0.0, ax.y, ax.x) * triW.x + vec3(ay.x, 0.0, ay.y) * triW.y + vec3(az.xy, 0.0) * triW.z; // (the lean each side's map gives, in the space it was laid on in)
          normal = normalize(normal + (viewMatrix * vec4(off * ns, 0.0)).xyz); }`)
      .replace("#include <aomap_fragment>", "#include <aomap_fragment>\n reflectedLight.indirectDiffuse *= triORM.r; reflectedLight.indirectSpecular *= triORM.r * triORM.r;");
    if (hooks.after) hooks.after(sh);
  };
  m.customProgramCacheKey = () => "gulchTri|" + tile + "|" + (hooks.key || "") + (TEX.grit ? "g" : ""); return m;
}
