/** Do the pies' abilities fire in real football games? One game a ready-made build with the scripted thumb: bun scripts/gameday/abilities.ts */
import { readFileSync } from "node:fs";
import { makeRng } from "../../src/lib/games/rng";
import { newSave, rosterOf } from "../../src/lib/rebuild/season";
import { autoDown } from "../../src/lib/career/nfl/engine/auto";
import { CareerSession } from "../../src/lib/career/nfl/engine/session";
import { alwaysOn } from "../../src/lib/career/nfl/engine/badges";
import { choicesOf } from "../../src/lib/career/pie";
import { tables } from "../../src/lib/career/nfl/engine/tables";
const save = newSave(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")), 6, 0, 3);
const side = (t: number) => ({ name: "", ab: save.teams[t]!.ab, c: "", c2: "", ovr: 80, roster: rosterOf(save, t) });
for (const t of Object.values(tables()))
  t.starters.slice(0, 3).forEach((s0, i) => {
    const s = { ...s0, build: { ...s0.build, pie: { ...s0.build.pie!, main: choicesOf(t, s0.build.pie!).main[1]!.ability.id, second: choicesOf(t, s0.build.pie!).second[1]!.ability.id } } };
    const player: any = { id: "me-1", first: "A", last: "B", num: "1", town: "", origin: "", sport: "nfl", pos: t.pos, age: 25, body: s.build.body, ceil: s.build.ceil, pie: s.build.pie, now: t.start(s.build, 25), part: {}, points: 0, breaks: 0, look: {}, gear: {}, badges: {}, loadouts: [[], []], loadout: 0, anims: {}, persona: { me: 0, loud: 0, brand: 0 }, wear: 15 };
    const g = new CareerSession({ sport: "nfl", mode: "full", level: "pro", seed: 900 + i, player, us: side(i), them: side(i + 9), home: true, role: { starter: true, share: 1 }, trust: 60, chem: 60 } as any);
    const rng = makeRng(i + 1);
    let [n, hot, lit] = [0, 0, 0];
    for (let b = g.next(); b && n < 400; b = g.next(), n++) { if (b.hot) { hot++; lit++; } g.done(autoDown(b.down, 0.75, rng)); }
    const r = g.result();
    console.log(`${t.pos} ${s.name.padEnd(28)} ${g.sig!.name} (${g.sig!.downs} snaps): on for ${hot} of ${n}. Always on: ${[...new Set(Object.values(alwaysOn(player).from))].join(", ")}. Fired: ${Object.entries(r.fired).map(([k, v]) => `${k} ${v}`).join(", ") || "-"}`);
  });
