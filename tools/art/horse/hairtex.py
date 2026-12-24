# long horse hair, eight locks side by side: rgb = how light each strand is (R), which strand (G), depth in the lock (B); a = cover
import numpy as np; from PIL import Image, ImageDraw; from scipy.ndimage import gaussian_filter
W, H, K = 1024, 512, 3; r = np.random.default_rng(5); L = Image.new('RGB', (W * K, H * K), (110, 128, 60)); A = Image.new('L', (W * K, H * K), 0); dl, da = ImageDraw.Draw(L), ImageDraw.Draw(A); cw = W * K / 8
for c in range(8):
    x0 = (c + .5) * cw; nc = int(r.integers(3, 6)); cl = [(r.uniform(-.27, .27), r.uniform(.62, 1.0), r.uniform(-.09, .09), r.uniform(0, 6.3)) for _ in range(nc)]; cl[0] = (r.uniform(-.1, .1), 1.0, 0.0, 1.0); N = 210
    for i in range(N):
        d = i / N; e = np.clip(r.normal(0, .17), -.40, .40); k = int(np.argmin([abs(e - q[0]) + r.uniform(0, .16) for q in cl])); tx, ln, sw, ph = cl[k]; ln = ln * r.uniform(.70, 1.0) if r.random() < .8 else ln * r.uniform(.4, .75); spread = r.normal(0, .028); stray = r.random() < .09
        t = np.linspace(0, ln, 26); u = t / ln; pull = u**1.3 * .82; x = e * (1 - pull) + (tx + spread * (1 + 1.6 * u)) * pull + sw * np.sin(u * 3.1 + ph) * u * .55 + .010 * np.sin(t * 21 + ph * 2 + i) * u + (r.normal(0, .10) * u**2 if stray else 0); x = np.clip(x, -.485, .485)
        P = [(x0 + a * cw, b * H * K) for a, b in zip(x, t)]; lum = int(np.clip(r.normal(120 + 70 * d, 30), 30, 250)); col = (lum, int(r.integers(0, 256)), int(40 + 215 * d)); w = r.choice([2, 3, 3, 4]); q = 20
        dl.line(P, fill=col, width=int(w) + 1, joint='curve'); da.line(P[:q], fill=255, width=int(w)); da.line(P[q - 1:], fill=255, width=max(1, int(w) - 1))
l = np.asarray(L.resize((W, H), Image.BOX), np.float32); a = np.asarray(A.resize((W, H), Image.BOX), np.float32) / 255
b = l * a[..., None]; f, n = b.copy(), a.copy()
for s in (1.2, 3, 8): g = np.stack([gaussian_filter(b[..., k], s) for k in range(3)], -1); m = gaussian_filter(a, s); w = np.clip(1 - n, 0, 1) * (m > .004); f += (g / np.maximum(m, 1e-3)[..., None]) * w[..., None]; n += w
f = f / np.maximum(n, 1e-3)[..., None]; f = np.where(n[..., None] < .02, 110, f); o = np.dstack([f, a * 255]).clip(0, 255).astype(np.uint8); Image.fromarray(o, 'RGBA').save('/home/claude/horse/horsehair.webp', quality=82, alpha_quality=88, method=6, exact=True)
bg = Image.new('RGBA', (W, H), (150, 170, 190, 255)); bg.alpha_composite(Image.fromarray(np.dstack([np.repeat(o[..., :1], 3, 2), o[..., 3]]), 'RGBA')); bg.convert('RGB').save('/tmp/hh.jpg'); print('cover', a.mean())
