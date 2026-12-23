/** Gameday without another person: a game against the computer, practice, how to play and your controls. */
import { useEffect, useMemo, useState } from "react";
import { JumpInExhibition } from "@/components/rebuild/gameday/exhibition";
import { HowToPlay } from "@/components/rebuild/gameday/how-to-play";
import { JumpInPractice } from "@/components/rebuild/gameday/practice";
import { JumpSettings, useJumpPrefs } from "@/components/rebuild/gameday/prefs";
import { NbaPractice } from "@/components/rebuild/nba/gameday/practice";
import { HoopSettings, useHoopPrefs } from "@/components/rebuild/nba/gameday/prefs";
import type { RebuildPack } from "@/lib/rebuild/pack";
import { newSave } from "@/lib/rebuild/season";
import { loadPack } from "@/lib/rebuild/store";
import { Loading } from "./loading";
import { Sheet } from "./parts";
import type { Start } from "./play";

const HOOP_HOW: [string, string][] = [
  ["Shoot", "Hold SHOOT. A bar fills beside your player: let go when it turns gold (the button turns gold too), green is good. Better shooters get a wider gold band and more out of a perfect release. Close to the rim it's a lay-up or a dunk."],
  ["Pass", "PASS goes to the man with the white ring: point the stick at someone to pick him, or tap the man you want. A green ring means he's open. You become whoever catches it."],
  ["Move the ball", "Teammates cut to the rim, the passer often cuts too, and quick passes leave the defense a step behind. An open catch-and-shoot after good passes is the best jumper in the game. Hit a cutter with a step on his man and it's an alley-oop."],
  ["On fire", "Three makes in a row by one player and he's on fire until he misses: a little faster, a little better, easier timing."],
  ["Beat your man", "MOVE is a dribble move, picked by the stick: sideways is a crossover, at the rim is a blow-by, away from it is a step back, no stick is a hesitation. You get a burst of speed out of it. Go against the way he's leaning. The number on the button is his handle: high goes further and faster, low can lose it. Mash it and you lose the ball."],
  ["Defense", "Stay in front with the stick. CONTEST puts your hands up, and jumps when a shot is going up. STEAL when the ball is loose: mid-move or just caught. Mash it and you foul. SWITCH takes the man on the ball; tap any teammate to take him instead."],
  ["Calls", "The cards on the left run a play for you, or change your defense."],
  ["Leaving", "Hold the phone sideways. A back swipe pauses, and Leave game is the way out."],
];

export function Solo({ start, onClose, onPractice }: { start: Exclude<Start, { kind: "search" }>; onClose: () => void; onPractice: () => void }) {
  if (start.kind === "controls") return start.sport === "nfl" ? <BallControls onClose={onClose} /> : <HoopControls onClose={onClose} />;
  if (start.kind === "how") {
    if (start.sport === "nfl") return <HowToPlay onClose={onClose} onPractice={onPractice} />;
    return (
      <Sheet title="How to play" onClose={onClose}>
        <dl className="grid gap-3">
          {HOOP_HOW.map(([t, x]) => (
            <div key={t}>
              <dt className="font-display text-xl leading-tight">{t}</dt>
              <dd className="text-[15px] leading-snug">{x}</dd>
            </div>
          ))}
        </dl>
        <button type="button" onClick={onPractice} className="rx-cta mt-5">
          Try it on the practice court
        </button>
      </Sheet>
    );
  }
  if (start.sport === "nba") return start.kind === "cpu" ? <NbaPractice open="game" team={start.team} foe={start.foe} onClose={onClose} /> : <NbaPractice team={start.team} onClose={onClose} />;
  return <Ball start={start} onClose={onClose} />;
}
function Ball({ start, onClose }: { start: Extract<Start, { kind: "cpu" | "practice" }>; onClose: () => void }) {
  const [pack, setPack] = useState<RebuildPack | null>(null);
  const [bad, setBad] = useState(false);
  useEffect(() => void loadPack().then(setPack, () => setBad(true)), []);
  const field = useMemo(() => (pack && start.kind === "practice" ? newSave(pack, start.team, 0, 7) : null), [pack, start]);
  if (!pack) return <Loading bad={bad} onClose={onClose} />;
  return field ? <JumpInPractice save={field} onClose={onClose} /> : <JumpInExhibition pack={pack} team={start.team} foe={start.kind === "cpu" ? start.foe : undefined} onClose={onClose} />;
}
function BallControls({ onClose }: { onClose: () => void }) {
  const [p, set] = useJumpPrefs();
  return (
    <div className="rx-sheet-back" onClick={onClose}>
      <div className="w-full pb-[calc(0.75rem+var(--safe-bottom,0px))]" onClick={(e) => e.stopPropagation()}>
        <JumpSettings prefs={p} update={set} onClose={onClose} />
      </div>
    </div>
  );
}
function HoopControls({ onClose }: { onClose: () => void }) {
  const [p, set] = useHoopPrefs();
  return (
    <Sheet title="Controls" onClose={onClose}>
      <HoopSettings prefs={p} update={set} />
    </Sheet>
  );
}
