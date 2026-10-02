import { useMemo, useState } from "react";

import { HubPlayerRow } from "./hub-bits";
import { wantsLine, type TradeHubData } from "@/lib/trade-block-types";
import { Input } from "@/components/ui/input";

/** Everyone available across the league, best players first. */
export function BlockTab({
  hub,
  onOffer,
  onTarget,
}: {
  hub: TradeHubData;
  onOffer: (teamId: string, playerId: string) => void;
  onTarget: (playerId: string) => void;
}) {
  const [pos, setPos] = useState("ALL");
  const [q, setQ] = useState("");
  const positions = hub.sport === "nba" ? ["ALL", "PG", "SG", "SF", "PF", "C"] : ["ALL", "QB", "RB", "WR", "TE", "K", "DEF"];

  const teamName = (id: string) => hub.teams.find((t) => t.id === id)?.name ?? "Team";
  const myTargets = useMemo(
    () => new Set(hub.targets.filter((t) => t.teamId === hub.myTeamId).map((t) => t.playerId)),
    [hub.targets, hub.myTeamId],
  );

  const listed = useMemo(
    () =>
      hub.players
        .filter((p) => p.status === "shopping" || p.status === "listening")
        .filter((p) => (pos === "ALL" ? true : p.position.split("/").includes(pos)))
        .filter((p) => (q ? p.name.toLowerCase().includes(q.toLowerCase()) : true)),
    [hub.players, pos, q],
  );

  const blockPicks = hub.picks.filter((p) => p.status && p.status !== "untouchable");
  const shoppingTeams = hub.wants.filter((w) => wantsLine(w));
  const maxValue = Math.max(1, ...hub.players.map((player) => player.value));

  return (
    <div className="space-y-3">
      <Input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search available players"
        className="h-10 bg-surface-2"
      />
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {positions.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => setPos(p)}
            className={`h-7 shrink-0 rounded-md px-3 text-[11px] font-semibold uppercase ${
              pos === p ? "bg-primary text-primary-foreground" : "bg-surface-2 text-muted-foreground"
            }`}
          >
            {p}
          </button>
        ))}
      </div>

      {listed.length === 0 ? (
        <p className="panel px-4 py-8 text-center text-sm text-muted-foreground">
          {q || pos !== "ALL" ? (
            <>No listed players match that. Try another position or clear the search.</>
          ) : (
            <>
              <span className="block font-semibold text-foreground">The block is quiet</span>
              <span className="mt-1 block">
                No one has listed a player yet. Put yours up under My block, or check Teams to target anyone directly.
              </span>
            </>
          )}
        </p>
      ) : (
        <div className="panel divide-y divide-border">
          {listed.map((p) => (
            <HubPlayerRow
              key={p.playerId}
              player={p}
              ownerName={teamName(p.teamId)}
              targeted={myTargets.has(p.playerId)}
              canAct={Boolean(hub.myTeamId) && p.teamId !== hub.myTeamId}
              onOffer={() => onOffer(p.teamId, p.playerId)}
              onTarget={() => onTarget(p.playerId)}
              maxValue={maxValue}
            />
          ))}
        </div>
      )}

      {hub.dynasty && blockPicks.length > 0 && (
        <section className="panel p-3">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
            Picks on the block
          </p>
          <div className="flex flex-wrap gap-1.5">
            {blockPicks.map((p) => (
              <span
                key={p.pickId}
                className="rounded-lg border border-border bg-surface-2 px-2 py-1 text-[11px] font-semibold"
              >
                {p.label} · {teamName(p.teamId)}
              </span>
            ))}
          </div>
        </section>
      )}

      {shoppingTeams.length > 0 && (
        <section className="panel p-3">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
            Who wants what
          </p>
          <ul className="space-y-1.5 text-[13px]">
            {shoppingTeams.map((w) => (
              <li key={w.teamId}>
                <span className="font-semibold">{teamName(w.teamId)}</span>{" "}
                <span className="text-muted-foreground">{wantsLine(w)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
