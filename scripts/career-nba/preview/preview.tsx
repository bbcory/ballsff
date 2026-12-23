/**
 * Career · Basketball: one career game on its own, for looking at the game screen before the shared Career screens
 * can open one. NOT part of the app. To use it, on your own machine only (never commit these two edits):
 *   1. copy this file to src/components/career/nba/engine/zz-preview.tsx
 *   2. in src/routes/rebuild.index.tsx, make the component render <ZzPreview /> when location.hash has "zz=1"
 *      (read the hash in an effect, not during render)
 *   3. VITE_REBUILD_OPEN=1 bunx vite dev --config scripts/gameday/vite.gameday.config.ts --port 5199 --host 127.0.0.1
 *   4. open /rebuild#zz=1&mode=full&pos=SG&b=1&age=24&trust=60&seed=7   (mode=moments; b = which starter build)
 * shot.cjs beside this takes the screenshots (node shot.cjs <url> 844x390).
 */
import { Component, useEffect, useState, type ReactNode } from "react";
import type { GameAsk, GameResult } from "@/lib/career/contract";
import { GameScreen } from "@/components/career/nba/engine";
import { TABLES } from "@/lib/career/nba/engine/tables";
import { loadNbaPack } from "@/lib/rebuild/nba/store";
import { toPlayer } from "@/lib/rebuild/nba/play/sim";

class Catch extends Component<{ children: ReactNode }, { e: string }> {
  override state = { e: "" };
  static getDerivedStateFromError(e: Error) { return { e: `${e.message}\n${e.stack}` }; }
  override render() { return this.state.e ? <pre id="err">{this.state.e}</pre> : this.props.children; }
}
export const ZzPreview = () => <Catch><Inner /></Catch>;
function Inner() {
  const [ask, setAsk] = useState<GameAsk | null>(null);
  const [res, setRes] = useState<GameResult | null>(null);
  useEffect(() => {
    const q = new URLSearchParams(location.hash.slice(1));
    void loadNbaPack().then((pack) => {
      const roster = (t: number) => pack.players.filter((p) => p.t === t).sort((a, b) => b.ovr - a.ovr).slice(0, 11).map(toPlayer);
      const pos = (q.get("pos") ?? "SG") as "SG";
      const t = TABLES[pos];
      const b = t.starters[Number(q.get("b") ?? 1)]!.build;
      const age = Number(q.get("age") ?? 24);
      const player = { id: "me-prev", first: "Jay", last: "Rivers", num: "7", town: "Akron", origin: "smalltown", sport: "nba" as const, pos, age, body: b.body, ceil: b.ceil, now: t.start(b, age), part: {}, points: 0, breaks: 0, look: { skin: "#8a5a3c", head: "a", face: {}, hair: { style: "twists", color: "#15110f" }, beard: { style: "goatee", color: "#15110f" }, shape: {}, tattoos: {} }, gear: { home: { headband: "wide", armSleeve: "left" } }, badges: Object.fromEntries(["deadeye", "catch", "middy", "ankle", "dimer", "clamps", "acrobat", "sig.zone"].map((id) => [id, { xp: 200, tier: 3 as const }])), loadouts: [["deadeye", "catch", "middy", "ankle", "dimer", "clamps", "acrobat"], []], loadout: 0, sig: "sig.zone", anims: {}, persona: { me: 0, loud: 0, brand: 0 }, wear: 0 };
      const side = (i: number) => ({ name: pack.teams[i]!.n, ab: pack.teams[i]!.ab, c: pack.teams[i]!.c, c2: pack.teams[i]!.c2, ovr: 80, roster: roster(i) });
      setAsk({ sport: "nba", mode: (q.get("mode") ?? "full") as "full", level: "pro", seed: Number(q.get("seed") ?? 7), player, us: side(3), them: side(9), home: true, role: { starter: true, share: 0.7 }, trust: Number(q.get("trust") ?? 60), chem: 60, stakes: "Preview" });
    });
  }, []);
  (globalThis as { __res?: unknown }).__res = res;
  if (res) return <pre id="result" className="p-4 text-xs">{JSON.stringify(res, null, 1)}</pre>;
  if (!ask || !GameScreen) return <div>loading</div>;
  return <GameScreen ask={ask} onDone={setRes} onQuit={() => setRes({ quit: true } as never)} />;
}
