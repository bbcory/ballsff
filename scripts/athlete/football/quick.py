"""bodymath's turning maths written out number by number: the same answers, several times quicker for the short runs of frames
a move is made of. Import it before anything is drawn: it puts itself where kit.py, hoops.py and act.py look."""
import sys

import kit, act, hoops, bodymath  # noqa: F401
import numpy as np


def mul(a, b):
    a, b = np.asarray(a, float), np.asarray(b, float)
    ax, ay, az, aw = a[..., 0], a[..., 1], a[..., 2], a[..., 3]
    bx, by, bz, bw = b[..., 0], b[..., 1], b[..., 2], b[..., 3]
    x = aw * bx + ax * bw + ay * bz - az * by
    o = np.empty(x.shape + (4,))
    o[..., 0], o[..., 1], o[..., 2], o[..., 3] = x, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz
    return o


def rot(q, v):
    q, v = np.asarray(q, float), np.asarray(v, float)
    x, y, z, w = q[..., 0], q[..., 1], q[..., 2], q[..., 3]
    a, b, c = v[..., 0], v[..., 1], v[..., 2]
    s, t, u = 2 * (y * c - z * b), 2 * (z * a - x * c), 2 * (x * b - y * a)
    X = a + w * s + y * u - z * t
    o = np.empty(X.shape + (3,))
    o[..., 0], o[..., 1], o[..., 2] = X, b + w * t + z * s - x * u, c + w * u + x * t - y * s
    return o


OLD = {k: getattr(bodymath, k) for k in ("mul", "rot")}
for m in list(sys.modules.values()):
    for k, f in (("mul", mul), ("rot", rot)):
        if getattr(m, k, None) is OLD[k]:
            setattr(m, k, f)
