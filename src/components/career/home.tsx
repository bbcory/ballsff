/** Career home, the arcade look: him on his team's colors, and one cream card under him with the next step as its one gold button. */
import { offersNew } from "@/lib/career/prospect";
import { type CSSProperties, type ReactNode, useState } from "react";
import { ArrowUp, Award, Building2, CalendarDays, ChevronRight, FastForward } from "lucide-react";
import type { CareerSave, Todo } from "@/lib/career/contract";
import { ovrOf, type Kit } from "@/lib/career/core";
import { followers } from "@/lib/career/stats";
import { haptic } from "@/lib/haptics";
import { HisFigure } from "./his-figure";
import { headerRoom } from "./home-colors";
import { Face } from "./story-view";

/** What the gold button says, and the line on the card's tab, by the kind of day. */
const DAY: Record<Todo["kind"], [string, string]> = {
  game: ["Game day", "Play"],
  drill: ["Up next · Practice", "Start"],
  combine: ["Combine", "Start"],
  choice: ["Your call", "Decide"],
  decision: ["Your call", "Decide"],
  contract: ["Contract", "See offers"],
  draft: ["Draft night", "Watch it"],
  advance: ["Up next", "Go on"],
};

export function ArcadeHome(p: {
  kit: Kit;
  save: CareerSave;
  colors: { c: string; c2: string; word: string };
  todos: Todo[];
  /** Another screen has him just now (the result): there is only one of him. */
  away: boolean;
  /** Somebody waiting to be heard, if anybody is: who, and how many in all. */
  scene: { who: string; face: string; n: number } | null;
  /** The career is over and there is still something to read. */
  goOn: boolean;
  badges: number;
  points: number;
  /** What the practice just now brought. */
  did: ReactNode;
  /** Said under the first screen: the main story, the Hall of Fame. */
  more: ReactNode;
  city: { back: boolean; open: () => void } | null;
  onNext: (t: Todo) => void;
  onAlso: (t: Todo) => void;
  onSkip: ((t: Todo) => void) | null;
  onRead: () => void;
  onBadges: () => void;
  onSkills: () => void;
  onLegacy: () => void;
}) {
  const { kit, save, colors } = p;
  const me = save.player;
  // A choice before a game never stands in the way. Skipped, it stays on the card and costs nothing (an untaken one never did).
  const [passed, setPassed] = useState<string | null>(null);
  const asked = p.todos[0]?.kind === "choice" || p.todos[0]?.kind === "decision" ? p.todos[0] : undefined;
  const ahead = asked && p.todos.find((t) => t.kind === "game");
  const todos = ahead && passed === asked.id ? [ahead, ...p.todos.filter((t) => t !== ahead)] : p.todos;
  const next = todos[0];
  const game = next?.kind === "game" ? undefined : todos.slice(1, 3).find((t) => t.kind === "game");
  // (High school's "Skip ahead" comes after the week's other jobs: it is listed with them, never cut off.)
  const skip = offersNew() && ((game ?? next)?.id.includes(":hs:") || (save.world as { stage?: string }).stage === "hs") ? todos.slice(3).find((t) => t.id === "skip") : undefined;
  const also = [...todos.slice(1, 3).filter((t) => t !== game), ...(skip ? [skip] : [])];
  const look = headerRoom(colors.c, colors.c2);
  const tile = (label: string, icon: ReactNode, onClick: () => void, dot?: number, says?: string) => (
    <button key={label} type="button" className="hm-tile" onClick={() => (haptic("light"), onClick())} {...(says ? { "aria-label": says } : {})}>
      {icon}
      <span>{label}</span>
      {dot ? <i>{dot > 99 ? "99+" : dot}</i> : null}
    </button>
  );
  // (Over is over: nothing left to spend on him.)
  const done = p.goOn || !next;
  const [tab, go] = p.goOn ? ["The last word", "Go on"] : next ? DAY[next.kind] : ["The end", "See your career"];
  return (
    <div className="hm" style={{ "--hm-room": look.room, "--hm-num": colors.c2, "--hm-edge": look.edge } as CSSProperties}>
      <h1 className="sr-only">Home</h1>
      <div className="hm-first">
        <div className="hm-hero">
          <div className="hm-burst" aria-hidden />
          <span className="hm-num" data-digits={String(me.num).length} aria-hidden>
            {me.num}
          </span>
          {!p.away && <HisFigure kit={kit} save={save} colors={colors} className="hm-fig" />}
          <p className="hm-ovr">
            <b>{ovrOf(kit, me)}</b>
            <span>overall</span>
            <em>{followers(save.story.followers)} followers</em>
          </p>
        </div>
        <section className="hm-sheet">
          <small>{tab}</small>
          {p.did}
          <h2>{p.goOn ? "That's a career" : (next?.title ?? "That's a career")}</h2>
          {!p.goOn && next?.note && <p>{next.note}</p>}
          <button type="button" data-next className="hm-go" onClick={() => (haptic("light"), p.goOn ? p.onRead() : next ? p.onNext(next) : p.onLegacy())}>
            {go}
          </button>
          {also.map((t) => (
            <button key={t.id} type="button" className="hm-also" onClick={() => p.onAlso(t)}>
              <span>{t.title}</span>
              <ChevronRight aria-hidden />
            </button>
          ))}
          <div className="hm-tiles">
            {p.scene && !p.goOn && tile(p.scene.who, <Face name={p.scene.face} size={24} />, p.onRead, p.scene.n, `${p.scene.who} is waiting`)}
            {!done && p.badges > 0 && tile("Badges", <Award aria-hidden />, p.onBadges, p.badges)}
            {!done && p.points > 0 && tile("Train", <ArrowUp aria-hidden />, p.onSkills, p.points)}
            {game && tile("Game", <CalendarDays aria-hidden />, () => p.onAlso(game), undefined, game.title)}
            {p.city && tile(p.city.back ? "Back to City" : "City", <Building2 aria-hidden />, p.city.open)}
            {ahead && next === asked && !p.goOn && tile("Skip", <FastForward aria-hidden />, () => setPassed(asked!.id), undefined, "Skip this. The game is next, and nothing is lost.")}
            {p.onSkip && next && tile("Skip", <FastForward aria-hidden />, () => p.onSkip!(next), undefined, "Skip practice. It counts as an ordinary day.")}
          </div>
        </section>
      </div>
      <div className="hm-more">{p.more}</div>
    </div>
  );
}
