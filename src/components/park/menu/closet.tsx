/**
 * The closet: your player in the middle, the kinds of clothes down both sides of him, and under him (beside him, held sideways) the shapes of one
 * kind and a tray with its colors and patterns. Nothing swipes sideways. A whole outfit is one tap away, a thing two, a color of it three. Drag to turn him; tap him to step back and see all of him.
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
import { yours } from "./closet-yours";
import { type Colors, dye, KINDS, type Kind, type KindId, shapesOf, tintOf, traysOf, wearing, WHY_EMPTY } from "./closet-items";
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
/** Five a side: with six on the left they were 38 px on a small phone, and the last one lay on the shelf. */
const LEFT = KINDS.slice(0, 5);
const RIGHT = KINDS.slice(5);

export function Closet({ me, onClose }: { me?: Me | undefined; onClose: () => void }) {
  const [mine, setMine] = useState<Outfit>(myOutfit);
  const [past, setPast] = useState<Outfit[]>([]);
  const [kindId, setKind] = useState<KindId>("fits");
  const [tab, setTab] = useState("");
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
        return openStage(0);
      },
      got: (s) => {
        // (Put up here and not as it opens: a first try that comes in after its retry is not the one to show.)
        if (s) {
          s.canvas.className = "block h-full w-full";
          place.replaceChildren(s.canvas);
        }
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
  behind.current = (mine.back ?? "none") !== "none" && (mine.front ?? "none") === "none" && !mine.number;
  useEffect(() => (whole ? stage?.look("full") : stage?.look(kind.part, kind.id === "prints" && behind.current ? 3.1 : kind.turn)), [stage, kind, whole]);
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
  const shapes = shapesOf(kind, mine);
  const trays = traysOf(kind, mine);
  // (The tab he was on may be gone with what he took off.)
  const tray = trays.find((t) => t.tab === tab) ?? trays[0];
  const rail = (kinds: readonly Kind[]) =>
    kinds.map((k) => (
      <button key={k.id} type="button" aria-pressed={k.id === kindId} onClick={() => (setKind(k.id), setTab(k.id === "prints" && behind.current ? "Back" : ""), setWhole(false))} className={`flex max-h-[3.9rem] min-h-11 w-[3.6rem] flex-1 flex-col items-center justify-center rounded-2xl ${k.id === kindId ? "bg-foreground text-background" : "bg-surface/85"}`}>
        <KindIcon id={k.id} className="h-[1.45rem] w-[1.45rem]" />
        <span className="text-[12px] font-bold leading-none">{k.label}</span>
      </button>
    ));

  return (
    <Room onClose={onClose}>
      {/* (Upright never lower than its rails: six times 44 px and what is between them.) */}
      <div className="relative min-h-[18.4rem] min-w-0 flex-1 landscape:min-h-0">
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
          {RIGHT.length < LEFT.length && <span className="max-h-[3.9rem] min-h-11 flex-1" aria-hidden />}
        </div>
      </div>

      <div key={kindId} role="group" aria-label={kind.label} className={`h-[54%] min-h-0 rounded-3xl landscape:shrink-0 bg-surface/45 p-2.5 landscape:h-full landscape:w-[52%] ${kind.id === "fits" ? "overflow-y-auto overscroll-contain" : "flex flex-col gap-2.5"}`}>
        {kind.id === "fits" ? (
          <FitWall mine={mine} who={who} stage={ready} onWear={wear} />
        ) : !shapes.length && !trays.length ? (
          <p className="grid h-full place-items-center text-[16px] font-semibold text-muted-foreground">{WHY_EMPTY[kind.id]}</p>
        ) : (
          <>
            {shapes.map((t) => (
              <Shapes key={t.what} name={t.what} row={t.row}>
                {t.items.map((i) => (
                  <Tile key={i.label} label={i.label} short={i.short} on={wearing(mine, i)} onPick={() => put(i.put)} shape={SHAPE}>
                    <Shot stage={ready} who={who} outfit={{ ...mine, ...i.put }} part={t.part} turn={kind.turn} />
                  </Tile>
                ))}
              </Shapes>
            ))}
            {tray && (
              <div className="flex min-h-0 flex-1 flex-col gap-2 landscape:flex-row">
                <div role="tablist" aria-label={`${kind.label}: what to change`} className="flex shrink-0 gap-1.5 overflow-auto [scrollbar-width:none] landscape:w-[4.1rem] landscape:flex-col">
                  {trays.map((t) => (
                    <button key={t.tab} type="button" role="tab" aria-selected={t === tray} onClick={() => (setTab(t.tab), t.thing?.turn !== undefined && stage?.look(whole ? "full" : kind.part, t.thing.turn))} className={`flex min-h-11 min-w-[3.4rem] flex-1 items-center justify-center gap-1.5 rounded-2xl px-1.5 text-[13px] font-bold leading-none landscape:max-h-12 landscape:min-w-0 ${t === tray ? "bg-foreground text-background" : "bg-surface-2"}`}>
                      {t.color && !t.thing && <i className="h-3.5 w-3.5 shrink-0 rounded-full border border-foreground/60" style={{ background: tintOf(mine, t.color.of) }} aria-hidden />}
                      {t.tab}
                    </button>
                  ))}
                </div>
                <div key={tray.tab} role="tabpanel" aria-label={tray.tab} className="grid min-h-0 min-w-0 flex-1 content-start gap-2 overflow-y-auto overscroll-contain p-1 [scrollbar-width:none]">
                  {tray.thing?.toggle && <Switch t={tray.thing.toggle} on={wearing(mine, tray.thing.toggle)} num={who.num ?? "1"} onPick={(change) => put(change, tray.thing!.turn)} />}
                  {tray.thing && !tray.thing.cloth && (
                    <Shapes name={tray.thing.what} row={tray.thing.row}>
                      {tray.thing.items.map((i) => {
                        return i.deed && !i.deed.have() ? (
                          <NotYet key={i.label} label={i.label} deed={i.deed.says} />
                        ) : (
                          <Tile key={i.label} label={i.label} short={i.short} on={wearing(mine, i)} onPick={() => put(i.put, tray.thing!.turn)} shape={SHAPE} says={!tray.thing!.quiet}>
                            <Shot stage={ready} who={who} outfit={{ ...mine, ...i.put }} part={tray.thing!.part} turn={kind.turn} />
                          </Tile>
                        );
                      })}
                    </Shapes>
                  )}
                  {tray.thing?.cloth && (
                    <Cells name={tray.thing.what}>
                      {tray.thing.items.map((i) => (
                        <button key={i.label} type="button" aria-label={i.label} aria-pressed={wearing(mine, i)} onClick={() => put(i.put, tray.thing!.turn)} className={`h-11 overflow-hidden ${CELL} ${wearing(mine, i) ? MARK : ""}`}>
                          <PrintTile id={i.art ?? "plain"} num={who.num ?? "1"} {...clothOf(mine, tray.thing!.cloth!)} />
                        </button>
                      ))}
                    </Cells>
                  )}
                  {tray.color && <Palette c={tray.color} has={tintOf(mine, tray.color.of)} onPick={(hex) => put(dye(mine, tray.color!.of, hex))} match={tray.match ? { a: mine.topA, b: mine.topB, onPick: () => put(tray.match!) } : null} />}
                </div>
              </div>
            )}
          </>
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

/** What he wears has a white ring, everywhere in here, as on the career pages. */
const MARK = "ring-2 ring-foreground ring-offset-2 ring-offset-background";
const CELL = "rounded-xl border border-foreground/25";
const SHAPE = "aspect-[5/4] landscape:aspect-auto landscape:h-[3.05rem]";
/** Pictures of him side by side, all of them. */
function Shapes({ name, row, children }: { name: string; row: number; children: ReactNode }) {
  return (
    <div role="group" aria-label={name} className="grid shrink-0 gap-1.5" style={{ gridTemplateColumns: `repeat(${row}, minmax(0, 1fr))` }}>
      {children}
    </div>
  );
}
/** Little ones, big enough for a thumb: as many side by side as there is room for. */
function Cells({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={name} className="grid grid-cols-[repeat(auto-fill,minmax(2.6rem,1fr))] gap-1.5 landscape:gap-1">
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
/** On or off, not one of a row: his number as it looks on a shirt, and a switch beside it. */
function Switch({ t, on, num, onPick }: { t: { label: string; put: Partial<Outfit>; off: Partial<Outfit> }; on: boolean; num: string; onPick: (change: Partial<Outfit>) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={t.label} onClick={() => onPick(on ? t.off : t.put)} className="flex h-11 w-fit items-center gap-3 rounded-2xl bg-surface-2 px-4">
      <span className={`font-display text-[1.7rem] leading-none ${on ? "" : "opacity-35"}`}>{num}</span>
      <i className={`flex h-[1.35rem] w-10 items-center rounded-full p-0.5 ${on ? "justify-end bg-primary" : "justify-start bg-foreground/25"}`} aria-hidden>
        <b className="h-[1.1rem] w-[1.1rem] rounded-full bg-white" />
      </i>
    </button>
  );
}

/** All the colors at once. First, where there is one, the way to the colors of his top. */
function Palette({ c, has, onPick, match }: { c: Colors; has: string; onPick: (hex: string) => void; match: { a: string; b: string; onPick: () => void } | null }) {
  // (The nearest one is marked when it's the same color to the eye: two whites are one white.)
  const near = SWATCHES.reduce((a, b) => (apart(b.hex, has) < apart(a.hex, has) ? b : a));
  return (
    <Cells name={`${c.label} color`}>
      {match && (
        <button type="button" onClick={match.onPick} aria-label="Match his top" className={`col-span-2 flex h-11 items-center justify-center gap-1.5 bg-surface-2 text-[13px] font-bold ${CELL}`}>
          <i className="h-5 w-5 shrink-0 rounded-full border border-foreground/60" style={{ background: `linear-gradient(135deg, ${match.a} 50%, ${match.b} 50%)` }} aria-hidden />
          Match
        </button>
      )}
      {SWATCHES.map((s) => {
        const on = s === near && apart(s.hex, has) < 24;
        return (
          <button key={s.hex} type="button" aria-label={s.name} aria-pressed={on} onClick={() => onPick(s.hex)} className={`grid h-11 place-items-center ${CELL} ${on ? MARK : ""}`} style={{ background: s.hex }}>
            {on && <Check className="h-5 w-5" style={{ color: light(s.hex) ? "#0b0f17" : "#ffffff" }} aria-hidden />}
          </button>
        );
      })}
    </Cells>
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
  const [earned] = useState(() => yours());
  return (
    <div className="grid grid-cols-4 gap-1.5 landscape:grid-cols-5 landscape:max-[640px]:grid-cols-4">
      {/* (What he bought and won, by name: a tap puts it on.) */}
      {earned.length > 0 && (
        <div className="col-span-full flex flex-wrap items-center gap-1.5" role="group" aria-label="Yours">
          <span className="w-full text-[13px] font-bold text-muted-foreground">Yours</span>
          {earned.map((y) => (
            <button key={y.id} type="button" aria-pressed={y.on(mine)} onClick={() => onWear(y.put(mine))} className={`${chip} bg-surface-2 px-3 ${y.on(mine) ? MARK : ""}`}>
              {y.name}
            </button>
          ))}
        </div>
      )}
      {saving !== null ? (
        <div className="col-span-full grid grid-cols-3 gap-1.5" role="group" aria-label="Where to save it">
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
            className="col-span-full flex gap-1.5"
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
      <button type="button" onClick={() => (setNaming(null), setSaving(saving === null ? "where" : null))} className="flex min-h-[4.5rem] flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-foreground/40 px-2 text-center text-[13px] font-bold leading-tight">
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

function Tile({ label, short, on, onPick, shape, yours = false, says = true, children }: { label: string; short?: string | undefined; on: boolean; onPick: () => void; shape: string; yours?: boolean; says?: boolean; children: ReactNode }) {
  return (
    <button type="button" aria-pressed={on} aria-label={label} onClick={onPick} className={`flex w-full min-w-0 flex-col overflow-hidden rounded-2xl ${short ? "col-span-2" : ""} ${on ? "bg-surface-2 ring-[3px] ring-inset ring-foreground" : yours ? "bg-surface-2" : "bg-surface"}`}>
      <span className={`grid w-full place-items-center overflow-hidden ${shape}`}>{children}</span>
      {says && <span className="line-clamp-2 w-full px-0.5 pb-1.5 text-center text-[12px] font-bold leading-tight tracking-[-0.01em]">{short ?? label}</span>}
    </button>
  );
}

/** Not his yet: its shape in the dark, and what he has to do for it. Nothing to tap. (A dark picture of him showed a chest, not gloves.) */
function NotYet({ label, deed }: { label: string; deed: string }) {
  return (
    <div role="img" aria-label={`${label}, not yours yet: ${deed}`} className="col-span-2 flex w-full min-w-0 flex-col overflow-hidden rounded-2xl bg-foreground/20">
      <span className="min-h-0 w-full flex-1 overflow-hidden pt-1.5 landscape:h-[3.05rem] landscape:flex-none">
        <DarkGloves />
      </span>
      <span className="w-full truncate px-0.5 pb-1.5 text-center text-[12px] font-bold leading-none tracking-[-0.01em]">{deed}</span>
    </div>
  );
}

/** A pair of gloves as one dark shape each: fingers, thumb, and the cuff set off from them. */
function DarkGloves() {
  const one = (
    <>
      <path d="M12 27V14M18.5 25V9.5M25 25V9.5M31.5 27V13" fill="none" stroke="currentColor" strokeWidth="5.9" strokeLinecap="round" />
      <path d="M31 38.5C36 37.5 39 33.5 40.5 28.5" fill="none" stroke="currentColor" strokeWidth="7.4" strokeLinecap="round" />
      <path d="M9.2 24h25.1v12.5a7 7 0 0 1-7 7H16.2a7 7 0 0 1-7-7z" fill="currentColor" />
      <path d="M12.5 44.9h18.5l2 8.1a1.5 1.5 0 0 1-1.5 1.8H12a1.5 1.5 0 0 1-1.5-1.8z" fill="currentColor" />
    </>
  );
  return (
    <svg viewBox="0 0 100 58" className="mx-auto h-full max-h-[4.2rem] w-full text-background" aria-hidden>
      <g transform="translate(3 2)">{one}</g>
      <g transform="translate(97 2) scale(-1 1)">{one}</g>
    </svg>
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
