/** Another team at a glance, from the standings, the schedule or the search: record, overall, needs, roster (new look). */
import { leagueRooms, teamNeeds } from "@/lib/rebuild/insight";
import { record } from "@/lib/rebuild/hq";
import { rosterOf, standings, teamOverall, type RebuildSave } from "@/lib/rebuild/season";
import { Ovr, Sheet, TeamMark } from "./kit";
import { PlayerRow, Section } from "./ui";

export function NflTeamSheet({ save, t, onClose, openPlayer }: { save: RebuildSave; t: number | undefined; onClose: () => void; openPlayer: (id: string) => void }) {
  const team = t === undefined ? undefined : save.teams[t];
  if (t === undefined || !team) return null;
  const roster = rosterOf(save, t).sort((a, b) => b.ovr - a.ovr);
  const o = teamOverall(save, t);
  const needs = teamNeeds(leagueRooms(save)[t]!);
  return (
    <Sheet title={team.n} onClose={onClose}>
      <div className="flex items-center gap-3">
        <TeamMark team={team} size={48} />
        <div className="min-w-0 flex-1">
          <div className="rb-num text-4xl">{record(standings(save)[t])}</div>
          <div className="text-xs text-muted-foreground">
            {team.conf} {team.div}
          </div>
        </div>
        <Ovr v={o.ovr} size="lg" />
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        Offense {o.off}, defense {o.def}.{needs.length ? ` Needs: ${needs.map((r) => r.pos).join(", ")}.` : ""}
      </p>
      <Section title="Roster">
        <div className="rb-list">
          {roster.map((p) => (
            <PlayerRow key={p.id} p={p} team={team} size={30} sub={`Age ${p.age}`} right={<Ovr v={p.ovr} size="sm" />} onClick={() => openPlayer(p.id)} />
          ))}
        </div>
      </Section>
    </Sheet>
  );
}
