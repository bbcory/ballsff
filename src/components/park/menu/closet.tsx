/**
 * The closet: your player in the middle, the kinds of clothes down both sides of him, and everything of one kind at once under him (beside
 * him, held sideways). A thing is two taps away, a whole outfit one. Drag to turn him; tap him to step back and see all of him.
 * What you pick is kept on this phone as you go (clothes/mine.ts) and is what you wear in the next Park game.
 */
import { Check, ChevronLeft, Pencil, Plus, Undo2 } from "lucide-react";
import { type CSSProperties, type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { apart, type Fit, FITS, fitName, keepFit, keepOutfit, myFits, myOutfit, sameOutfit } from "@/components/park/clothes/mine";
import { READY_FITS } from "@/components/park/clothes/ready-fits";
import { loadStreet, type Outfit, outfitText } from "@/components/park/clothes/wear";
import { testSquad } from "@/lib/park/game/teams";
import type { PPlayer } from "@/lib/rebuild/nba/play/sim";
import { SWATCHES } from "./closet-colors";
import { KindIcon } from "./closet-icons";
import { PrintTile } from "./print-tile";
import { type Colors, dye, KINDS, type Kind, type KindId, tintOf, wearing, WHY_EMPTY } from "./closet-items";
import type { StageMan } from "./squad-stage";
import { waitForHim, type Word } from "./stage-wait";
import type { Part, Stage } from "./squad-stage-view";

/** Whoever "You" is: his size, face, hair and number. */
export type Me = Omit<StageMan, "outfit" | "dark">;
/** "You" from the squad that goes into the game: the first of it, your own career player or the stand-in. */
export const meOf = (p: PPlayer): Me => ({ id: p.id, ht: p.ht, wt: p.wt ?? 200, num: p.j, ...(p.look ? { look: p.look } : {}) });
/** Pictures already taken, by what is on them. */
const taken = new Map<string, string>();
/** Left of him and right of him, from the top. */
const LEFT = KINDS.slice(0, 6);
const RIGHT = KINDS.slice(6);

export function Closet({ me, onClose }: { me?: Me | undefined; onClose: () => void }) {
  const [mine, setMine] = useState<Outfit>(myOutfit);
  const [past, setPast] = useState<Outfit[]>([]);
  const [kindId, setKind] = useState<KindId>("fits");
  const [whole, setWhole] = useState(false);
  const [stage, setStage] = useState<Stage | null>(null);
  // (The page puts what is in it on the screen a moment after it opens: his place says when it is there.)
  const [place, setPlace] = useState<HTMLDivElement | null>(null);
  const [word, setWord] = useState<Word>("wait");
  const wait = useRef<ReturnType<typeof waitForHim> | null>(null);
  const drag = useRef<{ x: number; far: number } | null>(null);
  const who = useMemo(() => me ?? meOf(testSquad()[0]!), [me]);
  const kind = KINDS.find((k) => k.id === kindId)!;

  // Never a dead screen: a try that doesn't come to anything is made again by itself, then there is a button (stage-wait.ts).
  useEffect(() => {
    if (!place) return;
    const w = waitForHim<Stage>({
      open: async () => {
        const { openStage } = await import("./squad-stage-view");
        const canvas = document.createElement("canvas");
        canvas.className = "block h-full w-full";
        place.replaceChildren(canvas);
        return openStage(canvas, 0);
      },
      got: (s) => {
        setStage(s);
        if (s) void loadStreet(0).catch(() => undefined);
      },
      say: setWord,
      away: () => document.hidden,
    });
    wait.current = w;
    return () => (w.stop(), place.replaceChildren());
  }, [place]);
  useEffect(() => stage?.show([{ ...who, outfit: mine }]), [stage, who, mine]);
  // (Come to the prints with one on his back only, he stands with his back to you: from the front it looked as if nothing was on him.)
  const behind = useRef(false);
  behind.current = kind.id === "prints" && (mine.back ?? "none") !== "none" && (mine.front ?? "none") === "none" && !mine.number;
  useEffect(() => (whole ? stage?.look("full") : stage?.look(kind.part, behind.current ? 3.1 : kind.turn)), [stage, kind, whole]);
  // He stands there in his own first; then everything else is got ready behind him, and the small pictures come.
  const [done, setReady] = useState<Stage | null>(null);
  const ready = done === stage ? done : null;
  const him = useRef<StageMan>({ ...who });
  him.current = { ...who, outfit: mine };
  useEffect(() => {
    if (word !== "there" || !stage) return;
    void stage.ahead(him.current);
    setReady(stage);
  }, [word, stage]);

  const wear = (next: Outfit) => {
    if (outfitText(next) === outfitText(mine)) return;
    setPast((p) => [...p.slice(-39), mine]);
    setMine(next);
    keepOutfit(next);
  };
  const put = (change: Partial<Outfit>, turn?: number) => {
    // (Something for his back: he shows it.)
    if (turn !== undefined) stage?.look(whole ? "full" : kind.part, turn);
    wear({ ...mine, ...change });
  };
  const undo = () => {
    const was = past.at(-1);
    if (!was) return;
    setPast((p) => p.slice(0, -1));
    setMine(was);
    keepOutfit(was);
  };
  const things = kind.things.filter((t) => t.when?.(mine) ?? true).map((t) => ({ ...t, items: t.items.filter((i) => i.when?.(mine) ?? true) }));
  const colors = kind.colors.filter((c) => c.when?.(mine) ?? true);
  const rail = (kinds: readonly Kind[]) =>
    kinds.map((k) => (
      <button key={k.id} type="button" aria-pressed={k.id === kindId} onClick={() => (setKind(k.id), setWhole(false))} className={`flex max-h-[3.9rem] min-h-[2.35rem] w-[3.6rem] flex-1 flex-col items-center justify-center rounded-2xl ${k.id === kindId ? "bg-foreground text-background" : "bg-surface/85"}`}>
        <KindIcon id={k.id} className="h-[1.45rem] w-[1.45rem]" />
        <span className="text-[12px] font-bold leading-none">{k.label}</span>
      </button>
    ));

  return (
    <Room onClose={onClose}>
      <div className="relative min-h-0 min-w-0 flex-1">
        <div
          className="absolute inset-0 touch-none select-none"
          onPointerDown={(e) => {
            drag.current = { x: e.clientX, far: 0 };
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            const d = drag.current;
            if (!d) return;
            stage?.spin((e.clientX - d.x) * 0.012);
            d.far += Math.abs(e.clientX - d.x);
            d.x = e.clientX;
          }}
          onPointerUp={() => {
            // (A tap, not a turn.)
            if (drag.current && drag.current.far < 6) setWhole(!whole);
            drag.current = null;
          }}
          onPointerCancel={() => (drag.current = null)}
        >
          <div ref={setPlace} role="img" aria-label="Your player in what you picked" className="h-full w-full" />
          {word === "wait" && <p className="pointer-events-none absolute inset-0 grid place-items-center text-center text-[15px] text-muted-foreground">Getting your player ready…</p>}
          {word === "stuck" && (
            <div role="status" className="absolute inset-0 grid place-content-center justify-items-center gap-3 px-16 text-center text-[15px]">
              <p>Your player isn't showing up. What you pick still counts.</p>
              <button type="button" onPointerDown={(e) => e.stopPropagation()} onClick={() => wait.current?.again()} className="min-h-11 rounded-2xl bg-surface-2 px-5 font-bold">
                Try again
              </button>
            </div>
          )}
        </div>
        <div className="pointer-events-none absolute inset-y-0 left-0 flex flex-col gap-1.5 *:pointer-events-auto">
          <button type="button" onClick={onClose} className="flex h-11 w-[3.6rem] shrink-0 items-center justify-center rounded-2xl bg-primary text-[14px] font-bold text-primary-foreground">
            <ChevronLeft className="-ml-1 h-4 w-4" aria-hidden />
            Done
          </button>
          {rail(LEFT)}
        </div>
        <div className="pointer-events-none absolute inset-y-0 right-0 flex flex-col gap-1.5 *:pointer-events-auto">
          <button type="button" onClick={undo} disabled={!past.length} aria-label="Undo the last change" className="grid h-11 w-[3.6rem] shrink-0 place-items-center rounded-2xl bg-surface/85 disabled:opacity-35">
            <Undo2 className="h-5 w-5" aria-hidden />
          </button>
          {rail(RIGHT)}
          {/* (Fewer on this side than on the other: they stay level.) */}
          {RIGHT.length < LEFT.length && <span className="max-h-[3.9rem] min-h-[2.35rem] flex-1" aria-hidden />}
        </div>
      </div>

      <div key={kindId} role="group" aria-label={kind.label} className="max-h-[55%] min-h-[30%] shrink-0 overflow-y-auto overscroll-contain rounded-3xl bg-surface/45 p-2.5 landscape:h-full landscape:max-h-none landscape:w-[50%]">
        {kind.id === "fits" ? (
          <FitWall mine={mine} who={who} stage={ready} onWear={wear} />
        ) : !things.length ? (
          <p className="grid h-full place-items-center text-[16px] font-semibold text-muted-foreground">{WHY_EMPTY[kind.id]}</p>
        ) : (
          <div className="grid gap-2.5">
            {things.map((t) => (
              <div key={t.what} role="group" aria-label={t.what} className="flex min-w-0 items-stretch gap-2">
                {t.toggle && (t.toggle.when?.(mine) ?? true) && <Switch t={t.toggle} on={wearing(mine, t.toggle)} num={who.num ?? "1"} onPick={(change) => put(change, t.turn)} />}
                {t.side && <span className="flex w-[3.6rem] shrink-0 items-center justify-center border-r border-foreground/20 pr-2 font-display text-[1.35rem] leading-none" aria-hidden>{t.side}</span>}
                {t.cloth && t.items.length > 0 && (
                  <Pieces row={t.row} rows={t.rows ?? 2} name={t.what}>
                    {t.items.map((i) => (
                      <button key={i.label} type="button" aria-label={i.label} aria-pressed={wearing(mine, i)} onClick={() => put(i.put, t.turn)} className={`overflow-hidden rounded-xl border border-foreground/25 ${t.row < 7 ? "aspect-square landscape:aspect-[5/4]" : "h-[2.75rem]"} ${wearing(mine, i) ? "ring-2 ring-foreground ring-offset-2 ring-offset-background" : ""}`}>
                        <PrintTile id={i.art ?? "plain"} num={who.num ?? "1"} {...clothOf(mine, t.cloth!)} />
                      </button>
                    ))}
                  </Pieces>
                )}
                {!t.cloth && t.items.length > 0 && (
                  <Row row={t.row} swipe={!!t.swipe && t.items.length > t.row}>
                    {t.items.map((i) => (
                      <Tile key={i.label} label={i.label} on={wearing(mine, i)} onPick={() => put(i.put)} shape={t.row > 5 ? "aspect-[5/4]" : t.row > 3 ? "aspect-[5/4] landscape:aspect-[3/2]" : "aspect-[4/3] landscape:aspect-[2/1]"} says={!t.quiet}>
                        <Shot stage={ready} who={who} outfit={{ ...mine, ...i.put }} part={t.part} turn={kind.turn} />
                      </Tile>
                    ))}
                  </Row>
                )}
              </div>
            ))}
            {colors.map((c) => (
              <Palette key={c.of} c={c} slim={colors.length > 2} has={tintOf(mine, c.of)} onPick={(hex) => put(dye(mine, c.of, hex))} />
            ))}
          </div>
        )}
      </div>
    </Room>
  );
}

/** The whole screen, over everything. Upright he is above the clothes, sideways beside them. */
function Room({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [up, setUp] = useState(false);
  useEffect(() => setUp(true), []);
  useEffect(() => {
    if (!up) return;
    const was = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    box.current?.focus({ preventScroll: true });
    return () => void (document.body.style.overflow = was);
  }, [up]);
  if (!up) return null;
  const pad: CSSProperties = { padding: "calc(.5rem + var(--safe-top, 0px)) max(.6rem, env(safe-area-inset-right)) calc(.5rem + var(--safe-bottom, 0px)) max(.6rem, env(safe-area-inset-left))" };
  return createPortal(
    <div ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Closet" className="rebuild gmd rx-page gap-2 landscape:!flex-row landscape:gap-2.5" style={pad} data-no-pull onKeyDown={(e) => e.key === "Escape" && onClose()}>
      {children}
    </div>,
    document.body,
  );
}

/** Things side by side: all of them, or going on sideways with half of the next one showing. */
function Row({ row, swipe, children }: { row: number; swipe: boolean; children: ReactNode }) {
  return swipe ? (
    <div className="grid min-w-0 flex-1 snap-x auto-cols-[calc((100%-var(--n)*.375rem)/(var(--n)+.5))] grid-flow-col gap-1.5 overflow-x-auto overscroll-x-contain rounded-2xl [scrollbar-width:none] *:snap-start" style={{ "--n": row } as CSSProperties}>
      {children}
    </div>
  ) : (
    <div className="grid min-w-0 flex-1 gap-1.5" style={{ gridTemplateColumns: `repeat(${row}, minmax(0, 1fr))` }}>
      {children}
    </div>
  );
}
/** The colors a little piece of cloth is shown in: what it lies on, the trim, the third. */
function clothOf(o: Outfit, of: "top" | "low" | "hat" | "shoe" | "print"): { a: string; b: string; c: string } {
  const c = tintOf(o, "printC");
  if (of === "low") return { a: o.lowA, b: o.lowB, c };
  if (of === "hat") return { a: o.hatA, b: o.hatB, c };
  if (of === "shoe") return { a: o.shoe, b: o.shoeB, c: tintOf(o, "shoeC2") };
  return { a: o.topA, b: o.topB, c };
}
/** Little pieces of cloth: two rows that go on to the side, or a block of big ones. */
function Pieces({ row, rows, name, children }: { row: number; rows: number; name: string; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current?.querySelector<HTMLElement>("[aria-pressed=true]");
    if (box.current && el && row > 6) box.current.scrollLeft = el.offsetLeft - box.current.clientWidth / 2;
  }, [row]);
  return row > 6 ? (
    <div ref={box} role="group" aria-label={name} style={{ gridTemplateRows: `repeat(${rows}, auto)` }} className="relative grid min-w-0 flex-1 auto-cols-[2.75rem] grid-flow-col gap-1.5 overflow-x-auto overscroll-x-contain p-1 [mask-image:linear-gradient(to_right,black_calc(100%-1.6rem),transparent)] [scrollbar-width:none]">
      {children}
      <span className="w-4" aria-hidden />
    </div>
  ) : (
    <div role="group" aria-label={name} className="grid min-w-0 flex-1 gap-1.5 p-1" style={{ gridTemplateColumns: `repeat(${row}, minmax(0, 1fr))` }}>
      {children}
    </div>
  );
}
/** On or off, not one of a row: his number as it looks on a shirt, and a switch under it. */
function Switch({ t, on, num, onPick }: { t: { label: string; put: Partial<Outfit>; off: Partial<Outfit> }; on: boolean; num: string; onPick: (change: Partial<Outfit>) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={t.label} onClick={() => onPick(on ? t.off : t.put)} className="flex w-[3.6rem] shrink-0 flex-col items-center justify-center gap-1.5 border-r border-foreground/20 pr-2">
      <span className={`font-display text-[1.7rem] leading-none ${on ? "" : "opacity-35"}`}>{num}</span>
      <i className={`flex h-[1.35rem] w-10 items-center rounded-full p-0.5 ${on ? "justify-end bg-primary" : "justify-start bg-foreground/25"}`} aria-hidden>
        <b className="h-[1.1rem] w-[1.1rem] rounded-full bg-white" />
      </i>
    </button>
  );
}

/** All the colors, and in the first place what they are for, in the color it has now. Two rows upright, one sideways; they go on to the side. */
function Palette({ c, has, slim, onPick }: { c: Colors; has: string; /** One row: there are three of them. */ slim: boolean; onPick: (hex: string) => void }) {
  // (The nearest one is marked when it's the same color to the eye: two whites are one white.)
  const near = SWATCHES.reduce((a, b) => (apart(b.hex, has) < apart(a.hex, has) ? b : a));
  const row = useRef<HTMLDivElement>(null);
  // (The one he wears is in sight when he comes to it.)
  useEffect(() => {
    const el = row.current?.querySelector<HTMLElement>("[aria-pressed=true]");
    if (row.current && el) row.current.scrollLeft = el.offsetLeft - row.current.clientWidth / 2;
  }, []);
  return (
    <div role="group" aria-label={`${c.label} color`} className="flex min-w-0 items-center gap-1.5">
      <span className="flex w-11 shrink-0 flex-col items-center justify-center gap-1 text-[12px] font-bold leading-none" aria-hidden>
        <i className="h-4 w-4 rounded-full border border-foreground/60" style={{ background: has }} />
        {c.label}
      </span>
      <div ref={row} className={`relative grid min-w-0 flex-1 auto-cols-[2.65rem] grid-flow-col gap-1.5 overflow-x-auto overscroll-x-contain p-1 [mask-image:linear-gradient(to_right,black_calc(100%-1.6rem),transparent)] [scrollbar-width:none] landscape:grid-rows-1 ${slim ? "" : "grid-rows-2"}`}>
      {SWATCHES.map((s) => {
        const on = s === near && apart(s.hex, has) < 24;
        return (
          <button key={s.hex} type="button" aria-label={s.name} aria-pressed={on} onClick={() => onPick(s.hex)} className={`grid h-[2.65rem] place-items-center rounded-xl border border-foreground/25 ${on ? "ring-2 ring-foreground ring-offset-2 ring-offset-background" : ""}`} style={{ background: s.hex }}>
            {on && <Check className="h-5 w-5" style={{ color: light(s.hex) ? "#0b0f17" : "#ffffff" }} aria-hidden />}
          </button>
        );
      })}
        <span className="w-4" aria-hidden />
      </div>
    </div>
  );
}
const light = (hex: string) => [1, 3, 5].reduce((n, i, k) => n + parseInt(hex.slice(i, i + 2), 16) * [0.3, 0.59, 0.11][k]!, 0) > 140;

/** Whole outfits: his own three when he has any, a place to put away what he has on, then the ready-made ones. */
function FitWall({ mine, who, stage, onWear }: { mine: Outfit; who: Me; stage: Stage | null; onWear: (o: Outfit) => void }) {
  const [fits, setFits] = useState<(Fit | null)[]>(myFits);
  /** Asked where to put it; then, when something is there already, whether to put it over that. */
  const [saving, setSaving] = useState<"where" | number | null>(null);
  const [naming, setNaming] = useState<{ i: number; text: string } | null>(null);
  const save = (i: number) => {
    setFits(keepFit(i, { name: fits[i]?.name ?? "", outfit: mine }));
    setSaving(null);
    setNaming({ i, text: fits[i]?.name ?? fitName("", i) });
  };
  const chip = "min-h-11 min-w-0 truncate rounded-2xl px-2 text-[15px] font-bold";
  const own = fits.map((f, i) => ({ f, i })).filter((x): x is { f: Fit; i: number } => !!x.f);
  return (
    <div className="grid grid-cols-4 gap-1.5">
      {saving !== null ? (
        <div className="col-span-4 grid grid-cols-3 gap-1.5" role="group" aria-label="Where to save it">
          {saving === "where" ? (
            Array.from({ length: FITS }, (_, i) => (
              <button key={i} type="button" onClick={() => (fits[i] ? setSaving(i) : save(i))} className={`${chip} ${fits[i] ? "bg-surface-2" : "border-2 border-dashed border-foreground/40"}`}>
                {fits[i]?.name ?? fitName("", i)}
              </button>
            ))
          ) : (
            <>
              <span className="flex min-w-0 items-center truncate text-[15px] font-bold">Over {fits[saving]?.name}?</span>
              <button type="button" onClick={() => setSaving(null)} className={`${chip} bg-surface-2`}>
                No
              </button>
              <button type="button" onClick={() => save(saving)} className={`${chip} bg-foreground text-background`}>
                Save
              </button>
            </>
          )}
        </div>
      ) : (
        naming && (
          <form
            className="col-span-4 flex gap-1.5"
            onSubmit={(e) => {
              e.preventDefault();
              const f = fits[naming.i];
              if (f) setFits(keepFit(naming.i, { ...f, name: naming.text }));
              setNaming(null);
            }}
          >
            <input value={naming.text} onChange={(e) => setNaming({ ...naming, text: e.target.value })} aria-label="Its name" maxLength={16} autoComplete="off" className="h-11 min-w-0 flex-1 rounded-2xl border-2 border-border bg-background px-3 text-[16px] font-bold focus:border-primary focus:outline-none" />
            <button type="submit" className={`${chip} bg-foreground px-4 text-background`}>
              OK
            </button>
          </form>
        )
      )}
      {own.map(({ f, i }) => {
        const on = sameOutfit(f.outfit, mine);
        return (
          <div key={`own${i}`} className="relative min-w-0">
            <Tile label={f.name} on={on} onPick={() => onWear(f.outfit)} shape="aspect-[4/5]" yours>
              <Shot stage={stage} who={who} outfit={f.outfit} part="full" />
            </Tile>
            {on && (
              <button type="button" aria-label={`Rename ${f.name}`} onClick={() => setNaming({ i, text: f.name })} className="absolute right-0 top-0 grid h-11 w-11 place-items-center">
                <span className="grid h-8 w-8 place-items-center rounded-full bg-background/90">
                  <Pencil className="h-4 w-4" aria-hidden />
                </span>
              </button>
            )}
          </div>
        );
      })}
      {/* (Before the ready-made ones: under all of them nobody found it.) */}
      <button type="button" onClick={() => (setNaming(null), setSaving(saving === null ? "where" : null))} className="flex min-h-[4.5rem] flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-foreground/40 text-[13px] font-bold leading-tight">
        <Plus className="h-6 w-6" aria-hidden />
        Save this fit
      </button>
      {READY_FITS.map((f) => (
        <Tile key={f.name} label={f.name} on={sameOutfit(f.outfit, mine)} onPick={() => onWear(f.outfit)} shape="aspect-[4/5]">
          <Shot stage={stage} who={who} outfit={f.outfit} part="full" />
        </Tile>
      ))}
    </div>
  );
}

function Tile({ label, on, onPick, shape, yours = false, says = true, children }: { label: string; on: boolean; onPick: () => void; shape: string; yours?: boolean; says?: boolean; children: ReactNode }) {
  return (
    <button type="button" aria-pressed={on} aria-label={label} onClick={onPick} className={`flex w-full min-w-0 flex-col overflow-hidden rounded-2xl ${on ? "bg-surface-2 ring-[3px] ring-inset ring-primary" : yours ? "bg-surface-2" : "bg-surface"}`}>
      <span className={`grid w-full place-items-center overflow-hidden ${shape}`}>{children}</span>
      {says && <span className="w-full truncate px-0.5 pb-1.5 text-center text-[12px] font-bold leading-none tracking-[-0.01em]">{label}</span>}
    </button>
  );
}

/** A small picture of him in something. */
function Shot({ stage, who, outfit, part, turn }: { stage: Stage | null; who: Me; outfit: Outfit; part: Part; turn?: number | undefined }) {
  const key = `${who.id}|${part}|${turn ?? ""}|${outfitText(outfit)}`;
  const [pic, setPic] = useState(() => taken.get(key) ?? "");
  useEffect(() => {
    const had = taken.get(key);
    if (had) return setPic(had);
    if (!stage) return;
    let gone = false;
    // (A color tried and left again at once isn't worth a picture.)
    const id = window.setTimeout(() => {
      if (!gone)
        void stage.shot({ ...who, outfit }, part, turn).then((p) => {
          if (p) {
            if (taken.size > 200) taken.clear();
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
  return pic ? <img src={pic} alt="" className="h-full w-full object-cover" draggable={false} /> : null;
}
