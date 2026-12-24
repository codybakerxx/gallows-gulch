import sys, json; from bpyu import *
C = json.load(open(mh.A + 'catalog.json')); ids = [o['id'] for o in C['hair']]; k = int(sys.argv[1]); 
if len(sys.argv) > 2: print(ids); print({k: len(v) for k, v in C.items() if isinstance(v, list)}); print([o['id'] for o in C.get('eyebrows', [])]); m, r = mh.targets(); print([t for t in m['targets'] if 'clos' in t or 'expression' in t][:40]); print(list(C['hair'][3].items())[:9])
S = reset(1500, 520, 24, 'interior.exr', 1.0); sel = ids[k * 6:k * 6 + 6]; print(sel)
for i, d in enumerate(sel):
    h = mh.Human(gender=0.0 if 'short' not in d else 1.0, muscle=.4, weight=.45, height=.5); z = h.P[:13380, 1].max(); h.P[:, 1] -= z - 7.9
    try: human(S, h, i * .3, 'skin_young_caucasian_female.jpg' if 'short' not in d else 'skin_young_caucasian_male.jpg', hair=d)
    except Exception as e: print(d, 'ERR', e)
cam(S, (0.75 - .9, -3.2, 1.62), (.75, 0, 1.56), 30); render(S, f'/tmp/hs{k}.png')
