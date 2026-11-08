import { ContactMember } from "@/components/account/contact-member";
import { useMemo, useState } from "react";

import { HubPlayerRow } from "./hub-bits";
import { wantsLine, type TradeHubData } from "@/lib/trade-block-types";
import { Input } from "@/components/ui/input";
import { positionFilters } from "@/lib/fantasy-sports";
import { blockFits, isFreshListing, listedAgo } from "@/lib/trade-block-match";
import { PlayerHead } from "@/components/draft/shared";
import { Sparkles } from "lucide-react";

type SortKey = "value" | "newest" | "wanted";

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
  const [sort, setSort] = useState<SortKey>("value");
  const positions = positionFilters(hub.sport);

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
        .filter((p) => (q ? p.name.toLowerCase().includes(q.toLowerCase()) : true))
        .sort((a, b) =>
          sort === "newest"
            ? Date.parse(b.listedAt ?? "0") - Date.parse(a.listedAt ?? "0")
            : sort === "wanted"
              ? b.targetedBy.length - a.targetedBy.length || b.value - a.value
              : b.value - a.value,
        ),
    [hub.players, pos, q, sort],
  );
  const fits = useMemo(
    () =>
      hub.myTeamId
        ? blockFits({ players: hub.players, wants: hub.wants, teamIds: hub.teams.map((t) => t.id), myTeamId: hub.myTeamId, sport: hub.sport, limit: 4 })
        : [],
    [hub.players, hub.wants, hub.teams, hub.myTeamId, hub.sport],
  );
  const freshCount = hub.players.filter((p) => (p.status === "shopping" || p.status === "listening") && isFreshListing(p.listedAt)).length;

  const blockPicks = hub.picks.filter((p) => p.status && p.status !== "untouchable");
  const shoppingTeams = hub.wants.filter((w) => wantsLine(w));
  const maxValue = Math.max(1, ...hub.players.map((player) => player.value));
  const ownerOf = (teamId: string) => hub.teams.find((t) => t.id === teamId)?.ownerUserId ?? null;

  return (
    <div className="space-y-3">
      {fits.length > 0 && (
        <section className="panel p-3">
          <p className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-primary">
            <Sparkles className="h-3.5 w-3.5" /> Best fits for you
          </p>
          <ul className="space-y-2">
            {fits.map((f) => (
              <li key={f.player.playerId}>
                <button
                  type="button"
                  onClick={() => onOffer(f.player.teamId, f.player.playerId)}
                  className="flex w-full items-center gap-2.5 rounded-lg bg-surface-2 px-2.5 py-2 text-left"
                >
                  <PlayerHead name={f.player.name} headshot={f.player.headshot} position={f.player.position} nflTeam={f.player.nflTeam} size={30} round />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-semibold">
                      {f.player.name} <span className="font-normal text-muted-foreground">· {teamName(f.player.teamId)}</span>
                    </span>
                    <span className="block truncate text-[11px] text-muted-foreground">{f.reasons.join(" · ")}</span>
                  </span>
                  <span className="shrink-0 text-[11px] font-semibold text-primary">Offer</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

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

      <div className="flex items-center gap-1.5 text-[11px]">
        <span className="text-muted-foreground">Sort</span>
        {([["value", "Best value"], ["newest", "Newest"], ["wanted", "Most wanted"]] as const).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => setSort(k)}
            className={`h-7 rounded-md px-2.5 font-semibold ${sort === k ? "bg-foreground/10 text-foreground" : "text-muted-foreground"}`}
          >
            {label}
          </button>
        ))}
        {freshCount > 0 && <span className="ml-auto font-semibold text-primary">{freshCount} new</span>}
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
            <div key={p.playerId}>
            <HubPlayerRow
              player={p}
              ownerName={teamName(p.teamId)}
              targeted={myTargets.has(p.playerId)}
              canAct={Boolean(hub.myTeamId) && p.teamId !== hub.myTeamId}
              onOffer={() => onOffer(p.teamId, p.playerId)}
              onTarget={() => onTarget(p.playerId)}
              maxValue={maxValue}
            />
            {(isFreshListing(p.listedAt) || p.asking?.length || p.note || p.targetedBy.length > 0) && (
              <div className="-mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 px-3 pb-2 pl-[58px] text-[11px] text-muted-foreground">
                {isFreshListing(p.listedAt) && (
                  <span className="rounded bg-primary/15 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-widest text-primary">New</span>
                )}
                {p.listedAt && <span>Listed {listedAgo(p.listedAt)}</span>}
                {p.asking && p.asking.length > 0 && <span className="text-foreground">Wants {p.asking.join(", ")}</span>}
                {p.targetedBy.length > 0 && <span className="text-warning">{p.targetedBy.length} interested</span>}
                {p.note && <span className="w-full truncate italic">"{p.note}"</span>}
              </div>
            )}
            {hub.myTeamId && p.teamId !== hub.myTeamId && ownerOf(p.teamId) ? (
              <div className="-mt-1 flex items-center gap-2 px-3 pb-2 pl-[58px]">
                <ContactMember userId={ownerOf(p.teamId)!} name={teamName(p.teamId)} compact />
                <span className="text-[11px] text-muted-foreground">Ask {teamName(p.teamId)} about him</span>
              </div>
            ) : null}
            </div>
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
