/**
 * Rebuild NBA · Gameday — how you like to play, kept on the phone (every mode reads it). Your team is not here: it
 * is Rebuild's own setting (lib/rebuild/app.ts), so picking one anywhere picks it everywhere.
 */
import { joinSwitches, setSwitches } from "@/lib/switches";
import { useCallback, useState } from "react";
import type { Amount } from "@/lib/rebuild/nba/play/franchise";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { VolumeSliders } from "@/components/rebuild/gameday/audio/volume-sliders";
import { keepThumb, thumbPref } from "@/lib/rebuild/thumb-pref";
import { newPicture, setNewPicture } from "./look";
import { startOver } from "./teach";
import { SwipePicture } from "./thumb-help";
import { small } from "@/components/rebuild/gameday/small";

export type CamAngle = "standard" | "zoom" | "wide" | "sky";
export const CAMS: { v: CamAngle; label: string }[] = [
  { v: "standard", label: "Standard" },
  { v: "zoom", label: "Close" },
  { v: "wide", label: "Wide" },
  { v: "sky", label: "High" },
];
export type Level = "rookie" | "pro" | "allpro";
export const LEVELS: { v: Level; label: string; note: string }[] = [
  { v: "rookie", label: "Rookie", note: "Wider release windows, and the computer misses more." },
  { v: "pro", label: "Pro", note: "Ratings decide it. Your timing is the edge." },
  { v: "allpro", label: "All-Pro", note: "Tight windows, and the computer punishes an open look." },
];
/** Steps on your release window, and what the computer's shots gain or lose. */
export const LEVEL_EASE: Record<Level, { ease: number; cpu: number }> = { rookie: { ease: 1.4, cpu: -0.035 }, pro: { ease: 0.3, cpu: 0 }, allpro: { ease: -0.5, cpu: 0.03 } };

export interface HoopPrefs {
  cam: CamAngle;
  level: Level;
  sound: boolean;
  buzz: boolean;
  quarter: 3 | 4 | 5;
  /** How much of a franchise game you play. */
  amount: Amount;
  /** Seen the short how-to. */
  guide: boolean;
  /** Arcade: swipes for the right thumb, or a button for each thing. */
  moves: "swipe" | "buttons";
}
const KEY = "bb-hoop-prefs";
const START: HoopPrefs = { cam: "standard", level: "pro", sound: true, buzz: true, quarter: 4, amount: 2, guide: false, moves: "swipe" };

export function readHoopPrefs(): HoopPrefs {
  joinSwitches();
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<HoopPrefs>;
    return {
      cam: CAMS.some((c) => c.v === v.cam) ? v.cam! : START.cam,
      level: LEVELS.some((c) => c.v === v.level) ? v.level! : START.level,
      sound: v.sound !== false,
      buzz: v.buzz !== false,
      quarter: v.quarter === 3 || v.quarter === 5 ? v.quarter : 4,
      amount: ([2, 4, 6, 12, "crunch"] as Amount[]).includes(v.amount as Amount) ? v.amount! : START.amount,
      guide: v.guide === true,
      moves: thumbPref(v.moves),
    };
  } catch {
    return { ...START };
  }
}
let cam: CamAngle | null = null;
/** Read every frame, so it is remembered rather than looked up. */
export const camPref = (): CamAngle => (cam ??= readHoopPrefs().cam);

export function useHoopPrefs(): [HoopPrefs, (next: Partial<HoopPrefs>) => void] {
  const [p, setP] = useState(readHoopPrefs);
  const set = useCallback((next: Partial<HoopPrefs>) => {
    if (next.moves) keepThumb(next.moves);
    // (New look: Sound and Vibration are one for both sports.)
    if (arcadeOn() && (next.sound !== undefined || next.buzz !== undefined)) setSwitches(next);
    setP((old) => {
      const v = { ...old, ...next };
      cam = v.cam;
      try {
        localStorage.setItem(KEY, JSON.stringify(v));
      } catch {
        /* private mode */
      }
      return v;
    });
  }, []);
  return [p, set];
}

function Pick<T extends string | number>({ title, value, options, onPick }: { title: string; value: T; options: { v: T; label: string }[]; onPick: (v: T) => void }) {
  return (
    <div className="mt-3">
      <div className={`${small("text-[11px]")} font-semibold text-muted-foreground`}>{title}</div>
      <div className="mt-1 flex gap-1.5">
        {options.map((o) => (
          <button key={String(o.v)} type="button" onClick={() => onPick(o.v)} className={`h-11 min-w-0 flex-1 px-1 text-xs font-semibold ${value === o.v ? "bg-foreground text-background" : "border border-border bg-surface-2"}`}>
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/** The settings, for the start screen and the pause button in a game. */
/** `set`: the other side is as good as it is (Park's teams), so there is no difficulty to pick. */
export function HoopSettings({ prefs, update, set = false, during = false }: { prefs: HoopPrefs; update: (next: Partial<HoopPrefs>) => void; set?: boolean | undefined; /** Opened in a game: that game keeps the difficulty it started with. */ during?: boolean | undefined }) {
  const [pic, setPic] = useState(newPicture);
  const [arcade] = useState(arcadeOn);
  const [again, setAgain] = useState(false);
  return (
    <div>
      {!set && (
        <>
          <Pick title="Difficulty (against the computer)" value={prefs.level} options={LEVELS} onPick={(level) => update({ level })} />
          <p className={`mt-1 ${small("text-[11px]")} text-muted-foreground`}>{LEVELS.find((l) => l.v === prefs.level)?.note}</p>
          {arcade && during && <p className={`mt-1 ${small("text-[11px]")} text-muted-foreground`}>From your next game.</p>}
        </>
      )}
      <Pick title="Camera" value={prefs.cam} options={CAMS} onPick={(c) => update({ cam: c })} />
      {/* (The new look draws its own picture: this choice does nothing there.) */}
      {!arcade && (
        <>
          <Pick
            title="Picture"
            value={pic ? "new" : "classic"}
            options={[{ v: "classic", label: "Classic" }, { v: "new", label: "New (test)" }]}
            onPick={(v) => {
              setNewPicture(v === "new");
              setPic(v === "new");
            }}
          />
          <p className={`mt-1 ${small("text-[11px]")} text-muted-foreground`}>New adds glowing lights, richer color and a real wood floor. Starts with your next game.</p>
        </>
      )}
      <Pick title="Sound" value={prefs.sound ? "on" : "off"} options={[{ v: "on", label: "On" }, { v: "off", label: "Off" }]} onPick={(v) => update({ sound: v === "on" })} />
      {arcade && prefs.sound && <VolumeSliders />}
      <Pick title="Vibration" value={prefs.buzz ? "on" : "off"} options={[{ v: "on", label: "On" }, { v: "off", label: "Off" }]} onPick={(v) => update({ buzz: v === "on" })} />
      {arcade && <Pick title="Right thumb" value={prefs.moves} options={[{ v: "swipe", label: "Swipes" }, { v: "buttons", label: "Buttons" }]} onPick={(moves) => update({ moves })} />}
      <div className={`mt-3 ${small("text-[11px]")} font-semibold text-muted-foreground`}>{arcade ? "How to play" : "Dribble moves"}</div>
      {arcade && prefs.moves === "swipe" ? (
        <>
          <SwipePicture />
          <p className="mt-1.5 text-[12px] leading-snug">
            Swipe anywhere on the right half. Up attacks the basket, sideways is a crossover, down is a step back. Swipe again right away to string another on. Tap a teammate to pass; tap the floor and the man with the ring gets it. SCREEN brings a teammate over. On defense: sideways stays in front of him, a tap steals, up blocks.
          </p>
          <button
            type="button"
            onClick={() => {
              startOver();
              setAgain(true);
            }}
            disabled={again}
            className="mt-2 h-11 w-full border border-border bg-surface-2 text-xs font-semibold"
          >
            {again ? "You'll see the tips again in your next game" : "Show me the swipes again"}
          </button>
        </>
      ) : arcade ? (
        <p className="mt-1 text-[12px] leading-snug">
          Flick MOVE up to attack the basket, sideways for a crossover, down for a step back. Or tap it and the stick picks. Again right away strings another on.
        </p>
      ) : <p className="mt-1 text-[12px] leading-snug">
        Tap MOVE and the stick picks: across is a crossover, at the rim a blow-by, back a step back, still a hesitation. Flick MOVE up for an in and out, sideways for behind the back, down for a spin. Tap again right away to string another on, like between the legs.
      </p>}
    </div>
  );
}
