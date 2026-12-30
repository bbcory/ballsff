// What each drawn picture of a court or a street leaves on the screen while its sharpness is forced to step: the middle dot and how much of it
// is filled. A canvas resized after it was drawn (and not drawn again before the screen is shown) is an empty picture.
/* eslint-disable @typescript-eslint/no-explicit-any */
export const watchSteps = () => {
  const w = window as any, S = (w.__steps2 = { on: false, slow: 0, frames: [] as any[], sizes: [] as string[] });
  const busy = performance.now.bind(performance), get = HTMLCanvasElement.prototype.getContext as any, gls = new Set<any>();
  (HTMLCanvasElement.prototype as any).getContext = function (this: HTMLCanvasElement, kind: string, ...rest: any[]) {
    const gl = get.call(this, kind, ...rest);
    if (gl && kind === "webgl2" && !gls.has(gl)) {
      gls.add(gl);
      let to: any = null;
      const bind = gl.bindFramebuffer;
      gl.bindFramebuffer = function (t: number, f: any) { if (t === gl.FRAMEBUFFER || t === gl.DRAW_FRAMEBUFFER) to = f; return bind.call(gl, t, f); };
      for (const n of ["drawArrays", "drawElements", "drawArraysInstanced", "drawElementsInstanced"]) { const d = gl[n]; gl[n] = function (...a: any[]) { if (!to) (gl.__drew = true), (gl.__dirty = false); return d.apply(gl, a); }; }
    }
    return gl;
  };
  for (const side of ["width", "height"] as const) {
    const d = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, side)!;
    Object.defineProperty(HTMLCanvasElement.prototype, side, { get: d.get, configurable: true, set(this: any, v: number) { d.set!.call(this, v); for (const gl of gls) if (gl.canvas === this) (gl.__dirty = true), (gl.__resized = true), (gl.__drew = false); } });
  }
  const court = () => [...gls].filter((g) => g.canvas.isConnected).sort((a, b) => b.drawingBufferWidth * b.drawingBufferHeight - a.drawingBufferWidth * a.drawingBufferHeight)[0];
  const look = (gl: any) => {
    const W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, was = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING), px = new Uint8Array(W * H * 4);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
    gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, was);
    let on = 0, all = 0;
    for (let i = 0; i < px.length; i += 4 * 97) { all++; if (px[i]! + px[i + 1]! + px[i + 2]! > 24) on++; }
    const m = ((H >> 1) * W + (W >> 1)) * 4;
    return { size: `${W}x${H}`, filled: Math.round((100 * on) / all), middle: `${px[m]},${px[m + 1]},${px[m + 2]}` };
  };
  const raf = window.requestAnimationFrame.bind(window);
  let cur = -1, last: any = null, resized = false;
  window.requestAnimationFrame = (f: any) => raf((ts) => {
    if (ts !== cur) {
      // (The frame before is over: what its last look saw is what the screen got.)
      if (last) S.frames.push(last);
      (last = null), (cur = ts);
      if (S.slow) { const t = busy(); while (busy() - t < S.slow); }
    }
    f(ts);
    const gl = S.on ? court() : null;
    if (gl && (gl.__drew || gl.__resized)) {
      resized = resized || !!gl.__resized;
      last = { ...look(gl), resized, empty: !!gl.__dirty };
      if (gl.__drew) resized = false;
      gl.__drew = false;
      gl.__resized = false;
    }
  });
};
/** The line for a run of frames: how many sizes it went through, and every picture by a change of size. */
export const tellSteps = (name: string, frames: any[]) => {
  const around: string[] = [];
  let changes = 0, bad = 0;
  for (let i = 1; i < frames.length; i++) {
    if (frames[i].size === frames[i - 1].size && !frames[i].resized) continue;
    changes++;
    for (let k = Math.max(0, i - 1); k <= Math.min(frames.length - 1, i + 1); k++) around.push(`${frames[k].size} filled ${frames[k].filled}% middle ${frames[k].middle}${frames[k].empty || frames[k].filled < 3 ? " EMPTY" : ""}`);
    around.push("/");
  }
  for (const f of frames) if (f.empty || f.filled < 3) bad++;
  console.log(`SUMMARY steps ${name}: ${frames.length} drawn pictures looked at, ${changes} changes of size, ${bad} empty`);
  console.log(`STEPS ${name}: ${around.join(" ; ")}`);
};
