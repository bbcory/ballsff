// Park: closet, game, closet, again and again, on the Park test page (play.html, vite.config.ts), for hold.ts:
//   FIRST=scripts/park/hold-park-first.js UNTIL="!!document.querySelector('button')" N=6 \
//     bun scripts/park/hold.ts 4 "http://127.0.0.1:5292/play.html" @scripts/park/hold-park.js
// A row is: ms from the tap on Closet to its first picture, ms from Back to the menu, ms from Play to the game's
// first picture, ms from Leave to the menu, graphics canvases still alive, canvases on the page, listeners, memory MB.
(async (n) => {
  const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
  const frame = () => new Promise((ok) => requestAnimationFrame(ok));
  const btn = (...names) =>
    [...document.querySelectorAll("button")].find((b) =>
      names.some((k) => (b.getAttribute("aria-label") || b.textContent.trim()).startsWith(k)),
    );
  const until = async (f, max = 90000) => {
    const t0 = performance.now();
    while (!f()) {
      if (performance.now() - t0 > max) return -1;
      await frame();
    }
    return Math.round(performance.now() - t0);
  };
  // A picture is there when a canvas on the page shows three colors or more at nine points of it.
  const drawn = () =>
    window.__gl.some(({ gl, cv }) => {
      if (!cv.isConnected || gl.isContextLost()) return false;
      const two =
        typeof WebGL2RenderingContext !== "undefined" && gl instanceof WebGL2RenderingContext;
      const was = two
        ? [
            gl.getParameter(gl.READ_FRAMEBUFFER_BINDING),
            gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING),
          ]
        : [gl.getParameter(gl.FRAMEBUFFER_BINDING)];
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      const px = new Uint8Array(4),
        seen = new Set();
      for (let i = 1; i < 4; i++)
        for (let j = 1; j < 4; j++) {
          gl.readPixels(
            (gl.drawingBufferWidth * i) >> 2,
            (gl.drawingBufferHeight * j) >> 2,
            1,
            1,
            gl.RGBA,
            gl.UNSIGNED_BYTE,
            px,
          );
          seen.add((px[0] >> 3) + "," + (px[1] >> 3) + "," + (px[2] >> 3));
        }
      if (two)
        (gl.bindFramebuffer(gl.READ_FRAMEBUFFER, was[0]),
          gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, was[1]));
      else gl.bindFramebuffer(gl.FRAMEBUFFER, was[0]);
      return seen.size >= 3;
    });
  const rows = [];
  let before = {};
  for (let i = 0; i < n; i++) {
    if (i === n - 1) before = { ...window.__lk };
    btn("Closet").click();
    const closet = await until(drawn);
    await sleep(600);
    btn("Back").click();
    const back = await until(() => btn("Closet"));
    await sleep(300);
    btn("Play", "Keep playing", "1. ").click();
    const game = await until(drawn);
    await sleep(1500);
    btn("Pause").click();
    await until(() => btn("Leave game"), 5000);
    btn("Leave game").click();
    await until(() => btn("Leave") && !btn("Leave game"), 5000);
    [...document.querySelectorAll("button")].find((b) => b.textContent.trim() === "Leave").click();
    const left = await until(() => btn("Closet"));
    await sleep(500);
    rows.push(
      [
        closet,
        back,
        game,
        left,
        window.__gl.filter((e) => !e.gl.isContextLost()).length,
        document.querySelectorAll("canvas").length,
        window.__ls,
        Math.round((performance.memory?.usedJSHeapSize ?? 0) / 1048576),
      ].join(","),
    );
  }
  // What the last round left listening that was not there before it.
  const more = Object.entries(window.__lk)
    .map(([k, v]) => [k, v - (before[k] ?? 0)])
    .filter((e) => e[1])
    .map((e) => e.join(" "))
    .join(", ");
  const live = window.__gl
    .filter((e) => !e.gl.isContextLost())
    .map(
      (e) => e.cv.width + "x" + e.cv.height + (e.cv.isConnected ? " on the page" : " off the page"),
    )
    .join(", ");
  return rows.join(" | ") + " MORE LISTENERS IN THE LAST ROUND: " + more + " ALIVE: " + live;
})(window.__n ?? 5);
