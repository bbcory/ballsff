// Five flows for Safari's engine, made-up teams: ?go=fr | hoops&mode=half|def | late | block | two. Never shipped.
import "./made-up";
import "@/styles.css";
import { useState } from "react";
import { createRoot } from "react-dom/client";
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from "@tanstack/react-router";
import { JumpInGame } from "@/components/rebuild/gameday/game";
import { NbaPractice } from "@/components/rebuild/nba/gameday/practice";
import { NbaFranchiseGame } from "@/components/rebuild/nba/gameday/franchise-game";
import "@/lib/rebuild/nba/wire";
import { HoopSim } from "@/lib/rebuild/nba/play/sim";
import { newSave as nbaSave } from "@/lib/rebuild/nba/league";
import { simDay, userGameToday } from "@/lib/rebuild/nba/season";
import { newSave } from "@/lib/rebuild/season";
import { asksForTwo } from "@/lib/rebuild/coach-clock";
import { Court3D } from "@/components/rebuild/nba/gameday/court3d";
import { answerCall, startCall, twoMinute } from "@/lib/rebuild/live";
/* eslint-disable @typescript-eslint/no-explicit-any */
const W = window as any;
const hoop0 = HoopSim.prototype.step;
HoopSim.prototype.step = function (this: any, ...a: any[]) { W.__hoop = this; return (hoop0 as any).apply(this, a); };
const court0 = Court3D.prototype.frame;
Court3D.prototype.frame = function (this: any, ...a: any[]) { W.__court = this; return (court0 as any).apply(this, a); };
const q = new URLSearchParams(location.search), go = q.get("go")!;

/** A franchise game played on by the coaches, in this very engine, until the moment asked for stands. */
function find(pack: any) {
  for (let seed = 1; seed < 500; seed++) {
    const save = JSON.parse(JSON.stringify(newSave(pack, 6, 0, seed))) as any;
    const s = (startCall as any)(save, "jump", true, true, true);
    if (!s) continue;
    for (let n = 0; n < 250 && s.game.waiting && !s.game.over; n++) {
      const w = s.game.waiting, lead = s.game.score[s.side] - s.game.score[s.side ? 0 : 1], tm = (twoMinute as any)(save, s);
      const hit =
        go === "two" ? w.kind === "two" && asksForTwo(lead, w.q, w.clock)
        : go === "block" ? ((w.kind === "xp" || w.kind === "fg") && !!s.game.blockOf(w.kind)) || (w.kind === "fourth" && w.yl >= 60 && !!s.game.blockOf("fg"))
        : s.game.q === 2 && !!tm.left && tm.spike && Math.abs(lead) <= 8;
      if (hit) return { save, what: `seed ${seed}, call ${n}, ${w.kind}, q${s.game.q} ${Math.round(s.game.clock)}s, ${s.game.score.join("-")}` };
      answerCall(save, s, null);
    }
  }
  return null;
}

let Page: () => any;
if (go === "hoops") {
  Page = () => <NbaPractice open={(q.get("mode") ?? "half") as "half"} onClose={() => {}} />;
} else if (go === "fr") {
  const pack = await (await fetch("/rebuild-data/nba.v1.json")).json();
  const first = (nbaSave as any)(pack, { slot: 0, team: 1, seed: 77, start: "today" });
  for (let i = 0; i < 60 && !userGameToday(first); i++) simDay(first);
  Page = () => {
    const [save, setSave] = useState<any>(first);
    W.__save = save;
    return <NbaFranchiseGame save={save} update={((f: any) => setSave((s: any) => { f(s); return { ...s }; })) as never} onClose={() => (document.title = "closed")} openBox={() => (document.title = "box")} />;
  };
} else {
  const pack = await (await fetch("/rebuild-data/nfl.v7.json")).json();
  const found = find(pack);
  W.__found = found?.what ?? "none found";
  Page = () => {
    const [save, setSave] = useState<any>(found!.save);
    W.__save = save;
    return <JumpInGame save={save} update={((f: any) => setSave((s: any) => { const n = { ...s }; f(n); return n; })) as never} openBox={() => (document.title = "box")} onClose={() => (document.title = "closed")} />;
  };
}
const router = createRouter({ routeTree: createRootRoute({ component: () => <div className="rebuild"><Page /></div> }), history: createMemoryHistory() });
createRoot(document.getElementById("root")!).render(<RouterProvider router={router as never} />);
W.__up = true;
