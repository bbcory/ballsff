import { JumpInPractice } from "@/components/rebuild/gameday/practice";
import { JumpInGame } from "@/components/rebuild/gameday/game";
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
import { CallGame, WatchGame } from "@/components/rebuild/gameday";
import { finishCall } from "@/lib/rebuild/live";
import { SAVE_SLOTS } from "@/lib/rebuild/season";
import { phaseOf } from "@/lib/rebuild/phase";
import { useEffect } from "react";
import { NbaFranchise } from "@/components/rebuild/nba/nba-franchise";
import { NbaFriendsFranchise, parseFriendsSlot } from "@/components/rebuild/nba/nba-friends";
import { parseNbaSlot } from "@/lib/rebuild/nba/store";
import { MlbFranchise } from "@/components/rebuild/mlb/mlb-franchise";
import { parseMlbSlot } from "@/lib/rebuild/mlb/store";

type Tab = "hub" | "team" | "office" | "draft" | "league";
const TABS: Tab[] = ["hub", "team", "office", "draft", "league"];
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

/** Player and game ids that are all digits come back from the address bar as numbers. */
const text = (v: unknown): string | undefined => (typeof v === "string" ? v : typeof v === "number" && Number.isFinite(v) ? String(v) : undefined);

export const Route = createFileRoute("/rebuild/$slot")({
  validateSearch: (s: Record<string, unknown>): Search => ({
    tab: TABS.includes(s["tab"] as Tab) ? (s["tab"] as Tab) : "hub",
    view: typeof s["view"] === "string" ? (s["view"] as string) : undefined,
    player: text(s["player"]),
    game: text(s["game"]),
    deal: text(s["deal"]),
    call: s["call"] === "moments" || s["call"] === "full" || s["call"] === "jump" ? s["call"] : undefined,
    watch: text(s["watch"]),
    jump: s["jump"] === "practice" ? "practice" : undefined,
  }),
  head: () => ({ meta: [{ title: `Rebuild | ${APP_NAME}` }] }),
  component: Franchise,
});

/** Basketball saves use slots "n0"…, basketball leagues with friends "f-CODE", baseball "m0"…; everything else is a football save. */
function Franchise() {
  const { slot } = Route.useParams();
  const nba = parseNbaSlot(slot);
  const mlb = parseMlbSlot(slot);
  if (nba !== null || parseFriendsSlot(slot)) return <NbaRoute slot={nba} param={slot} />;
  if (mlb !== null) return <MlbRoute slot={mlb} param={slot} />;
  return <FootballFranchise />;
}

/** Changing the address while staying on the same save. */
function useGo(param: string) {
  const navigate = useNavigate();
  return (next: Partial<Search>, replace = false) =>
    void navigate({ to: "/rebuild/$slot", params: { slot: param }, search: (prev): Search => ({ ...prev, ...next, tab: next.tab ?? (TABS.includes(prev.tab as Tab) ? (prev.tab as Tab) : "hub") }), replace });
}

function MlbRoute({ slot, param }: { slot: number; param: string }) {
  const search = Route.useSearch();
  return <MlbFranchise slot={slot} search={search} go={useGo(param)} />;
}

function NbaRoute({ slot, param }: { slot: number | null; param: string }) {
  const search = Route.useSearch();
  const go = useGo(param);
  if (slot === null) return <NbaFriendsFranchise key={param} code={parseFriendsSlot(param) as string} search={search} go={go} />;
  return <NbaFranchise slot={slot} search={search} go={go} />;
}

function FootballFranchise() {
  const { slot: slotParam } = Route.useParams();
  const search = Route.useSearch();
  const navigate = useNavigate();
  const slot = Math.max(0, Math.min(SAVE_SLOTS - 1, Number(slotParam) || 0));
  const { save, version, update, work, busy } = useRebuildSave(slot);

  const go = (next: Partial<Search>, replace = false) =>
    void navigate({ to: "/rebuild/$slot", params: { slot: String(slot) }, search: (prev): Search => ({ ...prev, ...next, tab: next.tab ?? (TABS.includes(prev.tab as Tab) ? (prev.tab as Tab) : "hub") }), replace });
  const openPlayer = (id: string) => go({ player: id });
  const openGame = (id: string) => go({ game: id });

  // A called game left open (app closed mid-game, back button): the coordinators finish it.
  // It can't be restarted, so calls can't be rerolled.
  useEffect(() => {
    if (save && save.call && !search.call) update((s) => void finishCall(s));
  }, [save, search.call, update]);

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
    <RebuildShell title={team?.nick ?? "Rebuild"} subtitle={phaseOf(save).label} team={team} bottom={bottom} focus>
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
            openCall={(mode) => go({ call: mode })}
            openJump={() => go({ jump: "practice" })}
            goTrade={(d) => go({ tab: "office", view: "trade", deal: d })}
          />
        )}
        {search.tab === "team" && <TeamTab save={save} view={teamView} setView={(v) => go({ view: v }, true)} update={update} openPlayer={openPlayer} />}
        {search.tab === "office" && (
          <OfficeTab save={save} view={officeView} setView={(v) => go({ view: v }, true)} update={update} openPlayer={openPlayer} deal={search.deal} setDeal={(d) => go({ deal: d }, true)} />
        )}
        {search.tab === "draft" && <DraftTab save={save} update={update} work={work} busy={busy} openPlayer={openPlayer} />}
        {search.tab === "league" && <LeagueTab save={save} view={leagueView} setView={(v) => go({ view: v }, true)} update={update} openGame={openGame} openPlayer={openPlayer} />}
      </div>
      <PlayerSheet save={save} id={search.player} onClose={() => go({ player: undefined }, true)} update={update} goTrade={(d) => go({ tab: "office", view: "trade", deal: d, player: undefined })} />
      <BoxScoreSheet save={save} id={search.game} onClose={() => go({ game: undefined }, true)} openPlayer={openPlayer} onWatch={(id) => go({ game: undefined, watch: id })} />
      {search.call === "jump" && <JumpInGame save={save} update={update} onClose={() => go({ call: undefined }, true)} openBox={(id) => go({ call: undefined, game: id }, true)} />}
      {search.call && search.call !== "jump" && <CallGame save={save} update={update} mode={search.call} onClose={() => go({ call: undefined }, true)} openBox={(id) => go({ call: undefined, game: id }, true)} />}
      {search.jump && <JumpInPractice save={save} onClose={() => go({ jump: undefined }, true)} />}
      {search.watch && <WatchGame save={save} id={search.watch} onClose={() => go({ watch: undefined }, true)} />}
    </RebuildShell>
  );
}
