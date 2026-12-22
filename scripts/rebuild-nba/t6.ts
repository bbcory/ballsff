// Live games: watching = simming, reopening = same game, and what coaching is worth. bun t6.ts
import { readFileSync } from "node:fs";
const R = new URL("../../src/lib/rebuild/nba/", import.meta.url).pathname;
await import(R + "wire.ts");
const L = await import(R + "league.ts"); const S = await import(R + "season.ts"); const V = await import(R + "live.ts"); const E = await import(R + "engine.ts");
const pack = JSON.parse(readFileSync(new URL("../../public/rebuild-data/nba.v1.json", import.meta.url).pathname, "utf8"));
const fresh = () => L.newSave(pack, { slot: 0, team: 0, seed: 77, start: "today" });
{ const a = fresh(); while (!S.userGameToday(a)) S.simDay(a); const b = structuredClone(a); const g = S.userGameToday(a).id; S.simDay(a); V.startLive(b, "watch"); V.finishLive(b); const x = a.games.find((q: any) => q.id === g), y = b.games.find((q: any) => q.id === g); console.log("watch = sim:", x.hs === y.hs && x.as === y.as && a.day === b.day, x.hs, x.as, "notes", b.box[g].notes); }
{ const a = fresh(); while (!S.userGameToday(a)) S.simDay(a); V.startLive(a, "coach"); const l = V.openLive(a)!; for (let i = 0; i < 60; i++) l.step(); l.act({ k: "timeout" }); l.act({ k: "pace", v: 2 }); for (let i = 0; i < 40; i++) l.step(); a.live.acts = l.acts; a.live.at = l.sim.n; const m = V.openLive(a)!; console.log("reopen = same:", m.sim.n === l.sim.n && m.sim.sides[0].score === l.sim.sides[0].score && m.sim.sides[1].score === l.sim.sides[1].score && m.sim.left === l.sim.left); }
// Value of moves: many seeds of the same game, plain vs moves.
const a = fresh(); while (!S.userGameToday(a)) S.simDay(a); const g = S.userGameToday(a);
const run = (f?: (l: any) => void, before?: (l: any) => void) => { let m = 0, w = 0, n = 500; for (let i = 0; i < n; i++) { const s = { ...a, seed: 1000 + i } as any; const l = new V.Live(s, g, f || before ? "coach" : "watch"); before?.(l); let k = 0; while (!l.sim.done && k++ < 900) { f?.(l); l.step(); } const d = l.sim.sides[l.me].score - l.sim.sides[l.opp].score; m += d; if (d > 0) w++; } return `${(m / n).toFixed(2)} pts, ${(w / n * 100).toFixed(1)}% wins`; };
console.log("plain          ", run());
console.log("coach, hands off", run(() => {}));
console.log("double best all game", run(undefined, (l) => l.act({ k: "dbl", p: l.players(l.opp).map((p: any, i: number) => [p.ovr, i]).sort((x: any, y: any) => y[0] - x[0])[0][1] })));
console.log("feed best all game  ", run(undefined, (l) => l.act({ k: "feed", p: l.players(l.me).map((p: any, i: number) => [p.ovr, i]).sort((x: any, y: any) => y[0] - x[0])[0][1] })));
console.log("follow whispers     ", run((l) => { if (l.sim.n % 6 === 0) for (const w of l.whispers()) if (w.act) l.act(w.act); }));
console.log("call best play every trip", run((l) => { if (l.sim.ball === l.me) { const c = l.calls()[0]; if (c) l.act({ k: "call", p: c.p, z: c.z }); } }));
console.log("call best play in clutch ", run((l) => { if (l.clutch() && l.sim.ball === l.me) { const c = l.calls()[0]; if (c) l.act({ k: "call", p: c.p, z: c.z }); } }));
console.log("starters never sit       ", run((l) => { const s = l.sim.sides[l.me]; if (l.sim.n === 1) { const five = s.on.slice(); l.act({ k: "sub", out: five[0], in: l.bench()[0].i }); l.act({ k: "sub", out: l.sim.sides[l.me].on.find((x: number) => !five.includes(x)), in: five[0] }); } }));
console.log("pace +2", run(undefined, (l) => l.act({ k: "pace", v: 2 })), "| threes +2", run(undefined, (l) => l.act({ k: "three", v: 2 })), "| threes -2", run(undefined, (l) => l.act({ k: "three", v: -2 })));
