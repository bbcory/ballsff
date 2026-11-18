import { useEffect, useState } from "react";

import { HubPlayerRow } from "./hub-bits";
import { wantsLine, type TradeHubData } from "@/lib/trade-block-types";

/** Browse any one team: their block, their untouchables, their wants. */
export function TeamsTab({
  hub,
  onOffer,
  onTarget,
  initialTeamId,
}: {
  hub: TradeHubData;
  onOffer: (teamId: string, playerId: string) => void;
  onTarget: (playerId: string) => void;
  initialTeamId?: string | null;
}) {
  const others = hub.teams.filter((t) => t.id !== hub.myTeamId);
  const [teamId, setTeamId] = useState(initialTeamId && others.some((t) => t.id === initialTeamId) ? initialTeamId : others[0]?.id ?? "");

  useEffect(() => {
    if (!teamId && others[0]) setTeamId(others[0].id);
  }, [others, teamId]);

  const roster = hub.players.filter((p) => p.teamId === teamId);
  const block = roster.filter((p) => p.status === "shopping" || p.status === "listening");
  const locked = roster.filter((p) => p.status === "untouchable");
  const rest = roster.filter((p) => !p.status);
  const want = hub.wants.find((w) => w.teamId === teamId);
  const picks = hub.picks.filter((p) => p.teamId === teamId && p.status && p.status !== "untouchable");
  const myTargets = new Set(hub.targets.filter((t) => t.teamId === hub.myTeamId).map((t) => t.playerId));
  const teamName = (id: string) => hub.teams.find((t) => t.id === id)?.name ?? "Team";
  const maxValue = Math.max(1, ...hub.players.map((player) => player.value));
  /** Only use a short code when it's a real code, never a bare number. */
  const chipLabel = (t: { name: string; abbr: string }) =>
    /[a-z]/i.test(t.abbr) ? t.abbr : t.name;

  const group = (title: string, list: typeof roster) =>
    list.length === 0 ? null : (
      <section key={title}>
        <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
          {title} · {list.length}
        </p>
        <div className="panel divide-y divide-border">
          {list.map((p) => (
            <HubPlayerRow
              key={p.playerId}
              player={p}
              ownerName={teamName(p.teamId)}
              targeted={myTargets.has(p.playerId)}
              canAct={Boolean(hub.myTeamId) && p.status !== "untouchable"}
              onOffer={() => onOffer(p.teamId, p.playerId)}
              onTarget={() => onTarget(p.playerId)}
              maxValue={maxValue}
            />
          ))}
        </div>
      </section>
    );

  return (
    <div className="space-y-3">
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {others.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTeamId(t.id)}
            className={`h-8 max-w-[160px] shrink-0 truncate rounded-md px-3 text-[12px] font-semibold ${
              teamId === t.id ? "bg-primary text-primary-foreground" : "bg-surface-2 text-muted-foreground"
            }`}
          >
            {chipLabel(t)}
          </button>
        ))}
      </div>

      {want && wantsLine(want) && (
        <p className="rounded-xl border border-border bg-surface-2 px-3 py-2 text-[13px]">
          <span className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
            Looking for ·{" "}
          </span>
          {wantsLine(want)}
        </p>
      )}

      {hub.dynasty && picks.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {picks.map((p) => (
            <span
              key={p.pickId}
              className="rounded-lg border border-border bg-surface-2 px-2 py-1 text-[11px] font-semibold"
            >
              {p.label}
            </span>
          ))}
        </div>
      )}

      {group("On the block", block)}
      {group("Untouchable", locked)}
      {group("Rest of roster", rest)}
    </div>
  );
}
