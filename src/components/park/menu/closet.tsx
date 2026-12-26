/**
 * The closet (scripts/athlete/park/menu.tsx, screen 8): your player stands there, you turn him with your thumb, tap a thing and he wears it.
 * Everything is open. What you pick is kept on this phone as you go (clothes/mine.ts) and is what you wear in the next Park game.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { type Fit, FITS, fitName, keepFit, keepOutfit, myFits, myOutfit, sameOutfit } from "@/components/park/clothes/mine";
import { loadStreet, type Outfit, outfitText } from "@/components/park/clothes/wear";
import { Pencil } from "lucide-react";
import { Page } from "@/components/rebuild/app/frame";
import { testSquad } from "@/lib/park/game/teams";
import type { PPlayer } from "@/lib/rebuild/nba/play/sim";
import { type Item, shotPart, SWATCHES, TABS, tintOf, wearing } from "./closet-items";
import type { StageMan } from "./squad-stage";
import type { Part, Stage } from "./squad-stage-view";

/** Whoever "You" is: his size, face, hair and number. */
export type Me = Omit<StageMan, "outfit" | "dark">;
/** "You" from the squad that goes into the game: the first of it, your own career player or the stand-in. */
export const meOf = (p: PPlayer): Me => ({ id: p.id, ht: p.ht, wt: p.wt ?? 200, num: p.j, ...(p.look ? { look: p.look } : {}) });
/** Pictures already taken, by what is on them. */
const taken = new Map<string, string>();

export function Closet({ me, onClose }: { me?: Me | undefined; onClose: () => void }) {
  const [mine, setMine] = useState<Outfit>(myOutfit);
  const [past, setPast] = useState<Outfit[]>([]);
  const [tabId, setTab] = useState(TABS[0]!.id);
  const [slot, setSlot] = useState(0);
  // His saved fits, in place of the shelves.
  const [fits, setFits] = useState<(Fit | null)[] | null>(null);
  // Stepped back to see all of him, whatever tab is open.
  const [whole, setWhole] = useState(false);
  const [stage, setStage] = useState<Stage | null>(null);
  const [failed, setFailed] = useState(false);
  // (The page puts what is in it on the screen a moment after it opens: the canvas says when it is there.)
  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null);
  const drag = useRef<number | null>(null);
  const who = useMemo(() => me ?? meOf(testSquad()[0]!), [me]);
  // Said for a moment after each change, then out of the way of his hat.
  const [said, setSaid] = useState(false);
  useEffect(() => {
    if (!past.length) return setSaid(false);
    setSaid(true);
    const id = window.setTimeout(() => setSaid(false), 2000);
    return () => window.clearTimeout(id);
  }, [past]);
  const tab = TABS.find((t) => t.id === tabId)!;
  const tints = tab.tints.filter((t) => t.when?.(mine) ?? true);
  const tint = tints[Math.min(slot, tints.length - 1)];

  useEffect(() => {
    if (!canvas) return;
    let gone = false;
    let mineOnly: Stage | null = null;
    void import("./squad-stage-view")
      .then(({ openStage }) => openStage(canvas, 0))
      .then((s) => {
        if (gone) return s.stop();
        mineOnly = s;
        setStage(s);
        void loadStreet(0).catch(() => undefined);
      })
      .catch((e: unknown) => {
        console.error("closet", e);
        if (!gone) setFailed(true);
      });
    return () => {
      gone = true;
      mineOnly?.stop();
      setStage(null);
    };
  }, [canvas]);
  useEffect(() => stage?.show([{ ...who, outfit: mine }]), [stage, who, mine]);
  useEffect(() => stage?.look(whole || fits || tab.part === "legs" ? "full" : tab.part), [stage, tab, whole, fits]);
  // He is there once the stage has drawn him (his first picture is the long one: the screen says so meanwhile).
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (!stage) return setShown(false);
    let id = 0;
    const look = () => (stage.there() ? setShown(true) : (id = requestAnimationFrame(look)));
    look();
    return () => cancelAnimationFrame(id);
  }, [stage]);

  const put = (change: Partial<Outfit>) => wear({ ...mine, ...change });
  const wear = (next: Outfit) => {
    if (outfitText(next) === outfitText(mine)) return;
    setPast((p) => [...p.slice(-39), mine]);
    setMine(next);
    keepOutfit(next);
  };
  const undo = () => {
    const was = past.at(-1);
    if (!was) return;
    setPast((p) => p.slice(0, -1));
    setMine(was);
    keepOutfit(was);
  };

  return (
    <Page
      title="Closet"
      onBack={onClose}
      fill
      right={
        <button type="button" onClick={undo} disabled={!past.length} aria-label="Undo the last change" className="min-h-11 rounded-2xl px-3 text-[15px] font-bold disabled:opacity-35">
          Undo
        </button>
      }
    >
      <div className="flex min-h-0 flex-1 flex-col gap-3 landscape:flex-row landscape:gap-5 landscape:mx-[min(0px,calc((36rem-100vw)/2+1.4rem))]">
        <div
          className="relative min-h-0 min-w-0 flex-[5] touch-none select-none"
          onPointerDown={(e) => {
            drag.current = e.clientX;
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (drag.current === null) return;
            stage?.spin((e.clientX - drag.current) * 0.012);
            drag.current = e.clientX;
          }}
          onPointerUp={() => (drag.current = null)}
          onPointerCancel={() => (drag.current = null)}
        >
          {failed ? <p className="grid h-full place-items-center text-center text-[15px] text-muted-foreground">Your phone can't draw your player here. What you pick still counts.</p> : <canvas ref={setCanvas} role="img" aria-label="Your player in what you picked" className="block h-full w-full" />}
          <p role="status" className="pointer-events-none absolute left-0 top-0">
            {said && <span className="rounded-xl bg-background/80 px-1.5 py-1 text-[14px] font-semibold text-muted-foreground">Saved for your next game</span>}
          </p>
          <button type="button" aria-pressed={!!fits} onPointerDown={(e) => e.stopPropagation()} onClick={() => setFits(fits ? null : myFits())} className={`absolute bottom-1 left-1 min-h-11 rounded-2xl px-3.5 text-[14px] font-bold ${fits ? "bg-foreground text-background" : "bg-surface/90"}`}>
            My fits
          </button>
          {!failed && !fits && tab.part !== "legs" && (
            <button type="button" onPointerDown={(e) => e.stopPropagation()} onClick={() => setWhole(!whole)} className="absolute bottom-1 right-1 min-h-11 rounded-2xl bg-surface/90 px-3.5 text-[14px] font-bold">
              {whole ? "Closer" : "Whole outfit"}
            </button>
          )}
          {/* (The first time on a phone he is a while coming: never an empty half of the screen without a word.) */}
          {!failed && !shown && <p className="pointer-events-none absolute inset-0 grid animate-pulse place-items-center text-center text-[15px] text-muted-foreground">Getting your player ready…</p>}
        </div>

        <div className="flex min-h-0 min-w-0 flex-[6] flex-col gap-2.5">
          <div role="tablist" aria-label="Closet" className="grid grid-cols-5 gap-1.5">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={!fits && t.id === tab.id}
                onClick={() => (setTab(t.id), setSlot(0), setWhole(false), setFits(null))}
                className={`min-h-12 rounded-2xl text-[15px] font-bold ${!fits && t.id === tab.id ? "bg-foreground text-background" : "bg-surface"}`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            {fits && <Fits fits={fits} mine={mine} who={who} stage={stage} onWear={wear} onKeep={(i, f) => setFits(keepFit(i, f))} />}
            {(fits ? [] : tab.shelves)
              .filter((s) => s.when?.(mine) ?? true)
              .map((s) => (
                <section key={s.title ?? "main"} className="mb-3">
                  {s.title && <h2 className="mb-1.5 font-display text-xl font-normal leading-none">{s.title}</h2>}
                  <div className="grid grid-cols-3 gap-2 landscape:grid-cols-4">
                    {s.items.map((i) => (
                      <Tile key={i.label} item={i} on={wearing(mine, i)} stage={stage} who={who} outfit={{ ...mine, ...i.put }} part={shotPart(tab, s)} onPick={() => put(i.put)} />
                    ))}
                  </div>
                </section>
              ))}
          </div>
          {tint && !fits && (
            // (Sideways the colors stand beside two choices, and under three.)
            <div className={`shrink-0 ${tints.length < 3 ? "landscape:flex landscape:items-center landscape:gap-3" : ""}`}>
              <div className={`mb-2 flex items-center gap-1.5 ${tints.length < 3 ? "landscape:mb-0 landscape:shrink-0" : "landscape:mb-1"}`}>
                <h2 className={tints.length > 3 ? "sr-only" : "mr-1 font-display text-xl font-normal leading-none"}>Color</h2>
                {tints.length > 1 &&
                  tints.map((t, i) => (
                    <button key={t.of} type="button" aria-pressed={t === tint} onClick={() => setSlot(i)} className={`flex min-h-11 flex-1 items-center justify-center gap-2 rounded-2xl px-2 text-[15px] font-bold landscape:px-3 ${t === tint ? "bg-surface-2 ring-2 ring-foreground" : "bg-surface"}`}>
                      <span className="h-4 w-4 rounded-full border border-border" style={{ background: tintOf(mine, t) }} aria-hidden />
                      {t.label}
                    </button>
                  ))}
              </div>
              <div className="flex min-w-0 gap-2 overflow-x-auto py-1 pl-1 pr-10 [mask-image:linear-gradient(to_right,black_calc(100%-3rem),transparent)] [scrollbar-width:none]" role="group" aria-label={`${tint.label} color`}>
                {SWATCHES.map((c) => {
                  const on = tintOf(mine, tint).toLowerCase() === c.hex;
                  return <button key={c.hex} type="button" aria-label={c.name} aria-pressed={on} onClick={() => put({ [tint.of]: c.hex })} className={`h-12 w-12 shrink-0 rounded-2xl border border-border ${on ? "ring-2 ring-foreground ring-offset-2 ring-offset-background" : ""}`} style={{ background: c.hex }} />;
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </Page>
  );
}

/** Three outfits put away: wear one, or put what you have on in its place. */
function Fits({ fits, mine, who, stage, onWear, onKeep }: { fits: readonly (Fit | null)[]; mine: Outfit; who: Me; stage: Stage | null; onWear: (o: Outfit) => void; onKeep: (i: number, f: Fit) => void }) {
  // Which place is asked about, and which one is being named.
  const [over, setOver] = useState<number | null>(null);
  const [naming, setNaming] = useState<{ i: number; text: string } | null>(null);
  const small = "min-h-11 rounded-2xl px-3 text-[15px] font-bold";
  return (
    <ul className="grid grid-cols-1 gap-2" aria-label="My fits">
      {Array.from({ length: FITS }, (_, i) => {
        const f = fits[i] ?? null;
        const on = !!f && sameOutfit(f.outfit, mine);
        const name = f?.name ?? fitName("", i);
        const rename = () => {
          if (f && naming) onKeep(i, { ...f, name: naming.text });
          setNaming(null);
        };
        return (
          <li key={i} className={`flex items-center gap-3 rounded-2xl bg-surface p-2 ${on ? "ring-[3px] ring-inset ring-primary" : ""}`}>
            <span className="grid h-24 w-24 shrink-0 place-items-center overflow-hidden rounded-xl bg-background/50">{f && <Shot stage={stage} who={who} outfit={f.outfit} part="full" />}</span>
            <div className="min-w-0 flex-1">
              {naming?.i === i ? (
                <form
                  className="mb-1.5 flex gap-1.5"
                  onSubmit={(e) => {
                    e.preventDefault();
                    rename();
                  }}
                >
                  <input value={naming.text} onChange={(e) => setNaming({ i, text: e.target.value })} aria-label={`Name for ${name}`} maxLength={16} autoFocus autoComplete="off" className="h-11 min-w-0 flex-1 rounded-xl border-2 border-border bg-background px-2.5 text-[16px] font-bold focus:border-primary focus:outline-none" />
                  <button type="submit" className={`${small} bg-surface-2`}>
                    Done
                  </button>
                </form>
              ) : (
                <div className="flex min-h-11 items-center gap-1">
                  <b className={`truncate text-[17px] ${f ? "" : "text-muted-foreground"}`}>{name}</b>
                  {f && (
                    <button type="button" aria-label={`Rename ${name}`} onClick={() => setNaming({ i, text: name })} className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl text-muted-foreground">
                      <Pencil className="h-4 w-4" aria-hidden />
                    </button>
                  )}
                </div>
              )}
              {over === i && f ? (
                <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={`Save over ${name}?`}>
                  <span className="mr-auto text-[14px] font-semibold">Save over it?</span>
                  <button type="button" className={`${small} bg-surface-2`} onClick={() => setOver(null)}>
                    No
                  </button>
                  <button
                    type="button"
                    className={`${small} bg-foreground text-background`}
                    onClick={() => {
                      onKeep(i, { name: f.name, outfit: mine });
                      setOver(null);
                    }}
                  >
                    Save
                  </button>
                </div>
              ) : f ? (
                <div className="grid grid-cols-2 gap-1.5">
                  <button type="button" disabled={on} className={`${small} ${on ? "text-muted-foreground" : "bg-foreground text-background"}`} onClick={() => onWear(f.outfit)}>
                    {on ? "Wearing it" : "Wear"}
                  </button>
                  {!on && (
                    <button type="button" className={`${small} bg-surface-2`} onClick={() => setOver(i)}>
                      Save over
                    </button>
                  )}
                </div>
              ) : (
                <button type="button" className={`${small} w-full bg-surface-2`} onClick={() => onKeep(i, { name: "", outfit: mine })}>
                  Save what you're wearing
                </button>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/** A small picture of him in something. */
function Shot({ stage, who, outfit, part }: { stage: Stage | null; who: Me; outfit: Outfit; part: Part }) {
  const key = `${who.id}|${part}|${outfitText(outfit)}`;
  const [pic, setPic] = useState(() => taken.get(key) ?? "");
  useEffect(() => {
    const had = taken.get(key);
    if (had) return setPic(had);
    if (!stage) return;
    let gone = false;
    // (A color tried and left again at once isn't worth a picture.)
    const id = window.setTimeout(() => {
      if (!gone)
        void stage.shot({ ...who, outfit }, part).then((p) => {
          if (p) {
            if (taken.size > 160) taken.clear();
            taken.set(key, p);
          }
          if (!gone && p) setPic(p);
        });
    }, 220);
    return () => {
      gone = true;
      window.clearTimeout(id);
    };
    // (`key` says everything about who and what.)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, stage]);
  return pic ? <img src={pic} alt="" className="h-full w-full object-cover" /> : null;
}

/** One thing on the shelf, photographed on him. */
function Tile({ item, on, stage, who, outfit, part, onPick }: { item: Item; on: boolean; stage: Stage | null; who: Me; outfit: Outfit; part: Part; onPick: () => void }) {
  return (
    <button type="button" aria-pressed={on} onClick={onPick} className={`flex flex-col items-center overflow-hidden rounded-2xl bg-surface pb-2 ${on ? "ring-[3px] ring-inset ring-primary" : ""}`}>
      <span className="grid aspect-[4/3] w-full place-items-center overflow-hidden">
        <Shot stage={stage} who={who} outfit={outfit} part={part} />
      </span>
      <span className="px-1 text-[14px] font-semibold leading-tight">{item.label}</span>
    </button>
  );
}
