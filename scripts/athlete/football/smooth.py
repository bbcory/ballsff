"""Any joint that goes further in one frame than a body can, in what tackle.py and carry.py made. Fast: reads the kept results."""
import os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
import carry, line, receive, stand, tackle

for k, men in {**{k: [v] for k, v in carry.make().items()}, **tackle.make(), **receive.make(), **stand.make(), **line.make()}.items():
    for i, m in enumerate(men):
        G, W = fk(m["q"], m["h"])
        W = rot(axis(Y, m["path"][:, 2])[:, None], W) + np.stack([m["path"][:, 0], 0 * m["path"][:, 0], m["path"][:, 1]], 1)[:, None]
        d = np.linalg.norm(np.diff(W, axis=0), axis=2)
        j = np.unravel_index(d.argmax(), d.shape)
        a = np.linalg.norm(np.diff(W, 2, axis=0), axis=2)
        z = np.unravel_index(a.argmax(), a.shape)
        q = m["q"]
        jump = 2 * np.degrees(np.arccos(np.clip(np.abs((q[1:] * q[:-1]).sum(-1)), 0, 1)))
        w = mul(q[:, 1], q[:, 2])
        tw = 2 * np.degrees(np.arccos(np.clip(np.abs(w[:, 3]), 0, 1)))
        if jump[:, :5].max() > 40 or tw.max() > 75:
            print(f"{k}{'' if not i else 'bc'[i-1]}: fastest trunk turn {jump[:, :5].max():.0f} degrees a frame, waist at most {tw.max():.0f}")
        if d.max() > 0.24 or a.max() > 0.14:
            print(f"{k}{'' if not i else 'bc'[i-1]}: fastest {d.max():.2f} {NM[j[1]]} at {j[0]}; sharpest {a.max():.2f} {NM[z[1]]} at {z[0]}; low {W[:, :, 1].min():.2f}")
