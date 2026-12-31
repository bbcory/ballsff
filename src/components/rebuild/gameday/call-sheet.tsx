/**
 * Jump In — calling a play. PlayStrip is what every down starts with: four suggested plays along the bottom, each
 * with its reason, and the field in view above them (Cory, Dec 22, 2026: "3-5 suggestions like madden with the option
 * to pull up the entire catalog"). Its Playbook button opens CallSheet, the whole book by type or by formation, over
 * the field. One tap on a play calls it and goes to the line. Pages instead of scrolling: the game is drawn turned sideways, where a scroll is unreliable
 * and a half-shown card is worse.
 *
 * LookStrip and DefenseSheet are the same two steps for coverages.
 */
import { BookOpen, ChevronLeft, ChevronRight, Eye } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { keyOn, KEY_TEXT, type LookPick, type Pick } from "@/lib/rebuild/play/ai";
import { DEF_FORMS, type DefForm } from "@/lib/rebuild/formations";
import { FRONTS } from "@/lib/rebuild/play/fronts";
import { ALL_LOOKS, ALL_PLAYS, CATS, EXTRA_FORMS, fitsCat, FORM_PLAYS, FORMS, formOf, LOOK_NAME, type Cat, type DefLook, type FormId, type Play } from "@/lib/rebuild/play/design";
import { downWord, spotWord } from "./calls";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { called, myPlays } from "./my-plays";
import { PLAIN, PLAIN_LOOK } from "@/lib/rebuild/play/plain";
import { FormArt, LookArt, PlayArt } from "./play-art";
import { localDelta } from "./sideways";
import "@/components/rebuild/gameday/small";

const CAT_WORD: Record<Cat, string> = { short: "Short pass", medium: "Medium pass", deep: "Deep pass", screen: "Screen", inside: "Inside run", outside: "Outside run" };
const RAIL: { k: "forms" | Cat; label: string }[] = [
  { k: "inside", label: "Inside run" },
  { k: "outside", label: "Outside run" },
  { k: "screen", label: "Screen" },
  { k: "short", label: "Short" },
  { k: "medium", label: "Medium" },
  { k: "deep", label: "Deep" },
  { k: "forms", label: "Formation" },
];

/** How much the defense has caught on to this play. */
function Seen({ k }: { k: number }) {
  if (!k) return null;
  return (
    <span className="jp-seen" data-k={k}>
      <Eye className="h-3 w-3" strokeWidth={2.6} />
      {KEY_TEXT[k as 1 | 2 | 3]}
    </span>
  );
}

/** New look: press and hold a card and it says what the call means, in everyday words. A tap still makes the call, and nothing else on the card takes a tap. */
function Meaning({ name, plain, more, children }: { name: string; plain: string | undefined; more: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const at = useRef<{ x: number; y: number; t: ReturnType<typeof setTimeout> } | null>(null);
  /** This finger has held long enough: letting go of it calls nothing. */
  const held = useRef(false);
  const drop = () => {
    if (at.current) clearTimeout(at.current.t);
    at.current = null;
  };
  useEffect(() => drop, []);
  if (!plain || !arcadeOn()) return <>{children}</>;
  return (
    <div
      className="jp-ask"
      onContextMenu={(e) => e.preventDefault()}
      onPointerDown={(e) => {
        drop();
        held.current = false;
        if (open) return;
        at.current = { x: e.clientX, y: e.clientY, t: setTimeout(() => ((held.current = true), setOpen(true)), HOLD_MS) };
      }}
      onPointerMove={(e) => at.current && Math.hypot(e.clientX - at.current.x, e.clientY - at.current.y) > 12 && drop()}
      onPointerUp={drop}
      onPointerCancel={drop}
      onPointerLeave={drop}
      onClickCapture={(e) => {
        if (!held.current) return;
        held.current = false;
        e.stopPropagation();
        e.preventDefault();
      }}
    >
      {children}
      {open && (
        <button type="button" className="jp-ask-says" onClick={() => setOpen(false)}>
          <b>{name}</b>
          <span>{plain}</span>
          <small>{more}</small>
        </button>
      )}
    </div>
  );
}
/** How long a finger rests on a card before it says what it means (ms). */
const HOLD_MS = 450;

function PlayCard({ play, why, k, on, onPick, tag }: { play: Play; why?: string | undefined; k: number; on: boolean; onPick: () => void; tag: string }) {
  return (
    <Meaning name={play.name} plain={PLAIN[play.id]} more={play.note}>
    <button type="button" className="jp-card" data-on={on || undefined} data-why={why ? true : undefined} onClick={onPick}>
      <span className="jp-card-art">
        <PlayArt play={play} className="h-full w-full" />
        <span className="jp-tag">{tag}</span>
        <Seen k={k} />
      </span>
      <span className="jp-card-name">{play.name}</span>
      {why && <span className="jp-card-why">{why}</span>}
    </button>
    </Meaning>
  );
}

/** The strip along the top of either sheet: the down, the ball, what's worth knowing, and the small buttons. */
function SheetHead({ down, togo, yl, info, children }: { down: number; togo: number; yl: number; info?: ReactNode; children?: ReactNode }) {
  return (
    <div className="jp-head">
      <i className="rb-tick" />
      <span className="jp-down">{downWord(down, togo, yl)}</span>
      <span className="jp-spot">{spotWord(yl)}</span>
      <span className="jp-info">{info}</span>
      {children}
    </div>
  );
}

/** Small button for the top strip. */
export function HeadButton({ children, onClick, disabled, strong }: { children: ReactNode; onClick: () => void; disabled?: boolean | undefined; strong?: boolean | undefined }) {
  return (
    <button type="button" disabled={disabled} onClick={onClick} className="jp-headbtn" data-strong={strong || undefined}>
      {children}
    </button>
  );
}

export function CallSheet({
  down,
  togo,
  yl,
  history,
  look,
  current,
  onPick,
  onBack,
  backLabel = "Back to the line",
  info,
  extra = false,
}: {
  down: number;
  togo: number;
  yl: number;
  /** What this offense has called, newest first. */
  history: readonly string[];
  /** The coverage they're showing, when you can see one. */
  look?: DefLook | null | undefined;
  /** The play already called (when the sheet is opened again from the line). */
  current?: Play | undefined;
  onPick: (p: Play) => void;
  onBack: () => void;
  backLabel?: string | undefined;
  info?: ReactNode;
  /** I-form and two tight ends as well (play/men.ts). */
  extra?: boolean | undefined;
}) {
  const all = extra ? [...ALL_PLAYS, ...FORM_PLAYS] : ALL_PLAYS;
  // (New look: his own last calls come first, and the sheet opens on them. Read once, so the cards stay where they are while it is open.)
  const [yours] = useState(() => (arcadeOn() ? myPlays().flatMap((id) => all.find((p) => p.id === id) ?? []) : []));
  const [tab, setTab] = useState<(typeof RAIL)[number]["k"] | "yours">(current?.cat ?? (yours.length ? "yours" : "inside"));
  const pick = (p: Play) => (called(p.id), onPick(p));
  const [form, setForm] = useState<FormId | null>(null);
  const [page, setPage] = useState(0);
  const go = (k: typeof tab) => (setTab(k), setForm(null), setPage(0));
  const list = useMemo(() => {
    if (tab === "yours") return yours;
    const plays = tab === "forms" ? all.filter((p) => formOf(p).id === form) : all.filter((p) => p.cat === tab);
    // Plays that make no sense from here (a goal line set at midfield, a go route from the 5) go to the back.
    return [...plays].sort((a, b) => Number(fitsCat(b, togo, yl)) - Number(fitsCat(a, togo, yl)));
  }, [tab, form, togo, yl, extra]); // eslint-disable-line react-hooks/exhaustive-deps
  const per = 8;
  const pages = Math.max(1, Math.ceil(list.length / per));
  const at = Math.min(page, pages - 1);
  const shown = list.slice(at * per, at * per + per);
  const drag = useRef<[number, number] | null>(null);
  const forms = tab === "forms" && !form;
  return (
    <div
      className="jp-sheet"
      onPointerDown={(e) => (drag.current = [e.clientX, e.clientY])}
      onPointerUp={(e) => {
        const d = drag.current;
        drag.current = null;
        if (!d || pages < 2) return;
        const [dx, dy] = localDelta(e.clientX - d[0], e.clientY - d[1]);
        if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) setPage(Math.max(0, Math.min(pages - 1, at + (dx < 0 ? 1 : -1))));
      }}
    >
      <SheetHead down={down} togo={togo} yl={yl} info={info ?? (look ? `They're showing ${LOOK_NAME[look].toLowerCase()}` : null)}>
        <HeadButton onClick={onBack} strong>
          {backLabel}
        </HeadButton>
      </SheetHead>
      <div className="jp-body">
        <div className="jp-rail" role="tablist">
          {[...(yours.length ? [{ k: "yours" as const, label: "Yours" }] : []), ...RAIL].map((t) => (
            <button key={t.k} type="button" role="tab" aria-selected={tab === t.k} onClick={() => go(t.k)}>
              {t.label}
            </button>
          ))}
        </div>
        {forms ? (
          <div className="jp-grid" data-cols={extra ? "4" : "3"}>
            {(extra ? [...FORMS, ...EXTRA_FORMS] : FORMS).map((f) => (
              <button key={f.id} type="button" className="jp-card" data-why onClick={() => setForm(f.id)}>
                <span className="jp-card-art">
                  <FormArt form={f} className="h-full w-full" />
                  <span className="jp-tag">{all.filter((p) => formOf(p).id === f.id).length} plays</span>
                </span>
                <span className="jp-card-name">{f.name}</span>
                <span className="jp-card-why">{f.hint}</span>
              </button>
            ))}
          </div>
        ) : (
          <div className="jp-grid" data-cols="4" key={`${tab}${form}${at}`}>
            {shown.map((play) => (
              <PlayCard key={play.id} play={play} k={keyOn(history, play)} on={current?.id === play.id} onPick={() => pick(play)} tag={tab === "forms" || tab === "yours" ? CAT_WORD[play.cat] : formOf(play).name} />
            ))}
          </div>
        )}
        {pages > 1 && !forms && (
          <div className="jp-pager">
            <button type="button" aria-label="Previous plays" disabled={at === 0} onClick={() => setPage(at - 1)}>
              <ChevronLeft className="h-5 w-5" />
            </button>
            <span>
              {at + 1}/{pages}
            </span>
            <button type="button" aria-label="More plays" disabled={at >= pages - 1} onClick={() => setPage(at + 1)}>
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

const LOOK_NOTE: Record<DefLook, string> = {
  zone: "Three deep, four under. Sound against everything.",
  cover2: "Two deep, five under. Smothers short and wide.",
  deep: "Four deep. No big plays, gives up the short stuff.",
  man: "Everyone has a man, one safety deep.",
  twoman: "Man under, two safeties deep. Soft against the run.",
  box: "A safety comes down to stop the run.",
  blitz: "A linebacker comes. Man behind him, one safety.",
  zblitz: "A linebacker comes, three stay deep.",
  allout: "Six rush and nobody is deep. Win now or lose big.",
};
export const LOOK_SHORT: Record<DefLook, string> = { man: "Man", zone: "Zone", deep: "Deep zone", blitz: "Blitz", cover2: "Cover 2", twoman: "Two-man", zblitz: "Zone blitz", allout: "All-out blitz", box: "Stack the box" };

/** Every coverage, with what it does. */
export function DefenseSheet({ down, togo, yl, current, onPick, onBack, backLabel, info, front }: { down: number; togo: number; yl: number; current?: DefLook | undefined; onPick: (l: DefLook) => void; onBack: () => void; backLabel: string; info?: ReactNode; /** His own front beside the coverage; it stays until he changes it. */ front?: { now: DefForm | undefined; set: (f: DefForm | undefined) => void } | undefined }) {
  return (
    <div className="jp-sheet">
      <SheetHead down={down} togo={togo} yl={yl} info={info}>
        {front && (
          <span className="flex gap-1.5" role="group" aria-label="Front">
            {[undefined, ...DEF_FORMS.map((f) => f.id).filter((f) => FRONTS.includes(f))].map((f) => (
              <HeadButton key={f ?? "coach"} strong={front.now === f} onClick={() => front.set(f)}>
                {f ? DEF_FORMS.find((x) => x.id === f)!.name : "Coach picks"}
              </HeadButton>
            ))}
          </span>
        )}
        <HeadButton onClick={onBack} strong>
          {backLabel}
        </HeadButton>
      </SheetHead>
      <div className="jp-body">
        <div className="jp-grid" data-cols="5">
          {ALL_LOOKS.map((l) => (
            <Meaning key={l} name={LOOK_SHORT[l]} plain={PLAIN_LOOK[l]} more={LOOK_NOTE[l]}>
            <button type="button" className="jp-card" data-why data-on={current === l || undefined} onClick={() => onPick(l)}>
              <span className="jp-card-art">
                <LookArt look={l} front={front?.now} className="h-full w-full" />
              </span>
              <span className="jp-card-name">{LOOK_SHORT[l]}</span>
              <span className="jp-card-why">{LOOK_NOTE[l]}</span>
            </button>
            </Meaning>
          ))}
        </div>
      </div>
    </div>
  );
}

const HOLD_TOLD = "bb.play.hold.told";
const toldHold = () => {
  try {
    return localStorage.getItem(HOLD_TOLD) === "1";
  } catch {
    return true;
  }
};
const markHoldTold = () => {
  try {
    localStorage.setItem(HOLD_TOLD, "1");
  } catch {
    /* A phone that keeps nothing: he is told again. */
  }
};

/** The bottom of the screen at the start of a down: a few cards, then the way into everything else. */
function Strip({ cards, more, onMore, side }: { cards: ReactNode; more: string; onMore: () => void; side?: ReactNode }) {
  // (A newcomer is told once, on his first pick of all; after that call, never again.)
  const [tell, setTell] = useState(() => arcadeOn() && !toldHold());
  return (
    <div className="jp-strip" onClick={(e) => tell && (e.target as HTMLElement).closest(".jp-card") && (markHoldTold(), setTell(false))}>
      {tell && <span className="jp-ask-tip">Hold a play to see what it means</span>}
      <div className="jp-strip-cards">{cards}</div>
      <div className="jp-strip-side">
        <button type="button" className="jp-strip-more" onClick={onMore}>
          <BookOpen className="h-5 w-5" />
          {more}
        </button>
        {side}
      </div>
    </div>
  );
}
export function PlayStrip({ suggested, history, onPick, onBook, side }: { suggested: Pick[]; history: readonly string[]; onPick: (p: Play) => void; onBook: () => void; side?: ReactNode }) {
  return <Strip more="All plays" onMore={onBook} side={side} cards={suggested.map(({ play, why }) => <PlayCard key={play.id} play={play} why={why} k={keyOn(history, play)} on={false} onPick={() => (called(play.id), onPick(play))} tag={CAT_WORD[play.cat]} />)} />;
}
export function LookStrip({ suggested, onPick, onBook, side, front }: { suggested: LookPick[]; onPick: (l: DefLook) => void; onBook: () => void; side?: ReactNode; /** The front on the field, when it isn't nickel. */ front?: DefForm | undefined }) {
  return (
    <Strip
      more="All coverages"
      onMore={onBook}
      side={side}
      cards={suggested.map((s) => (
        <Meaning key={s.look} name={LOOK_SHORT[s.look]} plain={PLAIN_LOOK[s.look]} more={LOOK_NOTE[s.look]}>
        <button type="button" className="jp-card" data-why onClick={() => onPick(s.look)}>
          <span className="jp-card-art">
            <LookArt look={s.look} front={front} className="h-full w-full" />
          </span>
          <span className="jp-card-name">{LOOK_SHORT[s.look]}</span>
          <span className="jp-card-why">{s.why}</span>
        </button>
        </Meaning>
      ))}
    />
  );
}
/** How many plays a down opens on. */
export const SUGGESTED = 4;
/** Where the call is: picking from the strip, in the whole book, or made (null). */
export type Calling = "strip" | "book" | null;
export { LOOK_NOTE };
