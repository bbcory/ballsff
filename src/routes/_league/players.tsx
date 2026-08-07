import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { Search, Upload } from "lucide-react";

import { useCommish } from "@/lib/commish";
import { useLeague, useLeagueActions, usePlayerRankings } from "@/lib/league-hooks";
import { playerRankingsQuery } from "@/lib/league-queries";
import { clearPlayerRankings, importPlayerRankings } from "@/lib/league.functions";
import { PageHeader } from "@/components/league/page-header";
import { Movement } from "@/components/league/movement";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export const Route = createFileRoute("/_league/players")({
  head: () => ({
    meta: [
      { title: "Player Rankings — Balls League" },
      {
        name: "description",
        content: "Manually maintained player rankings from outside sources, searchable by name, position and team.",
      },
      { property: "og:title", content: "Player Rankings — Balls League" },
      { property: "og:description", content: "Searchable player rankings maintained by the commissioner." },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(playerRankingsQuery),
  component: PlayersPage,
});

function PlayersPage() {
  const league = useLeague();
  const rankings = usePlayerRankings();
  const { run } = useLeagueActions();
  const importRankings = useServerFn(importPlayerRankings);
  const clearRankings = useServerFn(clearPlayerRankings);

  const isCommish = useCommish();
  const [query, setQuery] = useState("");
  const [position, setPosition] = useState("ALL");
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [source, setSource] = useState("");

  const isSpecial = (pos: string) => pos === "K" || pos === "DEF";
  const skillPositions = Array.from(
    new Set(rankings.map((r) => r.position).filter((p) => p && !isSpecial(p))),
  );
  const hasK = rankings.some((r) => r.position === "K");
  const hasDef = rankings.some((r) => r.position === "DEF");
  const positions = [
    "ALL",
    ...skillPositions,
    ...(hasK ? ["K"] : []),
    ...(hasDef ? ["DEF"] : []),
  ];
  const term = query.trim().toLowerCase();
  const rows = rankings
    .filter((r) => {
      // K and DEF are ranked on their own boards, so they stay out of the overall list.
      if (position === "ALL") return !isSpecial(r.position);
      return r.position === position;
    })
    .filter((r) => {
      if (!term) return true;
      return (
        r.name.toLowerCase().includes(term) ||
        r.nfl_team.toLowerCase().includes(term) ||
        r.tier.toLowerCase().includes(term)
      );
    })
    .sort((a, b) => a.rank - b.rank);

  return (
    <>
      <PageHeader
        eyebrow="Reference"
        title="Player Rankings"
        description="Paste rankings from anywhere — one player per line, comma separated: rank, name, position, team, tier."
        action={
          isCommish ? (
            <Button size="sm" onClick={() => setOpen((v) => !v)}>
              <Upload className="mr-1.5 h-3.5 w-3.5" /> {open ? "Close" : "Import"}
            </Button>
          ) : undefined
        }
      />

      {open && isCommish && (
        <section className="panel mb-6 space-y-3 p-5">
          <Input
            value={source}
            onChange={(e) => setSource(e.target.value)}
            placeholder="Source (e.g. FantasyPros PPR, June)"
            className="bg-surface-2"
          />
          <Textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={"1, Ja'Marr Chase, WR, CIN, Tier 1\n2, Bijan Robinson, RB, ATL, Tier 1"}
            className="min-h-40 bg-surface-2 font-mono text-xs"
          />
          <div className="flex flex-wrap gap-2">
            <Button
              disabled={!text.trim()}
              onClick={async () => {
                const ok = await run(
                  () => importRankings({ data: { text, source, replace: true } }),
                  "Rankings replaced",
                );
                if (ok) {
                  setText("");
                  setOpen(false);
                }
              }}
            >
              Replace all
            </Button>
            <Button
              variant="outline"
              disabled={!text.trim()}
              onClick={async () => {
                const ok = await run(
                  () => importRankings({ data: { text, source, replace: false } }),
                  "Rankings appended",
                );
                if (ok) setText("");
              }}
            >
              Append
            </Button>
            <Button
              variant="ghost"
              className="text-destructive"
              onClick={() => run(() => clearRankings(), "Rankings cleared")}
            >
              Clear all
            </Button>
          </div>
        </section>
      )}

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative min-w-56 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search players…"
            className="h-11 bg-surface-2 pl-9"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {positions.map((pos) => (
            <button
              key={pos}
              onClick={() => setPosition(pos)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold uppercase tracking-widest transition-colors ${
                position === pos
                  ? "border-primary/60 bg-primary/15 text-primary"
                  : "border-border bg-surface text-muted-foreground hover:text-foreground"
              }`}
            >
              {pos}
            </button>
          ))}
        </div>
      </div>

      {rows.length === 0 ? (
        <p className="panel px-6 py-14 text-center text-sm text-muted-foreground">
          {rankings.length === 0 ? "No rankings imported yet." : "No players match that search."}
        </p>
      ) : (
        <div className="panel divide-y divide-border overflow-hidden">
          {rows.map((row) => (
            <div key={row.id} className="flex items-center gap-3 px-4 py-2.5">
              <span className="num w-9 shrink-0 text-right text-sm font-semibold text-muted-foreground">
                {row.rank}
              </span>
              <span className="w-9 shrink-0">
                <Movement
                  delta={row.prev_rank ? row.prev_rank - row.rank : 0}
                  hasPrev={row.prev_rank !== null && row.prev_rank !== undefined}
                  showNew={false}
                />
              </span>
              <span className="num w-12 shrink-0 rounded-md border border-border bg-surface-2 py-1 text-center text-[11px] font-semibold uppercase text-primary">
                {row.position || "—"}
              </span>
              <span className="min-w-0 flex-1 truncate font-medium">{row.name}</span>
              <span className="num shrink-0 text-[11px] uppercase tracking-widest text-muted-foreground">
                {[row.nfl_team, row.tier].filter(Boolean).join(" · ")}
              </span>
            </div>
          ))}

        </div>
      )}
    </>
  );
}
