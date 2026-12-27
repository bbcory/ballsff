// With a friend: how long after the press his own phone shows it (jump at a shot, hand at the ball, dribble move), as before and now; and how often the game then didn't do it.
//   bun scripts/gameday/friend-buttons.ts <ms each way> <games>
import { testSquad } from "@/lib/park/game/teams"; import { IN } from "@/lib/rebuild/nba/play/sim"; import type { SquadCopy } from "@/lib/park/net/park-kit"; import { parkBench, Table } from "@/lib/park/net/table";
const [ms = "50", N = "4"] = process.argv.slice(2), WHAT: Record<number, string> = { [IN.contest]: "jump", [IN.steal]: "hand", [IN.move]: "move" };
for (const now of [false, true]) {
  const by: Record<string, number[]> = { jump: [], hand: [], move: [] }, begun = { jump: 0, move: 0, hand: 0 } as any, twice = { jump: 0, move: 0 } as any, never = { jump: 0, move: 0 } as any; let wrong = 0;
  for (let S = 1; S <= Number(N); S++) {
    const t = new Table({ seed: S * 11, people: [0, 1, 2], bench: parkBench({ seed: S * 11, squad: testSquad(), seats: [0, 1, 2], foe: "sunday" }), ms: Number(ms), lost: 0.03 }), st = new Map<SquadCopy, any>(); let f = 0;
    t.run(240, () => { f++;
      for (const seat of [1, 2]) { const p = t.phone(seat); if (!p || p.role === "host") continue; const c = p.copy as SquadCopy, me = c.man(); if (!me) continue;
        let q = st.get(c); if (!q) { st.set(c, (q = { press: {}, at: c.sim.events.length, jump: 0, mv: 0, last: {} })); const was = c.pressed.bind(c); c.pressed = (b) => { const w = WHAT[b[0]]; if (w && me.act === "idle" && !me.jump && !me.mv && !me.stun) q.press[w] = f; if (now || !w) was(b); }; }
        const shown = (w: string) => { if (q.press[w] !== undefined && f - q.press[w] < 60) by[w]!.push(f - q.press[w]); if (f - (q.last[w] ?? -999) < 34 && w !== "hand") twice[w]++; q.last[w] = f; begun[w]++; delete q.press[w]; };
        if (me.jump > 0 && !q.jump) shown("jump"); if (me.mv > 0 && !q.mv) shown("move"); q.jump = me.jump; q.mv = me.mv;
        for (; q.at < c.sim.events.length; q.at++) { const e = c.sim.events[q.at]!; if (e.k === "reach" && e.e === me.i && q.press.hand !== undefined) shown("hand"); } } });
    wrong += t.wrong;
  }
  const f = (w: string) => { const l = by[w]!.sort((a, b) => a - b); return `${w} ${l.length ? Math.round((l[l.length >> 1]! * 1000) / 60) : "-"} ms (slowest tenth ${l.length ? Math.round((l[Math.floor(l.length * 0.9)]! * 1000) / 60) : "-"}, ${l.length} seen${twice[w] !== undefined ? `, twice ${twice[w]}` : ""})`; };
  console.log(`${ms} ms each way, ${now ? "NOW" : "BEFORE"}: ${["jump", "hand", "move"].map(f).join("; ")}; wrong pictures ${wrong}`);
}
