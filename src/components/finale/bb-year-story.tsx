/**
 * "Your year on BB Sports" — the app-wide part of Wrapped, in the same story
 * frame as a league's Season Wrapped.
 */
import { useMemo } from "react";
import { Link } from "@tanstack/react-router";

import { Big, Huge, Kicker, Lead, Note, Stats, StoryFrame, type Slide } from "@/components/finale/wrapped-story";
import type { BbYear } from "@/lib/bb-year.server";

const n = (x: number) => x.toLocaleString("en-US");

export function bbYearSlides(y: BbYear, name: string): Slide[] {
  const s: Slide[] = [];
  const kick = `${y.year} on BB Sports`;
  s.push({
    key: "intro", tone: "gold",
    body: (<><Kicker>{name}</Kicker><Huge>Your {y.year}<br />on BB Sports</Huge><Lead>{y.activeDays ? `You showed up on ${y.activeDays} different days.` : "Here's how your year went."}</Lead><Note>Tap to start.</Note></>),
    share: { kicker: kick, title: name, big: `${y.year}`, bigLabel: y.activeDays ? `${y.activeDays} days on BB Sports` : "Year in review" },
  });
  if (y.fantasy.seasons) {
    const f = y.fantasy;
    s.push({
      key: "fantasy", tone: "gold",
      body: (<><Kicker>Fantasy</Kicker><Big>{f.titles ? `${f.titles}×` : `${f.wins}-${f.losses}`}</Big><Lead>{f.titles ? `Champion${f.titles > 1 ? " — more than once" : ""}.` : `Across ${f.seasons} league${f.seasons === 1 ? "" : "s"}.`}</Lead>
        <Stats rows={[["Leagues finished", `${f.seasons}`], ["Combined record", `${f.wins}-${f.losses}`], ...(f.bestFinish ? [["Best finish", f.bestFinish] as [string, string]] : [])]} /></>),
      share: { kicker: kick, title: "Fantasy", big: f.titles ? `${f.titles} title${f.titles === 1 ? "" : "s"}` : `${f.wins}-${f.losses}`, bigLabel: f.bestFinish ?? `${f.seasons} leagues`, lines: [`Combined record: ${f.wins}-${f.losses}`] },
    });
  }
  if (y.points.earned) {
    s.push({
      key: "points", tone: "gold",
      body: (<><Kicker>BB Points earned</Kicker><Big>{n(y.points.earned)}</Big>{y.level && <Lead>Now Level {y.level.level} · {y.level.tier}</Lead>}
        <Stats rows={y.points.top.map((t) => [t.label, n(t.amount)] as [string, string])} /></>),
      share: { kicker: kick, title: "BB Points earned", big: n(y.points.earned), bigLabel: y.level ? `Level ${y.level.level} · ${y.level.tier}` : undefined, lines: y.points.top.map((t) => `${t.label}: ${n(t.amount)}`) },
    });
  }
  if (y.cards.packs) {
    const c = y.cards;
    s.push({
      key: "cards", tone: "cyan",
      body: (<><Kicker>Player Cards</Kicker><Big>{n(c.packs)}</Big><Lead>packs ripped, {n(c.cards)} cards, {n(c.newCards)} new to your binder.</Lead>
        {c.best && <div className="mt-6 w-full rounded-2xl border border-primary/40 bg-surface/70 px-4 py-3"><p className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">Best pull</p><p className="mt-1 text-[20px] font-bold">{c.best.name}</p><p className="text-[13px] text-primary">{c.best.label}</p></div>}</>),
      share: { kicker: kick, title: "Player Cards", big: n(c.packs), bigLabel: "packs ripped", lines: [`${n(c.cards)} cards · ${n(c.newCards)} new`, c.best ? `Best pull: ${c.best.name} (${c.best.label})` : ""].filter(Boolean), tone: "cyan" },
    });
  }
  if (y.stubs.games) {
    const st = y.stubs;
    s.push({
      key: "stubs", tone: "gold",
      body: (<><Kicker>Games you went to</Kicker><Big>{st.games}</Big><Lead>{st.sports > 1 ? `Across ${st.sports} sports and ${st.teams} teams.` : `${st.teams} teams seen in person.`}</Lead>
        <Stats rows={[...(st.wins !== null ? [["Your team's record when you went", `${st.wins}-${Math.max(0, st.games - st.wins)}`] as [string, string]] : []), ...(st.firstGame ? [["First of the year", st.firstGame] as [string, string]] : [])]} /></>),
      share: { kicker: kick, title: "Games attended", big: `${st.games}`, bigLabel: `${st.teams} teams · ${st.sports} sport${st.sports === 1 ? "" : "s"}` },
    });
  }
  if (y.livePicks.made) {
    const lp = y.livePicks;
    const pct = lp.won + lp.lost ? Math.round((lp.won / (lp.won + lp.lost)) * 100) : 0;
    s.push({
      key: "picks", tone: "cyan",
      body: (<><Kicker>Live Picks</Kicker><Big>{pct}%</Big><Lead>{n(lp.won)} right out of {n(lp.won + lp.lost)} settled calls.</Lead></>),
      share: { kicker: kick, title: "Live Picks", big: `${pct}%`, bigLabel: `${n(lp.won)} right of ${n(lp.won + lp.lost)}`, tone: "cyan" },
    });
  }
  if (y.brackets.entries) {
    const b = y.brackets;
    s.push({
      key: "brackets", tone: "gold",
      body: (<><Kicker>Brackets</Kicker><Big>{b.bestRank ? `#${b.bestRank}` : b.entries}</Big><Lead>{b.bestRank && b.bestEvent ? `Best finish, in ${b.bestEvent}.` : `${b.entries} bracket${b.entries === 1 ? "" : "s"} filled out.`}</Lead></>),
      share: { kicker: kick, title: "Brackets", big: b.bestRank ? `#${b.bestRank}` : `${b.entries}`, bigLabel: b.bestEvent ?? "brackets filled out" },
    });
  }
  const lines = [
    y.fantasy.seasons ? `Fantasy: ${y.fantasy.wins}-${y.fantasy.losses}${y.fantasy.titles ? `, ${y.fantasy.titles} title${y.fantasy.titles === 1 ? "" : "s"}` : ""}` : "",
    y.points.earned ? `${n(y.points.earned)} BB Points` : "",
    y.cards.packs ? `${n(y.cards.packs)} packs${y.cards.best ? ` · best: ${y.cards.best.name}` : ""}` : "",
    y.stubs.games ? `${y.stubs.games} games in person` : "",
    y.livePicks.made ? `${n(y.livePicks.won)} Live Picks right` : "",
  ].filter(Boolean);
  s.push({
    key: "summary", tone: "gold",
    body: (<><Kicker>{y.year} · {name}</Kicker><Huge>That's<br />your year</Huge><div className="mt-5 w-full space-y-1.5 text-left">{lines.map((l) => <p key={l} className="rounded-xl bg-surface/70 px-3 py-2 text-[14px] font-semibold">{l}</p>)}</div></>),
    share: { kicker: kick, title: name, big: `${y.year}`, bigLabel: "on BB Sports", lines },
  });
  return s;
}

export function BbYearStory({ year, name, preview }: { year: BbYear; name: string; preview?: boolean }) {
  const slides = useMemo(() => bbYearSlides(year, name), [year, name]);
  return <StoryFrame slides={slides} title={`Your ${year.year} on BB Sports`} preview={preview}
    lastAction={<Link to="/wrapped" className="flex h-12 flex-1 items-center justify-center rounded-xl bg-primary text-[14px] font-bold text-primary-foreground">Done</Link>} />;
}
