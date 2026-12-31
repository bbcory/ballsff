/** Gameday's front screen: one card at a time, swiped like a console's. What you have saved, a game to play, your rank. */
import { LoadingMark } from "@/components/loading";
import { lazy, Suspense, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useNavigate } from "@tanstack/react-router";
import type { HomeView } from "@/lib/gameday/core.server";
import type { RankedSport } from "@/lib/gameday/ranked";
import { TEAM_POWER } from "@/lib/gameday/power";
import { APP_TEAMS } from "@/lib/rebuild/app-teams";
import { listEverySave, SPORT_KEYS, SPORTS, type AnySave, type SportKey } from "@/lib/rebuild/app";
import { RankMark } from "@/components/gameday/rank-mark";
import { useArcade } from "@/components/career/arcade-place";
import type { CareerCard } from "@/lib/career/store";
import type { CareerSave } from "@/lib/career/contract";
import { TeamObject } from "./stage";
import { useApp } from "./use-app";

/** His man, drawn: only the first card has him, so the phone draws one. */
const Figure = lazy(() => import("@/components/career/figure").then((m) => ({ default: m.Figure })));

/** A career on this phone, ready for its card. */
interface His {
  card: CareerCard;
  /** Its page's address. */
  slot: string;
  save: CareerSave | null;
}

/** Both sports' careers, the last played first. Loaded only when somebody may open Career. */
async function careers(): Promise<His[]> {
  const [{ listCareers }, { slotParam }] = await Promise.all([import("@/lib/career/store"), import("@/lib/career/slots")]);
  const all: His[] = [];
  for (const sport of ["nfl", "nba"] as const)
    for (const card of await listCareers(sport)) if (card) all.push({ card, slot: slotParam(sport, card.slot), save: null });
  all.sort((a, b) => b.card.updated - a.card.updated);
  return all;
}

/** Only the newest one is ever pictured, and his whole save comes after the cards are up: the screen doesn't wait for him. */
async function pictured(all: His[]): Promise<His[] | null> {
  const [first, ...rest] = all;
  if (!first) return null;
  const { loadCareer } = await import("@/lib/career/store");
  return [{ ...first, save: await loadCareer(first.card.sport, first.card.slot) }, ...rest];
}

/** The doors before their saves are read: the page's own shape, never black with nothing said. */
export function DoorsWaiting() {
  return (
    <>
      <h1 className="sr-only">Gameday</h1>
      <div className="rx-deck" role="status" aria-label="Loading Gameday">
        <article className="rx-card" style={{ "--rx-a": "var(--surface-3)" } as CSSProperties}>
          <div className="rx-card-art" aria-hidden>
            <LoadingMark size={88} />
          </div>
          <div className="rx-card-text" aria-hidden>
            <div className="mx-auto h-8 w-3/5 animate-pulse rounded-lg bg-foreground/15" />
            <div className="mx-auto mb-4 mt-3 h-4 w-4/5 animate-pulse rounded bg-foreground/10" />
            <div className="h-14 w-full animate-pulse rounded-2xl bg-foreground/10" />
          </div>
        </article>
      </div>
      <div className="rx-dots" aria-hidden />
    </>
  );
}

export type At = "home" | "franchise" | "career" | "gameday" | "you";
/** Where a button can send you: a tab, or your rank (a page over Play Now). */
export type Place = At | "ranked";
export type Go = (to: { at: Place; sport?: SportKey; begin?: boolean }) => void;

interface Card {
  key: string;
  a: string;
  b?: string;
  tier?: string;
  art: ReactNode;
  title: string;
  line: ReactNode;
  cta: string;
  go: () => void;
}

export function AppHome({ go, home, sport, onPlay, career }: { /** Whether this person can open Career at all. */ career: boolean; go: Go; home: HomeView | null; /** The one you play Gameday in. */ sport: RankedSport; /** Straight into a game against the computer. */ onPlay: (team: number, foe: number) => void }) {
  const [app] = useApp();
  const navigate = useNavigate();
  const [saves, setSaves] = useState<AnySave[] | null>(null);
  useEffect(() => void listEverySave().then(setSaves), []);
  // The new look puts careers here beside franchises.
  const arcade = !!useArcade();
  const withCareer = arcade && career;
  const [his, setHis] = useState<His[] | null>(null);
  useEffect(() => {
    if (!withCareer) return setHis(null);
    let gone = false;
    void careers().then(
      (x) => {
        if (gone) return;
        setHis(x);
        void pictured(x).then((y) => !gone && y && setHis(y), () => undefined);
      },
      () => !gone && setHis([]),
    );
    return () => void (gone = true);
  }, [withCareer]);
  const ready = !!saves && (!withCareer || !!his);
  const teamIn = (k: SportKey) => {
    const i = app.teams[k];
    return i === undefined ? undefined : APP_TEAMS[k][i];
  };
  // Tonight's opponent stays the same until you leave.
  const [dice] = useState(() => Math.random());
  const me = app.teams[sport];
  const others = TEAM_POWER[sport].map((_, i) => i).filter((i) => i !== me);
  const foe = others[Math.floor(dice * others.length)]!;
  const mine = teamIn(sport);
  const them = APP_TEAMS[sport][foe]!;
  const r = home?.ranks[sport];
  const fav = teamIn(app.sport);

  const franchises = (saves ?? []).map((s) => ({
    updated: s.updated,
    card: {
      key: s.slot,
      a: s.c,
      art: <TeamObject sport={s.sport} ab={s.ab} left className="rx-card-obj" />,
      title: s.name,
      line: (
        <>
          <b>{s.record}</b> {s.when}
        </>
      ),
      cta: "Continue",
      go: () => void navigate({ to: "/rebuild/$slot", params: { slot: s.slot }, search: { tab: "hub" } }),
    } as Card,
  }));
  const lives = (withCareer ? (his ?? []) : []).map((h) => ({
    updated: h.card.updated,
    card: {
      key: h.slot,
      a: h.card.c,
      art: <span className="rx-card-num">{h.card.num}</span>,
      him: h,
      title: h.card.name,
      line: (
        <>
          <b>{h.card.team}</b> {h.card.when}
          {h.card.next ? ` · ${h.card.next}` : ""}
        </>
      ),
      cta: "Continue",
      go: () => void navigate({ to: "/rebuild/$slot", params: { slot: h.slot }, search: { tab: "hub" } }),
    } as Card & { him?: His },
  }));
  // Whatever he played last is first.
  const cards: (Card & { him?: His })[] = [...franchises, ...lives].sort((a, b) => b.updated - a.updated).map((x) => x.card);
  const first = cards[0];
  if (first?.him?.save) {
    const { card, save } = first.him;
    first.art = (
      <span className="rx-card-him">
        <Suspense fallback={null}>
          <Figure player={save.player} colors={{ c: card.c, c2: card.c2, word: card.ab }} shot="body" />
        </Suspense>
      </span>
    );
  }
  const start: Card = {
    key: "new",
    a: franchises.length ? "var(--primary)" : (fav?.c ?? "var(--primary)"),
    art: franchises.length ? (
      <span className="rx-card-four">
        {SPORT_KEYS.map((k) => (
          <TeamObject key={k} sport={k} ab={teamIn(k)?.ab} left />
        ))}
      </span>
    ) : (
      <>
        <img src="/gameday/trophy.webp" alt="" draggable={false} className="rx-obj rx-card-cup" />
        {fav && <TeamObject sport={app.sport} ab={fav.ab} className="rx-card-front" />}
      </>
    ),
    title: franchises.length ? "Start another" : fav ? `Run the ${fav.nick}` : "Run a real team",
    line: franchises.length ? "Football, basketball, baseball or hockey." : "Trade, sign, draft and win it all. Then do it again next year.",
    cta: franchises.length ? "Pick a sport" : fav ? "Take the job" : "Start a franchise",
    go: () => go(franchises.length ? { at: "franchise" } : { at: "franchise", sport: app.sport, begin: true }),
  };
  const play: Card = {
    key: "play",
    a: mine?.c ?? "var(--surface-3)",
    b: them.c,
    art: (
      <span className="rx-card-duel">
        <TeamObject sport={sport} ab={mine?.ab} />
        <TeamObject sport={sport} ab={them.ab} left />
      </span>
    ),
    title: mine ? `${mine.nick} or ${them.nick}` : "Play a game",
    line: `${SPORTS[sport].name}. You're the one playing, against the computer.`,
    cta: mine ? "Play now" : "Pick your team",
    go: () => (me === undefined ? go({ at: "gameday", sport }) : onPlay(me, foe)),
  };
  const ranked: Card = {
    key: "ranked",
    a: "var(--gmd-tier)",
    tier: r?.rank?.tier ?? "none",
    art: <RankMark rank={r?.rank ?? null} size={300} className="rx-card-rank" />,
    title: r?.rank?.name ?? "Get ranked",
    line: r?.rank ? (
      <>
        <b>
          {r.wins}-{r.losses}
        </b>{" "}
        {home?.season ? `${home.season.daysLeft} ${home.season.daysLeft === 1 ? "day" : "days"} left this season` : SPORTS[sport].name}
      </>
    ) : (
      "Real people, both phones at once. A new season every month."
    ),
    cta: "Ranked",
    go: () => go({ at: "ranked", sport }),
  };
  // (Somebody with no career yet is offered one, if Career is open to him.)
  const begin: Card | null =
    withCareer && !lives.length
      ? {
          key: "new-career",
          a: "var(--primary)",
          art: (
            <span className="rx-card-duel">
              <TeamObject sport="nfl" />
              <TeamObject sport="nba" left />
            </span>
          ),
          title: "Start a career",
          line: "One player, from high school to the Hall of Fame.",
          cta: "Make your player",
          go: () => go({ at: "career" }),
        }
      : null;
  // The new look: what's saved, a game, your rank, then something new. The old one keeps its order: what he said he came for goes first.
  const all = arcade
    ? [...cards, play, ranked, start, ...(begin ? [begin] : [])]
    : [...cards, ...(app.style === "field" || cards.length ? [play, ranked, start] : [start, play, ranked])];

  const deck = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);
  // Each object drifts a little slower than its card.
  const drift = () => {
    const el = deck.current;
    if (!el) return;
    const mid = el.scrollLeft + el.clientWidth / 2;
    let near = 0;
    let best = Infinity;
    [...el.children].forEach((c, i) => {
      const card = c as HTMLElement;
      const p = (card.offsetLeft + card.offsetWidth / 2 - mid) / card.offsetWidth;
      card.style.setProperty("--p", String(Math.max(-1.2, Math.min(1.2, p))));
      if (Math.abs(p) < best) [best, near] = [Math.abs(p), i];
    });
    setAt(near);
  };
  useEffect(drift, [ready]);
  if (!ready) return arcade ? <DoorsWaiting /> : <div className="flex-1" />;
  return (
    <>
      <h1 className="sr-only">Gameday</h1>
      <div ref={deck} onScroll={drift} className="rx-deck" data-no-swipe-back data-no-pull>
        {all.map((c, i) => (
          <article key={c.key} className="rx-card" data-duel={c.b ? "1" : undefined} data-tier={c.tier} aria-label={c.title} style={{ "--rx-a": c.a, ...(c.b ? { "--rx-b": c.b } : {}) } as CSSProperties}>
            <div className="rx-card-art" aria-hidden>
              {c.art}
            </div>
            <div className="rx-card-text">
              <h2>{c.title}</h2>
              <p>{c.line}</p>
              <button type="button" onClick={c.go} tabIndex={i === at ? 0 : -1} className="rx-cta">
                {c.cta}
              </button>
            </div>
          </article>
        ))}
      </div>
      <div className="rx-dots" role="img" aria-label={`Card ${at + 1} of ${all.length}`}>
        {all.map((c, i) => (
          <i key={c.key} data-on={i === at ? "1" : undefined} />
        ))}
      </div>
    </>
  );
}
