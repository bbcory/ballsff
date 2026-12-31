/**
 * Career — the start on one page: his name, where he plays and how he looks, all filled in already. Then the big button builds him: skills, size, ratings,
 * moves, takeovers (Cory, Dec 27: "it didnt even prompt me to create a build"). Built, he comes back here and the button puts him on the floor. Somebody in a
 * hurry takes a ready-made player: the small button. Everything else is behind "Change more". The old look's way of building him (create.tsx); the open builder (open-create.tsx) takes its names and first game.
 */
import { useState } from "react";
import { ChevronRight, Shuffle } from "lucide-react";
import { SKINS } from "@/components/rebuild/athlete/hero-look";
import { Sheet } from "@/components/rebuild/app/sheet";
import type { CareerPlayer, CareerPos, CareerSport } from "@/lib/career/contract";
import { CAREER_POSITIONS } from "@/lib/career/contract";
import { START_WHERE, type StartWhere } from "@/lib/career/start-at";
import { POS_LONG } from "@/lib/career/stats";
import { haptic } from "@/lib/haptics";
import { ArcadePlace, useArcade } from "../arcade-place";
import { Figure } from "../figure";
import type { Who } from "../name-step";
import "./tale.css";

const FIRST = ["Jamal", "Tyson", "Marcus", "Cole", "Isaac", "Deshawn", "Ray", "Mateo", "Xavier", "Grant", "Tobias", "Andre", "Silas", "Micah", "Roman", "Kendrick"];
const LAST = ["Tate", "Holloway", "Banks", "Pruett", "Carver", "Mosley", "Ortega", "Fields", "Langley", "Sutton", "Whitaker", "Dawes", "Beckett", "Rollins", "Vaughn", "Ames"];
const any = (xs: readonly string[]) => xs[Math.floor(Math.random() * xs.length)]!;
/** A name to start with: most people type their own over it, nobody has to. */
export const someName = () => ({ first: any(FIRST), last: any(LAST) });

export interface More {
  label: string;
  note: string;
  go: () => void;
}
export function StartStep({ sport, ready, pos, onPos, who, onWho, man, colors, onSkin, onShuffle, line, where, onWhere }: { sport: CareerSport; ready: (p: CareerPos) => boolean; pos: CareerPos; onPos: (p: CareerPos) => void; who: Who; onWho: (w: Who) => void; man: Pick<CareerPlayer, "id" | "last" | "num" | "body" | "look" | "gear" | "sport">; colors: { c: string; c2: string; word: string }; onSkin: (skin: string) => void; onShuffle: () => void; /** What kind of player he is, in a line. */ line: string; /** Where the career begins (the arcade look). */ where: StartWhere; onWhere: (w: StartWhere) => void }) {
  const arcade = useArcade();
  return (
    <div className="ct-start">
      <div className="ct-start-man" data-arcade={arcade}>
        {arcade && <ArcadePlace place={sport === "nfl" ? "field" : "gym"} c={colors.c2} c2={colors.c} />}
        <Figure player={man} colors={colors} shot="body" className="ct-start-fig" />
        <button type="button" onClick={() => (haptic("light"), onShuffle())} className="ct-skip ct-shuffle">
          <Shuffle className="h-4 w-4" aria-hidden />
          New look
        </button>
      </div>
      <div className="ct-start-side">
        <div className="grid grid-cols-2 gap-2.5">
          {(["first", "last"] as const).map((k) => (
            <label key={k} className="block">
              <span className="rx-set-h">{k === "first" ? "First name" : "Last name"}</span>
              <input value={who[k]} maxLength={k === "first" ? 14 : 16} autoComplete="off" autoCorrect="off" autoCapitalize="words" onFocus={(e) => e.target.select()} onChange={(e) => onWho({ ...who, [k]: e.target.value })} className="cr-input" />
            </label>
          ))}
        </div>
        <div>
          <span className="rx-set-h">Position: {POS_LONG[pos].toLowerCase()}</span>
          <div className="ct-pos" role="radiogroup" aria-label="Position">
            {CAREER_POSITIONS[sport].map((p) => (
              <button key={p} type="button" role="radio" aria-checked={p === pos} aria-label={POS_LONG[p]} disabled={!ready(p)} onClick={() => (haptic("light"), p !== pos && onPos(p))}>
                {p}
              </button>
            ))}
          </div>
        </div>
        <div>
          <span className="rx-set-h">Skin</span>
          <div className="ct-skins" role="radiogroup" aria-label="Skin">
            {SKINS.filter((_, i) => i % 2 === 0).map((s, i) => (
              <button key={s} type="button" role="radio" aria-checked={s === man.look.skin} aria-label={`Skin ${i + 1}`} onClick={() => (haptic("light"), onSkin(s))} style={{ background: s }} />
            ))}
          </div>
        </div>
        <p className="text-[14px] leading-snug text-muted-foreground">{line}</p>
        {arcade && (
          <div>
            <span className="rx-set-h">Where he starts</span>
            <div className="ct-pos" role="radiogroup" aria-label="Where he starts">
              {START_WHERE.map((x) => (
                <button key={x.id} type="button" role="radio" aria-checked={x.id === where} onClick={() => (haptic("light"), onWhere(x.id))}>
                  {x.label}
                </button>
              ))}
            </div>
            <p className="mt-1.5 text-[13px] leading-snug text-muted-foreground">{START_WHERE.find((x) => x.id === where)!.note}</p>
          </div>
        )}
      </div>
    </div>
  );
}

export function StartFoot({ named, err, built, busy, where, onBuild, onPlay, more }: { named: boolean; err: string | null; /** The skipped school is being played. */ busy: boolean; where: StartWhere; /** He has been through the builder. */ built: boolean; onBuild: () => void; onPlay: () => void; more: More[] }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      {(err || !named) && <p className="mb-2 text-center text-[13px] text-muted-foreground">{err ?? "He needs a first and a last name."}</p>}
      <button type="button" disabled={!named || busy} onClick={built ? onPlay : onBuild} className="rx-cta">
        {busy ? "Getting him there…" : !built ? "Build your player" : "Start his career"}
      </button>
      {!built && (
        <button type="button" disabled={!named || busy} onClick={onPlay} className="rx-alt mt-2">
          {busy ? "Getting him there…" : "Use a ready-made player"}
        </button>
      )}
      <button type="button" aria-haspopup="dialog" onClick={() => (haptic("light"), setOpen(true))} className="mt-1 h-11 w-full text-[15px] font-semibold text-muted-foreground">
        Change more
      </button>
      {open && (
        <Sheet title="Change more" onClose={() => setOpen(false)}>
          <div className="grid gap-2.5">
            {more.map((m) => (
              <button key={m.label} type="button" onClick={() => (haptic("light"), setOpen(false), m.go())} className="rx-choice">
                <span className="min-w-0 flex-1">
                  <b>{m.label}</b>
                  <span>{m.note}</span>
                </span>
                <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
              </button>
            ))}
          </div>
        </Sheet>
      )}
    </>
  );
}

// ---------------------------------------------------------------- straight to the first game

/** The career that was just made with "Play your first game": the next time it opens, its first game does. Gone when the app is loaded again. */
let first: number | null = null;
/** By its seed: the spot it is kept in can still change. */
export const firstGame = (seed: number) => void (first = seed);
/** Whether this career goes straight to its game; asks only once. */
export function takeFirst(seed: number): boolean {
  if (first !== seed) return false;
  first = null;
  return true;
}
