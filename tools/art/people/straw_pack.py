from PIL import Image; import numpy as np; D = "/home/claude/gallows-gulch/assets/textures/"; O = "/home/claude/art/out/straw/"; import subprocess
rd = lambda k: np.asarray(Image.open(O + k + ".png").convert("RGB").resize((512, 512), Image.LANCZOS), np.float32) / 255
c = np.clip(rd("c") * 1.12, 0, 1); Image.fromarray((c * 255).astype(np.uint8)).save(D + "straw_c.webp", quality=80, method=6)
n = rd("n"); Image.fromarray((n * 255).astype(np.uint8)).save(D + "straw_n.jpg", quality=86, subsampling=0)
a = np.clip(rd("ao")[..., 0] * 1.15, 0, 1); o = np.stack([a, 0.62 + 0.3 * (1 - c[..., 0]), np.zeros_like(a)], 2); Image.fromarray((np.clip(o, 0, 1) * 255).astype(np.uint8)).save(D + "straw_o.webp", quality=78, method=6)
W = Image.new("RGB", (1536, 512)); [W.paste(Image.open(D + f).convert("RGB"), (i * 512, 0)) for i, f in enumerate(("straw_c.webp", "straw_n.jpg", "straw_o.webp"))]; W.save("/home/claude/art/out/straw_sheet.jpg")
