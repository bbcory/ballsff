/**
 * Rebuild MLB — a franchise save on screen: the shell, the five tabs, and the sheets that open over them.
 * Mounted by routes/rebuild.$slot.tsx for baseball slots ("m0"…), so baseball needs no route file of its own.
 */
import { useFromClub } from "../from-club";
import { LoadBroke } from "@/components/rebuild/load-broke";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { GameWaiting } from "@/components/rebuild/game-waiting";
import { mlbClear, mlbWaiting } from "@/lib/rebuild/waiting";
import { Dock } from "@/components/rebuild/app/frame";
import { useEffect } from "react";
import { Link } from "@tanstack/react-router";
import { Briefcase, Home, Sprout, Trophy, Users } from "lucide-react";
import { RebuildShell } from "../kit";
import { finishManaged, myGameToday } from "@/lib/rebuild/mlb/season";
import { whenOf } from "@/lib/rebuild/mlb/store";
import { BoxSheet, ManageSheet, WatchSheet } from "./mlb-game";
import { MlbHome } from "./mlb-home";
import { FarmTab, type FarmView } from "./mlb-farm";
import { LEAGUE_VIEWS, LeagueTab, TeamSheet, type LeagueView } from "./mlb-league";
import { OFFICE_VIEWS, OfficeTab, type OfficeView } from "./mlb-office";
import { PlayerSheet } from "./mlb-player";
import { TEAM_VIEWS, TeamTab, type TeamView } from "./mlb-team";
import { useMlbSave } from "./use-mlb-save";

type Tab = "hub" | "team" | "office" | "draft" | "league";
export interface MlbSearch {
  tab: Tab;
  view?: string | undefined;
  player?: string | undefined;
  game?: string | undefined;
  deal?: string | undefined;
  call?: "moments" | "full" | "jump" | undefined;
  watch?: string | undefined;
}

export function MlbFranchise({ slot, search, go }: { slot: number; search: MlbSearch; go: (next: Partial<MlbSearch>, replace?: boolean) => void }) {
  const { broke, again, save, version, update, work, roll, busy } = useMlbSave(slot);
  const managing = search.call === "full";
  // A game left open (app closed, back button) waits for him (lib/rebuild/waiting.ts); one the season has moved past is only cleared away.
  useEffect(() => {
    if (save && save.call && !managing && !mlbWaiting(save)) update((s) => void mlbClear(s));
  }, [save, managing, update]);
  const tab = search.tab;
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [tab, search.view]);

  const fromClub = useFromClub(search.player);
  if (save === undefined) return <RebuildShell title="Rebuild"><div className="py-20 text-center text-sm text-muted-foreground">Loading your save…</div></RebuildShell>;
  if (save === null && broke && arcadeOn()) return <LoadBroke again={again} />;
  if (save === null)
    return (
      <RebuildShell title="Rebuild">
        <div className="py-16 text-center"><div className="font-display text-xl">No save in this slot</div><Link to="/rebuild" className="mt-3 inline-block text-sm font-semibold text-primary">Back to saves</Link></div>
      </RebuildShell>
    );

  const team = save.teams[save.team]!;
  const v = search.view;
  const openPlayer = (id: string) => go({ player: id });
  const openGame = (id: string) => go({ game: id });
  const goTrade = (deal: string) => go({ tab: "office", view: "trade", deal, player: undefined });
  const club = search.player?.startsWith("team:") ? Number(search.player.slice(5)) : undefined;
  const manage = (from?: number) => {
    const g = myGameToday(save);
    if (!g) return;
    update((s) => void (s.call = { gid: g.id, answers: [], ...(from ? { from } : {}) }));
    go({ call: "full" });
  };
  const close = (n: Partial<MlbSearch>) => () => go(n, true);

  const bottom = <Dock label="Franchise" value={tab} items={[["hub", "Home", Home], ["team", "Team", Users], ["office", "Office", Briefcase], ["draft", "Farm", Sprout], ["league", "League", Trophy]] as const} onPick={(k) => (go({ tab: k, view: undefined, deal: undefined }, true), window.scrollTo({ top: 0 }))} />;

  return (
    <RebuildShell title={team.n} subtitle={`${save.season} · ${whenOf(save)}`} team={{ c: team.c, c2: team.c2 } as never} bottom={bottom} focus noGame={save.phase !== "season" && save.phase !== "post"}>
      {!managing && mlbWaiting(save) && <GameWaiting coaches="bench coach" since={save.updated} onGo={() => go({ call: "full" })} onFinish={() => update((s) => void finishManaged(s))} />}
      <div className="mb" data-v={version}>
        {tab === "hub" && <MlbHome save={save} update={update} work={work} roll={roll} busy={busy} openPlayer={openPlayer} openGame={openGame} go={(n) => go({ ...n })} manage={manage} />}
        {tab === "team" && <TeamTab save={save} view={TEAM_VIEWS.includes(v as TeamView) ? (v as TeamView) : "lineup"} setView={(x) => go({ view: x }, true)} update={update} openPlayer={openPlayer} />}
        {tab === "office" && <OfficeTab save={save} view={OFFICE_VIEWS.includes(v as OfficeView) ? (v as OfficeView) : "payroll"} setView={(x) => go({ view: x }, true)} update={update} openPlayer={openPlayer} deal={search.deal} setDeal={(d) => go({ deal: d }, true)} />}
        {tab === "draft" && <FarmTab save={save} view={(v === "draft" ? "draft" : "ladder") as FarmView} setView={(x) => go({ view: x }, true)} update={update} work={work} busy={busy} openPlayer={openPlayer} />}
        {tab === "league" && <LeagueTab save={save} view={LEAGUE_VIEWS.includes(v as LeagueView) ? (v as LeagueView) : "standings"} setView={(x) => go({ view: x }, true)} openPlayer={openPlayer} openGame={openGame} openTeam={(t) => go({ player: `team:${t}` })} />}
        <TeamSheet save={save} t={club} onClose={close({ player: undefined })} openPlayer={openPlayer} goTrade={goTrade} />
        <BoxSheet save={save} id={search.game} onClose={close({ game: undefined })} openPlayer={openPlayer} watch={(id) => go({ watch: id })} />
        <WatchSheet save={save} id={search.watch} onClose={close({ watch: undefined })} openBox={(id) => go({ watch: undefined, game: id }, true)} />
        <ManageSheet save={save} open={managing} onClose={close({ call: undefined })} update={update} onFinal={(id) => go({ call: undefined, game: id }, true)} />
        <PlayerSheet save={save} id={club === undefined ? search.player : undefined} onClose={close({ player: fromClub })} update={update} goTrade={goTrade} goAgents={() => go({ tab: "office", view: "agents", player: undefined })} />
      </div>
    </RebuildShell>
  );
}
