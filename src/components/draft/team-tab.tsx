/** Team tab: any team's picks, its starting lineup, and its live grade. */
import { useEffect, useMemo, useState } from "react";
import type { DraftPickRow } from "@/lib/engine.server";
import type { DraftRoomTeam } from "@/lib/draft-room.functions";
import type { RecapTeam } from "@/lib/draft-recap.server";
import { LINEUP_SLOTS } from "@/lib/mock-draft";
import { PosChip } from "./shared";

function normalizePosition(raw: string | null): string {
  const p = (raw ?? "").toUpperCase();
  if (p === "DST" || p === "D/ST") return "DEF";
  if (p === "PK") return "K";
  return p;
}

export function TeamTab({
  slots,
  teams,
  picks,
  grades,
  myTeamId,
}: {
  slots?: { label: string; accepts: string[] }[] | undefined;
  teams: DraftRoomTeam[];
  picks: DraftPickRow[];
  grades: RecapTeam[];
  myTeamId: string | null;
}) {
  const [teamId, setTeamId] = useState<string | null>(myTeamId);
  useEffect(() => {
    if (!teamId && myTeamId) setTeamId(myTeamId);
  }, [myTeamId, teamId]);

  const ordered = useMemo(() => [...teams].sort((a, b) => (a.draftSlot ?? 99) - (b.draftSlot ?? 99)), [teams]);
  const team = ordered.find((t) => t.id === teamId) ?? ordered[0] ?? null;
  const teamPicks = useMemo(
    () => picks.filter((p) => p.teamId === team?.id).sort((a, b) => a.overall - b.overall),
    [picks, team],
  );
  const grade = grades.find((g) => g.teamId === team?.id) ?? null;

  const starters = useMemo(() => {
    const used = new Set<string>();
    const rows = (slots ?? LINEUP_SLOTS).map((slot) => {
      const found = teamPicks.find(
        (p) => !used.has(p.id) && slot.accepts.includes(normalizePosition(p.position)),
      );
      if (found) used.add(found.id);
      return { label: slot.label, pick: found ?? null };
    });
    const bench = teamPicks.filter((p) => !used.has(p.id));
    return { rows, bench };
  }, [teamPicks, slots]);

  if (!team) return <p className="p-8 text-center text-sm text-muted-foreground">No teams yet.</p>;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 gap-1 overflow-x-auto px-3 pt-2.5 pb-1">
        {ordered.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTeamId(t.id)}
            className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-bold ${
              t.id === team.id ? "border-primary bg-primary/15 text-primary" : "border-border bg-surface-2 text-muted-foreground"
            } ${t.id === myTeamId ? "ring-1 ring-primary/30" : ""}`}
          >
            {t.abbr || t.name}
          </button>
        ))}
      </div>

      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-3 py-2">
        <div className="panel flex items-center gap-2 p-3">
          <p className="min-w-0 flex-1 truncate font-display text-sm font-bold uppercase tracking-wide">{team.name}</p>
          {grade && (
            <span className="rounded-lg border border-primary/40 bg-primary/15 px-2 py-0.5 text-sm font-bold text-primary">
              {grade.grade}
            </span>
          )}
        </div>
        {grade?.summary ? <p className="px-1 text-xs leading-relaxed text-muted-foreground">{grade.summary}</p> : null}

        <section>
          <h3 className="mb-1.5 px-1 text-[11px] font-bold uppercase tracking-[0.18em] text-muted-foreground">Lineup</h3>
          <ul className="overflow-hidden rounded-xl border border-border">
            {starters.rows.map((row, i) => (
              <li
                key={`${row.label}-${i}`}
                className={`flex items-center gap-2 border-b border-border bg-surface-2/40 px-2.5 py-2 last:border-b-0`}
              >
                <span className="w-10 shrink-0 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                  {row.label}
                </span>
                {row.pick ? (
                  <PickChip pick={row.pick} gradePick={grade?.picks.find((p) => p.playerId === row.pick!.playerId) ?? null} />
                ) : (
                  <span className="text-xs text-muted-foreground">— empty —</span>
                )}
              </li>
            ))}
          </ul>
        </section>

        {starters.bench.length > 0 && (
          <section>
            <h3 className="mb-1.5 px-1 text-[11px] font-bold uppercase tracking-[0.18em] text-muted-foreground">Bench</h3>
            <ul className="overflow-hidden rounded-xl border border-border">
              {starters.bench.map((p) => (
                <li key={p.id} className="flex items-center gap-2 border-b border-border bg-surface-2/40 px-2.5 py-2 last:border-b-0">
                  <span className="w-10 shrink-0 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">BN</span>
                  <PickChip pick={p} gradePick={grade?.picks.find((g) => g.playerId === p.playerId) ?? null} />
                </li>
              ))}
            </ul>
          </section>
        )}

        {teamPicks.length === 0 && (
          <p className="py-8 text-center text-sm text-muted-foreground">No picks yet.</p>
        )}
      </div>
    </div>
  );
}

function PickChip({
  pick,
  gradePick,
}: {
  pick: DraftPickRow;
  gradePick: { role: string; steal: number } | null;
}) {
  return (
    <>
      {pick.headshot ? (
        <img decoding="async"
          src={pick.headshot}
          alt=""
          loading="lazy"
          className="h-8 w-8 shrink-0 rounded-full border border-border object-cover"
          onError={(e) => (e.currentTarget.style.visibility = "hidden")}
        />
      ) : (
        <span className="h-8 w-8 shrink-0 rounded-full border border-border bg-surface-2" />
      )}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-xs font-semibold leading-tight">{pick.playerName ?? "—"}</span>
        <span className="num block text-[10px] text-muted-foreground">
          {pick.round}.{String(pick.pickInRound).padStart(2, "0")}
          {pick.isAutopick ? " · auto" : ""}
        </span>
      </span>
      {gradePick && gradePick.steal !== 0 && (
        <span
          className={`num shrink-0 text-[10px] font-bold ${gradePick.steal > 0 ? "text-success" : "text-destructive"}`}
        >
          {gradePick.steal > 0 ? "+" : ""}
          {gradePick.steal}
        </span>
      )}
      <PosChip position={normalizePosition(pick.position)} />
    </>
  );
}
