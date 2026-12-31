/**
 * TWO ON TWO at the Lot, he covers: one drive of theirs, four tries, and he keeps them out. What stands round the picture: how far they still have and how many tries, and at the end
 * how often in a row he has kept them out. The down is the engine's (rebuild/play/you-cover.ts), the picture the practice's screen's.
 */
import { useAskLeave } from "./ask-leave";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { many } from "@/lib/many";
import { Shield } from "lucide-react";
import { useCallback, useMemo, useRef, useState } from "react";
import { AirPracticeScreen, type OneHooks } from "@/components/rebuild/gameday/air-practice";
import { GoEnd } from "@/components/park/menu/go-end";
import { DRIVE, driveAfter, newDrive, twoOnTwo, type Drive } from "@/lib/park/football/two/drive";
import type { PasserId } from "@/lib/park/football/lot-looks";
import { FirstWords, type Word } from "./first-words";
import { TwoPasser } from "./two-passer";
import { coverWord, isNewTo, taught } from "@/lib/park/football/two/sides";
import { triesLeft } from "@/lib/park/football/two/words";
import { countStop, keptStops } from "@/lib/park/football/two/you-cover";
import type { TwoOnTwo as Down } from "@/lib/rebuild/play/two-on-two";

type Screen = Parameters<typeof AirPracticeScreen>[0];

/** How to play, in the gear's sheet (settings.tsx). */
const COVER_HOW = ["Your left thumb runs you. Stay on your man and keep them out.", "Four tries, and they need to get it all the way."] as const;

export function TwoCover({ canMe = false, onWho, off, def, kit, onLeave }: { /** He can throw as well. */ canMe?: boolean; /** After a drive: he catches or throws instead. */ onWho: (id: PasserId | "me") => void; off: Screen["off"]; def: Screen["def"]; kit: Screen["kit"]; onLeave: () => void }) {
  const [askLeave, asking] = useAskLeave(onLeave);
  const [drive, setDrive] = useState<Drive>(() => newDrive());
  const [closed, setClosed] = useState<{ row: number; best: number } | null>(null);
  const [flying, setFlying] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const [word, setWord] = useState<Word | null>(null);
  const [learns] = useState(() => ({ on: isNewTo("cover") }));
  const at = useRef<{ drive: Drive; told: unknown; closing: boolean }>({ drive, told: null, closing: false });
  const hooks = useMemo<OneHooks>(
    () => ({
      covers: true,
      next: () => null,
      makes: (o, feel) => (at.current.drive.over ? null : twoOnTwo(o, at.current.drive, feel, "cover")),
      sees: (s) => {
        setFlying(s.flying);
        setWord(learns.on && !at.current.drive.over ? coverWord(s as unknown as Down) : null);
      },
      ended: (seen) => {
        const s = seen as unknown as Down, a = at.current;
        if (a.told !== s) {
          const d = driveAfter(a.drive, s);
          if (d) (a.told = s), (a.drive = d), setDrive(d);
        }
        if (a.told === s && a.drive.over && s.ready && !a.closing) {
          a.closing = true;
          if (learns.on) (learns.on = false), taught("cover");
          setWord(null);
          const best = keptStops().best;
          setClosed({ row: countStop(a.drive.over !== "touchdown").row, best });
        }
      },
    }),
    [learns],
  );
  const spot = useRef<HTMLDivElement | null>(null);
  const again = useCallback(() => {
    at.current.drive = newDrive(at.current.drive);
    at.current.closing = false;
    setDrive(at.current.drive);
    setClosed(null);
  }, []);
  const left = DRIVE.downs - drive.down + 1, stopped = drive.over !== null && drive.over !== "touchdown";
  return (
    <AirPracticeScreen
      off={off}
      def={def}
      kit={kit}
      onClose={onLeave}
      gear={{ solo: true, how: COVER_HOW }}
      start="covered"
      one={hooks}
      done={!!closed}
      board={[drive.n + (closed ? 1 : 0) - drive.tds, drive.tds]}
      top={
        <div className="pointer-events-none absolute inset-0 z-30 select-none overflow-hidden">
          {!closed && <FirstWords word={word} spot={spot} />}
          {!closed && (
            <div role="status" aria-label={`They have ${many(drive.toGo, "yard")} to go, ${triesLeft(drive.down, DRIVE.downs)}`} className={`absolute left-1/2 top-[max(0.75rem,var(--safe-top,0px))] flex h-11 -translate-x-1/2 items-center gap-2.5 whitespace-nowrap rounded-full bg-background/85 px-4 transition-opacity duration-150 ${flying ? "opacity-0" : ""}`}>
              <span className="text-[13px] font-bold leading-none text-foreground/85">They need</span>
              <span key={drive.toGo} className="min-w-[1.6ch] text-center font-display text-[26px] leading-none tabular-nums text-foreground">{drive.toGo}</span>
              <i className="h-5 w-px bg-foreground/30" aria-hidden />
              <span className="flex items-center gap-1.5" aria-hidden>
                {Array.from({ length: DRIVE.downs }, (_, i) => (
                  <i key={i} className={`block h-3 w-3 rounded-full ${i < left ? "bg-foreground" : "border-2 border-foreground/35"}`} />
                ))}
              </span>
              <span className={`text-[13px] font-bold leading-none ${left === 1 ? "text-warning" : "text-foreground/85"}`}>{triesLeft(drive.down, DRIVE.downs)}</span>
            </div>
          )}
          {asking}
          {!closed && !arcadeOn() && (
            <button type="button" aria-label="Leave" onClick={askLeave} className="pointer-events-auto absolute right-[max(0.75rem,var(--side-r,0px))] top-[max(0.75rem,var(--safe-top,0px))] z-10 h-11 rounded-xl bg-background/85 px-4 text-[13px] font-bold text-foreground">
              Done
            </button>
          )}
          {closed && (
            <GoEnd
              balls={[]}
              room={false}
              count={() => closed.row}
              unit={closed.row === 1 ? "stop" : "stops in a row"}
              total={closed.row}
              best={closed.row > closed.best}
              word={!stopped ? "They got in" : closed.row > closed.best ? "New best" : drive.over === "picked" ? "Picked off" : ""}
              says={stopped ? `Kept them out. ${closed.row} in a row.` : "They got in."}
              button={stopped ? "Next one" : "Again"}
              onNext={again}
              onLeave={onLeave}
            />
          )}
          {closed && !choosing && (
            <button type="button" onClick={() => setChoosing(true)} className="pointer-events-auto absolute bottom-[max(0.75rem,var(--safe-bottom,0px))] left-[max(0.75rem,var(--side-l,0px))] z-10 flex h-11 items-center gap-2 rounded-xl bg-background/85 px-3 text-[13px] font-bold text-foreground">
              <Shield className="h-6 w-6 text-warning" aria-hidden />
              You cover. Change
            </button>
          )}
          {closed && choosing && <TwoPasser who="cover" onPick={onWho} me={canMe} onCover={() => setChoosing(false)} />}
        </div>
      }
    />
  );
}
