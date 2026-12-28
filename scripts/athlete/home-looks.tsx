// Two looks for the career's home, to be chosen between: pictures only, nothing in the app uses this. career.html?arcade=1&go=lookA (or lookB).
import "@/components/career/bubbles.css";
import { Award, Building2, CalendarDays, ChevronRight, FastForward, House, MessageCircle, Settings2, Trophy, UserRound } from "lucide-react";
import { Dock } from "@/components/rebuild/app/frame";
import { ArcadePlace } from "@/components/career/arcade-place";
import { teamVars } from "@/components/career/bits";
import { Figure } from "@/components/career/figure";
import type { CareerSave } from "@/lib/career/contract";
import { ovrOf, type Kit } from "@/lib/career/core";
import { followers } from "@/lib/career/stats";

const TABS = [["home", "Home", House], ["player", "Player", UserRound], ["phone", "Phone", MessageCircle], ["season", "Season", CalendarDays], ["legacy", "Legacy", Trophy]] as const;

export function HomeLook({ kit, save, which }: { kit: Kit; save: CareerSave; which: "A" | "B" }) {
  const p = save.player;
  const now = kit.world.now(save.world, p);
  const team = now.team;
  const colors = { c: team?.c ?? "#2a2724", c2: team?.c2 ?? "#d9b45b", word: team?.ab ?? p.last };
  const next = now.todos[0]!;
  const game = now.todos.find((t) => t.kind === "game");
  const foe = (game?.title ?? "").replace(/^(vs|at) /, "");
  const ovr = ovrOf(kit, p), fans = followers(save.story.followers);
  const round = (at: string) => <button type="button" className="hl-round" aria-label={at}>{at === "All careers" ? <House /> : <Settings2 />}</button>;
  const tile = (Icon: typeof Award, name: string, dot?: number) => (
    <button type="button" className="hl-tile">
      <Icon aria-hidden />
      <span>{name}</span>
      {dot ? <i>{dot}</i> : null}
    </button>
  );
  return (
    <div className="rebuild gmd rx-hub cr hl" data-which={which} style={teamVars(team)}>
      <style>{CSS}</style>
      {which === "A" ? (
        <>
          <div className="hl-hero">
            <div className="hl-burst" />
            <span className="hl-num" aria-hidden>{p.num}</span>
            <Figure player={p} colors={colors} className="hl-fig" />
            <header>
              {round("All careers")}
              <div>
                <h1>{p.first} {p.last}</h1>
                <p>{team?.name} · {now.when}</p>
              </div>
              {round("Career settings")}
            </header>
            <div className="hl-ovr">
              <b>{ovr}</b>
              <span>OVERALL</span>
              <em>{fans} fans</em>
            </div>
          </div>
          <section className="hl-sheet">
            <small>UP NEXT · PRACTICE</small>
            <h2>{next.title}</h2>
            <p>{next.note}</p>
            <button type="button" className="hl-go">START</button>
            <div className="hl-tiles">
              {tile(MessageCircle, "Coach", 1)}
              {tile(Award, "Badges", 3)}
              {tile(CalendarDays, "Next game")}
              {tile(Building2, "City")}
              {tile(FastForward, "Skip")}
            </div>
          </section>
        </>
      ) : (
        <>
          <div className="hl-board">
            {round("All careers")}
            <div className="hl-match">
              <b>{team?.ab}</b>
              <span>vs</span>
              <em>{foe}</em>
              <small>{now.when}</small>
            </div>
            {round("Career settings")}
          </div>
          <div className="hl-hero">
            <ArcadePlace place="gym" c={colors.c} c2={colors.c2} />
            <Figure player={p} colors={colors} className="hl-fig" />
            <div className="hl-side">
              {tile(MessageCircle, "Coach", 1)}
              {tile(Award, "Badges", 3)}
              {tile(Building2, "City")}
            </div>
            <div className="hl-ribbon">
              <b>{ovr}</b>
              <div>
                <h1>{p.first} {p.last}</h1>
                <p>#{p.num} · {team?.name} · {fans} fans</p>
              </div>
            </div>
          </div>
          <div className="hl-foot">
            <button type="button" className="hl-go">
              <span>
                <small>PRACTICE</small>
                {next.title}
              </span>
              <ChevronRight aria-hidden />
            </button>
            <button type="button" className="hl-skip">Skip practice</button>
          </div>
        </>
      )}
      <Dock label="Career" value="home" items={TABS} onPick={() => undefined} />
    </div>
  );
}

// (The dock is fixed to the bottom: the page ends above it.)
const CSS = `
.hl { --ink: #1b2233; --paper: #fff5df; --gold: #ffc738; --night: #0b1020; position: fixed; inset: 0; display: flex; flex-direction: column; padding-bottom: calc(5.4rem + var(--safe-bottom, 0px)); overflow: hidden; background: var(--night); }
.hl h1, .hl h2 { font-family: var(--font-display); font-weight: 400; line-height: .92; margin: 0; }
.hl p { margin: 0; }
.hl-hero { position: relative; flex: 1; min-height: 0; isolation: isolate; }
.hl-fig { position: absolute; }
.hl-round { display: grid; place-items: center; flex: none; width: 2.9rem; height: 2.9rem; border-radius: 50%; border: 3px solid var(--ink); background: var(--paper); color: var(--ink); box-shadow: 0 3px 0 rgb(0 0 0 / .4); }
.hl-round svg { width: 1.25rem; height: 1.25rem; }
.hl-go { display: flex; align-items: center; justify-content: center; width: 100%; border: 3px solid var(--ink); background: var(--gold); color: var(--ink); box-shadow: 0 5px 0 rgb(0 0 0 / .45); font-family: var(--font-display); }
.hl-tile { position: relative; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: .2rem; min-width: 0; min-height: 3.5rem; padding: .25rem; font: 700 .8rem/1.1 "Barlow Condensed", "Barlow", sans-serif; border: 2.5px solid var(--ink); border-radius: 14px; }
.hl-tile svg { width: 1.3rem; height: 1.3rem; }
.hl-tile span { max-width: 100%; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.hl-tile i { position: absolute; top: -.45rem; right: -.35rem; display: grid; place-items: center; min-width: 1.35rem; height: 1.35rem; border-radius: 99px; border: 2px solid var(--ink); background: #ff4d4d; color: #fff; font-style: normal; font-size: .8rem; }

/* A: the poster. His team's color is the room; what to do is on one sheet of paper under him. */
.hl[data-which="A"] .hl-hero { margin-bottom: -1.2rem; }
.hl[data-which="A"] .hl-burst { position: absolute; z-index: -3; inset: 0; background: radial-gradient(circle at 55% 52%, color-mix(in oklab, var(--cr-a) 35%, white) 0 4%, transparent 44%), repeating-conic-gradient(from 0deg at 55% 52%, color-mix(in oklab, var(--cr-a) 96%, white) 0 7deg, color-mix(in oklab, var(--cr-a) 72%, black) 7deg 14deg); }
.hl[data-which="A"] .hl-hero::after { content: ""; position: absolute; z-index: -2; inset: 45% 0 0; background: linear-gradient(transparent, var(--night)); }
.hl-num { position: absolute; z-index: -1; right: .5rem; top: 5.2rem; rotate: 6deg; font-family: var(--font-display); font-size: min(52vw, 26dvh); line-height: .85; color: color-mix(in oklab, var(--cr-b) 90%, white); -webkit-text-stroke: 5px var(--ink); paint-order: stroke fill; opacity: .95; }
.hl[data-which="A"] .hl-fig { inset: 4rem -9% .2rem -3%; }
.hl[data-which="A"] header { position: absolute; z-index: 3; inset: 0 0 auto; display: flex; align-items: center; gap: .6rem; padding: calc(var(--safe-top, 0px) + .6rem) .8rem 0; text-align: center; color: #fff; }
.hl[data-which="A"] header > div { flex: 1; min-width: 0; text-shadow: 0 3px 0 rgb(0 0 0 / .5); }
.hl[data-which="A"] header h1 { font-size: 2.1rem; }
.hl[data-which="A"] header p { font-size: .8125rem; font-weight: 700; }
.hl-ovr { position: absolute; z-index: 3; left: .7rem; top: 46%; rotate: -5deg; display: flex; flex-direction: column; align-items: center; padding: .4rem .65rem .45rem; border: 3px solid var(--ink); border-radius: 16px 13px 18px 12px; background: var(--paper); color: var(--ink); box-shadow: 0 4px 0 rgb(0 0 0 / .45); }
.hl-ovr b { font: 400 2.9rem/.85 var(--font-display); }
.hl-ovr span { font: 700 .75rem/1.2 "Barlow Condensed", sans-serif; letter-spacing: .08em; }
.hl-ovr em { font-style: normal; font: 700 .8rem/1.2 "Barlow Condensed", sans-serif; }
.hl-sheet { position: relative; z-index: 3; margin: 0 .6rem; padding: 1.15rem .8rem .7rem; border: 3px solid var(--ink); border-radius: 24px 21px 26px 20px; background: var(--paper); color: var(--ink); box-shadow: 0 5px 0 rgb(0 0 0 / .45); text-align: center; }
.hl-sheet > small { position: absolute; left: 50%; top: -.95rem; translate: -50% 0; rotate: -2deg; white-space: nowrap; padding: .1rem .8rem 0; border: 2.5px solid var(--ink); border-radius: 8px; background: color-mix(in oklab, var(--cr-a) 92%, white); color: #fff; font: 400 1.05rem/1.35 "Bangers", Impact, sans-serif; letter-spacing: .05em; }
.hl-sheet h2 { font-size: 2.3rem; }
.hl-sheet p { margin: .1rem 0 .55rem; font: 700 .9375rem/1.15 "Barlow Condensed", "Barlow", sans-serif; }
.hl[data-which="A"] .hl-go { min-height: 3.7rem; border-radius: 16px; font-size: 2rem; letter-spacing: .08em; }
.hl-tiles { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: .4rem; margin-top: .7rem; }
.hl[data-which="A"] .hl-tile { background: #fff; color: var(--ink); }

/* B: the broadcast. Who's next across the top, him on the floor with his name under him, one wide button that says what it does. */
.hl-board { display: flex; align-items: center; gap: .5rem; padding: calc(var(--safe-top, 0px) + .6rem) .7rem .6rem; background: var(--night); border-bottom: .35rem solid var(--cr-b); position: relative; z-index: 3; }
.hl-match { flex: 1; min-width: 0; display: grid; grid-template-columns: auto auto minmax(0, 1fr); align-items: stretch; transform: skewX(-9deg); border: 2.5px solid var(--paper); border-radius: 8px; overflow: hidden; color: #fff; }
.hl-match b { grid-row: 1 / 3; display: grid; place-items: center; padding: 0 .6rem; background: var(--cr-a); font: 400 1.6rem/1 var(--font-display); }
.hl-match span { grid-row: 1 / 3; display: grid; place-items: center; padding: 0 .45rem; background: var(--paper); color: var(--ink); font: 400 1.1rem/1 "Bangers", sans-serif; }
.hl-match em { padding: .25rem .6rem 0; font: 400 1.55rem/1 var(--font-display); font-style: normal; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; background: #1d2742; }
.hl-match small { padding: 0 .6rem .2rem; font-size: .75rem; font-weight: 700; background: #1d2742; color: var(--gold); }
.hl[data-which="B"] .hl-hero { overflow: hidden; }
.hl[data-which="B"] .hl-hero > .cr-ap { position: absolute; z-index: -1; inset: 0; width: 100%; height: 100%; }
.hl[data-which="B"] .hl-fig { inset: .4rem -9% 4.9rem -3%; }
.hl-side { position: absolute; z-index: 3; left: .6rem; top: .8rem; display: flex; flex-direction: column; gap: .7rem; width: 3.9rem; }
.hl[data-which="B"] .hl-tile { min-height: 3.8rem; border-color: var(--paper); background: color-mix(in oklab, var(--night) 86%, transparent); color: #fff; }
.hl-ribbon { position: absolute; z-index: 3; left: -.6rem; right: 1.6rem; bottom: .7rem; display: flex; align-items: stretch; transform: skewX(-9deg); border: 3px solid var(--ink); border-left: 0; border-radius: 0 10px 10px 0; overflow: hidden; box-shadow: 0 5px 0 rgb(0 0 0 / .45); }
.hl-ribbon > b { display: grid; place-items: center; min-width: 4.6rem; padding-left: .6rem; background: var(--gold); color: var(--ink); font: 400 2.7rem/1 var(--font-display); }
.hl-ribbon > div { flex: 1; min-width: 0; padding: .4rem .8rem .35rem; background: var(--cr-a); color: #fff; }
.hl-ribbon h1 { font-size: 1.9rem; }
.hl-ribbon p { font-size: .8125rem; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.hl-foot { padding: .9rem .8rem .2rem; text-align: center; }
.hl[data-which="B"] .hl-go { min-height: 4.4rem; justify-content: space-between; padding: .3rem 1rem; transform: skewX(-9deg); border-color: var(--paper); border-radius: 10px; }
.hl[data-which="B"] .hl-go span { display: block; text-align: left; font-size: 1.9rem; line-height: .95; }
.hl[data-which="B"] .hl-go small { display: block; font: 700 .8rem/1.2 "Barlow Condensed", sans-serif; letter-spacing: .1em; }
.hl-go svg { width: 2rem; height: 2rem; }
.hl-skip { min-height: 2.75rem; width: 100%; font-size: .875rem; font-weight: 700; color: #cfd6ea; }

@media (orientation: landscape) and (max-height: 560px) {
  .hl { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); grid-template-rows: auto minmax(0, 1fr); padding-bottom: calc(4.4rem + var(--safe-bottom, 0px)); padding-inline: var(--safe-left, 0px) var(--safe-right, 0px); }
  .hl[data-which="A"] .hl-hero { grid-area: 1 / 1 / 3 / 2; margin: 0; }
  .hl[data-which="A"] .hl-sheet { grid-area: 1 / 2 / 3 / 3; align-self: center; }
  .hl[data-which="A"] .hl-fig { inset: 2.6rem 0 0; }
  .hl-num { font-size: 44dvh; top: 4.6rem; }
  .hl[data-which="B"] .hl-hero { grid-area: 1 / 1 / 3 / 2; }
  .hl-board { grid-area: 1 / 2; }
  .hl-foot { grid-area: 2 / 2; align-self: center; }
  .hl[data-which="B"] .hl-fig { inset: 0 0 4.4rem; }
  .hl-ribbon { bottom: .4rem; }
}
`;
