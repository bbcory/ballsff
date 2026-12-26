import { testPlayer } from "@/lib/career/nfl/world/testkit";
import { footballWorld as W } from "@/lib/career/nfl/world/world";
let p: any = { ...testPlayer("QB", 62, { seed: 5, ceil: 30 }), origin: "bluechip" };
let w: any = W.create({ player: p, seed: 17, year: 2023 });
for (let i = 0; i < 200; i++) {
  const t: any = W.now(w, p).todos[0];
  if (!t) { console.log("no todo"); break; }
  let s: any;
  if (t.kind === "game") s = W.played(w, p, t.id, W.sim(W.ask(w, p, t.id, "sim")));
  else {
    const ids = (t.options ?? []).filter((o: any) => !o.locked).map((o: any) => o.id);
    if (t.id === "guy:pitch") console.log("PITCH", t.title, t.options.map((o: any) => `${o.label}: ${o.note}${o.locked ? " LOCKED " + o.locked : ""}`));
    const option = t.id === "guy:pitch" ? ids.find((x: string) => x !== "done") ?? "done" : ids[0];
    s = W.act(w, p, t.id, option ? { option } : {});
  }
  if (s.notes?.length) console.log(w.stage, t.id, s.notes);
  w = s.world; if (s.player?.age) p = { ...p, age: s.player.age };
  if (w.stage === "college" && w.col.run.games.filter((g: any) => g.res).length >= 2) break;
}
console.log(JSON.stringify(W.guys!(w, p).guys, null, 1).slice(0, 1800));
console.log(w.col?.ab, w.col?.roster.filter((x: any) => x.id.startsWith("guy")).map((x: any) => [x.id, x.n, x.p, x.ovr]));
