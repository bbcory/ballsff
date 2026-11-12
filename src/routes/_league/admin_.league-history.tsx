import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth";
import { AdminShell } from "@/components/admin/admin-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getHistoryAdmin, importHistory, importHistoryDetail, saveEspnCreds, saveHistoryMapping } from "@/lib/league-history.functions";

import { useActiveLeague } from "@/lib/active-league";
import { TradeCheck } from "@/components/admin/trade-check";
import { TradeListImport } from "@/components/admin/trade-list-import";

export const Route = createFileRoute("/_league/admin_/league-history")({
  head: () => ({
    meta: [
      { title: "League History import — BB Sports Admin" },
      { name: "description", content: "Import older ESPN seasons and map past teams." },
      { property: "og:title", content: "League History import — BB Sports Admin" },
      { property: "og:description", content: "Import older ESPN seasons and map past teams." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Page,
});

type Edit = { team_id: string | null; former_label: string | null };

function Page() {
  const { isSiteAdmin } = useAuth();
  const { activeLeagueId, activeLeague, leagues, switchLeague } = useActiveLeague();
  const LEAGUE = activeLeagueId ?? "";
  const qc = useQueryClient();
  const load = useServerFn(getHistoryAdmin);
  const save = useServerFn(saveEspnCreds);
  const run = useServerFn(importHistory);
  const map = useServerFn(saveHistoryMapping);
  const detail = useServerFn(importHistoryDetail);
  const { data, error } = useQuery({ queryKey: ["admin", "league-history", LEAGUE], enabled: isSiteAdmin && Boolean(LEAGUE), queryFn: () => load({ data: { leagueId: LEAGUE } }) });
  const [swid, setSwid] = useState("");
  const [s2, setS2] = useState("");
  const [busy, setBusy] = useState(false);
  const [syncStatus, setSyncStatus] = useState("");
  const [edits, setEdits] = useState<Record<string, Edit>>({});
  const refresh = async () => {
    await Promise.all([qc.invalidateQueries({ queryKey: ["admin", "league-history", LEAGUE] }), qc.invalidateQueries({ queryKey: ["lore", LEAGUE] }), qc.invalidateQueries({ queryKey: ["rivalries", LEAGUE] })]);
  };

  async function act(fn: () => Promise<unknown>, ok: string) {
    setBusy(true);
    try { await fn(); toast.success(ok); setSyncStatus(ok); } catch (e) { const message = e instanceof Error ? e.message : "Failed"; toast.error(message); setSyncStatus(message); }
    finally { await refresh(); setBusy(false); }
  }

  const rows = (data?.franchises ?? []) as any[];
  return (
    <AdminShell title="ESPN League Sync" description={activeLeague?.name ?? "League history"}>
      <select disabled={busy} aria-label="League to sync" className="mb-3 w-full rounded-md border border-border bg-background p-2 text-sm" value={LEAGUE} onChange={(e) => { switchLeague(e.target.value); setEdits({}); setSwid(""); setS2(""); setSyncStatus(""); }}>
        <option value="">Select league</option>
        {leagues.filter((l) => l.sport === "nba" || l.sport === "nfl").map((l) => <option key={l.id} value={l.id}>{l.name} · {l.sport === "nba" ? "Basketball" : "Football"}</option>)}
      </select>
      {data?.sourceError && <p className="mb-3 text-sm text-warning">{data.sourceError}</p>}
      {error && <p role="alert" className="mb-3 text-sm text-destructive">{error.message}</p>}
      {syncStatus && <p role="status" className="mb-3 text-sm text-muted-foreground">{syncStatus}</p>}
      <section className="space-y-2 rounded-lg border border-border p-3">
        <p className="text-sm text-muted-foreground">ESPN cookies {data?.hasCreds ? "saved ✓" : "not saved yet"}. They stay private on the server.</p>
        <Input type="password" autoComplete="off" placeholder="SWID {XXXXXXXX-...}" value={swid} onChange={(e) => setSwid(e.target.value)} />
        <Input type="password" autoComplete="off" placeholder="espn_s2" value={s2} onChange={(e) => setS2(e.target.value)} />
        <Button disabled={busy || !swid || !s2} onClick={() => act(() => save({ data: { leagueId: LEAGUE, swid, espnS2: s2 } }).then(() => { setSwid(""); setS2(""); }), "Cookies work and are saved")}>Test & save</Button>
      </section>
      <section className="mt-3 space-y-2">
        <Button disabled={busy || !data?.availableSeasons.length} onClick={() => act(async () => {
          const failures: string[] = [];
          for (const season of data?.availableSeasons ?? []) {
            setSyncStatus(`Syncing ${season} results…`);
            const r = await run({ data: { leagueId: LEAGUE, seasons: [season] } });
            for (const item of r.summary) if (item.error) failures.push(item.error);
          }
          if (failures.length) throw new Error(failures.join("; "));
        }, "Seasons and results synced")}>Sync seasons & results</Button>
        <Button variant="secondary" disabled={busy || !Object.keys(data?.counts ?? {}).length} onClick={() => act(async () => {
          let rows = 0;
          for (const season of Object.keys(data?.counts ?? {}).map(Number)) {
            let startPeriod: number | null = 1;
            while (startPeriod != null) {
              setSyncStatus(`Syncing ${season} · scoring period ${startPeriod}…`);
              const r = await detail({ data: { leagueId: LEAGUE, season, startPeriod } });
              rows += r.rows; startPeriod = r.nextPeriod;
            }
          }
          toast.message(`${rows} player-periods synced`);
        }, "Player box scores and draft boards synced")}>Sync box scores & drafts</Button>
        <p className="text-xs text-muted-foreground">Available seasons: {(data?.availableSeasons ?? []).map((y) => data?.source.sport === "nba" ? `${y}–${y + 1}` : String(y)).join(" · ") || "none"}</p>
        {data?.source.sport === "nba" && <p className="text-xs text-muted-foreground">Daily lineup history feeds GOAT Ladder. Historical trades require confirmed transaction evidence; missing trades stay unrated.</p>}
        <p className="text-xs text-muted-foreground">Games stored: {Object.entries(data?.counts ?? {}).map(([y, n]) => `${y}: ${n}`).join(" · ") || "none"}</p>
      </section>
      {LEAGUE && data?.source.sport === "nfl" && (data?.availableSeasons.length ?? 0) > 0 && <TradeCheck leagueId={LEAGUE} seasons={data!.availableSeasons} />}
      {LEAGUE && data?.source.sport === "nfl" && <TradeListImport leagueId={LEAGUE} />}
      {rows.length > 0 && (
        <section className="mt-3 space-y-2">
          {rows.map((f) => {
            const e = edits[f.id] ?? { team_id: f.team_id, former_label: f.former_label };
            const set = (p: Partial<Edit>) => setEdits((x) => ({ ...x, [f.id]: { ...e, ...p } }));
            return (
              <div key={f.id} className="rounded-md border border-border p-2 text-sm">
                <div className="font-medium">{f.season} · {f.team_name}</div>
                <div className="text-xs text-muted-foreground">{f.owner_name || "Unknown owner"}</div>
                <select className="mt-1 w-full rounded bg-background p-1 text-sm" value={e.team_id ?? (e.former_label != null ? "__former" : "")}
                  onChange={(ev) => ev.target.value === "__former" ? set({ team_id: null, former_label: e.former_label ?? f.owner_name ?? "" }) : set({ team_id: ev.target.value || null, former_label: null })}>
                  <option value="">— Not mapped —</option>
                  {(data?.teams ?? []).map((t: any) => <option key={t.id} value={t.id}>{t.name}</option>)}
                  <option value="__former">Former member…</option>
                </select>
                {!e.team_id && e.former_label != null && <Input className="mt-1" placeholder="Former member name" value={e.former_label} onChange={(ev) => set({ former_label: ev.target.value })} />}
              </div>
            );
          })}
          <Button disabled={busy || !Object.keys(edits).length} onClick={() => act(() => map({ data: { leagueId: LEAGUE, rows: Object.entries(edits).map(([id, v]) => ({ id, ...v })) } }).then(() => setEdits({})), "Mapping saved")}>Save mapping</Button>
        </section>
      )}
    </AdminShell>
  );
}
