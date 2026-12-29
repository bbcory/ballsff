// Run in the page before its own code: what it holds, counted through weak references (window.HELD()).
export const count = () => {
  try { localStorage.setItem("bb-arcade", "1"); localStorage.setItem("bb-career-toured", "1"); localStorage.setItem("bb-career-intro", "012345"); } catch {}
  const w = window as any;
  // Counted through weak references, so what a clean-up takes is no longer counted.
  const H = (w.H = { ctx: [] as any[], canvas: [] as WeakRef<any>[], sound: [] as WeakRef<any>[], tex: new Map<any, { n: number; g: any }>(), buf: new Map<any, number>(), decoded: 0 });
  const get = HTMLCanvasElement.prototype.getContext;
  (HTMLCanvasElement.prototype as any).getContext = function (this: any, type: string, ...rest: any[]) { const g = (get as any).call(this, type, ...rest); if (g && /webgl/.test(type) && !H.ctx.includes(g)) H.ctx.push(g); if (g && !this.seen) (this.seen = true), H.canvas.push(new WeakRef(this)); return g; };
  for (const P of [(w.WebGL2RenderingContext || {}).prototype, (w.WebGLRenderingContext || {}).prototype]) {
    if (!P) continue;
    const bound = new WeakMap<any, any>(), at = (g: any, t: number) => bound.get(g)?.[t >= 0x8515 && t <= 0x851a ? 0x8513 : t];
    const wrap = (name: string, after: (g: any, a: any[], r: any) => void) => { const f = P[name]; if (f) P[name] = function (this: any, ...a: any[]) { const r = f.apply(this, a); try { after(this, a, r); } catch {} return r; }; };
    wrap("bindTexture", (g, a) => { const m = bound.get(g) ?? {}; m[a[0]] = a[1]; bound.set(g, m); });
    const add = (g: any, target: number, bytes: number) => { const t = at(g, target); if (t) H.tex.set(t, { n: (H.tex.get(t)?.n ?? 0) + bytes, g }); };
    wrap("texImage2D", (g, a) => { if (a[1] !== 0) return; const src = a.length < 8 ? a[5] : null, wd = src ? src.videoWidth || src.width : a[3], ht = src ? src.videoHeight || src.height : a[4]; add(g, a[0], wd * ht * 4); });
    wrap("texImage3D", (g, a) => { if (a[1] === 0) add(g, a[0], a[3] * a[4] * a[5] * 4); });
    wrap("texStorage2D", (g, a) => add(g, a[0], a[3] * a[4] * 4 * (a[1] > 1 ? 4 / 3 : 1) * (a[0] === 0x8513 ? 6 : 1)));
    wrap("texStorage3D", (g, a) => add(g, a[0], a[3] * a[4] * a[5] * 4));
    wrap("compressedTexImage2D", (g, a) => add(g, a[0], a[6]?.byteLength ?? 0));
    wrap("deleteTexture", (_g, a) => H.tex.delete(a[0]));
  }
  const A = (w.BaseAudioContext || w.AudioContext || w.webkitAudioContext)?.prototype;
  if (A) {
    const dec = A.decodeAudioData, make = A.createBuffer;
    A.decodeAudioData = function (this: any, data: any, ok?: any, no?: any) { return dec.call(this, data, ok, no).then((buf: any) => (H.sound.push(new WeakRef(buf)), H.decoded++, buf)); };
    A.createBuffer = function (this: any, ...a: any[]) { const buf = make.apply(this, a); H.sound.push(new WeakRef(buf)); return buf; };
  }
  // Workers started and not yet shut.
  const W = (w.WORK = { made: 0, shut: 0 }), Real = w.Worker;
  w.Worker = class extends Real { constructor(u: any, o?: any) { super(u, o); W.made++; } terminate() { W.shut++; super.terminate(); } };
  w.HELD = () => {
    const live = (l: WeakRef<any>[]) => l.map((r) => r.deref()).filter(Boolean), mb = (n: number) => Math.round(n / 1048576);
    const sounds = live(H.sound), cans = live(H.canvas);
    // (A closed 3D view's textures are freed with it.)
    for (const [k, t] of H.tex) if (t.g.isContextLost()) H.tex.delete(k);
    const by = H.ctx.filter((g) => !g.isContextLost()).map((g) => { const t = [...H.tex.values()].filter((x) => x.g === g); return `${g.canvas.width}x${g.canvas.height}${g.canvas.isConnected ? "" : "(off)"}:${t.length}/${mb(t.reduce((a, x) => a + x.n, 0))}`; }).join(" ");
    return {
      workers: `${W.made - W.shut} open of ${W.made}`,
      nodes: document.getElementsByTagName("*").length,
      textures: H.tex.size, textureMB: mb([...H.tex.values()].reduce((a, b) => a + b.n, 0)),
      views: by,
      sounds: sounds.length, soundMB: mb(sounds.reduce((a, s) => a + s.length * s.numberOfChannels * 4, 0)),
      canvases: cans.length, canvasMB: mb(cans.reduce((a, x) => a + x.width * x.height * 4, 0)),
      contexts: H.ctx.filter((g) => !g.isContextLost()).length,
      pictures: document.images.length, pictureMB: mb([...document.images].reduce((a, i) => a + i.naturalWidth * i.naturalHeight * 4, 0)),
      loadedMB: mb(performance.getEntriesByType("resource").reduce((a: number, e: any) => a + (e.decodedBodySize || 0), 0)),
      heapMB: (performance as any).memory ? mb((performance as any).memory.usedJSHeapSize) : -1,
    };
  };
};
