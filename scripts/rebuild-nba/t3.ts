import { readFileSync } from "node:fs";
const R = "/home/claude/ballsff/src/lib/rebuild/nba/";
await import(R + "wire.ts");
const L = await import(R + "league.ts"); const S = await import(R + "season.ts"); const T = await import(R + "trade.ts"); const O = await import(R + "office.ts"); const V = await import(R + "value.ts");
const pack = JSON.parse(readFileSync("/home/claude/ballsff/public/rebuild-data/nba.v1.json", "utf8"));
const save = L.newSave(pack, { slot: 0, team: 8, seed: Number(process.argv[2] ?? 3), start: "opening" });
const nm = (id: string) => T.assetLabel(save, id);
// values of a few players and picks
const show = ["Shai Gilgeous-Alexander", "Victor Wembanyama", "Cooper Flagg", "LeBron James", "Rudy Gobert", "Draymond Green", "AJ Dybantsa", "Jalen Williams", "Paul George", "Alex Caruso"];
console.log(show.map((n) => { const p = save.players.find((x: any) => x.n === n); return p ? `${n.split(" ").slice(-1)[0]} ${p.ovr}/${p.age} c${V.playerValue(save, p, "contend").toFixed(0)} m${V.playerValue(save, p, "middle").toFixed(0)} r${V.playerValue(save, p, "rebuild").toFixed(0)}` : n; }).join(" | "));
console.log("picks:", [0, 8, 13].map((t) => `${save.teams[t].ab} 2027 1st ${V.pickValue(save, save.picks.find((p: any) => p.y === 2027 && p.r === 1 && p.o === t)).toFixed(1)} (slot ${V.projectedPick(save, t, 2027)})`).join(", "), "2031:", V.pickValue(save, save.picks.find((p: any) => p.y === 2031 && p.r === 1 && p.o === 8)).toFixed(1), "2nd", V.pickValue(save, save.picks.find((p: any) => p.y === 2028 && p.r === 2 && p.o === 13)).toFixed(1));
// what would it take for a star
for (const n of ["Cooper Flagg", "Lauri Markkanen", "Trae Young", "Jarrett Allen"]) {
  const p = save.players.find((x: any) => x.n === n);
  const d = T.whatWouldItTake(save, p.t, [p.id]);
  console.log("WWIT", n, "->", d ? d.give.map(nm).join(", ") : "no deal possible");
}
const mine = save.players.filter((p: any) => p.t === save.team).sort((a: any, b: any) => b.ovr - a.ovr);
for (const p of mine.slice(1, 4)) { const offers = T.shopPlayer(save, p.id); console.log("SHOP", p.n, p.ovr, money(p), "->", offers.map((o: any) => `${save.teams[o.deal.a].ab}: ${o.deal.give.map(nm).join(" + ")}`).join(" || ") || "no takers"); }
function money(p: any) { return "$" + Math.round((p.c?.y[0] ?? 0) / 1000) + "M"; }
let g = 0; while (save.phase === "reg" && g++ < 400) S.simDay(save);
const trades = save.news.filter((n: any) => n.k === "trade");
console.log("AI trades:", trades.length, "offers to user (inbox):", save.inbox.filter((i: any) => i.k === "offer").length);
console.log(trades.slice(0, 6).map((n: any) => `[d${n.d}] ${n.x}`).join("\n"));
const lv = (await import(R + "cba.ts")).levels(save.cap);
console.log("hard-capped teams", save.fo.filter((f: any) => f.hard).length, "over apron2", save.teams.filter((_: any, t: number) => O.payroll(save, t) > lv.apron2).length, "rosters", [...new Set(save.teams.map((_: any, t: number) => save.players.filter((p: any) => p.t === t && p.r !== "tw").length))].join(","));
{
  const save2 = L.newSave(pack, { slot: 0, team: 8, seed: 3, start: "opening" });
  const p = save2.players.find((x: any) => x.n === "Isaiah Hartenstein");
  const reasons: Record<string, number> = {};
  save2.teams.forEach((_: any, t: number) => { if (t === p.t) return; const dbg: string[] = []; const d = T.buildOffer(save2, t, p, dbg); const k = d ? "OK" : (dbg[0] ?? "?").slice(0, 60); reasons[k] = (reasons[k] ?? 0) + 1; });
  console.log("DBG Hartenstein", JSON.stringify(reasons));
  const dy = save2.players.find((x: any) => x.n === "AJ Dybantsa"); console.log("Dybantsa pot", dy.pot, "dev", dy.dev, "value m", V.playerValue(save2, dy, "middle").toFixed(1), "r", V.playerValue(save2, dy, "rebuild").toFixed(1));
}
