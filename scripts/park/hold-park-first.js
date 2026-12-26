// Park: run before the Park test page's own code (FIRST=scripts/park/hold-park-first.js, see hold-park.js). It keeps a
// list of every graphics canvas the page makes, keeps their last picture readable, and counts listeners.
(() => {
  const get = HTMLCanvasElement.prototype.getContext;
  window.__gl = [];
  HTMLCanvasElement.prototype.getContext = function (kind, o) {
    const gl = get.call(
      this,
      kind,
      /webgl/.test(kind) ? { ...(o || {}), preserveDrawingBuffer: true } : o,
    );
    if (gl && /webgl/.test(kind) && !window.__gl.some((e) => e.gl === gl))
      window.__gl.push({ gl, cv: this });
    return gl;
  };
  const [on, off] = [
    EventTarget.prototype.addEventListener,
    EventTarget.prototype.removeEventListener,
  ];
  window.__ls = 0;
  // (By what they listen on and for, so a count that climbs can be named.)
  window.__lk = {};
  const key = (t, a) =>
    (t === window ? "window" : t === document ? "document" : t.constructor?.name) + ":" + a[0];
  EventTarget.prototype.addEventListener = function (...a) {
    window.__ls++;
    window.__lk[key(this, a)] = (window.__lk[key(this, a)] ?? 0) + 1;
    return on.apply(this, a);
  };
  EventTarget.prototype.removeEventListener = function (...a) {
    window.__ls--;
    window.__lk[key(this, a)] = (window.__lk[key(this, a)] ?? 0) - 1;
    return off.apply(this, a);
  };
})();
