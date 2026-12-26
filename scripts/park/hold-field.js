// Park: a field opened and left again and again, for scripts/park/hold.ts to ask of the fields' test page
// (football/field.html, vite.field.config.ts):  N=10 bun scripts/park/hold.ts 4 "<address>" @scripts/park/hold-field.js
// Each go: a new canvas, a new Stage, the first picture, thirty more, then let go. A row is: build ms, first picture ms,
// ms a frame after, geometries, textures, both again after letting go, listeners left over, memory in MB, shaders.
// After the rows: what the graphics calls of the last go cost, and what in the scene was not let go.
(async (n) => {
  const B = window.bench,
    S = B.st.constructor;
  const kit = {
    oc: "#1d3f8f",
    oc2: "#f2c230",
    dc: "#7a1230",
    ez: "#7a1230",
    ezName: "Washington",
    own: { c: "#1d3f8f", name: "Los Angeles" },
    mid: { c: "#1d3f8f", ab: "LA" },
    abs: ["LA", "WAS"],
  };
  const count = { on: 0, off: 0 };
  const [on, off] = [
    EventTarget.prototype.addEventListener,
    EventTarget.prototype.removeEventListener,
  ];
  EventTarget.prototype.addEventListener = function (...a) {
    count.on++;
    return on.apply(this, a);
  };
  EventTarget.prototype.removeEventListener = function (...a) {
    count.off++;
    return off.apply(this, a);
  };
  const P = WebGL2RenderingContext.prototype;
  let tot = {},
    tex = [];
  for (const k of [
    "texSubImage2D",
    "texImage2D",
    "generateMipmap",
    "getProgramInfoLog",
    "getShaderInfoLog",
    "getProgramParameter",
    "bufferData",
    "drawElements",
    "drawArrays",
  ]) {
    const f = P[k];
    P[k] = function (...a) {
      const t = performance.now(),
        r = f.apply(this, a),
        d = performance.now() - t;
      tot[k] = (tot[k] ?? 0) + d;
      const s = a[a.length - 1];
      if (k.startsWith("tex") && d > 3)
        tex.push(
          Math.round(d) + "ms " + (s && s.width ? s.width + "x" + s.height : a[3] + "x" + a[4]),
        );
      return r;
    };
  }
  const px = new Uint8Array(4),
    rows = [],
    sim = B.shots.pre.sim();
  let clock = 0,
    kept = [];
  for (let i = 0; i < n; i++) {
    [tot, tex] = [{}, []];
    const c2 = document.createElement("canvas");
    document.body.appendChild(c2);
    const t0 = performance.now();
    const st = new S(c2);
    st.resize(844, 390, 2);
    const t1 = performance.now();
    const over = () => ({ clock: (clock += 1 / 60), shake: 0, toGo: 10, side: "o" });
    st.frame(sim, kit, over(), 1 / 60);
    const gl = st.renderer.getContext();
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    const t2 = performance.now();
    for (let k = 0; k < 30; k++) st.frame(sim, kit, over(), 1 / 60);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    const t3 = performance.now();
    const had = { ...st.renderer.info.memory },
      progs = st.renderer.info.programs.length;
    const alive = new Map();
    const note = (v, where) => {
      if (!v || !v.isTexture || alive.has(v)) return;
      alive.set(
        v,
        "picture " + where + " " + (v.image?.width ?? "?") + "x" + (v.image?.height ?? "?"),
      );
      v.addEventListener("dispose", () => alive.delete(v));
    };
    note(st.scene.environment, "env");
    st.scene.traverse((o) => {
      if (o.geometry && !alive.has(o.geometry)) {
        const g = o.geometry;
        alive.set(g, "shape " + o.type + " " + (g.attributes.position?.count ?? 0) + " points");
        g.addEventListener("dispose", () => alive.delete(g));
      }
      for (const m of Array.isArray(o.material) ? o.material : o.material ? [o.material] : []) {
        for (const [k, v] of Object.entries(m)) note(v, m.type + "." + k);
        for (const [k, u] of Object.entries(m.uniforms ?? {})) note(u.value, m.type + ".u." + k);
      }
    });
    st.dispose();
    c2.remove();
    kept = [...alive.values()];
    await new Promise((ok) => setTimeout(ok, 250));
    rows.push(
      [
        Math.round(t1 - t0),
        Math.round(t2 - t1),
        +((t3 - t2) / 30).toFixed(1),
        had.geometries,
        had.textures,
        st.renderer.info.memory.geometries,
        st.renderer.info.memory.textures,
        count.on - count.off,
        +((performance.memory?.usedJSHeapSize ?? 0) / 1048576).toFixed(0),
        progs,
      ].join(","),
    );
  }
  [EventTarget.prototype.addEventListener, EventTarget.prototype.removeEventListener] = [on, off];
  return (
    rows.join(" | ") +
    " GL " +
    Object.entries(tot)
      .filter((e) => e[1] > 4)
      .sort((a, b) => b[1] - a[1])
      .map((e) => e[0] + " " + Math.round(e[1]))
      .join(", ") +
    " TEX " +
    tex.join("; ") +
    " KEPT " +
    kept.join("; ")
  );
})(window.__n ?? 5);
