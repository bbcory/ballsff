import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Briefcase, GraduationCap, Home, Trophy, Users } from "lucide-react";
import { APP_NAME } from "@/lib/app-config";
import { RebuildShell } from "@/components/rebuild/kit";
import { useRebuildSave } from "@/components/rebuild/use-save";
import { Hub } from "@/components/rebuild/hub";
import { TeamTab, type TeamView } from "@/components/rebuild/team-tab";
import { LeagueTab, type LeagueView } from "@/components/rebuild/league-tab";
import { PlayerSheet } from "@/components/rebuild/player-sheet";
import { OfficeTab, type OfficeView } from "@/components/rebuild/office-tab";
import { DraftTab } from "@/components/rebuild/draft-tab";
import { BoxScoreSheet } from "@/components/rebuild/box-score";
import { SAVE_SLOTS, STAGE_LABEL, weekLabel } from "@/lib/rebuild/season";

type Tab = "hub" | "team" | "office" | "draft" | "league";
const TABS: Tab[] = ["hub", "team", "office", "draft", "league"];
const OFFICE_VIEWS: OfficeView[] = ["cap", "trade", "agents", "moves"];
const TEAM_VIEWS: TeamView[] = ["lineup", "depth", "roster"];
const LEAGUE_VIEWS: LeagueView[] = ["schedule", "standings", "leaders"];

interface Search {
  tab: Tab;
  view?: string | undefined;
  player?: string | undefined;
  game?: string | undefined;
  deal?: string | undefined;
}

export const Route = createFileRoute("/rebuild/$slot")({
  validateSearch: (s: Record<string, unknown>): Search => ({
    tab: TABS.includes(s["tab"] as Tab) ? (s["tab"] as Tab) : "hub",
    view: typeof s["view"] === "string" ? (s["view"] as string) : undefined,
    player: typeof s["player"] === "string" ? (s["player"] as string) : undefined,
    game: typeof s["game"] === "string" ? (s["game"] as string) : undefined,
    deal: typeof s["deal"] === "string" ? (s["deal"] as string) : undefined,
  }),
  head: () => ({ meta: [{ title: `Rebuild | ${APP_NAME}` }] }),
  component: Franchise,
});

function Franchise() {
  const { slot: slotParam } = Route.useParams();
  const search = Route.useSearch();
  const navigate = useNavigate();
  const slot = Math.max(0, Math.min(SAVE_SLOTS - 1, Number(slotParam) || 0));
  const { save, version, update, work, busy } = useRebuildSave(slot);

  const go = (next: Partial<Search>, replace = false) =>
    void navigate({ to: "/rebuild/$slot", params: { slot: String(slot) }, search: (prev) => ({ ...prev, ...next }), replace });
  const openPlayer = (id: string) => go({ player: id });
  const openGame = (id: string) => go({ game: id });

  if (save === undefined) {
    return (
      <RebuildShell title="Rebuild">
        <div className="py-20 text-center text-sm text-muted-foreground">Loading your save…</div>
      </RebuildShell>
    );
  }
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

  const bottom = (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 pb-[var(--safe-bottom,0px)] backdrop-blur-md">
      <div className="mx-auto flex max-w-xl desk:max-w-4xl">
        {(
          [
            ["hub", "Hub", Home],
            ["team", "Team", Users],
            ["office", "Office", Briefcase],
            ["draft", "Draft", GraduationCap],
            ["league", "League", Trophy],
          ] as const
        ).map(([k, label, Icon]) => (
          <button
            key={k}
            type="button"
            onClick={() => (search.tab === k ? window.scrollTo({ top: 0, behavior: "smooth" }) : go({ tab: k, view: undefined, deal: undefined }, true))}
            className={`flex h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${search.tab === k ? "text-primary" : "text-muted-foreground"}`}
          >
            <Icon className="h-5 w-5" />
            {label}
          </button>
        ))}
      </div>
    </nav>
  );

  return (
    <RebuildShell title={team?.nick ?? "Rebuild"} subtitle={save.off ? `${save.week <= 0 ? save.season : save.season + 1} offseason · ${STAGE_LABEL[save.off.stage]}` : `${save.season} · ${weekLabel(save.week)}`} bottom={bottom}>
      <div data-v={version}>
        {search.tab === "hub" && <Hub save={save} update={update} work={work} busy={busy} openGame={openGame} openPlayer={openPlayer} goTab={(tab, view) => go({ tab, view })} />}
        {search.tab === "team" && <TeamTab save={save} view={teamView} setView={(v) => go({ view: v }, true)} update={update} openPlayer={openPlayer} />}
        {search.tab === "office" && (
          <OfficeTab save={save} view={officeView} setView={(v) => go({ view: v }, true)} update={update} openPlayer={openPlayer} deal={search.deal} setDeal={(d) => go({ deal: d }, true)} />
        )}
        {search.tab === "draft" && <DraftTab save={save} update={update} work={work} busy={busy} openPlayer={openPlayer} />}
        {search.tab === "league" && <LeagueTab save={save} view={leagueView} setView={(v) => go({ view: v }, true)} openGame={openGame} openPlayer={openPlayer} />}
      </div>
      <PlayerSheet save={save} id={search.player} onClose={() => go({ player: undefined }, true)} update={update} goTrade={(d) => go({ tab: "office", view: "trade", deal: d, player: undefined })} />
      <BoxScoreSheet save={save} id={search.game} onClose={() => go({ game: undefined }, true)} openPlayer={openPlayer} />
    </RebuildShell>
  );
}
