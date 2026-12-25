// ---------- SKY (v58): two photographed skies (HDRI Haven, CC0: winter_lake_01 for the afternoon, the_sky_is_on_fire for sunset) carry the
// light: the town sees them, reflects them and is lit by them, and the sun, the haze and the bounce off the ground are matched to them ----------
const SKY = { mesh: null, uniforms: null, sunDir: new THREE.Vector3(), sun: null, hemi: null, pmrem: null, envRT: null, envDusk: -1, scene: null, dusk: 0, horizon: new THREE.Color() };
const SUN_AZ = Math.atan2(-0.835, -0.55) + 0.05; // down the main street; direction (x,z) = (cos, sin)
// what was measured in the pictures (linear): the sky's whole light on flat ground (over pi), the haze low down away from the sun and under it, and
// how high their suns stand (radians). gain evens the two exposures; wb takes some of the violet out of the sunset; sun is the colour and strength of the direct light that goes with each
const SKIES = {
  day: { E: [0.55, 0.657, 0.78], away: [0.70, 0.84, 0.90], toward: [2.05, 1.62, 1.12], el: 0.1089, gain: 1.12, sun: [1.0, 0.80, 0.56], power: 4.3 },
  dusk: { wb: [0.96, 1.07, 0.9], E: [0.845, 0.795, 0.98], away: [0.84, 0.71, 0.78], toward: [4.4, 2.5, 1.05], el: 0.0230, gain: 0.8, sun: [1.0, 0.60, 0.32], power: 2.9 } };
const HAZE = { sun: new Float32Array(3) }; // (the haze under the sun: one array shared by every fogged material, 04_render patchFog)
const HAZE_GLSL = "float hazeMix(float mu) { mu = max(mu, 0.0); return pow(mu, 5.0) * 0.4 + pow(mu, 36.0) * 0.6; }";
function skyShader() {
  const uniforms = { sunDir: { value: new THREE.Vector3(0, 0.1, -1) }, skyA: { value: null }, skyB: { value: null }, dusk: { value: 0 }, sunEl: { value: 0.1 }, gain: { value: new THREE.Vector2(1, 1) },
    sunCol: { value: new THREE.Color() }, hazeA: { value: new THREE.Color() }, hazeB: { value: HAZE.sun }, ground: { value: new THREE.Color() }, bake: { value: 0 } };
  return new THREE.ShaderMaterial({ name: "GulchSky", uniforms, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize((modelMatrix * vec4(position, 1.0)).xyz - cameraPosition);
      gl_Position = projectionMatrix * viewMatrix * vec4((modelMatrix * vec4(position, 1.0)).xyz, 1.0); gl_Position.z = gl_Position.w; }`,
    fragmentShader: `
      #define PI 3.14159265
      uniform sampler2D skyA, skyB; uniform vec3 sunDir, sunCol, hazeA, hazeB, ground; uniform float dusk, sunEl, bake; uniform vec2 gain; varying vec3 vDir;
      ${HAZE_GLSL}
      const vec3 DUSKWB = vec3(${SKIES.dusk.wb.join(", ")});
      // one sky picture: slid up or down near the horizon so that the glow in it stays round the sun, then taken back off its curve
      vec3 pic(sampler2D t, float u, float e, float el) {
        e = max(e + (el - sunEl) * exp(-e * 5.0), 0.0);
        vec3 c = texture2D(t, vec2(u, clamp(e / (PI * 0.5), 0.002, 0.998))).rgb; c = pow(c, vec3(2.2)); return c / max(1.0 - c, 0.004);
      }
      void main() {
        vec3 d = normalize(vDir); float mu = dot(d, sunDir), e = asin(clamp(d.y, -1.0, 1.0));
        float u = fract(0.5 + (atan(d.z, d.x) - atan(sunDir.z, sunDir.x)) / (2.0 * PI));
        vec3 flatD = normalize(vec3(d.x, 0.0, d.z) + 1e-5), haze = mix(hazeA, hazeB, hazeMix(dot(flatD, normalize(vec3(sunDir.x, 0.0, sunDir.z)))));
        vec3 col = vec3(0.0);
        if (dusk < 0.999) col += pic(skyA, u, max(e, 0.0), ${SKIES.day.el.toFixed(4)}) * gain.x * (1.0 - dusk);
        if (dusk > 0.001) col += pic(skyB, u, max(e, 0.0), ${SKIES.dusk.el.toFixed(4)}) * DUSKWB * gain.y * dusk;
        col = mix(col, haze, exp(-max(e, 0.0) * 38.0) * 0.65);               // dust low down, the same as the land fades into
        if (bake > 0.5) col = mix(col, ground, smoothstep(0.0, -0.05, e));      // (for the light: the desert floor below)
        else { col = mix(col, haze, smoothstep(0.0, -0.02, e));
          col += sunCol * smoothstep(0.99986, 0.99993, mu) * mix(14.0, 28.0, smoothstep(0.99986, 0.999995, mu)); } // the sun, with a darker limb
        gl_FragColor = vec4(col, 1.0);
      }` });
}
// fetch the pictures (before the town's built, 12c)
function loadSkies(tl, dir, files) {
  return Promise.all(files.map(f => tl.loadAsync(dir + f))).then(ts => { ts.forEach(t => { t.encoding = THREE.LinearEncoding; t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; }); SKY.pics = ts; });
}
function initSky() {
  const mat = skyShader(); SKY.uniforms = mat.uniforms; [mat.uniforms.skyA.value, mat.uniforms.skyB.value] = SKY.pics;
  SKY.mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat); SKY.mesh.frustumCulled = false; SKY.mesh.renderOrder = -10;
  R.scene.add(SKY.mesh);
  SKY.scene = new THREE.Scene(); SKY.envMesh = new THREE.Mesh(SKY.mesh.geometry, mat); SKY.scene.add(SKY.envMesh);
  const sun = new THREE.DirectionalLight(0xffd2a0, 3); sun.castShadow = true;
  const T = TIERS[R.tier]; sun.shadow.mapSize.set(T.shadow, T.shadow);
  const sc = sun.shadow.camera; sc.left = -15; sc.right = 15; sc.top = 15; sc.bottom = -15; sc.near = 1; sc.far = SUN_FAR;
  sun.shadow.bias = -0.00027; sun.shadow.normalBias = 0.035; sun.shadow.radius = 3;
  sun.target.position.set(-1.2, 0, -3.2); R.scene.add(sun); R.scene.add(sun.target); SKY.sun = sun;
  SKY.hemi = new THREE.HemisphereLight(0x8fa3c4, 0x6b4a32, 0.35); R.scene.add(SKY.hemi);
  // bounce fill from behind the camera (the sun is behind the subjects)
  SKY.fill = new THREE.DirectionalLight(0xffd7b0, 0.9); SKY.fill.position.set(14, 6, 16); SKY.fill.target.position.set(-1.5, 1, -3); R.scene.add(SKY.fill); R.scene.add(SKY.fill.target);
  R.scene.fog = new THREE.FogExp2(0xd9a070, 0.0011);
  SKY.pmrem = new THREE.PMREMGenerator(R.renderer);
  setDusk(0, true);
}
const mix3 = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));
function setDusk(d, forceEnv) {
  SKY.dusk = d;
  const elev = THREE.MathUtils.degToRad(lerp(6.5, 1.0, d)), az = SUN_AZ + d * 0.04, D = SKIES.day, N = SKIES.dusk, gd = D.gain * (1 - d), gn = N.gain * d;
  SKY.sunDir.set(Math.cos(elev) * Math.cos(az), Math.sin(elev), Math.cos(elev) * Math.sin(az)).normalize();
  const U = SKY.uniforms, sum = k => D[k].map((v, i) => v * gd + N[k][i] * gn);
  U.sunDir.value.copy(SKY.sunDir); U.dusk.value = d; U.sunEl.value = elev; U.gain.value.set(D.gain, N.gain);
  // the direct sun
  const sun = SKY.sun, sc = mix3(D.sun, N.sun, d); sun.color.setRGB(...sc); sun.intensity = lerp(D.power, N.power, d); sun.position.copy(sun.target.position).addScaledVector(SKY.sunDir, SUN_AT);
  U.sunCol.value.setRGB(...mix3([1, 0.86, 0.66], [1, 0.66, 0.38], d));
  // the haze, and the desert floor lit by the sun and the whole sky, which throws light back up
  const E = sum("E"), ha = sum("away"), hs = sum("toward"), dn = sun.intensity * Math.sin(elev), sand = [0.40, 0.29, 0.20];
  SKY.horizon.setRGB(...ha); U.hazeA.value.copy(SKY.horizon); for (let i = 0; i < 3; i++) HAZE.sun[i] = hs[i];
  const gr = sand.map((a, i) => a * (E[i] + dn * sc[i])); U.ground.value.setRGB(...gr);
  // what the baked sky can't give: light thrown between near things in the shade (more of it down in the getaway's canyon, 12i), and the lit ground and fronts behind the camera
  SKY.hemi.color.setRGB(E[0], E[1], E[2]); SKY.hemi.groundColor.setRGB(...gr); SKY.hemi.intensity = 0.22 * (SKY.hemiK ?? 1);
  SKY.fill.intensity = 0.3; SKY.fill.color.setRGB(gr[0] * 1.9, gr[1] * 1.9, gr[2] * 1.9);
  R.scene.fog.color.copy(SKY.horizon); R.scene.fog.density = lerp(0.0008, 0.0011, d) * (SKY.fogK ?? 1);
  if (forceEnv || Math.abs(d - SKY.envDusk) > 0.12) updateEnv(d);
}
// the sky, prefiltered, lights and reflects in everything
function updateEnv(d) {
  SKY.envDusk = d; const U = SKY.uniforms; U.bake.value = 1;
  const rt = SKY.pmrem.fromScene(SKY.scene, 0, 0.1, 100); U.bake.value = 0;
  if (SKY.envRT) SKY.envRT.dispose(); SKY.envRT = rt; R.scene.environment = rt.texture;
}
function updateSky(t, cam) { SKY.mesh.position.copy(cam.position); }
