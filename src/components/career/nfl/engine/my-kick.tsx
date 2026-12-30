/**
 * Career · Football: his team kicks and he takes it (lib/career/nfl/engine/my-kick.ts). Never on a screen while KICK_HAND is off. The kick itself, the pull and the ring at the
 * foot, is piece A of BB Players/KICKING-BUILD.md and goes where the line below is; what it hands back is one of the words of my-kick.ts.
 */
import type { Kit } from "@/components/rebuild/gameday/draw";
import { SIM_IT, type KickAsk } from "@/lib/career/nfl/engine/my-kick";
import type { Lineup } from "@/lib/rebuild/depth";

const NAME = { fg: "field goal", xp: "Extra point", punt: "Punt", kickoff: "Kickoff" } as const;
export const title = (a: KickAsk) => (a.kind === "fg" ? `${a.far}-yard field goal${a.forWhat ? ` to ${a.forWhat}` : ""}` : a.kind === "xp" && a.forWhat ? `Extra point to ${a.forWhat}` : NAME[a.kind]);

export function MyKick({ ask, onDone }: { ask: KickAsk; /** His team in front. */ kit: Kit; who: { off: Lineup; def: Lineup }; onDone: (word: string) => void }) {
  return (
    <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-background text-foreground">
      <span className="jp-chip">{ask.togo ? `4th & ${ask.togo}` : ask.name}</span>
      <span className="font-display text-3xl uppercase leading-none">{title(ask)}</span>
      {/* (A: the kick by hand.) */}
      <button type="button" className="rb-cta px-8" onClick={() => onDone(SIM_IT)}>
        Sim it
      </button>
    </div>
  );
}
