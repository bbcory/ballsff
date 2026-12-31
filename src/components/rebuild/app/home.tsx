/** Gameday's front screen: one card at a time, swiped like a console's. Your franchises, a game to play, your rank. */
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useNavigate } from "@tanstack/react-router";
import type { HomeView } from "@/lib/gameday/core.server";
import type { RankedSport } from "@/lib/gameday/ranked";
import { TEAM_POWER } from "@/lib/gameday/power";
import { APP_TEAMS } from "@/lib/rebuild/app-teams";
import { listEverySave, SPORT_KEYS, SPORTS, type AnySave, type SportKey } from "@/lib/rebuild/app";
import { RankMark } from "@/components/gameday/rank-mark";
import { TeamObject } from "./stage";
import { useApp } from "./use-app";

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

export function AppHome({ go, home, sport, onPlay }: { go: Go; home: HomeView | null; /** The one you play Gameday in. */ sport: RankedSport; /** Straight into a game against the computer. */ onPlay: (team: number, foe: number) => void }) {
  const [app] = useApp();
  const navigate = useNavigate();
  const [saves, setSaves] = useState<AnySave[] | null>(null);
  useEffect(() => void listEverySave().then(setSaves), []);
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

  const cards: Card[] = (saves ?? []).map((s) => ({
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
  }));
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
  // What he said he came for goes first; franchises already going always lead.
  const all = [...cards, ...(app.style === "field" ? [play, ranked, start] : cards.length ? [play, ranked, start] : [start, play, ranked])];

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
  useEffect(drift, [saves]);
  if (!saves) return <div className="flex-1" />;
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
