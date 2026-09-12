import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { ArrowLeft, Pencil, Plus, Trash2 } from "lucide-react";

import { useCommish } from "@/lib/commish";
import { useOpenPlayer } from "@/lib/player-sheet";
import { useLeague, useLeagueActions } from "@/lib/league-hooks";
import { deletePlayer, savePlayer, saveTeam } from "@/lib/league.functions";
import { PageHeader } from "@/components/league/page-header";
import { NflTeamLogo, PlayerAvatar } from "@/components/league/player-avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

export const Route = createFileRoute("/_league/rosters/$teamId")({
  head: () => ({
    meta: [
      { title: "Team Roster — BB Fantasy" },
      { name: "description", content: "Full current roster and owned draft picks for this league team." },
      { property: "og:title", content: "Team Roster — BB Fantasy" },
      { property: "og:description", content: "Full current roster and owned draft picks." },
    ],
  }),
  component: TeamPage,
  notFoundComponent: () => <p className="panel p-8 text-center">That team doesn't exist.</p>,
});

const emptyPlayer = { name: "", position: "", nfl_team: "", notes: "" };

function TeamPage() {
  const { teamId } = Route.useParams();
  const data = useLeague();
  const { run } = useLeagueActions();
  const save = useServerFn(savePlayer);
  const remove = useServerFn(deletePlayer);
  const updateTeam = useServerFn(saveTeam);
  const openPlayer = useOpenPlayer();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyPlayer);
  const [open, setOpen] = useState(false);
  const [teamOpen, setTeamOpen] = useState(false);

  const team = data.teams.find((t) => t.id === teamId);
  if (!team) throw notFound();

  const isCommish = useCommish();
  const roster = data.players
    .filter((p) => p.team_id === teamId)
    .sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name));
  const picks = data.picks
    .filter((p) => p.current_team_id === teamId)
    .sort((a, b) => a.year - b.year || a.round - b.round);
  const teamById = new Map(data.teams.map((t) => [t.id, t]));

  const [teamForm, setTeamForm] = useState({
    name: team.name,
    abbrev: team.abbrev,
    owner_name: team.owner_name,
  });

  function openNew() {
    setEditingId(null);
    setForm(emptyPlayer);
    setOpen(true);
  }

  return (
    <>
      <Button asChild variant="ghost" size="sm" className="mb-3 -ml-2 text-muted-foreground">
        <Link to="/rosters">
          <ArrowLeft className="mr-1 h-4 w-4" /> All rosters
        </Link>
      </Button>

      <PageHeader
        eyebrow={team.abbrev}
        title={team.name}
        description={team.owner_name ? `Managed by ${team.owner_name}` : "Owner not set"}
        action={
          isCommish ? (
            <div className="flex gap-2">
              <Dialog open={teamOpen} onOpenChange={setTeamOpen}>
                <DialogTrigger asChild>
                  <Button variant="outline" size="sm">
                    <Pencil className="mr-1.5 h-3.5 w-3.5" /> Team
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Edit team</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-3">
                    <Field label="Team name" value={teamForm.name} onChange={(v) => setTeamForm({ ...teamForm, name: v })} />
                    <Field label="Abbreviation" value={teamForm.abbrev} onChange={(v) => setTeamForm({ ...teamForm, abbrev: v })} />
                    <Field label="Owner" value={teamForm.owner_name} onChange={(v) => setTeamForm({ ...teamForm, owner_name: v })} />
                  </div>
                  <DialogFooter>
                    <Button
                      onClick={async () => {
                        const ok = await run(
                          () => updateTeam({ data: { id: team.id, ...teamForm } }),
                          "Team updated",
                        );
                        if (ok) setTeamOpen(false);
                      }}
                    >
                      Save team
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
              <Button size="sm" onClick={openNew}>
                <Plus className="mr-1.5 h-3.5 w-3.5" /> Player
              </Button>
            </div>
          ) : undefined
        }
      />

      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <section className="panel overflow-hidden">
          <div className="border-b border-border px-5 py-3">
            <h2 className="text-sm font-bold uppercase tracking-widest text-muted-foreground">
              Roster · {roster.length}
            </h2>
          </div>
          {roster.length === 0 ? (
            <p className="px-5 py-12 text-center text-sm text-muted-foreground">
              No players on this roster yet.
            </p>
          ) : (
            <ul className="divide-y divide-border">
              {roster.map((player) => (
                <li key={player.id} className="flex items-center gap-3 px-5 py-3">
                  <span className="num w-12 shrink-0 rounded-md border border-border bg-surface-2 py-1 text-center text-[11px] font-semibold uppercase text-primary">
                    {player.lineup_slot || player.position || "—"}
                  </span>
                  {player.espn_player_id ? (
                    <button
                      type="button"
                      onClick={() => openPlayer(player.espn_player_id!)}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left"
                      aria-label={`View ${player.name}`}
                    >
                      <PlayerAvatar
                        playerId={player.espn_player_id}
                        name={player.name}
                        position={player.position}
                        proTeam={player.nfl_team}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium">{player.name}</p>
                        <p className="flex items-center gap-1.5 truncate text-xs text-muted-foreground">
                          <NflTeamLogo abbrev={player.nfl_team} size={14} />
                          {[player.nfl_team, player.position, player.notes].filter(Boolean).join(" · ")}
                        </p>
                      </div>
                    </button>
                  ) : (
                    <>
                      <PlayerAvatar
                        playerId={player.espn_player_id}
                        name={player.name}
                        position={player.position}
                        proTeam={player.nfl_team}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium">{player.name}</p>
                        <p className="flex items-center gap-1.5 truncate text-xs text-muted-foreground">
                          <NflTeamLogo abbrev={player.nfl_team} size={14} />
                          {[player.nfl_team, player.position, player.notes].filter(Boolean).join(" · ")}
                        </p>
                      </div>
                    </>
                  )}
                  {isCommish && (
                    <div className="flex shrink-0 gap-1">
                      <button
                        className="p-1.5 text-muted-foreground transition-colors hover:text-foreground"
                        aria-label="Edit player"
                        onClick={() => {
                          setEditingId(player.id);
                          setForm({
                            name: player.name,
                            position: player.position,
                            nfl_team: player.nfl_team,
                            notes: player.notes,
                          });
                          setOpen(true);
                        }}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        className="p-1.5 text-muted-foreground transition-colors hover:text-destructive"
                        aria-label="Remove player"
                        onClick={() => run(() => remove({ data: { id: player.id } }), "Player removed")}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="panel overflow-hidden">
          <div className="border-b border-border px-5 py-3">
            <h2 className="text-sm font-bold uppercase tracking-widest text-muted-foreground">
              Draft capital · {picks.length}
            </h2>
          </div>
          <ul className="divide-y divide-border">
            {picks.map((pick) => {
              const origin = teamById.get(pick.original_team_id);
              const isOwn = pick.original_team_id === teamId;
              return (
                <li key={pick.id} className="flex items-center justify-between px-5 py-2.5 text-sm">
                  <span className="num font-semibold">
                    {pick.year} · R{pick.round}
                  </span>
                  <span className={isOwn ? "text-muted-foreground" : "text-primary"}>
                    {isOwn ? "own" : `via ${origin?.abbrev ?? "?"}`}
                  </span>
                </li>
              );
            })}
          </ul>
          {picks.length === 0 && (
            <p className="px-5 py-10 text-center text-sm text-muted-foreground">No picks owned.</p>
          )}
        </section>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingId ? "Edit player" : "Add player"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <Field label="Player name" value={form.name} onChange={(v) => setForm({ ...form, name: v })} />
            <Field label="Position" value={form.position} onChange={(v) => setForm({ ...form, position: v.toUpperCase() })} />
            <Field label="NFL team" value={form.nfl_team} onChange={(v) => setForm({ ...form, nfl_team: v.toUpperCase() })} />
            <Field label="Notes" value={form.notes} onChange={(v) => setForm({ ...form, notes: v })} />
          </div>
          <DialogFooter>
            <Button
              disabled={!form.name.trim()}
              onClick={async () => {
                const ok = await run(
                  () =>
                    save({
                      data: {
                        ...(editingId ? { id: editingId } : {}),
                        team_id: teamId,
                        ...form,
                      },
                    }),
                  editingId ? "Player updated" : "Player added",
                );
                if (ok) setOpen(false);
              }}
            >
              Save player
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function Field({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="space-y-1.5">
      <label className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">{label}</label>
      <Input value={value} onChange={(e) => onChange(e.target.value)} className="bg-surface-2" />
    </div>
  );
}
