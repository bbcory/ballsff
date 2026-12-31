/** The end of the two-minute drill (lib/rebuild/drill.ts): his one drive, nothing of the game around it. */
import { useEffect } from "react";
import { drillDrive } from "@/lib/rebuild/drill";
import type { GameResult, PlayLog } from "@/lib/rebuild/sim";
import type { Player, Team } from "@/lib/rebuild/types";
import { starOf, statText, winBurst } from "./final";
import { sfx } from "./sound";

export function DrillEnd({ won, line, res, plays, clock, mySide, me, players, sound, onAgain, onDone }: {
  won: boolean;
  /** How the drive came out (drillLine). */
  line: string;
  res: GameResult;
  plays: readonly PlayLog[];
  /** Seconds left when the drive ended. */
  clock: number;
  mySide: 0 | 1;
  me: Team | undefined;
  players: Player[];
  sound: boolean;
  onAgain: () => void;
  onDone: () => void;
}) {
  useEffect(() => {
    if (won) {
      if (sound) sfx.cheer(true);
      winBurst([me?.c, me?.c2, "#ffffff"]);
    } else if (sound) sfx.groan();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const drive = drillDrive(plays, mySide);
  const star = starOf(res, mySide);
  const man = star ? players.find((p) => p.id === star.id) : undefined;
  const left = Math.floor(Math.max(0, clock));
  const nums: [string, string | number][] = [
    ["Plays", drive.plays],
    ["Yards", drive.yards],
    ["Time left", `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`],
  ];
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-background p-4" style={{ backgroundImage: `radial-gradient(120% 60% at 50% 0%, ${me?.c ?? "#1b5e31"}55, transparent 70%)` }}>
      <div role="dialog" aria-label="The drive" className="w-[min(420px,100%)] rounded-2xl border border-border bg-background p-5 text-center">
        <p className="font-display text-4xl leading-none">{won ? "You won it" : "They held on"}</p>
        <p className="mt-2 text-[15px] leading-snug">{line}</p>
        <dl className="mt-4 grid grid-cols-3 gap-2">
          {nums.map(([k, v]) => (
            <div key={k} className="rounded-2xl bg-surface px-1 py-2">
              <dt className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{k}</dt>
              <dd className="font-display text-3xl leading-none tabular-nums">{v}</dd>
            </div>
          ))}
        </dl>
        {star && man && (
          <p className="mt-3 text-[13px] leading-snug">
            <span className="block font-bold">{man.n}</span>
            <span className="text-muted-foreground">{statText(star.line)}</span>
          </p>
        )}
        <div className="mt-4 grid grid-cols-2 gap-3">
          <button type="button" onClick={onDone} className="min-h-12 rounded-2xl border border-border bg-surface px-4 font-bold">
            Done
          </button>
          <button type="button" onClick={onAgain} className="min-h-12 rounded-2xl bg-primary px-4 font-bold text-primary-foreground">
            Again
          </button>
        </div>
      </div>
    </div>
  );
}
