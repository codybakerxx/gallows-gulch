// ---------- RENDERER + FILMIC POST ----------
const R = { renderer: null, scene: null, camera: null, composer: null, bloom: null, grade: null, tier: "high", fx: 1, dpr: 1, w: 1, h: 1, webgl2: false };
// detail: close-up detail textures layered over ground, wood and stone (0 off, 1 on, 2 with a second, finer octave); clutter: how much
// small stuff lies about the town and the desert (stones, debris, tumbleweeds, porch props), 0-1.5
const TIERS = {
  ultra: { dpr: 2.5, shadow: 4096, bloom: true, msaa: 4, tex: 1024, crowd: 12, grass: 1.6, ao: 16, shafts: 48, pcss: true, vol: 28, sss: 20, detail: 2, clutter: 1.5, cham: true },
  high: { dpr: 2, shadow: 2048, bloom: true, msaa: 4, tex: 512, crowd: 12, grass: 1.2, ao: 12, shafts: 40, pcss: true, vol: 20, sss: 16, detail: 2, clutter: 1.2, cham: true },
  medium: { dpr: 1.5, shadow: 1024, bloom: true, msaa: 2, tex: 512, crowd: 6, grass: 0.7, ao: 8, shafts: 24, pcss: true, vol: 0, sss: 10, detail: 1, clutter: 0.8, cham: true },
  low: { dpr: 1.25, shadow: 1024, bloom: false, msaa: 2, tex: 256, crowd: 3, grass: 0.35, ao: 0, shafts: 0, sss: 0, detail: 0, clutter: 0.4 }
};
const TIER_ORDER = ["ultra", "high", "medium", "low"];
const tierAtLeast = t => TIER_ORDER.indexOf(R.tier) <= TIER_ORDER.indexOf(t); // (the tier now is this one or better)
if (window.GULCH_TIER_PATCH) for (const k in window.GULCH_TIER_PATCH) Object.assign(TIERS[k], window.GULCH_TIER_PATCH[k]); // test hook
function pickTier(pref) {
  if (pref && TIERS[pref]) return pref;
  const mobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && Math.min(screen.width, screen.height) < 820);
  return mobile ? "high" : "ultra"; // (frames that run long step it down while playing: 12c)
}
// one post pass after the scene: depth-of-field gather for close-ups (samples only count if their own blur reaches this
// pixel, so a sharp face never smears into the soft background) and the depth-aware upsample of the half-res AO
const PostShader = {
  uniforms: { tDiffuse: { value: null }, tDepth: { value: null }, tAir: { value: null }, tShafts: { value: null }, res: { value: new THREE.Vector2(1, 1) }, airRes: { value: new THREE.Vector2(1, 1) }, dofN: { value: 40 }, sssN: { value: 20 },
    focus: { value: 1 }, aperture: { value: 2.0 }, maxCoC: { value: 10 }, amount: { value: 0 }, aoStrength: { value: 0 }, shaftAmt: { value: 0 }, near: { value: 0.1 }, far: { value: 4000 },
    sssAmt: { value: 0 }, sssWidth: { value: 0.0026 }, projScale: { value: 1000 },
    volAmt: { value: 0 }, volCol: { value: new THREE.Color(1, 0.7, 0.4) } },
  vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
  fragmentShader: `
    uniform sampler2D tDiffuse, tDepth, tAir, tShafts; uniform vec2 res, airRes; uniform float dofN, sssN, focus, aperture, maxCoC, amount, aoStrength, shaftAmt, near, far, sssAmt, sssWidth, projScale;
    uniform float volAmt; uniform vec3 volCol; varying vec2 vUv;
    float skinW(float a) { return clamp((0.72 - a) / 0.14, 0.0, 1.0) * step(0.3, a); }
    float lzd(float d) { return (near * far) / (far - (far - near) * d); }
    float coc(float d) { float z = lzd(d); return clamp(abs(z - focus) / z * aperture, 0.0, 1.0) * maxCoC * amount; }
    void main() {
      float d0 = texture2D(tDepth, vUv).x; vec4 c0 = texture2D(tDiffuse, vUv); vec3 col = c0.rgb;
      // screen-space subsurface scattering: light diffuses a few millimetres under living skin, red farthest, blue least
      float sk = skinW(c0.a);
      if (sssAmt > 0.001 && sk > 0.01) {
        float z0 = lzd(d0), rpx = min(sssWidth * projScale / z0, 40.0);
        if (rpx > 1.0) {
          vec3 acc = col, ws = vec3(1.0);
          float rot = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2832;
          for (int i = 0; i < SSS_N; i++) {
            if (float(i) >= sssN) break; float fi = (float(i) + 0.5) / sssN, r = sqrt(fi), a = float(i) * 2.39996 + rot;
            vec2 uv = vUv + vec2(cos(a), sin(a)) * r * rpx / res;
            vec4 s = texture2D(tDiffuse, uv); float dz = lzd(texture2D(tDepth, uv).x) - z0;
            vec3 w = skinW(s.a) * exp(-dz * dz * 90000.0) * exp(-r * r / vec3(0.34, 0.16, 0.09));
            acc += s.rgb * w; ws += w;
          }
          vec3 sc = acc / ws; float lc = dot(col, vec3(0.2126, 0.7152, 0.0722)), ls = dot(sc, vec3(0.2126, 0.7152, 0.0722));
          sc *= mix(1.0, lc / max(ls, 1e-4), 0.75); // keep the pore and stubble detail on top of the soft light
          sc.r = min(sc.r, sc.g * (col.r / max(col.g, 1e-4) * 1.25 + 0.15)); // no more than a blush where light meets shadow
          col = mix(col, sc, sk * sssAmt);
        }
      }
      if (amount > 0.01) {
        float r0 = coc(d0);
        if (r0 >= 0.6) {
          vec3 acc = col; float ws = 1.0, dn = floor(clamp(r0 * r0 * 0.6, 8.0, dofN)); // (a small blur needs few looks)
          for (int i = 0; i < DOF_N; i++) {
            if (float(i) >= dn) break; float fi = float(i) + 0.5, r = sqrt(fi / dn) * r0, a = fi * 2.39996;
            vec2 uv = vUv + vec2(cos(a), sin(a)) * r / res;
            float rs = coc(texture2D(tDepth, uv).x), w = smoothstep(r - 1.5, r, rs);
            acc += texture2D(tDiffuse, uv).rgb * w; ws += w;
          }
          col = acc / ws;
        }
      }
      if (aoStrength + volAmt > 0.001) { // the half-size picture of the dust and the shade, laid back on by depth: each of its dots stands on every other dot of this one
        float z0 = lzd(d0); vec2 g = (gl_FragCoord.xy - 1.5) * 0.5, i0 = floor(g + 0.01), f = g - i0; vec4 air = vec4(0.0); float ws = 0.0;
        for (int j = 0; j < 2; j++) for (int i = 0; i < 2; i++) {
          vec2 o = vec2(float(i), float(j)), b = mix(1.0 - f, f, o); vec4 q = texture2D(tAir, (i0 + o + 0.5) / airRes); float w = b.x * b.y / (0.003 + abs(q.a - z0) / z0); air += q * w; ws += w; }
        air /= max(ws, 1e-6);
        // light that bounces out of a corner carries the colour of what is there: pale and warm things never go as black as dark ones
        if (aoStrength > 0.001) { float l = dot(col, vec3(0.2126, 0.7152, 0.0722)), ao = air.b; vec3 alb = clamp(col / max(max(col.r, max(col.g, col.b)), 1e-4), 0.0, 1.0) * 0.55, m = max(vec3(ao), ((ao * (2.0404 * alb - 0.3324) + (-4.7951 * alb + 0.6417)) * ao + (2.7552 * alb + 0.6903)) * ao);
          col *= mix(vec3(1.0), m, aoStrength * (1.0 - 0.6 * smoothstep(0.35, 1.8, l))); } // (and the sun reaches into a corner that the sky doesn't)
        if (volAmt > 0.001) col = col * mix(1.0, air.g, 0.35 * volAmt) + air.r * volCol * volAmt;
      }
      if (shaftAmt > 0.001) col += texture2D(tShafts, vUv).rgb * shaftAmt; // sunlight scattering off the dust in the air, blocked by everything solid
      gl_FragColor = vec4(col, c0.a);
    }`
};
// dusty air: exponential haze that glows toward the setting sun (patched into every lit material)
function patchFog(sunAz) {
  const C = THREE.ShaderChunk, sx = Math.cos(sunAz).toFixed(4), sz = Math.sin(sunAz).toFixed(4);
  for (const k in THREE.ShaderLib) { const U = THREE.ShaderLib[k].uniforms; if (U && U.fogColor) U.hazeSun = { value: HAZE.sun }; } // (v58: the haze under the sun has its own colour, measured from the sky; a plain array isn't copied, so one is shared)
  C.fog_pars_vertex = "#ifdef USE_FOG\n varying float vFogDepth; varying vec3 vFogVP; varying float vFogH;\n#endif";
  C.fog_vertex = "#ifdef USE_FOG\n vFogDepth = - mvPosition.z; vFogVP = mvPosition.xyz;\n #ifdef USE_INSTANCING\n vFogH = ( modelMatrix * instanceMatrix * vec4( transformed, 1.0 ) ).y;\n #else\n vFogH = ( modelMatrix * vec4( transformed, 1.0 ) ).y;\n #endif\n#endif";
  C.fog_pars_fragment = "#ifdef USE_FOG\n uniform vec3 fogColor, hazeSun; " + HAZE_GLSL + "\n varying float vFogDepth; varying vec3 vFogVP; varying float vFogH;\n #ifdef FOG_EXP2\n uniform float fogDensity;\n #else\n uniform float fogNear; uniform float fogFar;\n #endif\n#endif";
  C.fog_fragment = `#ifdef USE_FOG
    #ifdef FOG_EXP2
      float fogFactor = 1.0 - exp(-fogDensity * vFogDepth * 1.7);
      // plus dust that hangs in the bottom few metres of air: exponential height fog integrated along the view ray
      float fh0 = max(cameraPosition.y, 0.0), fh1 = max(vFogH, 0.0), fdh = fh1 - fh0;
      float fhf = abs(fdh) > 0.05 ? (exp(-0.5 * fh0) - exp(-0.5 * fh1)) / (0.5 * fdh) : exp(-0.5 * fh0);
      fogFactor = 1.0 - (1.0 - fogFactor) * exp(-fogDensity * 1.6 * vFogDepth * fhf * mix(0.08, 1.0, smoothstep(-30.0, -2.0, vFogH))); // (down in a canyon the air is clearer than the dust over the plain)
    #else
      float fogFactor = smoothstep(fogNear, fogFar, vFogDepth);
    #endif
    vec3 fogDirW = normalize((vec4(vFogVP, 0.0) * viewMatrix).xyz);
    float fogMu = max(dot(fogDirW, normalize(vec3(${sx}, 0.07, ${sz}))), 0.0);
    vec3 fogCol = mix(fogColor, hazeSun, hazeMix(fogMu));
    gl_FragColor.rgb = mix(gl_FragColor.rgb, fogCol, fogFactor);
  #endif
  { float hiM = max(gl_FragColor.r, max(gl_FragColor.g, gl_FragColor.b)); if (!(hiM < 14.0)) gl_FragColor.rgb = hiM < 1.0e6 ? gl_FragColor.rgb * (14.0 / hiM) : vec3(0.02); }`; /* (v58: that last line: a grazing glint can run away at an edge, so it is held) */
  // v58: a rough thing seen from far off has its bumps smaller than a pixel. What the bumps lose there, the gloss takes up (Tokuyoshi and
  // Kaplanyan's way), so rope, cloth and gravel don't sparkle in low sun
  const g0 = "material.roughness = min( material.roughness, 1.0 );"; if (C.lights_physical_fragment.includes(g0)) C.lights_physical_fragment = C.lights_physical_fragment.replace(g0, `
    { vec3 bnx = dFdx(normal), bny = dFdy(normal); float bk = min(0.5 * (dot(bnx, bnx) + dot(bny, bny)), 0.22), ba = material.roughness * material.roughness; material.roughness = sqrt(sqrt(clamp(ba * ba + bk, 0.0, 1.0))); }
    ` + g0); else console.warn("gloss patch skipped");
}
// contact-hardening sun shadows (PCSS): find the average blocker depth, then widen the filter with the gap between blocker
// and receiver — crisp where a boot meets the ground, soft at the far end of a long sunset shadow
function patchShadows(tier, ext = 30, depth = SUN_FAR - 1) {
  const C = THREE.ShaderChunk, src = C.shadowmap_pars_fragment, a = src.indexOf("#elif defined( SHADOWMAP_TYPE_PCF_SOFT )"), b = src.indexOf("#elif defined( SHADOWMAP_TYPE_VSM )");
  if (a < 0 || b < a) { console.warn("PCSS patch skipped"); return; }
  const hi = tier === "high" || tier === "ultra", km = (depth * Math.tan(THREE.MathUtils.degToRad(0.6)) / ext).toFixed(5);
  const pcss = `#elif defined( SHADOWMAP_TYPE_PCF_SOFT )
      vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
      float zR = shadowCoord.z, rot = 6.2832 * fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) );
      float blk = 0.0, nb = 0.0;
      for ( int i = 0; i < ${hi ? 12 : 6}; i ++ ) {
        float fi = ( float( i ) + 0.5 ) / ${hi ? "12.0" : "6.0"}, an = float( i ) * 2.39996 + rot;
        float d = unpackRGBAToDepth( texture2D( shadowMap, shadowCoord.xy + vec2( cos( an ), sin( an ) ) * sqrt( fi ) * ${hi ? "14.0" : "9.0"} * texelSize ) );
        if ( d < zR ) { blk += d; nb += 1.0; }
      }
      if ( nb > ${hi ? "11.5" : "5.5"} ) shadow = 0.0; // (every look met something: it's all in the dark, and there's no edge to soften)
      else if ( nb > 0.5 ) {
        float pen = clamp( ( zR - blk / nb ) * ${km} * shadowMapSize.x, 1.0, ${hi ? "14.0" : "9.0"} ), s = 0.0;
        for ( int i = 0; i < ${hi ? 20 : 10}; i ++ ) {
          float fi = ( float( i ) + 0.5 ) / ${hi ? "20.0" : "10.0"}, an = float( i ) * 2.39996 + rot * 1.618;
          s += texture2DCompare( shadowMap, shadowCoord.xy + vec2( cos( an ), sin( an ) ) * sqrt( fi ) * pen * texelSize, zR );
        }
        shadow = s / ${hi ? "20.0" : "10.0"};
      }
      `;
  C.shadowmap_pars_fragment = src.slice(0, a) + pcss + src.slice(b);
}
// light that can't reach a surface is no longer worked out: the sun on the side turned away from it (nor its shadow), a lantern out of range or not
// lit. What glows from behind (skin, leaves, hair) says so with LIT_BEHIND
function patchLights() {
  const C = THREE.ShaderChunk, src = C.lights_fragment_begin, call = "RE_Direct( directLight, geometry, material, reflectedLight );", d = src.indexOf("DirectionalLight directionalLight;"), info = "getDirectionalLightInfo( directionalLight, geometry, directLight );";
  if (d < 0 || !src.includes(info) || !src.includes(call)) { console.warn("light patch skipped"); return; }
  C.lights_fragment_begin = src.slice(0, d).split(call).join("if ( directLight.visible ) { " + call + " }") + src.slice(d).replace(info, info + `
      #ifndef LIT_BEHIND
        directLight.visible = dot( geometry.normal, directLight.direction ) > 0.0;
        #ifdef USE_CLEARCOAT
          directLight.visible = directLight.visible || dot( geometry.clearcoatNormal, directLight.direction ) > 0.0;
        #endif
      #endif`).split(call).join("if ( directLight.visible && directLight.color.r + directLight.color.g + directLight.color.b > 0.0 ) { " + call + " }");
}
// the shade in the corners and the sunlit dust, worked out together at half size and smoothed there, so the full-size picture only has to look the answer up.
// The shade is ground-truth style ambient occlusion from the scene depth: in a few slices round the view ray, find how far the horizon rises on
// each side and integrate the sky left between them, cosine weighted. The dust marches each view ray through the air, testing the sun's shadow map
// at every step, so light beams form wherever the gallows, buildings and people block the sun (works with the sun off-screen too)
class AirPass extends THREE.Pass {
  constructor(ao, vol) {
    super(); this.needsSwap = false; const rt = () => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }), vs = "void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }";
    this.raw = rt(); this.rt = rt(); this.size = new THREE.Vector2(1, 1);
    this.mat = new THREE.ShaderMaterial({ defines: { SLICES: ao > 14 ? 3 : 2, STEPS: ao > 10 ? 5 : 3, VSTEPS: Math.max(4, vol) }, depthTest: false, depthWrite: false, vertexShader: vs,
      uniforms: { tDepth: { value: null }, tShadow: { value: null }, tFar: { value: null }, farMatrix: { value: FAR.m }, shadowMatrix: { value: new THREE.Matrix4() }, camWorld: { value: new THREE.Matrix4() }, camPos: { value: new THREE.Vector3() }, near: { value: 0.1 }, far: { value: 4000 },
        lens: { value: new THREE.Vector2(1, 1) }, aoRes: { value: this.size }, fullRes: { value: new THREE.Vector2(1, 1) }, projScale: { value: 1 }, radius: { value: 0.9 }, slices: { value: 3 }, vsteps: { value: 40 },
        sunDir: { value: new THREE.Vector3(0, 1, 0) }, dens: { value: 0.014 }, hFall: { value: 0.3 }, maxDist: { value: 70 }, shadowBias: { value: -0.0008 } },
      fragmentShader: `#include <packing>
        uniform sampler2D tDepth, tShadow, tFar; uniform mat4 shadowMatrix, farMatrix, camWorld; uniform vec3 camPos, sunDir; uniform vec2 lens, aoRes, fullRes; uniform float projScale, radius, slices, vsteps, dens, hFall, maxDist, shadowBias, near, far;
        float lin(float d) { return (near * far) / (far - (far - near) * d); }
        vec3 vpos(vec2 uv) { uv = (floor(clamp(uv, 0.0, 0.9999) * fullRes) + 0.5) / fullRes; float z = lin(texture2D(tDepth, uv).x); return vec3((uv * 2.0 - 1.0) * lens * z, -z); } // (from the centre of a real depth texel: between two, the pick flips and leaves bands)
        float hg(float c, float g) { float g2 = g * g; return (1.0 - g2) / (12.566 * pow(1.0 + g2 - 2.0 * g * c, 1.5)); }
        float ign;
        float shade(vec2 u0, vec3 P) {
          vec2 tx = 1.0 / fullRes; float rpx = min(radius * projScale / -P.z, 72.0); if (rpx < 1.2) return 1.0;
          vec3 pr = vpos(u0 + vec2(tx.x, 0.0)), pl = vpos(u0 - vec2(tx.x, 0.0)), pu = vpos(u0 + vec2(0.0, tx.y)), pd = vpos(u0 - vec2(0.0, tx.y));
          vec3 dx = abs(pr.z - P.z) < abs(P.z - pl.z) ? pr - P : P - pl, dy = abs(pu.z - P.z) < abs(P.z - pd.z) ? pu - P : P - pd;
          vec3 N = normalize(cross(dx, dy)), V = normalize(-P); P *= 0.9985; float jit = fract(ign * 7.31 + 0.37), vis = 0.0;
          for (int s = 0; s < SLICES; s++) {
            if (float(s) >= slices) break; float phi = (float(s) + ign) / slices * 3.14159265; vec2 dir = vec2(cos(phi), sin(phi));
            vec3 D = vec3(dir, 0.0), O = D - dot(D, V) * V, A = normalize(cross(O, V)), PN = N - A * dot(N, A); float ln = max(length(PN), 1e-4), n = sign(dot(O, PN)) * acos(clamp(dot(PN, V) / ln, 0.0, 1.0));
            for (int e = 0; e < 2; e++) {
              float sg = e == 0 ? -1.0 : 1.0, low = cos(n + sg * 1.5707963), hc = low;
              for (int k = 0; k < STEPS; k++) {
                float t = (float(k) + jit) / float(STEPS); t = t * t * 0.94 + 0.06; vec3 d = vpos(u0 + sg * dir * max(rpx * t, 1.2) / aoRes) - P; float l2 = dot(d, d), l = sqrt(l2);
                float w = clamp(1.35 - 1.35 * l2 / (radius * radius), 0.0, 1.0); hc = max(hc, mix(low, dot(d / l, V), w)); // (what is farther off than the radius lets go)
              }
              float h = sg * acos(clamp(hc, -1.0, 1.0)); h = n + clamp(h - n, -1.5707963, 1.5707963);
              vis += ln * 0.25 * (-cos(2.0 * h - n) + cos(n) + 2.0 * h * sin(n));
            }
          }
          return clamp(vis / slices, 0.0, 1.0);
        }
        vec2 dust(vec2 u0, float z) { // in-scattered sunlight (to be tinted by the sun colour) + transmittance
          vec3 dv = normalize(vec3((u0 * 2.0 - 1.0) * lens, -1.0)); float L = min(z / max(-dv.z, 1e-3), maxDist); vec3 rd = normalize(mat3(camWorld) * dv);
          float dt = L / vsteps, t = dt * ign, T = 1.0, acc = 0.0;
          for (int i = 0; i < VSTEPS; i++) {
            if (float(i) >= vsteps) break; vec3 x = camPos + rd * t;
            float sig = dens * exp(-max(x.y, 0.0) * hFall);
            vec4 sc = shadowMatrix * vec4(x, 1.0); vec2 e = min(sc.xy, 1.0 - sc.xy);
            float inside = smoothstep(0.0, 0.06, min(e.x, e.y)) * step(sc.z, 1.0);
            float lit = 1.0;
            if (inside < 1.0) { vec3 fc = (farMatrix * vec4(sc.xyz, 1.0)).xyz; if (all(greaterThan(fc, vec3(0.002))) && all(lessThan(fc, vec3(0.998)))) lit = step(fc.z - 0.0006, unpackRGBAToDepth(texture2D(tFar, fc.xy))); }
            if (inside > 0.0) lit = mix(lit, step(sc.z + shadowBias, unpackRGBAToDepth(texture2D(tShadow, sc.xy))), inside);
            acc += T * sig * lit * dt; T *= exp(-sig * dt); t += dt;
          }
          float c = dot(rd, sunDir), ph = mix(hg(c, 0.12), hg(c, 0.7), 0.5) * mix(0.25, 1.0, smoothstep(-0.7, 0.5, c)); // (little of it comes back when the sun's behind you)
          return vec2(acc * ph, T);
        }
        void main() { // (each dot here answers for a real one of the full picture: every other one, across and down)
          vec2 u0 = min((floor(gl_FragCoord.xy) * 2.0 + 1.5) / fullRes, 1.0 - 0.5 / fullRes); vec3 P = vpos(u0); ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
          vec4 o = vec4(0.0, 1.0, 1.0, -P.z); if (slices > 0.5 && -P.z < far * 0.98) o.b = shade(u0, P); if (vsteps > 0.5) o.rg = dust(u0, -P.z); gl_FragColor = o;
        }` });
    // smoothed, but never across an edge in depth
    this.blur = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: vs, uniforms: { t: { value: null }, res: { value: this.size } },
      fragmentShader: `uniform sampler2D t; uniform vec2 res; void main() { vec2 uv = gl_FragCoord.xy / res; vec4 c = texture2D(t, uv), acc = vec4(0.0); float z0 = max(c.a, 1e-3), ws = 0.0;
        for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec4 q = texture2D(t, uv + vec2(float(i), float(j)) * 1.34 / res); float w = 1.0 / (0.003 + abs(q.a - z0) / z0); acc += q * w; ws += w; }
        gl_FragColor = vec4(acc.rgb / ws, c.a); }` });
    this.quad = new THREE.FullScreenQuad(this.mat);
  }
  setSize(w, h) { const a = Math.max(1, w >> 1), b = Math.max(1, h >> 1); this.raw.setSize(a, b); this.rt.setSize(a, b); this.size.set(a, b); this.mat.uniforms.fullRes.value.set(Math.max(1, w), Math.max(1, h)); if (R.post) R.post.uniforms.airRes.value.set(a, b); }
  render(renderer) { // writes only its own half-res target; the post pass applies it
    const U = this.mat.uniforms, cam = R.camera, sh = SKY.sun.shadow, T = TIERS[R.tier], e = cam.projectionMatrixInverse.elements, dust = R.vol && R.vol.amount > 0.001 && sh.map;
    U.slices.value = R.ao && R.ao.enabled ? Math.ceil((T.ao > 14 ? 3 : 2) * R.fx - 0.01) : 0; U.vsteps.value = dust ? Math.min(Math.ceil(T.vol * R.fx), this.mat.defines.VSTEPS) : 0;
    U.tDepth.value = R.sceneDepth; U.lens.value.set(e[0], e[5]); U.near.value = cam.near; U.far.value = cam.far; U.projScale.value = this.size.y / (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2)); if (R.ao) U.radius.value = R.ao.radius;
    if (dust) { U.tShadow.value = sh.map.texture; U.tFar.value = FAR.tex; U.shadowMatrix.value.copy(sh.matrix); U.camWorld.value.copy(cam.matrixWorld); U.camPos.value.setFromMatrixPosition(cam.matrixWorld); U.sunDir.value.copy(SKY.sunDir); }
    renderer.setRenderTarget(this.raw); this.quad.material = this.mat; this.quad.render(renderer);
    this.blur.uniforms.t.value = this.raw.texture; renderer.setRenderTarget(this.rt); this.quad.material = this.blur; this.quad.render(renderer);
  }
}
// the glow round bright things: as three.js draws it, but handed to the last pass instead of being laid over the whole picture first
class GlowPass extends THREE.UnrealBloomPass {
  render(r, write, read) {
    const q = this.fsQuad, go = (m, to) => { q.material = m; r.setRenderTarget(to); q.render(r); };
    this.highPassUniforms.tDiffuse.value = read.texture; this.highPassUniforms.luminosityThreshold.value = this.threshold; go(this.materialHighPassFilter, this.renderTargetBright); let from = this.renderTargetBright;
    for (let i = 0; i < this.nMips; i++) { const m = this.separableBlurMaterials[i], U = m.uniforms, a = this.renderTargetsHorizontal[i], b = this.renderTargetsVertical[i];
      U.colorTexture.value = from.texture; U.direction.value = THREE.UnrealBloomPass.BlurDirectionX; go(m, a); U.colorTexture.value = a.texture; U.direction.value = THREE.UnrealBloomPass.BlurDirectionY; go(m, b); from = b; }
    const C = this.compositeMaterial.uniforms; C.bloomStrength.value = this.strength; C.bloomRadius.value = this.radius; C.bloomTintColors.value = this.bloomTintColors; go(this.compositeMaterial, this.renderTargetsHorizontal[0]);
    R.grade.uniforms.tBloom.value = this.renderTargetsHorizontal[0].texture;
  }
}
// crepuscular rays: march each pixel toward the sun through the depth buffer; only open sky lets light through, so beams and gaps cut shafts in the dusty air
class ShaftsPass extends THREE.Pass {
  constructor(samples) {
    super(); this.needsSwap = false; this.amount = 0;
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false });
    this.mat = new THREE.ShaderMaterial({ uniforms: { tDepth: { value: null }, sun: { value: new THREE.Vector2(0.5, 0.5) }, aspect: { value: 1 }, color: { value: new THREE.Color() }, density: { value: 0.92 }, decay: { value: 0.95 }, spread: { value: 6.5 }, looks: { value: samples } },
      defines: { N: samples }, depthTest: false, depthWrite: false,
      vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform sampler2D tDepth; uniform vec2 sun; uniform float aspect, density, decay, spread, looks; uniform vec3 color; varying vec2 vUv;
        void main() {
          vec2 d = (sun - vUv) * density / looks, uv = vUv + d * fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
          float ill = 1.0, acc = 0.0, wsum = 0.0;
          for (int i = 0; i < N; i++) { if (float(i) >= looks) break;
            vec2 q = (uv - sun) * vec2(aspect, 1.0);
            float sky = step(0.9999995, texture2D(tDepth, clamp(uv, 0.001, 0.999)).x);
            acc += sky * exp(-dot(q, q) * spread) * ill; wsum += ill; ill *= pow(decay, float(N) / looks); uv += d;
          }
          gl_FragColor = vec4(color * acc / wsum, 1.0);
        }` });
    this.quad = new THREE.FullScreenQuad(this.mat);
  }
  setSize(w, h) { this.rt.setSize(Math.max(1, w >> 1), Math.max(1, h >> 1)); this.mat.uniforms.aspect.value = w / Math.max(1, h); }
  render(renderer) { if (this.amount < 0.001) return; this.mat.uniforms.tDepth.value = R.sceneDepth; this.mat.uniforms.looks.value = Math.max(12, Math.round(this.mat.defines.N * R.fx)); renderer.setRenderTarget(this.rt); this.quad.render(renderer); }
}
const _sun = new THREE.Vector3(), _cf2 = new THREE.Vector3();
function updateShafts(dusk) { // where the sun sits on screen, and how strongly its beams show
  const S = R.shafts; if (!S || !TIERS[R.tier].shafts || R.lite) { if (S) S.amount = 0; if (R.vol) R.vol.amount = 0; if (R.post) { R.post.uniforms.shaftAmt.value = 0; R.post.uniforms.volAmt.value = 0; } R.grade.uniforms.flare.value = 0; return 0; } const cam = R.camera;
  cam.getWorldDirection(_cf2); const facing = _cf2.dot(SKY.sunDir);
  _sun.copy(SKY.sunDir).multiplyScalar(1000).add(cam.position).project(cam);
  const off = hyp2(_sun.x, _sun.y), vis = facing > 0 ? smoothstep(1.9, 0.9, off) * smoothstep(0.0, 0.25, facing) : 0;
  S.mat.uniforms.sun.value.set(_sun.x * 0.5 + 0.5, _sun.y * 0.5 + 0.5);
  S.mat.uniforms.color.value.copy(SKY.uniforms.sunCol.value).multiplyScalar(1.0 + 0.6 * dusk);
  S.amount = vis * lerp(0.6, 0.9, dusk) * (R.vol && TIERS[R.tier].vol ? 0.5 : 1); if (R.post) R.post.uniforms.shaftAmt.value = S.amount;
  if (R.vol && R.post) { const on = TIERS[R.tier].vol ? 1 : 0; R.vol.amount = on; R.post.uniforms.volAmt.value = on * lerp(0.6, 0.8, dusk);
    R.post.uniforms.volCol.value.copy(SKY.sun.color).multiplyScalar(SKY.sun.intensity * 0.8); }
  const G = R.grade.uniforms, onScreen = Math.abs(_sun.x) < 1.02 && Math.abs(_sun.y) < 1.02 && facing > 0.2;
  G.sun.value.copy(S.mat.uniforms.sun.value); G.flare.value = onScreen ? smoothstep(0.2, 0.5, facing) * lerp(0.9, 1.2, dusk) : 0; G.sunCol.value.copy(SKY.uniforms.sunCol.value);
  return S.amount;
}
function initRenderer(canvas, tierName) {
  R.tier = tierName; const T = TIERS[tierName];
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance", stencil: false, depth: false });
  R.webgl2 = renderer.capabilities.isWebGL2;
  renderer.outputEncoding = THREE.LinearEncoding; renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = true;
  R.renderer = renderer; R.maxAniso = renderer.capabilities.getMaxAnisotropy(); if (T.pcss) patchShadows(tierName); patchFar(tierName); patchLights(); patchMirror();
  R.scene = new THREE.Scene();
  R.camera = new THREE.PerspectiveCamera(45, 1, 0.1, 4000);
  const hdrType = R.webgl2 || renderer.extensions.has("OES_texture_half_float") ? THREE.HalfFloatType : THREE.UnsignedByteType;
  // the scene is always drawn into the second target: that one alone keeps four samples a dot and the depth. The first only ever takes a finished
  // picture, so a phone doesn't carry four copies of it in and out of memory for every effect
  const depthOK = R.webgl2 || renderer.extensions.has("WEBGL_depth_texture"); R.composer = new THREE.EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: hdrType, depthBuffer: !depthOK }));
  const main = R.composer.renderTarget2; main.depthBuffer = true; main.samples = R.webgl2 ? T.msaa : 0; if (depthOK) main.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
  const rp = new THREE.RenderPass(R.scene, R.camera), rpr = rp.render.bind(rp); rp.render = (r, w, rb, dt, m) => { R.sceneDepth = rb.depthTexture; if (R.grade) R.grade.uniforms.tDepth.value = R.sceneDepth || null; rpr(r, w, rb, dt, m); dropSamples(r, rb); R.stats = { calls: r.info.render.calls, tris: r.info.render.triangles }; }; R.composer.addPass(rp);
  if (depthOK) { // the post pass reads the scene target and writes the other one, so the scene depth is never overwritten mid-frame
    PostShader.defines = { DOF_N: tierName === "ultra" ? 40 : tierName === "high" ? 32 : 20, SSS_N: Math.max(4, T.sss || 4) }; const post = new THREE.ShaderPass(PostShader); post.needsSwap = true; post.enabled = false; const base = post.render.bind(post);
    post.render = (r, w, rb, dt, m) => { const P = post.uniforms; P.tDepth.value = R.sceneDepth; P.tAir.value = R.air ? R.air.rt.texture : null; P.tShafts.value = R.shafts ? R.shafts.rt.texture : null; base(r, w, rb, dt, m); };
    R.post = R.dof = post; post.uniforms.dofN.value = R.maxDof = PostShader.defines.DOF_N; post.uniforms.sssN.value = R.maxSss = PostShader.defines.SSS_N;
    if (T.ao) R.ao = { strength: 0.85, enabled: true, radius: 0.9 }; if (T.vol) R.vol = { amount: 0 };
    if (T.shafts) { R.shafts = new ShaftsPass(T.shafts); R.composer.addPass(R.shafts); }
    if (T.ao || T.vol) { R.air = new AirPass(T.ao, T.vol); R.composer.addPass(R.air); }
    R.composer.addPass(post); }
  if (T.bloom) { R.bloom = new GlowPass(new THREE.Vector2(256, 256), 0.22, 0.45, 1.5); R.composer.addPass(R.bloom);
    // halation: the wide, soft part of the glow bleeds warm red like light scattering back through film emulsion
    const tints = [new THREE.Vector3(1, 1, 1), new THREE.Vector3(1, 0.98, 0.95), new THREE.Vector3(1.02, 0.94, 0.87), new THREE.Vector3(1.05, 0.89, 0.78), new THREE.Vector3(1.08, 0.84, 0.7)];
    if (R.bloom.compositeMaterial && R.bloom.compositeMaterial.uniforms.bloomTintColors) R.bloom.compositeMaterial.uniforms.bloomTintColors.value = tints; }
  if (hdrType === THREE.HalfFloatType && T.ao) { R.tone = new TonePass(); R.composer.addPass(R.tone); GradeShader.defines = { LOCAL: "" }; }
  R.grade = new THREE.ShaderPass(GradeShader); R.composer.addPass(R.grade);
  for (const p of R.composer.passes) if (p.material) { p.material.depthTest = false; p.material.depthWrite = false; } // full-screen passes must never test against the scene depth
}
// once the picture is drawn and its edges are smoothed, the four copies of each dot are done with: said outright, a phone's graphics chip never writes them out
const _drop = [];
function dropSamples(r, rt) { const f = rt.samples > 0 && r.properties.get(rt).__webglMultisampledFramebuffer, gl = r.getContext(); if (!f || !gl.invalidateFramebuffer) return; if (!_drop.length) _drop.push(gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT);
  r.state.bindFramebuffer(gl.READ_FRAMEBUFFER, f); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, _drop); r.state.bindFramebuffer(gl.READ_FRAMEBUFFER, null); }
function resizeRenderer(w, h) {
  // whole-pixel buffer sizes: a fractional size (e.g. after the resolution step-down) leaves the multisampled colour and depth
  // attachments a pixel apart, the resolve blit then fails and every depth-based effect reads stale depth
  const T = TIERS[R.tier], want = Math.min(window.devicePixelRatio || 1, T.dpr), k = R.resScale || 1;
  const pw = Math.max(1, Math.round(w * want)), ph = Math.max(1, Math.round(h * want)); R.w = w; R.h = h;
  const sw = Math.max(1, Math.round(pw * k)), sh = Math.max(1, Math.round(ph * k)); R.dpr = sw / w; // (the scene may be drawn a little smaller than the screen when frames run long; the last pass, its grain and the words stay sharp)
  R.renderer.setPixelRatio(1); if ($("scene").width !== pw || $("scene").height !== ph) R.renderer.setSize(pw, ph, false);
  R.composer._pixelRatio = 1; R.composer.setSize(sw, sh);
  // the depth textures ride on the resized targets; give them the new size now, before anything samples them. three allocates depth
  // textures with immutable storage on first upload, so one upload at the stale size would never match the colour buffer again
  { const rt = R.composer.renderTarget2; if (rt.depthTexture) { rt.depthTexture.image.width = rt.width; rt.depthTexture.image.height = rt.height; } }
  if (R.bloom) R.bloom.setSize(Math.round(sw / 2), Math.round(sh / 2));
  R.grade.uniforms.res.value.set(pw, ph);
  if (R.post) { R.post.uniforms.res.value.set(sw, sh); R.post.uniforms.maxCoC.value = 10 * R.dpr; }
  R.camera.aspect = w / h; R.camera.updateProjectionMatrix();
}
function renderFrame(t) {
  aimSun(t); if (LEAN.n) { leanPlace(R.scene, false); leanPick(R.camera); } updateMirror(); const G = R.grade.uniforms; G.time.value = t; // (its depth input is set by the scene pass each frame, so it is never last frame's target)
  const C = R.composer; C.readBuffer = C.renderTarget2; C.writeBuffer = C.renderTarget1; C.render();
}
