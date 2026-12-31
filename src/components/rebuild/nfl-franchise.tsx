/**
 * Rebuild — a football franchise. Mounted by routes/rebuild.$slot.tsx for slots 0-2.
 */
import { arcadeOn } from "@/lib/rebuild/arcade";
import { useFromClub } from "./from-club";
import { LoadBroke } from "@/components/rebuild/load-broke";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { GameWaiting } from "@/components/rebuild/game-waiting";
import { nflClear, nflWaiting } from "@/lib/rebuild/waiting";
import { Dock } from "@/components/rebuild/app/frame";
import { JumpInPractice } from "@/components/rebuild/gameday/practice";
import { JumpInGame } from "@/components/rebuild/gameday/game";
import { gameBack, gameStart } from "@/components/rebuild/start";
import { nflStart } from "@/components/rebuild/start/info";
import { Link } from "@tanstack/react-router";
import { Briefcase, GraduationCap, Home, Trophy, Users } from "lucide-react";
import { RebuildShell } from "@/components/rebuild/kit";
import { DeadlineBell } from "@/components/rebuild/deadline-bell";
import { footballBell } from "@/lib/rebuild/deadline-bell";
import { useRebuildSave } from "@/components/rebuild/use-save";
import { Hub } from "@/components/rebuild/hub";
import { TeamTab, type TeamView } from "@/components/rebuild/team-tab";
import { LeagueTab, type LeagueView } from "@/components/rebuild/league-tab";
import { PlayerSheet } from "@/components/rebuild/player-sheet";
import { NflTeamSheet } from "@/components/rebuild/nfl-team-sheet";
import { OfficeTab, type OfficeView } from "@/components/rebuild/office-tab";
import { DraftTab } from "@/components/rebuild/draft-tab";
import { BoxScoreSheet } from "@/components/rebuild/box-score";
import { CallGame, WatchGame } from "@/components/rebuild/gameday";
import { finishCall } from "@/lib/rebuild/live";
import { SAVE_SLOTS } from "@/lib/rebuild/season";
import { phaseOf } from "@/lib/rebuild/phase";
import { useEffect } from "react";

type Tab = "hub" | "team" | "office" | "draft" | "league";
const OFFICE_VIEWS: OfficeView[] = ["cap", "trade", "agents", "moves"];
const TEAM_VIEWS: TeamView[] = ["lineup", "depth", "roster", "plan", "staff"];
const LEAGUE_VIEWS: LeagueView[] = ["schedule", "standings", "leaders", "news", "awards", "records", "history"];

interface Search {
  tab: Tab;
  view?: string | undefined;
  player?: string | undefined;
  game?: string | undefined;
  deal?: string | undefined;
  /** Calling your game this week. */
  call?: "moments" | "full" | "jump" | undefined;
  /** Watching one of your played games. */
  watch?: string | undefined;
  /** Jump In (playable football, testing): the practice field. */
  jump?: "practice" | undefined;
}

/** A football franchise on screen: the shell, its tabs, and everything that opens over them. */
export function NflFranchise({ slot: slotParam, search, go }: { slot: string; search: Search; go: (next: Partial<Search>, replace?: boolean) => void }) {
  const slot = Math.max(0, Math.min(SAVE_SLOTS - 1, Number(slotParam) || 0));
  const { broke, again, save, version, update, work, busy } = useRebuildSave(slot);
  const openPlayer = (id: string) => go({ player: id });
  const openTeam = (t: number) => go({ player: `team:${t}` });
  const club = search.player?.startsWith("team:") ? Number(search.player.slice(5)) : undefined;
  /** A game to be played by hand starts with its scene; one that is only called opens as it did. */
  const call = (mode: NonNullable<Search["call"]>) => {
    const info = mode === "jump" && save ? nflStart(save) : null;
    if (info) gameStart(info, () => go({ call: mode }));
    else go({ call: mode });
  };
  const openGame = (id: string) => go({ game: id });

  // A called game left open (app closed mid-game, back button) waits for him (lib/rebuild/waiting.ts). It can't be restarted, so calls
  // can't be rerolled. One the week has moved past is only cleared away.
  const waits = save && !search.call ? nflWaiting(save) : null;
  useEffect(() => {
    if (save && save.call && !search.call && !nflWaiting(save)) update((s) => void nflClear(s));
  }, [save, search.call, update]);

  const fromClub = useFromClub(search.player);
  if (save === undefined) {
    return (
      <RebuildShell title="Rebuild">
        <div className="py-20 text-center text-sm text-muted-foreground">Loading your save…</div>
      </RebuildShell>
    );
  }
  if (save === null && broke && arcadeOn()) return <LoadBroke again={again} />;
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
  const team = save.teams[save.team];
  const teamView = TEAM_VIEWS.includes(search.view as TeamView) ? (search.view as TeamView) : "lineup";
  const officeView = OFFICE_VIEWS.includes(search.view as OfficeView) ? (search.view as OfficeView) : "cap";
  const leagueView = LEAGUE_VIEWS.includes(search.view as LeagueView) ? (search.view as LeagueView) : "schedule";

  const bottom = <Dock label="Franchise" value={search.tab} items={[ ["hub", "Hub", Home], ["team", "Team", Users], ["office", "Office", Briefcase], ["draft", "Draft", GraduationCap], ["league", "League", Trophy]] as const} onPick={(k) => (go({ tab: k, view: undefined, deal: undefined }, true), window.scrollTo({ top: 0 }))} />;

  return (
    <RebuildShell title={team?.nick ?? "Rebuild"} subtitle={phaseOf(save).label} team={team} bottom={bottom} focus played={arcadeOn() && (save.history.length > 0 || Object.keys(save.box).length > 0)} noGame={["offseason", "wrapup"].includes(phaseOf(save).kind)}>
      {team && <DeadlineBell bell={footballBell(save)} colors={team} store={`bb-bell:${save.slot}:${save.seed}:${save.season}`} />}
      <div data-v={version}>
        {search.tab === "hub" && (
          <Hub
            save={save}
            update={update}
            work={work}
            busy={busy}
            openGame={openGame}
            openPlayer={openPlayer}
            goTab={(tab, view) => go({ tab, view })}
            openCall={(mode) => call(mode)}
            openJump={() => go({ jump: "practice" })}
            goTrade={(d) => go({ tab: "office", view: "trade", deal: d })}
          />
        )}
        {search.tab === "team" && <TeamTab save={save} view={teamView} setView={(v) => go({ view: v }, true)} update={update} openPlayer={openPlayer} />}
        {search.tab === "office" && (
          <OfficeTab save={save} view={officeView} setView={(v) => go({ view: v }, true)} update={update} openPlayer={openPlayer} deal={search.deal} setDeal={(d) => go({ deal: d }, true)} />
        )}
        {search.tab === "draft" && <DraftTab save={save} update={update} work={work} busy={busy} openPlayer={openPlayer} />}
        {search.tab === "league" && <LeagueTab save={save} view={leagueView} setView={(v) => go({ view: v }, true)} update={update} openGame={openGame} openPlayer={openPlayer} openTeam={openTeam} />}
      </div>
      {waits && <GameWaiting coaches="coordinators" since={save.updated} onGo={() => call(waits)} onFinish={() => update((s) => void finishCall(s))} />}
      <NflTeamSheet save={save} t={club} onClose={() => go({ player: undefined }, true)} openPlayer={openPlayer} />
      <PlayerSheet save={save} id={club === undefined ? search.player : undefined} onClose={() => go({ player: fromClub }, true)} update={update} goTrade={(d) => go({ tab: "office", view: "trade", deal: d, player: undefined })} />
      <BoxScoreSheet save={save} id={search.game} onClose={() => go({ game: undefined }, true)} openPlayer={openPlayer} onWatch={(id) => go({ game: undefined, watch: id })} />
      {search.call === "jump" && <JumpInGame save={save} update={update} onClose={() => gameBack(() => go({ call: undefined }, true))} openBox={(id) => gameBack(() => go({ call: undefined, game: id }, true))} />}
      {search.call && search.call !== "jump" && <CallGame save={save} update={update} mode={search.call} onClose={() => go({ call: undefined }, true)} openBox={(id) => go({ call: undefined, game: id }, true)} />}
      {search.jump && <JumpInPractice save={save} onClose={() => go({ jump: undefined }, true)} />}
      {search.watch && <WatchGame save={save} id={search.watch} onClose={() => go({ watch: undefined }, true)} />}
    </RebuildShell>
  );
}
