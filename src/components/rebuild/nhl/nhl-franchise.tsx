/**
 * Rebuild NHL — a franchise save on screen: the shell, the five tabs, and the sheets that open over them.
 * Mounted by routes/rebuild.$slot.tsx for hockey slots ("h0"...), so hockey needs no route file of its own.
 */
import { useEffect, useRef } from "react";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { Briefcase, ClipboardList, Home, Trophy, Users } from "lucide-react";
import { RebuildShell } from "../kit";
import { finishLive, rosterProblem, startLive } from "@/lib/rebuild/nhl/assistant";
import { whenOf } from "@/lib/rebuild/nhl/store";
import { seasonLabel } from "@/lib/rebuild/nhl/types";
import { BenchSheet, BoxSheet, WatchSheet } from "./nhl-game";
import { DRAFT_VIEWS, DraftTab, type DraftView } from "./nhl-draft";
import { NhlHome } from "./nhl-home";
import { LEAGUE_VIEWS, LeagueTab, TeamSheet, type LeagueView } from "./nhl-league";
import { OFFICE_VIEWS, OfficeTab, type OfficeView } from "./nhl-office";
import { PlayerSheet } from "./nhl-player";
import { TEAM_VIEWS, TeamTab, type TeamView } from "./nhl-team";
import { useNhlSave } from "./use-nhl-save";

type Tab = "hub" | "team" | "office" | "draft" | "league";
export interface NhlSearch {
  tab: Tab;
  view?: string | undefined;
  player?: string | undefined;
  game?: string | undefined;
  deal?: string | undefined;
  call?: "moments" | "full" | "jump" | undefined;
  watch?: string | undefined;
}
const pick = <T extends string>(list: readonly T[], v: string | undefined, or: T): T => (list.includes(v as T) ? (v as T) : or);

export function NhlFranchise({ slot, search, go }: { slot: number; search: NhlSearch; go: (next: Partial<NhlSearch>, replace?: boolean) => void }) {
  const { save, version, update, work, roll, busy } = useNhlSave(slot);
  const bench = search.call === "full";
  // A game left open (app closed, back button): the coach finishes it with the plans you gave. It can't be restarted.
  const opening = useRef(false);
  useEffect(() => {
    if (bench) opening.current = false;
    if (save && save.live && !bench && !busy && !opening.current) update((s) => void finishLive(s));
  }, [save, bench, busy, update, version]);
  const tab = search.tab;
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [tab, search.view]);

  if (save === undefined) return <RebuildShell title="Rebuild"><div className="py-20 text-center text-sm text-muted-foreground">Loading your save…</div></RebuildShell>;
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
  const goTrade = (deal: string) => go({ tab: "office", view: "trade", deal: deal || undefined, player: undefined });
  const club = search.player?.startsWith("team:") ? Number(search.player.slice(5)) : undefined;
  const coach = () => {
    const bad = rosterProblem(save);
    if (bad) return void toast.error(bad);
    let ok = false;
    opening.current = true;
    update((s) => void (ok = !!startLive(s)));
    if (ok) go({ call: "full" });
    else opening.current = false;
  };
  const close = (n: Partial<NhlSearch>) => () => go(n, true);

  const bottom = (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 pb-[var(--safe-bottom,0px)] backdrop-blur-md">
      <div className="mx-auto flex max-w-xl desk:max-w-4xl">
        {([["hub", "Home", Home], ["team", "Team", Users], ["office", "Office", Briefcase], ["draft", "Draft", ClipboardList], ["league", "League", Trophy]] as const).map(([k, label, Icon]) => (
          <button key={k} type="button" aria-current={tab === k ? "page" : undefined} onClick={() => (tab === k ? window.scrollTo({ top: 0, behavior: "smooth" }) : go({ tab: k, view: undefined, deal: undefined }, true))} className={`flex h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${tab === k ? "text-[var(--tm-ink)]" : "text-muted-foreground"}`}>
            <Icon className="h-5 w-5" aria-hidden />
            {label}
          </button>
        ))}
      </div>
    </nav>
  );
  return (
    <RebuildShell title={team.n} subtitle={`${seasonLabel(save.season)} · ${whenOf(save)}`} team={{ c: team.c, c2: team.c2 } as never} bottom={bottom} focus>
      <div className="nh" data-v={version} aria-busy={!!busy}>
        {tab === "hub" && <NhlHome save={save} update={update} work={work} roll={roll} busy={busy} openPlayer={openPlayer} openGame={openGame} go={(n) => go({ ...n })} bench={coach} />}
        {tab === "team" && <TeamTab save={save} view={pick<TeamView>(TEAM_VIEWS, v, "lines")} setView={(x) => go({ view: x }, true)} update={update} openPlayer={openPlayer} />}
        {tab === "office" && <OfficeTab save={save} view={pick<OfficeView>(OFFICE_VIEWS, v, "cap")} setView={(x) => go({ view: x }, true)} update={update} openPlayer={openPlayer} deal={search.deal} setDeal={(d) => go({ deal: d }, true)} />}
        {tab === "draft" && <DraftTab save={save} view={pick<DraftView>(DRAFT_VIEWS, v, "board")} setView={(x) => go({ view: x }, true)} update={update} openPlayer={openPlayer} />}
        {tab === "league" && <LeagueTab save={save} view={pick<LeagueView>(LEAGUE_VIEWS, v, "standings")} setView={(x) => go({ view: x }, true)} openPlayer={openPlayer} openGame={openGame} openTeam={(t) => go({ player: `team:${t}` })} />}
        <TeamSheet save={save} t={club} onClose={close({ player: undefined })} openPlayer={openPlayer} goTrade={goTrade} />
        <BoxSheet save={save} id={search.game} onClose={close({ game: undefined })} openPlayer={openPlayer} watch={(id) => go({ watch: id })} />
        <WatchSheet save={save} id={search.watch} onClose={close({ watch: undefined })} openBox={(id) => go({ watch: undefined, game: id }, true)} />
        <BenchSheet save={save} open={bench} onClose={close({ call: undefined })} update={update} onFinal={(id) => go({ call: undefined, game: id }, true)} openPlayer={openPlayer} />
        <PlayerSheet save={save} id={club === undefined ? search.player : undefined} onClose={close({ player: undefined })} update={update} goTrade={goTrade} />
      </div>
    </RebuildShell>
  );
}
