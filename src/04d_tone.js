// ---------- TONE MAPPING (v58) ----------
// From the light in the scene to the picture on your screen, the way a camera and a good printer would do it: metered (it settles as your eyes
// do when you step out of the shade), the lights and the shadows each brought in without losing what's in them, then film's own curve
class TonePass extends THREE.Pass {
  constructor() {
    super(); this.needsSwap = false; const rt = (w, h) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false }), U = o => Object.assign({ t: { value: null } }, o);
    const mat = (u, body) => new THREE.ShaderMaterial({ uniforms: U(u), depthTest: false, depthWrite: false, vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }", fragmentShader: "uniform sampler2D t; varying vec2 vUv;\n" + body });
    this.a = rt(4, 4); this.b = rt(4, 4); this.m = [rt(1, 1), rt(1, 1)]; this.q = new THREE.FullScreenQuad(null); this.last = -1; this.pos = new THREE.Vector3(1e9, 0, 0); this.dir = new THREE.Vector3(); this.d = new THREE.Vector3();
    // how bright each part of the view is, in stops, small (and its square)
    this.down = mat({ px: { value: new THREE.Vector2() }, glow: { value: null } }, `uniform vec2 px; uniform sampler2D glow; void main() { float s = 0.0; vec3 gl = texture2D(glow, vUv).rgb; for (int i = 0; i < 4; i++) for (int j = 0; j < 4; j++) { vec3 c = min(texture2D(t, vUv + (vec2(float(i), float(j)) - 1.5) * px * 0.25).rgb + gl, vec3(24.0)); s += log2(max(dot(c, vec3(0.2126, 0.7152, 0.0722)), 1e-4)); }
      s /= 16.0; gl_FragColor = vec4(s, s * s, 0.0, 1.0); }`);
    this.blur = mat({ dx: { value: new THREE.Vector2() } }, `uniform vec2 dx; void main() { vec4 s = vec4(0.0); float w = 0.0; for (int i = -5; i <= 5; i++) { float x = float(i), k = exp(-x * x * 0.09); s += texture2D(t, vUv + dx * (x * 1.6)) * k; w += k; } gl_FragColor = s / w; }`);
    // a guided filter: where the light varies a lot (an edge) the base follows it, where it hardly does (a texture) it stays smooth
    this.fit = mat({}, `void main() { vec2 m = texture2D(t, vUv).rg; float v = max(m.g - m.r * m.r, 0.0), a = v / (v + 0.55); gl_FragColor = vec4(a, m.r * (1.0 - a), m.r, 1.0); }`);
    // the meter: the middle of the view counts most; it moves some way to what the light asks for, and no more than a stop
    this.meter = mat({ was: { value: null }, k: { value: 1 }, key: { value: -2.6 } }, `uniform sampler2D was; uniform float k, key; void main() { float s = 0.0, w = 0.0; for (int i = 0; i < 12; i++) for (int j = 0; j < 12; j++) { vec2 p = (vec2(float(i), float(j)) + 0.5) / 12.0, c = p - vec2(0.5, 0.46); float g = exp(-dot(c, c) * 5.0); s += clamp(texture2D(t, p).b, -7.0, 2.0) * g; w += g; }
      float ev = clamp((key - s / w) * 0.42, -0.9, 0.7); gl_FragColor = vec4(mix(texture2D(was, vec2(0.5)).r, ev, k), s / w, 0.0, 1.0); }`);
  }
  setSize(w, h) { const s = 108 / Math.min(w, h), W = Math.max(8, Math.round(w * s)), H = Math.max(8, Math.round(h * s)); this.a.setSize(W, H); this.b.setSize(W, H); this.down.uniforms.px.value.set(1 / W, 1 / H); }
  render(r, write, read) {
    const go = (m, t, to) => { m.uniforms.t.value = t; this.q.material = m; r.setRenderTarget(to); this.q.render(r); }, { a, b } = this, X = this.blur.uniforms.dx.value, soft = () => { X.set(1 / a.width, 0); go(this.blur, a.texture, b); X.set(0, 1 / a.height); go(this.blur, b.texture, a); };
    this.down.uniforms.glow.value = R.grade.uniforms.tBloom.value; go(this.down, read.texture, a); soft(); go(this.fit, a.texture, b); X.set(1 / a.width, 0); go(this.blur, b.texture, a); X.set(0, 1 / a.height); go(this.blur, a.texture, b);
    // a new shot is metered afresh; otherwise it settles over a second or so
    const G = R.grade.uniforms, t = G.time.value, dt = Math.max(0, t - this.last), cam = R.camera; cam.getWorldDirection(this.d); const cut = this.last < 0 || dt > 1 || cam.position.distanceTo(this.pos) > 2.5 + dt * 30 || this.d.dot(this.dir) < 0.6; this.last = t; this.pos.copy(cam.position); this.dir.copy(this.d);
    const M = this.meter.uniforms; M.was.value = this.m[0].texture; M.k.value = cut ? 1 : 1 - Math.exp(-dt / 0.9); M.key.value = lerp(-2.75, -3.8, G.dusk.value); go(this.meter, b.texture, this.m[1]); this.m.reverse();
    G.tGuide.value = b.texture; G.tMeter.value = this.m[0].texture;
  }
}
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, tBloom: { value: null }, tGuide: { value: null }, tMeter: { value: null }, exposure: { value: 1 }, time: { value: 0 }, dusk: { value: 0 }, res: { value: new THREE.Vector2(1, 1) },
    vignette: { value: 1 }, grain: { value: 0.022 }, flash: { value: 0 }, fade: { value: 0 }, zoomBlur: { value: 0 },
    tDepth: { value: null }, sun: { value: new THREE.Vector2(0.5, 0.5) }, flare: { value: 0 }, sunCol: { value: new THREE.Color(1, 0.8, 0.6) },
    look: { value: new THREE.Vector4(1.52, 1.38, 0.22, 0.08) } },
  vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
  fragmentShader: `
    uniform sampler2D tDiffuse, tDepth, tBloom, tGuide, tMeter; uniform float exposure, time, dusk, vignette, grain, flash, fade, flare, zoomBlur; uniform vec2 res, sun; uniform vec3 sunCol; uniform vec4 look; varying vec2 vUv;
    float gh(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
    float gn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(gh(i), gh(i + vec2(1.0, 0.0)), f.x), mix(gh(i + vec2(0.0, 1.0)), gh(i + vec2(1.0, 1.0)), f.x), f.y); }
    // a soft hexagonal iris ghost
    float ghost(vec2 p, vec2 c, float r) { vec2 q = abs((p - c) * vec2(res.x / res.y, 1.0)); float hx = max(q.x * 0.866 + q.y * 0.5, q.y); return smoothstep(r, r * 0.82, hx) * (0.55 + 0.45 * smoothstep(r * 0.4, r, hx)); }
    // film: light that's too strong for the paper pales toward white instead of clipping to a pure colour (AgX, as in three.js r160 and Blender: MIT)
    vec3 film(vec3 c) {
      const mat3 i = mat3(0.544814, 0.140416, 0.088825, 0.373787, 0.754137, 0.178871, 0.081384, 0.105434, 0.732285);
      const mat3 o = mat3(1.964887, -0.299313, -0.164353, -0.855988, 1.326397, -0.238183, -0.108898, -0.027084, 1.402536);
      c = clamp(((log2(max(i * c, 1e-10)) + 12.47393) / 16.5 - 0.606) * look.x + 0.606, 0.0, 1.0); vec3 x2 = c * c, x4 = x2 * x2;
      c = max(15.5 * x4 * x2 - 40.14 * x4 * c + 31.96 * x4 - 6.868 * x2 * c + 0.4298 * x2 + 0.1191 * c - 0.00232, 0.0);
      // the print: more contrast, the lights a little warm, the shadows a little cool, and the colour the film took out put back
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c *= mix(vec3(0.965, 0.99, 1.045), vec3(1.022, 1.0, 0.962), smoothstep(0.12, 0.8, l)); l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = mix(vec3(l), c, look.y);
      return clamp(o * pow(max(c, 0.0), vec3(2.2)), 0.0, 1.0); }
    float hash(vec2 p){ p = fract(p * vec2(443.897, 441.423)); p += dot(p, p.yx + 19.19); return fract((p.x + p.y) * p.x); }
    void main(){
      vec2 c = vUv - 0.5; float r2 = dot(c, c);
      vec2 off = c * r2 * 0.0035;
      vec3 col = vec3(texture2D(tDiffuse, vUv + off).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - off).b);
      // speed: the edges of the view smear outward from where you're heading (the getaway's run at a full gallop); the middle stays sharp
      if (zoomBlur > 0.002) { vec2 zc = vUv - vec2(0.5, 0.46); float zr = smoothstep(0.08, 0.5, length(zc * vec2(res.x / res.y, 1.0))); vec3 acc = col; float jit = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
        for (int i = 1; i <= 5; i++) acc += texture2D(tDiffuse, vUv - zc * zoomBlur * zr * (float(i) - jit) * 0.012).rgb; col = acc / 6.0; }
      col += texture2D(tBloom, vUv).rgb;
      // the lens: with the sun in frame and not blocked, ghosts of the iris line up through the centre and the glare lights the dust on the glass
      if (flare > 0.001) {
        float vis = 0.0; for (int k = 0; k < 5; k++) { vec2 o = vec2(cos(float(k) * 1.2566), sin(float(k) * 1.2566)) * 0.006 * float(k > 0); vis += step(0.9999995, texture2D(tDepth, clamp(sun + o, 0.001, 0.999)).x); }
        vec2 past = max(abs(sun - 0.5) - 0.5, 0.0); vis *= 0.2 * flare * (1.0 - smoothstep(0.0, 0.12, max(past.x, past.y))); // (gone once the sun is out of the frame)
        if (vis > 0.001) {
          vec2 axis = vec2(0.5) - sun; vec3 fl = vec3(0.0);
          fl += ghost(vUv, sun + axis * 0.55, 0.035) * vec3(0.35, 0.55, 0.32);
          fl += ghost(vUv, sun + axis * 0.82, 0.018) * vec3(0.6, 0.35, 0.25);
          fl += ghost(vUv, sun + axis * 1.25, 0.06) * vec3(0.18, 0.28, 0.42);
          fl += ghost(vUv, sun + axis * 1.55, 0.026) * vec3(0.45, 0.32, 0.6);
          fl += ghost(vUv, sun + axis * 1.95, 0.09) * vec3(0.22, 0.2, 0.12);
          vec2 ds = (vUv - sun) * vec2(res.x / res.y, 1.0); float dd = length(ds);
          float streak = exp(-abs(ds.y) * 220.0) * exp(-abs(ds.x) * 2.2) * 0.6;   // a faint horizontal streak through the sun
          float glare = exp(-dd * 3.2);
          vec2 dq = vUv * vec2(res.x / res.y, 1.0);
          float dirt = smoothstep(0.5, 0.9, gn(dq * 5.0) * 0.55 + gn(dq * 17.0 + 7.0) * 0.3 + gn(dq * 47.0 + 3.0) * 0.15);
          col += (fl * 0.07 + sunCol * (streak * 0.35 + (0.25 + dirt) * glare * 0.06)) * vis;
        }
      }
      // exposure, as an eye or a good print does it: the whole picture for how bright it is, then each part of it for its own light (the sky
      // held back, the porch opened up), with the edges between them kept sharp
      #ifdef LOCAL
        { vec4 q = texture2D(tGuide, vUv); float ev = texture2D(tMeter, vec2(0.5)).r, b = q.r * log2(max(dot(col, vec3(0.2126, 0.7152, 0.0722)), 1e-4)) + q.g + ev + 2.47;
          ev -= b > 0.0 ? look.z * b * b / (b + 0.5) : look.w * b * b / (b - 0.7) * (1.0 - 0.45 * smoothstep(-3.0, -7.0, b)); col *= exposure * exp2(ev); }
      #else
        col *= exposure * (0.8 + 0.3 * dusk);
      #endif
      col = film(col); float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
      float vig = 1.0 - (0.5 + 0.15 * dusk) * smoothstep(0.42, 0.95, length(c) * 1.25);
      col *= mix(1.0, vig, vignette);
      col = mix(col * 12.92, 1.055 * pow(max(col, 1e-5), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, col));
      { vec2 gp = vUv * res; float gs = hash(gp + fract(time) * 517.0) + hash(gp + 71.0 + fract(time) * 289.0) - 1.0; col += gs * grain * (0.35 + 0.65 * smoothstep(0.0, 0.25, l) * (1.0 - smoothstep(0.35, 0.95, l))); } // (grain: most in the middle tones)
      col = mix(col, vec3(1.0, 0.95, 0.88), flash);
      col *= 1.0 - fade;
      gl_FragColor = vec4(col, 1.0);
    }`
};
