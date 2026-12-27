/**
 * TWO ON TWO at the Lot (BB Players/FREE-FOOTBALL.md, Cory's words at its end): one drive with a real quarterback, he is one of the two receivers. What stands round the picture: how
 * far it still is and which of the four tries this is; and at the end of the drive what came of it. The down is the engine's (rebuild/play/two-on-two.ts), the drive
 * lib/park/football/two/drive.ts, the picture the practice's screen's.
 */
import { useCallback, useMemo, useRef, useState } from "react";
import { DRIVE, driveAfter, newDrive, twoOnTwo, type Drive } from "@/lib/park/football/two/drive";
import { AirPracticeScreen, type OneHooks } from "@/components/rebuild/gameday/air-practice";
import type { TwoOnTwo as Down } from "@/lib/rebuild/play/two-on-two";

type Screen = Parameters<typeof AirPracticeScreen>[0];
const ENDS: Record<NonNullable<Drive["over"]>, string> = { touchdown: "Touchdown", stopped: "Stopped", picked: "Picked off" };

export function TwoOnTwo({ off, def, kit, onLeave }: { off: Screen["off"]; def: Screen["def"]; kit: Screen["kit"]; onLeave: () => void }) {
  const [drive, setDrive] = useState<Drive>(() => newDrive());
  /** The drive is over, and he stands again. */
  const [closed, setClosed] = useState(false);
  /** A ball is in the air: nothing at the top, that is where it is seen. */
  const [flying, setFlying] = useState(false);
  const at = useRef<{ drive: Drive; told: unknown }>({ drive, told: null });
  const hooks = useMemo<OneHooks>(
    () => ({
      next: () => null,
      makes: (o, feel) => (at.current.drive.over ? null : twoOnTwo(o, at.current.drive, feel)),
      sees: (s) => setFlying(s.flying),
      ended: (seen) => {
        const s = seen as unknown as Down, a = at.current;
        if (a.told !== s) {
          const d = driveAfter(a.drive, s);
          if (d) (a.told = s), (a.drive = d), setDrive(d);
        }
        if (a.told === s && a.drive.over && s.ready) setClosed(true);
      },
    }),
    [],
  );
  const again = useCallback(() => {
    at.current.drive = newDrive(at.current.drive);
    setDrive(at.current.drive);
    setClosed(false);
  }, []);
  const gone = Math.max(0, Math.min(1, 1 - drive.toGo / DRIVE.toGo));
  return (
    <AirPracticeScreen
      off={off}
      def={def}
      kit={kit}
      onClose={onLeave}
      start="covered"
      one={hooks}
      done={closed}
      board={[drive.tds, drive.n + (closed ? 1 : 0) - drive.tds]}
      top={
        <div className="pointer-events-none absolute inset-0 z-30 select-none">
          {!closed && (
            <div role="status" aria-label={`${drive.toGo} yards to go, try ${drive.down} of ${DRIVE.downs}`} className={`absolute left-1/2 top-[max(0.75rem,env(safe-area-inset-top))] flex -translate-x-1/2 items-center gap-3 rounded-full bg-background/75 px-4 py-2 transition-opacity duration-150 ${flying ? "opacity-0" : ""}`}>
              <span key={drive.toGo} className="min-w-[2ch] text-right font-display text-2xl leading-none text-foreground animate-in zoom-in-125 duration-200">{drive.toGo}</span>
              <span className="text-[12px] font-bold text-foreground/80">yards</span>
              {/* (From where the drive began to the end zone.) */}
              <span className="relative block h-2 w-20 overflow-hidden rounded-full bg-foreground/20">
                <span className="absolute inset-y-0 left-0 rounded-full bg-primary transition-[width] duration-500" style={{ width: `${gone * 100}%` }} />
              </span>
              <span className="flex items-center gap-1.5">
                {Array.from({ length: DRIVE.downs }, (_, i) => (
                  <span key={i} className={`block h-3 w-3 rounded-full ${i < drive.down - 1 ? "bg-foreground/25" : i === drive.down - 1 ? "bg-foreground ring-2 ring-foreground/40" : "border-2 border-foreground/60"}`} />
                ))}
              </span>
            </div>
          )}
          <button type="button" aria-label="Leave" onClick={onLeave} className="pointer-events-auto absolute right-[max(0.75rem,env(safe-area-inset-right))] top-[max(0.75rem,env(safe-area-inset-top))] z-10 h-11 rounded-xl bg-background/85 px-4 text-[13px] font-bold text-foreground">
            Done
          </button>
          {closed && drive.over && (
            <div className="pointer-events-auto absolute inset-0 flex flex-col items-center justify-center gap-4 bg-background/65 animate-in fade-in duration-200">
              <p role="status" className={`font-display text-7xl leading-none ${drive.over === "touchdown" ? "text-primary" : "text-foreground"}`}>{ENDS[drive.over]}</p>
              {drive.over !== "touchdown" && <p className="text-sm font-semibold text-foreground/80">{drive.toGo} yards short</p>}
              <button type="button" autoFocus onClick={again} className="h-14 min-w-56 rounded-2xl bg-primary px-8 font-display text-2xl text-primary-foreground active:scale-95">
                Again
              </button>
            </div>
          )}
        </div>
      }
    />
  );
}
