/** Watches a football game's last two minutes of each half (scripts only). */
/* eslint-disable @typescript-eslint/no-explicit-any */
export const c: Record<string, number> = {}; const add = (k: string, v = 1) => { c[k] = (c[k] ?? 0) + v; }; let shown = 0;
export function watch(game: any) {
  const log: any[] = [], snap = game.snap.bind(game);
  game.snap = () => { const at = { q: game.q, t: game.clock, off: game.off, dn: game.down, tg: game.togo, yl: game.yl, def: game.deficit, to: [...game.timeouts], fg: game.fgDistance(), can: game.fgDistance() <= game.fgRange() + 3 }, i = game.plays.length; const had = game.plays.length; snap(); if (game.waiting && game.plays.length === had) return; log.push({ ...at, after: game.clock, over: game.over, plays: game.plays.slice(i).map((p: any) => `${p.k} ${p.y}`), to2: [...game.timeouts] }); };
  return (show = 0, name = "") => {
  for (const half of [2, 4]) {
    const end = log.filter((x) => x.q === half && x.t <= 120); if (!end.length) continue;
    const last = end.at(-1), close = Math.abs(last.def) <= 8; if (half === 4 && !close) continue;
    add(`half ${half}: looked at`);
    const kick = last.plays.some((p: string) => /^fg|^xp/i.test(p)) , td = end.some((x) => x.plays.some((p: string) => /td/i.test(p)));
    if (last.can && !kick && !td && last.after <= 0 && (half === 2 || (last.def >= 0 && last.def <= 3))) { add(`half ${half}: time ran out in field goal range without a kick`); if (process.env["WHY"] && shown++ < Number(process.env["WHY"])) console.log(`half ${half} ` + end.slice(-3).map((x) => `${Math.round(x.t)}s ${x.dn}&${x.tg} at ${Math.round(x.yl)} def ${x.def} to ${x.to[x.off]} [${x.plays.join(", ")}] -> ${Math.round(x.after)}`).join(" / ")); }
    if (half === 4 && last.def > 0 && last.after <= 0 && last.to[last.off] > 0) { add("half 4: behind with the ball, time ran out with a timeout left"); if (process.env["WHY"] && shown++ < Number(process.env["WHY"])) console.log(`TO ` + end.slice(-3).map((x) => `${Math.round(x.t)}s ${x.dn}&${x.tg} at ${Math.round(x.yl)} def ${x.def} to ${x.to[x.off]} [${x.plays.join(", ")}] -> ${Math.round(x.after)}`).join(" / ")); }
    if (end.some((x) => x.def >= 0 && x.t > 60 && x.to2[x.off] === 0 && x.to[x.off] > 0)) add(`half ${half}: last timeout gone with more than a minute left`);
    if (half === 4) for (const x of end) { if (x.def < 0 && x.plays.some((p: string) => /^inc|^int/.test(p))) add("half 4: the leader threw it and it fell (or worse), snaps"); if (x.def > 3 && x.plays.some((p: string) => /^fg/.test(p))) add("half 4: a field goal when it could not help"); if (x.def > 0 && x.dn === 4 && x.plays.some((p: string) => /^punt/.test(p))) add("half 4: behind, and punted"); }
    if (half === 2 && last.def < 0 && last.yl < 30 && end.some((x) => x.plays.some((p: string) => /^int/.test(p)))) add("half 2: ahead, deep in his own end, threw a pick");
    if (shown < show && half === 4 && Math.abs(last.def) <= 3) { shown++; console.log(`--- game ${name}`); for (const x of end) console.log(`${Math.round(x.t)}s ${x.dn}&${x.tg} at ${Math.round(x.yl)} ${x.def > 0 ? "behind " + x.def : x.def < 0 ? "ahead " + -x.def : "tied"} to ${x.to.join("-")} | ${x.plays.join(", ")}`); }
  }
  };
}
