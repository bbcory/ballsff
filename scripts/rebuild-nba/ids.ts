import { readFileSync } from "node:fs";
const s = JSON.parse(readFileSync(`/tmp/nb/saves/${process.argv[2]}.json`, "utf8"));
const R = (t: number) => s.players.filter((p: any) => p.t === t).sort((a: any, b: any) => b.ovr - a.ovr);
const mine = R(s.team); const other = R(Number(process.argv[3] ?? 5));
console.log("mine", mine.slice(0, 8).map((p: any) => `${p.id}:${p.n}:${p.ovr}:${p.c?.y?.[s.season - p.c.s]}`).join(" | "));
console.log("other", s.teams[Number(process.argv[3] ?? 5)].ab, other.slice(0, 6).map((p: any) => `${p.id}:${p.n}:${p.ovr}:${p.c?.y?.[s.season - p.c.s]}`).join(" | "));
console.log("fa", s.players.filter((p: any) => p.t === -1).sort((a: any, b: any) => b.ovr - a.ovr).slice(0, 4).map((p: any) => `${p.id}:${p.n}:${p.ovr}:own${p.own}:rfa${p.rfa}`).join(" | "));
console.log("picks", s.picks.filter((p: any) => p.t === s.team).slice(0, 6).map((p: any) => `pk:${p.y}:${p.r}:${p.o}`).join(" "));
