/**
 * What makes Rebuild move like an app: the floating tab bar, the header, pages that slide in over
 * the one you were on, and the shelf of franchises. Used by the front screens and inside a franchise.
 */
import { arcadeOn } from "@/lib/rebuild/arcade";
import { useEffect, useRef, useState, type ComponentType, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, ChevronLeft, ChevronRight, Ellipsis, Plus, Trash2 } from "lucide-react";
import { askConfirm } from "@/components/confirm-host";
import { haptic } from "@/lib/haptics";
import { SPORT_KEYS, SPORTS, type SportKey } from "@/lib/rebuild/app";
import { APP_TEAMS } from "@/lib/rebuild/app-teams";
import { Sheet } from "./sheet";
import { TeamObject, Word } from "./stage";
import { useApp } from "./use-app";

/** The tabs: a bar that floats over the page, with one light that slides to where you are. */
export function Dock<T extends string>({ label, value, items, onPick }: { label: string; value: T; items: readonly (readonly [T, string, ComponentType<{ className?: string }>])[]; onPick: (k: T) => void }) {
  const at = items.findIndex(([k]) => k === value);
  return (
    <div className="rx-nav">
      <nav aria-label={label} className="rx-nav-bar" style={{ "--n": items.length, "--at": Math.max(0, at) } as CSSProperties}>
        {at >= 0 && <i aria-hidden />}
        {items.map(([k, name, Icon]) => (
          <button
            key={k}
            type="button"
            aria-current={value === k ? "page" : undefined}
            onClick={() => {
              if (value === k) return window.scrollTo({ top: 0, behavior: "smooth" });
              haptic("light");
              onPick(k);
            }}
          >
            <Icon className="h-[1.4rem] w-[1.4rem]" />
            {name}
          </button>
        ))}
      </nav>
    </div>
  );
}

/** The front screens' header: the way out, the name, and one thing on the right. It clears until you scroll. */
export function HubHead({ right }: { right?: ReactNode }) {
  const [down, setDown] = useState(false);
  useEffect(() => {
    const see = () => setDown(window.scrollY > 8);
    see();
    window.addEventListener("scroll", see, { passive: true });
    return () => window.removeEventListener("scroll", see);
  }, []);
  return (
    <header className="rx-head" data-down={down ? "1" : undefined}>
      <div>
        <Link to="/" aria-label="Back to BB Sports" className="rx-round">
          <ChevronLeft className="h-5 w-5" aria-hidden />
        </Link>
        <Word text="Gameday" className="rx-word-sm" />
        <span className="flex min-w-[2.6rem] justify-end">{right}</span>
      </div>
    </header>
  );
}

/** Pick a sport by its object. `small`: in the header, where there are two. */
export function SportRail({ sport, keys = SPORT_KEYS, teams, onPick, small = false }: { sport: SportKey; keys?: readonly SportKey[]; /** Letters of your team in each, so the objects are yours. */ teams: (k: SportKey) => string | undefined; onPick: (k: SportKey) => void; small?: boolean }) {
  return (
    <div role="group" aria-label="Sport" className={small ? "rx-flip" : "rx-rail"}>
      {keys.map((k) => (
        <button key={k} type="button" aria-pressed={k === sport} aria-label={SPORTS[k].name} onClick={() => k !== sport && (haptic("light"), onPick(k))}>
          <TeamObject sport={k} ab={teams(k)} left={small} small />
          {!small && <span>{SPORTS[k].name}</span>}
        </button>
      ))}
    </div>
  );
}

/** A page over the page: slides in from the right, with its own way back. */
export function Page({ title, onBack, backAsks, children, foot, style, right, fill = false }: { /** The back swipe asks this before it does what the arrow does (leaving something half made). */ backAsks?: string | undefined; /** The body is a column that fills the screen instead of a page that scrolls. */ fill?: boolean; title: string; onBack: () => void; /** Beside the title, in place of nothing. */ right?: ReactNode; children: ReactNode; /** Stays at the bottom. */ foot?: ReactNode; style?: CSSProperties | undefined }) {
  const box = useRef<HTMLDivElement>(null);
  // A link can open straight onto a page, and the server has nowhere to put it.
  const [up, setUp] = useState(false);
  useEffect(() => setUp(true), []);
  useEffect(() => {
    if (!up) return;
    // The page under it stays where it was.
    const was = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    box.current?.focus({ preventScroll: true });
    return () => void (document.body.style.overflow = was);
  }, [up]);
  if (!up) return null;
  return createPortal(
    <div ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} className="rebuild gmd rx-page" style={style} data-no-pull>
      <header className="rx-page-head">
        <button type="button" onClick={onBack} aria-label="Back" className="rx-round" data-back-arrow data-back-asks={backAsks}>
          <ArrowLeft className="h-5 w-5" aria-hidden />
        </button>
        <h1>{title}</h1>
        {right ?? <span className="w-[2.6rem]" />}
      </header>
      <div className="rx-page-body" data-fill={fill ? "1" : undefined}>
        <div className="mx-auto w-full max-w-xl">{children}</div>
      </div>
      {foot && <div className="rx-dock">{foot}</div>}
    </div>,
    document.body,
  );
}

/** One big choice on a page. */
export function BigChoice({ title, note, onClick, icon, disabled }: { title: ReactNode; note: ReactNode; onClick: () => void; icon?: ReactNode; disabled?: boolean }) {
  return (
    <button type="button" disabled={disabled} onClick={onClick} className="rx-choice">
      {icon && <span className="rx-choice-icon">{icon}</span>}
      <span className="min-w-0 flex-1">
        <b>{title}</b>
        <span>{note}</span>
      </span>
      <ChevronRight className="h-5 w-5 shrink-0 opacity-50" aria-hidden />
    </button>
  );
}

export interface ShelfSave {
  slot: number;
  ab: string;
  name: string;
  c: string;
  record: string;
  when: string;
}
/** Your franchises in one sport, and the way to start another. The same in all four. */
export function Shelf({ sport, saves, onOpen, onDelete, onNew, wait = false, note }: { sport: SportKey; /** One per slot; null until they're read. */ saves: (ShelfSave | null)[] | null; onOpen: (slot: number) => void; onDelete: (slot: number) => Promise<void>; onNew: (slot: number) => void; /** The league is still loading. */ wait?: boolean; note?: ReactNode }) {
  const [menu, setMenu] = useState<ShelfSave | null>(null);
  const [app] = useApp();
  const yours = app.teams[sport];
  if (!saves) return <div className="rx-save animate-pulse" />;
  const mine = saves.filter((s): s is ShelfSave => !!s);
  const free = saves.findIndex((s) => !s);
  const remove = async (s: ShelfSave) => {
    setMenu(null);
    if (await askConfirm({ title: `Delete the ${s.name} franchise?`, description: "This can't be undone.", confirmLabel: "Delete", destructive: true })) await onDelete(s.slot);
  };
  return (
    <section>
      {!mine.length && (
        <div className="rx-bare">
          <TeamObject key={sport} sport={sport} ab={yours === undefined ? undefined : APP_TEAMS[sport][yours]?.ab} left />
          <p>{SPORTS[sport].pitch}</p>
        </div>
      )}
      <div className="grid gap-3">
        {mine.map((s) => (
          <div key={s.slot} className="rx-save" style={{ "--rx-a": s.c } as CSSProperties}>
            <button type="button" onClick={() => onOpen(s.slot)} aria-label={`Open the ${s.name}`}>
              <TeamObject sport={sport} ab={s.ab} left />
              <span className="rx-save-name">{s.name}</span>
              <span className="rx-save-when">{s.when}</span>
              <span className="rx-save-record">{s.record}</span>
            </button>
            <button type="button" aria-label={`More for the ${s.name}`} onClick={() => setMenu(s)} className="rx-round rx-save-more">
              <Ellipsis className="h-5 w-5" aria-hidden />
            </button>
          </div>
        ))}
      </div>
      {free >= 0 && (
        <button type="button" disabled={wait} onClick={() => onNew(free)} className={mine.length ? "rx-alt mt-3" : "rx-cta"}>
          <Plus className="h-5 w-5" aria-hidden />
          {wait ? "Loading the league" : mine.length ? "New franchise" : "Start a franchise"}
        </button>
      )}
      <p className="mt-3 text-center text-[12px] leading-snug text-muted-foreground">
        {free < 0 ? "All three spots are full. Delete one to start another." : `${saves.length - mine.length} of ${saves.length} ${arcadeOn() ? "save spots free" : "spots open"}.`} {arcadeOn() ? "Saved" : "Kept"} on this phone.
      </p>
      {note}
      {menu && (
        <Sheet title={menu.name} onClose={() => setMenu(null)}>
          <div className="grid gap-2.5">
            <button type="button" onClick={() => onOpen(menu.slot)} className="rx-cta">
              Continue
            </button>
            <button type="button" onClick={() => void remove(menu)} className="rx-alt !text-destructive">
              <Trash2 className="h-[1.1rem] w-[1.1rem]" aria-hidden />
              Delete this franchise
            </button>
          </div>
        </Sheet>
      )}
    </section>
  );
}
