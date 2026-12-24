import sys; from PIL import Image, ImageFilter; import numpy as np
T = 512; A = np.zeros((T * 2, T * 4, 4), np.float32)
for i in range(8): A[(i // 4) * T:(i // 4 + 1) * T, (i % 4) * T:(i % 4 + 1) * T] = np.asarray(Image.open(f"/home/claude/art/out/plants/t{i}.png").convert("RGBA"), np.float32) / 255
# bleed the colour out past the cut so the edges never pick up black; keep the coverage of thin twigs
a = A[..., 3:]; col = A[..., :3]; acc = col * (a > .02); w = (a > .02).astype(np.float32); from scipy import ndimage as nd
fill = col.copy(); known = (a[..., 0] > .5)
idx = nd.distance_transform_edt(~known, return_distances=False, return_indices=True); near = col[idx[0], idx[1]]; m = np.clip((a - .5) * 2, 0, 1); out = near * (1 - m) + col * m
al = np.clip(a * 1.25, 0, 1); im = Image.fromarray((np.concatenate([out, al], 2) * 255 + .5).astype(np.uint8), "RGBA"); im.save("/home/claude/gallows-gulch/assets/textures/plants.webp", quality=82, method=6, alpha_quality=80, exact=True)
bg = Image.new("RGBA", im.size, (150, 120, 90, 255)); bg.alpha_composite(im); bg.convert("RGB").resize((1536, 768)).save("/home/claude/art/out/plants_sheet.jpg", quality=88)
