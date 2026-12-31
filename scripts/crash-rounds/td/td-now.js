// One full touchdown with its dance, in ANY build (also the finished app): nothing in the build is needed for it.
// Open a football game against the computer (franchise, Play Now or practice) new look on (whoever has the ball scores; in practice it is always you). Then run this whole file in the page
// (Runtime.evaluate / console) and:   await tdNow()
// It picks a run play, snaps, and when the back has the ball puts him, and four of his line, at the goal line. The rest is the game's own.
// Answer: { ok, dance, men, begins, shown, before: {n, mean, p95, worst}, during: {...} } in ms. before = 3 s at the line, during = from the score to the next screen.
(() => {
  const W = window, nap = (ms) => new Promise((r) => setTimeout(r, ms));
  const seen = (e) => { const r = e.getBoundingClientRect(); return r.width > 4 && r.height > 4; };
  // The field: held in a ref of the screen that draws it. Found by what it is, not by a name.
  const stage = () => {
    for (const c of document.querySelectorAll("canvas")) {
      for (let el = c; el; el = el.parentElement) {
        const k = Object.keys(el).find((x) => x.startsWith("__reactFiber$")); if (!k) continue;
        for (let f = el[k]; f; f = f.return) for (let h = f.memoizedState; h && typeof h === "object" && "next" in h; h = h.next) { const v = h.memoizedState && h.memoizedState.current; if (v && v.rigs instanceof Map && typeof v.aim === "function" && v.sim) return v; }
        break;
      }
    }
    return null;
  };
  const press = (re) => { const b = [...document.querySelectorAll("button")].find((x) => re.test(x.innerText.trim()) && seen(x) && !x.disabled); if (b) b.click(); return !!b; };
  const sum = (x) => { const s = [...x].sort((a, b) => a - b), r = (v) => Math.round(v * 100) / 100; return s.length ? { n: s.length, mean: r(s.reduce((a, b) => a + b, 0) / s.length), p95: r(s[Math.floor(s.length * 0.95)]), worst: r(s[s.length - 1]) } : { n: 0 }; };
  W.tdStage = stage;
  W.tdNow = async (wait = 90000) => {
    const t0 = performance.now(), late = () => performance.now() - t0 > wait; let st = null, frames = null, last = 0, live = true;
    const loop = (t) => { if (frames && last) frames.push(t - last); last = t; if (live) requestAnimationFrame(loop); }; requestAnimationFrame(loop);
    const end = (o) => ((live = false), o);
    while (!(st = stage())) { if (late()) return end({ ok: false, why: "no football field on this screen" }); await nap(200); }
    // To the line with a run.
    let before = [];
    for (;;) {
      if (late()) return end({ ok: false, why: "never got a run away", phase: st.sim && st.sim.phase });
      st = stage() || st; const s = st.sim;
      if (!s.result && s.phase === "run" && s.carrier && s.carrier() && s.carrier().side === "o") break;
      if (s.phase === "pre" && [...document.querySelectorAll("button")].some((x) => /^(SNAP|READY)/i.test(x.innerText.trim()) && seen(x))) { if (!before.length) { await nap(1200); frames = before; last = 0; await nap(3000); frames = null; } press(/^(SNAP|READY)/i); await nap(400); continue; }
      const card = [...document.querySelectorAll(".jp-card")].filter(seen); if (card.length) { (card.find((c) => /\brun\b/i.test(c.innerText)) || card[0]).click(); await nap(900); continue; }
      if (s.phase === "pre" || s.result) press(/^(READY|NEXT|KICK OFF|GO FOR IT|PUNT|CONTINUE|BREAK)/i);
      await nap(250);
    }
    const s = st.sim, c = s.carrier(), goal = 100 - s.o.los;
    if (goal > 3) { c.x = Math.min(43, Math.max(10, c.x)); [...s.ents].filter((e) => e.side === "o" && e !== c && e !== s.qb && /^OL/.test(e.role)).slice(0, 4).forEach((e, i) => { e.x = c.x + [-4, 4, -2.4, 2.4][i]; e.y = goal - 3.2 - (i > 1 ? 1.6 : 0); e.vx = e.vy = 0; e.pose = "run"; }); c.y = goal - 0.3; c.vy = Math.max(4, c.vy || 0); }
    while (!s.result) { if (late()) return end({ ok: false, why: "the down never ended" }); await nap(10); }
    if (!s.result.td) return end({ ok: false, why: "stopped short: " + s.result.note });
    const t1 = performance.now(), during = []; frames = during; last = 0; let begins = -1, dance = "", men = 0;
    W.dispatchEvent(new Event("td-score"));
    while (stage() === st && st.sim === s && performance.now() - t1 < 9000) { const g = st.group; if (g && g.of === s && g.id) { dance = g.id; men = g.spots.length; if (g.from >= 0 && begins < 0) { begins = Math.round(performance.now() - t1); W.dispatchEvent(new Event("td-dance")); } } await nap(16); }
    frames = null; W.dispatchEvent(new Event("td-over"));
    return end({ ok: true, dance: dance || "none", men, begins, shown: Math.round(performance.now() - t1), before: sum(before), during: sum(during) });
  };
  return "ready: await tdNow()";
})();
