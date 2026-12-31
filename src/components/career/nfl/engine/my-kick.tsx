/**
 * Career · Football: his team kicks and he takes it (lib/career/nfl/engine/my-kick.ts). Never on a screen while KICK_HAND is off. The kick itself, the pull and the ring at the
 * foot, is piece A of BB Players/KICKING-BUILD.md and goes where the line below is; what it hands back is one of the words of my-kick.ts.
 */
import type { Kit } from "@/components/rebuild/gameday/draw";
import { KickMeter } from "@/components/rebuild/gameday/kick-meter";
import { fgWord, puntWord, SIM_IT, xpWord, type KickAsk } from "@/lib/career/nfl/engine/my-kick";
import type { Lineup } from "@/lib/rebuild/depth";
import { fgGood } from "@/lib/rebuild/play/kick";
import { punt, XP_YARDS } from "@/lib/rebuild/play/kick-hand";

const NAME = { fg: "field goal", xp: "Extra point", punt: "Punt", kickoff: "Kickoff" } as const;
export const title = (a: KickAsk) =>
  a.kind === "fg"
    ? `${a.far}-yard field goal${a.forWhat ? ` to ${a.forWhat}` : ""}`
    : a.kind === "xp" && a.forWhat
      ? `Extra point to ${a.forWhat}`
      : NAME[a.kind];

export function MyKick({
  ask,
  kit,
  who,
  onDone,
}: {
  ask: KickAsk;
  /** His team in front. */ kit: Kit;
  who: { off: Lineup; def: Lineup };
  onDone: (word: string) => void;
}) {
  if (ask.kind === "fg" || ask.kind === "xp") {
    const xp = ask.kind === "xp";
    const dist = xp ? XP_YARDS : ask.far;
    return (
      <KickMeter
        kind="fg"
        hand
        blocked={ask.blocked}
        xp={xp}
        title={title(ask)}
        dist={dist}
        kpw={ask.kpw}
        kac={ask.kac}
        // (The picture's line of scrimmage: the posts 10 past the goal line, the ball 7 behind the line.)
        scene={{ kit, yl: 117 - dist, who }}
        onDone={(k) =>
          onDone(k ? (xp ? xpWord : fgWord)(fgGood(dist, ask.kpw, ask.kac, k).good) : SIM_IT)
        }
      />
    );
  }
  if (ask.kind === "punt")
    return (
      <KickMeter
        kind="punt"
        hand
        blocked={ask.blocked}
        dist={0}
        kpw={ask.kpw}
        kac={ask.kac}
        scene={{ kit, yl: 100 - ask.toGoal, who }}
        onDone={(k, way) => onDone(k && way ? puntWord(punt(way, ask.kpw, ask.toGoal, k)) : SIM_IT)}
      />
    );
  return (
    <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-background text-foreground">
      <span className="jp-chip">{ask.togo ? `4th & ${ask.togo}` : ask.name}</span>
      <span className="font-display text-3xl uppercase leading-none">{title(ask)}</span>
      {/* (A: kickoffs by hand, still to come.) */}
      <button type="button" className="rb-cta px-8" onClick={() => onDone(SIM_IT)}>
        Sim it
      </button>
    </div>
  );
}
