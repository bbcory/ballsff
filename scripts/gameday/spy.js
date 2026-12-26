// Put into the page by modes.ts before anything loads. `__fast=1` runs the game's own loop as fast as this PC can, each
// frame exactly 1/60 s, so a busy PC changes nothing about what is measured. `__spy()` hooks the 3D scenes once they exist.
(() => {
  const rAF = window.requestAnimationFrame.bind(window), now = performance.now.bind(performance);
  // One clock that only ever goes forward, however often `__fast` is turned on and off: real time plus whatever we ran ahead by.
  let list = [], ids = 1, ahead = 0, base = 0, virt = 0, fast = false, busy = false;
  const ch = new MessageChannel();
  const time = () => (fast ? base + virt : now() + ahead);
  performance.now = time;
  const wake = () => { if (!busy) (busy = true), ch.port2.postMessage(0); };
  Object.defineProperty(window, "__fast", {
    get: () => fast,
    set(v) {
      if (!!v === fast) return;
      if (v) (base = time()), (virt = 0), (fast = true), wake();
      else (ahead = Math.max(ahead, base + virt - now())), (fast = false);
    },
  });
  ch.port1.onmessage = () => {
    busy = false;
    const l = list;
    list = [];
    // Whoever was waiting for our clock waits for the real one now.
    if (!fast) return void l.forEach((x) => (real.set(x.id, window.requestAnimationFrame(x.f))));
    virt += 1000 / 60;
    for (const x of l) try { x.f(time()); } catch (e) { setTimeout(() => { throw e; }); }
    if (list.length) wake();
  };
  const real = new Map();
  let last = 0;
  window.requestAnimationFrame = (f) => {
    // (Asked for on the real clock, but we may have sped up before it comes.)
    if (!fast) return rAF((t) => (fast ? (list.push({ id: 1e9 + ids++, f }), wake()) : f((last = Math.max(last, t + ahead)))));
    const id = 1e9 + ids++;
    list.push({ id, f });
    wake();
    return id;
  };
  const cAF = window.cancelAnimationFrame.bind(window);
  window.cancelAnimationFrame = (id) => (id > 1e9 ? ((list = list.filter((x) => x.id !== id)), real.has(id) && cAF(real.get(id))) : cAF(id));

  const S = (window.__s = { frames: 0, ms: 0, slow: 0, men: {}, moves: {}, frozen: [], dt: [9, 0], bad: [], gap: {}, slide: {}, old: [], size: {}, views: 0, events: {} });
  const add = (l, x) => l.length < 60 && !l.includes(x) && l.push(x);
  const pct = (a, p) => (a.length ? +[...a].sort((x, y) => x - y)[Math.floor((a.length - 1) * p)].toFixed(2) : null);
  const mem = new WeakMap();
  /** One man, after he was drawn. `u` = how many of the scene's lengths a foot is. */
  function man(sport, key, rig, opts) {
    const ath = rig.ath;
    const m = mem.get(rig) ?? mem.set(rig, { still: 0, toe: [null, null], q: null }).get(rig);
    if (!ath) return void (S.plainFrames = (S.plainFrames ?? 0) + 1, S.plainLast = S.frames);
    let arcade = 0, plain = 0;
    ath.root.traverse((o) => { if (o.isSkinnedMesh) o.visible ? arcade++ : plain++; });
    S.men[sport] = Math.max(S.men[sport] ?? 0, opts.n);
    if (sport === "nba" ? rig.mesh?.visible : !rig.modelled) add(S.old, `${sport} ${key}: drawn as the old body`);
    const on = String(ath.playing ?? "");
    if (on !== m.on) { if (on) S.moves[on] = (S.moves[on] ?? 0) + 1; m.on = on; }
    ath.root.updateMatrixWorld(true);
    let sum = 0;
    for (const b of ath.bones) { const q = b.quaternion; sum += q.x * 3 + q.y * 5 + q.z * 7 + q.w * 11; if (!Number.isFinite(q.x + q.y + q.z + q.w + b.position.x)) add(S.bad, `${sport} ${key}: a joint is not a number in "${on}"`); }
    if (Math.abs(sum - m.q) < 1e-6 && opts.live) { if (++m.still === 90) add(S.frozen, `${key} "${on}" ${opts.what ?? ""} at ${S.frames}`); } else m.still = 0;
    m.q = sum;
  }
  let hooked = {};
  window.__spy = async () => {
    const root = "/src/components/";
    const seen = performance.getEntriesByType("resource").map((r) => r.name);
    const has = (f) => seen.find((u) => u.includes(f));
    const u1 = has("nba/gameday/court3d.ts");
    if (u1 && !hooked.nba) {
      hooked.nba = 1;
      const { Court3D } = await import(u1);
      const A = await import(has("athlete/athlete.ts")), J = (await import(has("athlete/athlete-data.ts"))).JOINTS;
      const f0 = Court3D.prototype.frame;
      const m0 = A.Athlete.prototype.move;
      A.Athlete.prototype.move = function (id, ...r) { try { return m0.call(this, id, ...r); } catch (e) { add(S.bad, `move "${id}" from "${this.playing}" ${JSON.stringify(r).slice(0, 160)}: ${e.message}`); throw e; } };
      Court3D.prototype.frame = function (s, kits, dt, me, ...r) {
        const t = now();
        const out = f0.call(this, s, kits, dt, me, ...r);
        const took = now() - t;
        S.frames++; S.dt = [Math.min(S.dt[0], dt), Math.max(S.dt[1], dt)]; S.ms += took; if (took > 25) S.slow++;
        window.__court = this; window.__sim = s; window.__sport = "nba"; window.__me = me;
        const V = this.tmp.constructor;
        this.rigs.forEach((rig, i) => {
          const e = s.ents[i]; if (!e) return;
          man("nba", e.pl.n, rig, { n: this.rigs.length, live: s.phase === "live" && !window.__paused, what: e.act });
          const m = mem.get(rig), ath = rig.ath; if (!ath) return;
          S.size[e.pl.n] ??= [e.pl.ht, +rig.H.toFixed(2)];
          const held = s.ball.state === "held" && s.ball.holder === i;
          if (held && s.phase === "live") {
            const on = m.on || (e.shot ? "shot" : "dribble");
            const g = Math.min(...[0, 1].map((k) => ath.palm(k, new V()).distanceTo(rig.ballPos))) * 12;
            m.held = (m.held ?? 0) + 1;
            if (m.held > 20 && (e.shot || /^(d_|l_|f_|j_)/.test(on))) { (S.gap[on] ??= []).push(g);
              // Clear of his skin by more than half a foot (the ball itself is 4.7 inches from middle to skin): when, in the shot.
              if (g > 10.7) { const k = `${on} t${e.shot ? Math.round(e.shot.t) : "-"}`; (S.off ??= {})[k] = Math.max(S.off[k] ?? 0, +(g - 4.7).toFixed(1)); } }
          } else m.held = 0;
          [A.BI.toep, A.BI.toen].forEach((b, k) => {
            const p = ath.bones[b].getWorldPosition(new V()), o = m.toe[k];
            if (o && dt > 0.01 && dt < 0.02 && e.z < 0.02 && p.y < 0.024 * rig.H && o.y < 0.024 * rig.H) { const v = Math.hypot(p.x - o.x, p.z - o.z) / dt; if (v < 60) (S.slide[m.on || "stride"] ??= []).push(v / rig.H); }
            m.toe[k] = p;
          });
        });
        return out;
      };
      const e0 = Court3D.prototype.events;
      Court3D.prototype.events = function (s, evs) { for (const e of evs) S.events[e.k] = (S.events[e.k] ?? 0) + 1; return e0.call(this, s, evs); };
    }
    const u2 = has("rebuild/gameday/stage3d.ts");
    if (u2 && !hooked.nfl) {
      hooked.nfl = 1;
      const { Stage } = await import(u2);
      const f0 = Stage.prototype.frame;
      Stage.prototype.frame = function (sim, kit, o, dt) {
        const t = now();
        const out = f0.call(this, sim, kit, o, dt);
        const took = now() - t;
        S.frames++; S.dt = [Math.min(S.dt[0], dt), Math.max(S.dt[1], dt)]; S.ms += took; if (took > 25) S.slow++;
        window.__stage = this; window.__play = sim; window.__sport = "nfl";
        for (const e of sim.ents) {
          const rig = this.rigs.get(e.id); if (!rig) { add(S.bad, `nfl ${e.role}: nobody drawn`); continue; }
          man("nfl", `${e.p.n} ${e.role}`, rig, { n: this.rigs.size, live: sim.phase === "live", what: e.role });
        }
        return out;
      };
      const e0 = Stage.prototype.events;
      Stage.prototype.events = function (sim, evs) { for (const e of evs) { const k = String(e).split(":")[0]; S.events[k] = (S.events[k] ?? 0) + 1; } return e0.call(this, sim, evs); };
    }
    const u3 = has("career/player3d-view.ts");
    if (u3 && !hooked.view) {
      hooked.view = 1;
      const { PlayerView } = await import(u3);
      const s0 = PlayerView.prototype.show;
      PlayerView.prototype.show = function (...a) { S.views++; window.__view = this; return s0.apply(this, a); };
    }
    return Object.keys(hooked);
  };
  window.__report = () => {
    const g = Object.fromEntries(Object.entries(S.gap).map(([k, a]) => [k, [a.length, pct(a, 0.5), pct(a, 0.95)]]).filter(([, v]) => v[2] > 4));
    const sl = Object.fromEntries(Object.entries(S.slide).map(([k, a]) => [k, [a.length, pct(a, 0.5), pct(a, 0.95)]]).filter(([, v]) => v[0] > 30).sort((a, b) => b[1][1] - a[1][1]).slice(0, 12));
    return { frames: S.frames, dt: S.dt, msAFrame: +(S.ms / Math.max(1, S.frames)).toFixed(2), slowFrames: S.slow, men: S.men, old: S.old, plainManFrames: S.plainFrames ?? 0, plainLastAtFrame: S.plainLast ?? null, bad: S.bad, frozen: S.frozen, ballOffHand: g, offAt: S.off ?? {}, slide: sl, moves: Object.keys(S.moves).length, views: S.views, events: S.events, info: (window.__court ?? window.__stage)?.renderer?.info?.memory };
  };
  window.__moves = () => S.moves;
})();
