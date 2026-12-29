// gate.ts's count of our own graphics memory, for other runs to share (window.MEMORY()).
export const count = () => {
  const G = WebGL2RenderingContext.prototype as any, w = window as any;
  // Bytes a pixel, by the inside format (0x8058 RGBA8, 0x881A RGBA16F, 0x8814 RGBA32F, depth 24/32, one and two channels ...).
  const PX: Record<number, number> = { 0x8058: 4, 0x8c43: 4, 0x8051: 3, 0x8c41: 3, 0x881a: 8, 0x8814: 16, 0x881b: 6, 0x8815: 12, 0x8229: 1, 0x822b: 2, 0x822d: 2, 0x822f: 4, 0x822e: 4, 0x8230: 8, 0x81a5: 2, 0x81a6: 4, 0x8cac: 4, 0x88f0: 4, 0x8cad: 8, 0x8d62: 2, 0x8056: 2, 0x8057: 2, 0x8c3a: 4, 0x8c3d: 4, 0x8059: 4, 0x1908: 4, 0x1907: 3, 0x1909: 1, 0x1906: 1, 0x190a: 2, 0x1902: 4, 0x84f9: 4 };
  const NAMES: Record<number, string> = { 0x8058: "RGBA8", 0x8c43: "SRGB8_A8", 0x881a: "RGBA16F", 0x8814: "RGBA32F", 0x8229: "R8", 0x822b: "RG8", 0x822d: "R16F", 0x822f: "RG16F", 0x81a6: "DEPTH24", 0x8cac: "DEPTH32F", 0x88f0: "DEPTH24_STENCIL8", 0x8c3a: "R11F_G11F_B10F" };
  type T = { kind: "picture" | "3D" | "target" | "shapes"; bytes: Map<string, number>; size: string; mip?: boolean };
  let cur: any = null; const live = new Map<object, T>(), bound = new Map<string, object | null>();
  let unit = 0, peak = 0, odd = 0;
  const sum = () => { let n = 0; for (const t of live.values()) { let b = 0; for (const v of t.bytes.values()) b += v; n += b * (t.mip ? 4 / 3 : 1); } return n; };
  const note = (o: object | null | undefined, kind: T["kind"], key: string, bytes: number, size: string) => {
    if (!o) return;
    const t: any = live.get(o) ?? { kind, bytes: new Map(), size }; t.canvas = cur;
    if (kind === "target" || kind === "3D") t.kind = kind;
    if (key.startsWith("0:") || !t.size) t.size = size;
    t.bytes.set(key, bytes); live.set(o, t);
    peak = Math.max(peak, sum());
  };
  const hook = (fn: string, before: (...a: any[]) => void) => { const was = G[fn]; G[fn] = function (...a: any[]) { cur = this.canvas; try { before.apply(this, a); } catch { odd++; } return was.apply(this, a); }; };
  const face = (target: number) => (target >= 0x8515 && target <= 0x851a ? 0x8513 : target);
  const tex = (target: number) => bound.get(`${unit}:${face(target)}`);
  const px = (f: number) => PX[f] ?? (odd++, 4);
  const fmt = (f: number) => NAMES[f] ?? "0x" + f.toString(16);
  hook("activeTexture", (u: number) => { unit = u; });
  hook("bindTexture", (t: number, o: object) => { bound.set(`${unit}:${t}`, o); });
  hook("bindRenderbuffer", (_t: number, o: object) => { bound.set("rb", o); });
  hook("bindBuffer", (t: number, o: object) => { bound.set("buf:" + t, o); });
  hook("texImage2D", (...a: any[]) => { const [target, level, f] = a, wh = a.length >= 9 ? [a[3], a[4]] : [a[5].width ?? a[5].videoWidth ?? 0, a[5].height ?? a[5].videoHeight ?? 0]; note(tex(target), "picture", `${level}:${target}`, wh[0] * wh[1] * px(f), `${wh[0]}x${wh[1]} ${fmt(f)}`); });
  hook("texImage3D", (target: number, level: number, f: number, W: number, H: number, D: number) => note(tex(target), "3D", `${level}:${target}`, W * H * D * px(f), `${W}x${H}x${D} ${fmt(f)}`));
  const levels = (n: number, W: number, H: number, D: number, shrink: boolean) => { let s = 0; for (let l = 0; l < n; l++) s += Math.max(1, W >> l) * Math.max(1, H >> l) * (shrink ? Math.max(1, D >> l) : D); return s; };
  hook("texStorage2D", (target: number, n: number, f: number, W: number, H: number) => note(tex(target), "picture", "0:all", levels(n, W, H, 1, false) * (target === 0x8513 ? 6 : 1) * px(f), `${W}x${H} ${fmt(f)}`));
  hook("texStorage3D", (target: number, n: number, f: number, W: number, H: number, D: number) => note(tex(target), "3D", "0:all", levels(n, W, H, D, target === 0x806f) * px(f), `${W}x${H}x${D} ${fmt(f)}`));
  hook("generateMipmap", (target: number) => { const t = live.get(tex(target)!); if (t && !t.bytes.has("0:all")) t.mip = true; });
  hook("framebufferTexture2D", (_f: number, _a: number, _t: number, o: object) => { const t = o && live.get(o); if (t) t.kind = "target"; });
  hook("renderbufferStorage", (_t: number, f: number, W: number, H: number) => note(bound.get("rb"), "target", "0:rb", W * H * px(f), `${W}x${H} ${fmt(f)}`));
  hook("renderbufferStorageMultisample", (_t: number, s: number, f: number, W: number, H: number) => note(bound.get("rb"), "target", "0:rb", W * H * px(f) * Math.max(1, s), `${W}x${H} ${fmt(f)} x${s}`));
  hook("bufferData", (target: number, data: any) => note(bound.get("buf:" + target), "shapes", "0:buf", typeof data === "number" ? data : (data?.byteLength ?? 0), ""));
  for (const fn of ["deleteTexture", "deleteRenderbuffer", "deleteBuffer"]) hook(fn, (o: object) => { live.delete(o); });
  const contexts: HTMLCanvasElement[] = [];
  const was = HTMLCanvasElement.prototype.getContext as any;
  (HTMLCanvasElement.prototype as any).getContext = function (this: HTMLCanvasElement, ...a: any[]) {
    const c = was.apply(this, a);
    if (c && String(a[0]).startsWith("webgl") && !((w.GLS ??= []) as any[]).includes(c)) w.GLS.push(c);
    if (c && String(a[0]).startsWith("webgl") && !contexts.includes(this)) { contexts.push(this); this.addEventListener("webglcontextlost", () => { for (const [o, t] of live) if ((t as any).canvas === this) live.delete(o); w.LOST = (w.LOST ?? 0) + 1; if (!w.WHY) w.WHY = { at: Math.round(performance.now() / 1000), title: document.title, step: w.TOWN?.town?.steps?.filter((x: any) => !x[0].startsWith("a piece")).at(-1)?.[0] ?? "none yet", last: performance.getEntriesByType("resource").slice(-2).map((e) => e.name.split("/").pop()) }; }); }
    return c;
  };
  w.MEMORY = () => {
    const mb = (n: number) => Math.round(n / 1048576);
    const of = (k: T["kind"]) => { let n = 0; for (const t of live.values()) if (t.kind === k) { for (const v of t.bytes.values()) n += v * (t.mip ? 4 / 3 : 1); } return mb(n); };
    const big = [...live.values()].filter((t) => t.kind !== "shapes").map((t) => ({ t, b: [...t.bytes.values()].reduce((a, b) => a + b, 0) })).sort((a, b) => b.b - a.b).slice(0, 10).map((x) => `${x.t.kind} ${x.t.size} ${mb(x.b)}`);
    return { pictures: of("picture"), three: of("3D"), targets: of("target"), shapes: of("shapes"), now: mb(sum()), peak: mb(peak), big, threeD: [...live.values()].filter((t) => t.kind === "3D").map((t) => t.size), canvases: contexts.filter((c) => c.isConnected || c.width > 1).map((c) => `${c.width}x${c.height}`), lost: w.LOST ?? 0, odd, why: w.WHY ? `lost ${w.WHY.at} s after start, title "${w.WHY.title}", last step "${w.WHY.step}", last fetched ${w.WHY.last.join(" ")}` : "" };
  };
};
