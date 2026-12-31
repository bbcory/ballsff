/**
 * Rebuild NBA — a franchise save on screen: the shell, the five tabs, and the sheets that open
 * over them (player, box score, another team, the live game). Mounted by routes/rebuild.$slot.tsx
 * for basketball slots ("n0"…), so basketball needs no route file of its own.
 */
import { arcadeOn } from "@/lib/rebuild/arcade";
import { useFromClub } from "../from-club";
import { gameBack, gameStart } from "@/components/rebuild/start";
import { nbaStart } from "@/components/rebuild/start/info";
import { LoadBroke } from "@/components/rebuild/load-broke";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { GameWaiting } from "@/components/rebuild/game-waiting";
import { nbaClear, nbaWaiting } from "@/lib/rebuild/waiting";
import { Dock } from "@/components/rebuild/app/frame";
import { lazy, Suspense, useEffect } from "react";
import { Link } from "@tanstack/react-router";
import { Binoculars, Briefcase, Home, Trophy, Users } from "lucide-react";
import { RebuildShell } from "../kit";
import { DeadlineBell } from "../deadline-bell";
import { basketballBell } from "@/lib/rebuild/deadline-bell";
import { BoxSheet, TeamSheet } from "./nba-box";
import { NbaHome } from "./nba-home";
import { LeagueTab, LEAGUE_VIEWS, type LeagueView } from "./nba-league";
import { LiveGame } from "./nba-live";
import { OfficeTab, OFFICE_VIEWS, type OfficeView } from "./nba-office";
import { PlayerSheet } from "./nba-player";
import { ScoutTab } from "./nba-scout";
import { StorySheet } from "./nba-story";
import { TeamTab, TEAM_VIEWS, type TeamView } from "./nba-team";
import { useNbaSave } from "./use-nba-save";
import { dateText } from "@/lib/rebuild/nba/cba";
import { finishLive } from "@/lib/rebuild/nba/live";
import type { NbaSave } from "@/lib/rebuild/nba/save";
import { ROUND_NAME } from "@/lib/rebuild/nba/season";

/** Playing it yourself (three.js and all) downloads only when you do. */
const PlayGame = lazy(() => import("./gameday/franchise-game").then((m) => ({ default: m.NbaFranchiseGame })));

type Tab = "hub" | "team" | "office" | "draft" | "league";
export interface NbaSearch {
  tab: Tab;
  view?: string | undefined;
  player?: string | undefined;
  game?: string | undefined;
  deal?: string | undefined;
  call?: "moments" | "full" | "jump" | undefined;
  watch?: string | undefined;
}

const OFF_STEP: Record<string, string> = { recap: "Season review", lottery: "Lottery night", draft: "The draft", options: "Options and extensions", fa: "Free agency", summer: "Summer League", camp: "Training camp" };

export function phaseLabel(save: NbaSave): string {
  if (save.phase === "off") return `Offseason · ${OFF_STEP[save.off?.step ?? "recap"] ?? ""}`;
  const date = dateText(save.season, save.day);
  if (save.phase === "playin") return `${date} · Play-in`;
  if (save.phase === "po") {
    const rd = Math.max(1, ...(save.po?.series.map((s) => s.rd) ?? [1]));
    return `${date} · ${ROUND_NAME[rd] ?? "Playoffs"}`;
  }
  return `${date} · Regular season`;
}

type Go = (next: Partial<NbaSearch>, replace?: boolean) => void;
/** A save on this device. */
export function NbaFranchise({ slot, search, go }: { slot: number; search: NbaSearch; go: Go }) {
  const store = useNbaSave(slot);
  return <NbaShell store={store} search={search} go={go} />;
}

/** The screens, over wherever the save lives (this device, or the server for a friends league). */
export function NbaShell({ store, search, go, invited = false }: { store: ReturnType<typeof useNbaSave>; search: NbaSearch; go: Go; invited?: boolean }) {
  const { save, version, update, work, busy } = store;
  const openPlayer = (id: string) => go({ player: id });
  const openGame = (id: number) => go({ game: String(id) });
  const openTeam = (t: number) => go({ player: `team:${t}` });
  /** A game to be played by hand starts with its scene; one he coaches or watches opens as it did. */
  const live = (mode: "play" | "coach" | "watch") => {
    const info = mode === "play" && save ? nbaStart(save) : null, open = () => go(mode === "play" ? { call: "jump" } : mode === "coach" ? { call: "full" } : { watch: "live" });
    if (info) gameStart(info, open);
    else open();
  };
  const liveMode = save?.league ? null : search.call === "jump" ? "play" : search.call === "full" ? "coach" : search.watch === "live" ? "watch" : null;

  // A live game left open (app closed, back button) waits for him (lib/rebuild/waiting.ts). It can't be restarted, so it can't be
  // rerolled. One the season has moved past is only cleared away.
  const waits = save && !liveMode ? nbaWaiting(save) : null;
  useEffect(() => {
    if (save && save.live && !liveMode && !nbaWaiting(save)) update((s) => void nbaClear(s));
  }, [save, liveMode, update]);

  const fromClub = useFromClub(search.player);
  if (save === undefined) {
    return (
      <RebuildShell title="Rebuild">
        <div className="py-20 text-center text-sm text-muted-foreground">Loading your save…</div>
      </RebuildShell>
    );
  }
  if (save === null && store.broke && arcadeOn()) return <LoadBroke again={store.again} />;
  if (save === null) {
    return (
      <RebuildShell title="Rebuild">
        <div className="py-16 text-center">
          <div className="font-display text-xl">No save in this slot</div>
          <Link to="/rebuild" className="mt-3 inline-block text-sm font-semibold text-primary">
            Back to saves
          </Link>
        </div>
      </RebuildShell>
    );
  }
  const team = save.teams[save.team]!;
  const teamView = TEAM_VIEWS.includes(search.view as TeamView) ? (search.view as TeamView) : "rotation";
  const officeView = OFFICE_VIEWS.includes(search.view as OfficeView) ? (search.view as OfficeView) : "cap";
  const leagueView = LEAGUE_VIEWS.includes(search.view as LeagueView) ? (search.view as LeagueView) : "standings";
  const teamSheet = search.player?.startsWith("team:") ? Number(search.player.slice(5)) : undefined;
  const goTrade = (deal?: string) => go({ tab: "office", view: "trade", deal, player: undefined });

  const bottom = <Dock label="Franchise" value={search.tab} items={[ ["hub", "Home", Home], ["team", "Team", Users], ["office", "Office", Briefcase], ["draft", "Scouting", Binoculars], ["league", "League", Trophy]] as const} onPick={(k) => (go({ tab: k, view: undefined, deal: undefined }, true), window.scrollTo({ top: 0 }))} />;

  return (
    <RebuildShell title={team.n} subtitle={phaseLabel(save)} team={{ c: team.c, c2: team.c2 } as never} bottom={liveMode ? undefined : bottom} focus invited={invited} played={arcadeOn() && (save.hist.length > 0 || Object.keys(save.box).length > 0)} noGame={save.phase === "off"}>
      <DeadlineBell bell={basketballBell(save)} colors={team} store={`bb-bell:nba:${save.slot}:${save.seed}:${save.season}`} />
      <div data-v={version} className="nb">
        {search.tab === "hub" && (
          <NbaHome save={save} update={update} work={work} busy={busy} openGame={openGame} openPlayer={openPlayer} goTab={(tab, view, deal) => go({ tab, view, deal })} openLive={live} goTrade={goTrade} />
        )}
        {search.tab === "team" && <TeamTab save={save} view={teamView} setView={(v) => go({ view: v }, true)} update={update} openPlayer={openPlayer} />}
        {search.tab === "office" && <OfficeTab save={save} view={officeView} setView={(v) => go({ view: v }, true)} update={update} work={work} busy={busy} openPlayer={openPlayer} openTeam={openTeam} deal={search.deal} setDeal={(d) => go({ deal: d }, true)} />}
        {search.tab === "draft" && <ScoutTab save={save} update={update} work={work} busy={busy} openPlayer={openPlayer} view={search.view} setView={(v) => go({ view: v }, true)} />}
        {search.tab === "league" && <LeagueTab save={save} view={leagueView} setView={(v) => go({ view: v }, true)} update={update} openGame={openGame} openPlayer={openPlayer} openTeam={openTeam} />}
        <PlayerSheet
          save={save}
          id={teamSheet === undefined && search.player !== "story" ? search.player : undefined}
          onClose={() => go({ player: fromClub }, true)}
          update={update}
          goTrade={(d) => goTrade(d)}
          goSign={(id) => go({ tab: "office", view: "agents", deal: `fa:${id}`, player: undefined })}
          goStory={() => go({ player: "story" }, true)}
          goTalk={(id) => go({ tab: "office", view: "contracts", deal: `talk:${id}`, player: undefined })}
        />
        <StorySheet save={save} update={update} on={search.player === "story"} onClose={() => go({ player: undefined }, true)} openPlayer={openPlayer} />
        <TeamSheet save={save} t={teamSheet} onClose={() => go({ player: undefined }, true)} openPlayer={openPlayer} goTrade={(d) => goTrade(d)} />
        <BoxSheet save={save} id={search.game} onClose={() => go({ game: undefined }, true)} openPlayer={openPlayer} />
        {waits && (
          <GameWaiting coaches="coaches" onGo={() => live(waits)} onFinish={() => update((s) => void finishLive(s))} />
        )}
        {liveMode === "play" && (
          <Suspense fallback={<div className="fixed inset-0 z-50 bg-background" />}>
            <PlayGame save={save} update={update} onClose={() => gameBack(() => go({ call: undefined }, true))} openBox={(id) => gameBack(() => go({ call: undefined, game: String(id) }, true))} />
          </Suspense>
        )}
        {liveMode && liveMode !== "play" && <LiveGame save={save} update={update} mode={liveMode} onClose={() => go({ call: undefined, watch: undefined }, true)} openBox={(id) => go({ call: undefined, watch: undefined, game: String(id) }, true)} />}
      </div>
    </RebuildShell>
  );
}
