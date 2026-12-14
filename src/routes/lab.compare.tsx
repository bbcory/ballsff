import { useMemo } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQueries } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { X } from "lucide-react";

import { useLab, useLabIntel } from "@/components/lab/lab-context";
import { Card, Chip, Empty, Loading, PlayerPicker, Segmented, ToolPage } from "@/components/lab/lab-ui";
import { compareStats, defaultQbs, qbCompare, qbOptions, type CompareWindow, type QbCompareInput } from "@/lib/lab-compare";
import { getQbSplits } from "@/lib/qb-splits.functions";
import type { LabPlayer } from "@/lib/lab";

const MAX = 4;
const list = (s: unknown, max: number) => (typeof s === "string" ? s.split(",").filter((x) => x && x.length <= 64).slice(0, max) : []);
const last = (name: string) => name.split(" ").filter((p) => !/^(jr\.?|sr\.?|ii|iii|iv)$/i.test(p)).slice(-1)[0] ?? name;

export const Route = createFileRoute("/lab/compare")({
  validateSearch: (s: Record<string, unknown>): { ids?: string | undefined; mode?: "stats" | "qb" | undefined; window?: CompareWindow | undefined; qbs?: string | undefined } => ({
    ids: list(s["ids"], MAX).join(",") || undefined,
    mode: s["mode"] === "qb" ? "qb" : undefined,
    window: [3, 5].includes(Number(s["window"])) ? (Number(s["window"]) as CompareWindow) : undefined,
    qbs: list(s["qbs"], 4).join(",") || undefined,
  }),
  head: () => ({
    meta: [
      { title: "Compare players — Lab | BB Sports" },
      { name: "description", content: "Any players side by side on one screen: usage, production, and how each did with every quarterback." },
      { property: "og:title", content: "Compare players — Lab" },
      { property: "og:description", content: "Players side by side for every stat, plus QB splits for several players at once." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ComparePage,
});

const COLORS = ["var(--lab)", "var(--chart-3)", "var(--chart-1)", "var(--chart-4)"];

function ComparePage() {
  const { pool, poolLoading, byId, scoring } = useLab();
  const search = Route.useSearch();
  const navigate = useNavigate();
  const ids = list(search.ids, MAX);
  const players = ids.map((id) => byId.get(id)).filter((p): p is LabPlayer => Boolean(p));
  const mode = search.mode ?? "stats";
  const set = (patch: Partial<typeof search>) => void navigate({ to: "/lab/compare", search: { ...search, ...patch }, replace: true });
  const setIds = (next: string[]) => set({ ids: next.join(",") || undefined, qbs: undefined });

  return (
    <ToolPage
      title="Compare"
      blurb="Up to four players on one screen. Stats shows every number we record side by side; QB splits shows how each one did with the quarterbacks you pick."
      chips={<>
        <Chip active={mode === "stats"} onClick={() => set({ mode: undefined })}>Stats</Chip>
        <Chip active={mode === "qb"} onClick={() => set({ mode: "qb" })}>QB splits</Chip>
      </>}
    >
      <div className="mb-3 flex flex-wrap gap-1.5">
        {players.map((p, i) => (
          <span key={p.id} className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border bg-surface-1 pl-1 pr-1.5 text-[12px] font-semibold">
            {p.headshot ? <img loading="lazy" decoding="async" src={p.headshot} alt="" className="h-7 w-7 rounded-full object-cover" /> : <span className="h-2.5 w-2.5 rounded-full" style={{ background: COLORS[i] }} />}
            {p.name}
            <button type="button" aria-label={`Remove ${p.name}`} onClick={() => setIds(ids.filter((x) => x !== p.id))} className="share-hide flex h-6 w-6 items-center justify-center rounded-full text-muted-foreground"><X className="h-3.5 w-3.5" /></button>
          </span>
        ))}
      </div>
      {players.length < MAX && <div className="mb-3"><PlayerPicker label={players.length ? "Add a player" : "Pick players to compare"} positions={mode === "qb" ? ["WR", "TE", "RB"] : ["QB", "RB", "WR", "TE"]} exclude={new Set(ids)} onPick={(p) => setIds([...ids, p.id])} /></div>}
      {poolLoading && !pool ? <Loading /> : players.length < 2 ? (
        <Empty>Pick at least two players.{mode === "qb" ? " Try teammates — like a team's top receivers — to see who each QB helps most." : ""}</Empty>
      ) : mode === "stats" ? (
        <StatsCompare players={players} window={search.window ?? 0} onWindow={(w) => set({ window: w || undefined })} />
      ) : (
        <QbCompare players={players} scoring={scoring} picked={list(search.qbs, 4)} onPick={(q) => set({ qbs: q.join(",") || undefined })} />
      )}
    </ToolPage>
  );
}

function Header({ players }: { players: LabPlayer[] }) {
  return (
    <div className="grid items-end gap-1 border-b border-border pb-2" style={{ gridTemplateColumns: `minmax(0,1.3fr) repeat(${players.length}, minmax(0,1fr))` }}>
      <span />
      {players.map((p, i) => (
        <span key={p.id} className="flex min-w-0 flex-col items-center text-center">
          {p.headshot ? <img loading="lazy" decoding="async" src={p.headshot} alt="" className="h-10 w-10 rounded-full bg-surface-2 object-cover" style={{ boxShadow: `0 0 0 2px ${COLORS[i]}` }} /> : null}
          <span className="mt-1 w-full truncate text-[11px] font-bold">{last(p.name)}</span>
          <span className="text-[9px] text-muted-foreground">{p.pos} · {p.team || "FA"}</span>
        </span>
      ))}
    </div>
  );
}

function StatsCompare({ players, window, onWindow }: { players: LabPlayer[]; window: CompareWindow; onWindow: (w: CompareWindow) => void }) {
  const q = useLabIntel();
  const rows = useMemo(() => compareStats(players, q.data, window), [players, q.data, window]);
  if (q.isLoading && !q.data) return <Loading label="Lining up the numbers…" />;
  return (
    <>
      <div className="mb-3"><Segmented value={String(window)} onChange={(v) => onWindow(Number(v) as CompareWindow)} options={[{ value: "0", label: "Season" }, { value: "5", label: "Last 5" }, { value: "3", label: "Last 3" }]} /></div>
      <Card>
        <Header players={players} />
        <div className="divide-y divide-border">
          {rows.map((r) => (
            <div key={r.key} className="grid min-h-10 items-center gap-1 py-1.5" style={{ gridTemplateColumns: `minmax(0,1.3fr) repeat(${players.length}, minmax(0,1fr))` }}>
              <span className="text-[11px] leading-tight text-muted-foreground">{r.label}</span>
              {r.text.map((t, i) => (
                <span key={i} className={`text-center font-display text-base tabular-nums ${r.best === i ? "text-lab" : t === "—" ? "text-muted-foreground" : ""}`}>{t}</span>
              ))}
            </div>
          ))}
        </div>
        <p className="mt-2 text-[10px] text-muted-foreground">Green = best of the group. {window ? `Last ${window} games each.` : "Season to date."} Points are standard PPR from recorded games. — means no record, never a guess.</p>
      </Card>
    </>
  );
}

function QbCompare({ players, scoring, picked, onPick }: { players: LabPlayer[]; scoring: { rec: number; tePrem: number; passTd: number }; picked: string[]; onPick: (ids: string[]) => void }) {
  const fn = useServerFn(getQbSplits);
  const sc = { rec: scoring.rec, tePrem: scoring.tePrem, passTd: scoring.passTd };
  const results = useQueries({
    queries: players.map((p) => ({
      queryKey: ["qb-splits", p.id, null, sc, null],
      queryFn: () => fn({ data: { playerId: p.id, qbPlayerId: null, leagueId: null, scoring: sc } }),
      staleTime: 30 * 60_000,
    })),
  });
  const loading = results.some((r) => r.isLoading);
  const inputs: QbCompareInput[] = players.map((p, i) => ({ playerId: p.id, name: p.name, pos: p.pos, splits: results[i]?.data?.splits?.splits ?? [] }));
  const options = qbOptions(inputs);
  const chosen = (picked.length ? picked : defaultQbs(inputs)).filter((id) => options.some((o) => o.id === id));
  const { rows } = qbCompare(inputs, chosen);
  const qbName = (id: string) => last(options.find((o) => o.id === id)?.name ?? "QB");
  const toggle = (id: string) => onPick(chosen.includes(id) ? chosen.filter((x) => x !== id) : [...chosen, id].slice(-4));
  const span = results.find((r) => r.data)?.data;

  if (loading && !options.length) return <Loading label="Lining up every QB…" />;
  if (!options.length) return <Empty>No QB splits on record for these players yet.</Empty>;
  const cols = `minmax(0,1fr) repeat(${chosen.length}, minmax(0,1fr))`;
  return (
    <>
      <p className="share-hide mb-1.5 text-[11px] text-muted-foreground">Pick the quarterbacks (up to four). The number shows how many of these players played with him.</p>
      <div className="share-hide mb-3 flex gap-1.5 overflow-x-auto pb-1">
        {options.slice(0, 14).map((o) => <Chip key={o.id} active={chosen.includes(o.id)} onClick={() => toggle(o.id)}>{o.name} · {o.players}</Chip>)}
      </div>
      {chosen.length === 0 ? <Empty>Pick at least one quarterback.</Empty> : (
        <>
          {/* Headline: points a game with each QB, every player. */}
          <Card title={`Fantasy points a game · ${chosen.map(qbName).join(" vs ")}`}>
            <div className="grid gap-1 border-b border-border pb-1.5 text-center text-[11px] font-bold" style={{ gridTemplateColumns: cols }}>
              <span />{chosen.map((id) => <span key={id} className="truncate">{qbName(id)}</span>)}
            </div>
            {players.map((p, pi) => {
              const row = rows.find((r) => r.key === "pts"), games = rows.find((r) => r.key === "games");
              return (
                <div key={p.id} className="grid min-h-12 items-center gap-1 border-b border-border py-1 last:border-0" style={{ gridTemplateColumns: cols }}>
                  <span className="flex min-w-0 items-center gap-1.5">
                    {p.headshot ? <img loading="lazy" decoding="async" src={p.headshot} alt="" className="h-8 w-8 shrink-0 rounded-full bg-surface-2 object-cover" /> : null}
                    <span className="min-w-0 truncate text-[12px] font-semibold">{last(p.name)}</span>
                  </span>
                  {chosen.map((_, qi) => (
                    <span key={qi} className="text-center">
                      <span className={`block font-display text-xl leading-none tabular-nums ${row?.best[pi] === qi ? "text-lab" : row?.text[pi]?.[qi] === "—" ? "text-muted-foreground" : ""}`}>{row?.text[pi]?.[qi] ?? "—"}</span>
                      <span className="text-[9px] text-muted-foreground">{games?.text[pi]?.[qi] !== "—" ? `${games?.text[pi]?.[qi]} g` : "never together"}</span>
                    </span>
                  ))}
                </div>
              );
            })}
          </Card>
          {/* Every other stat, player by player. */}
          {players.map((p, pi) => (
            <Card key={p.id} className="mt-3" title={`${p.name} · ${p.pos}`}>
              <div className="grid gap-1 border-b border-border pb-1.5 text-center text-[11px] font-bold" style={{ gridTemplateColumns: cols }}>
                <span />{chosen.map((id) => <span key={id} className="truncate">{qbName(id)}</span>)}
              </div>
              {rows.filter((r) => r.key !== "pts").map((r) => (
                <div key={r.key} className="grid min-h-9 items-center gap-1 border-b border-border py-1 last:border-0" style={{ gridTemplateColumns: cols }}>
                  <span className="text-[11px] leading-tight text-muted-foreground">{r.label}</span>
                  {chosen.map((_, qi) => <span key={qi} className={`text-center font-display text-base tabular-nums ${r.best[pi] === qi ? "text-lab" : r.text[pi]?.[qi] === "—" ? "text-muted-foreground" : ""}`}>{r.text[pi]?.[qi] ?? "—"}</span>)}
                </div>
              ))}
            </Card>
          ))}
          <p className="mt-2 text-[10px] text-muted-foreground">Games where one quarterback took the team's dropbacks, {span ? `${span.seasonFrom}–${span.seasonTo}` : "last five seasons"}, regular season and playoffs. Points use your Lab scoring. Green = his best QB on that stat. Small samples swing a lot — check games together.</p>
        </>
      )}
    </>
  );
}
