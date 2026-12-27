/**
 * Has the graphics chip really done what it was asked to? Drawing only hands the work over: Safari takes it at once and may need seconds more before a single
 * point of it is on the glass, so "drawn" as the page knows it says nothing. A fence set after the work is passed when the work is.
 * Only right after something was drawn: Safari holds a fence back that has no drawing before it, for as long as 256 more questions take (13 seconds, measured).
 */
type Gl = Pick<WebGL2RenderingContext, "flush" | "isContextLost"> & Partial<Pick<WebGL2RenderingContext, "fenceSync" | "getSyncParameter" | "deleteSync">>;
const [COMPLETE, STATUS, SIGNALED] = [0x9117, 0x9114, 0x9119];
/** True: done. False: it could not be found out within `most` milliseconds (or the chip has let go of the page); nobody is kept waiting for ever. */
export async function chipDone(gl: Gl, most = 60_000, every = 40): Promise<boolean> {
  const rest = () => new Promise<void>((ok) => setTimeout(ok, every));
  const s = gl.fenceSync?.(COMPLETE, 0);
  gl.flush();
  // (An old phone without fences: two breaths, as before.)
  if (!s) return await rest(), await rest(), false;
  // (A fence only changes between two turns of the page: never asked twice in one.)
  for (let t = 0; t < most; t += every) {
    await rest();
    if (gl.isContextLost()) return false;
    if (gl.getSyncParameter!(s, STATUS) === SIGNALED) return gl.deleteSync!(s), true;
  }
  return false;
}
