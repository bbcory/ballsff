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

const LEAGUE = "f1d20746-4f05-4f58-b75b-8d45d309b832";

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
  const qc = useQueryClient();
  const load = useServerFn(getHistoryAdmin);
  const save = useServerFn(saveEspnCreds);
  const run = useServerFn(importHistory);
  const map = useServerFn(saveHistoryMapping);
  const detail = useServerFn(importHistoryDetail);
  const { data } = useQuery({ queryKey: ["admin", "league-history"], enabled: isSiteAdmin, queryFn: () => load({ data: { leagueId: LEAGUE } }) });
  const [swid, setSwid] = useState("");
  const [s2, setS2] = useState("");
  const [busy, setBusy] = useState(false);
  const [edits, setEdits] = useState<Record<string, Edit>>({});
  const refresh = () => qc.invalidateQueries({ queryKey: ["admin", "league-history"] });

  async function act(fn: () => Promise<unknown>, ok: string) {
    setBusy(true);
    try { await fn(); toast.success(ok); await refresh(); } catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); }
    setBusy(false);
  }

  const rows = (data?.franchises ?? []) as any[];
  return (
    <AdminShell title="League History" description="Pull Big Balls 2023–2025 from ESPN and link past teams to current managers or former members.">
      <section className="space-y-2 rounded-lg border border-border p-3">
        <p className="text-sm text-muted-foreground">ESPN cookies {data?.hasCreds ? "saved ✓" : "not saved yet"}. They stay private on the server.</p>
        <Input placeholder="SWID {XXXXXXXX-...}" value={swid} onChange={(e) => setSwid(e.target.value)} />
        <Input placeholder="espn_s2" value={s2} onChange={(e) => setS2(e.target.value)} />
        <Button disabled={busy || !swid || !s2} onClick={() => act(() => save({ data: { leagueId: LEAGUE, swid, espnS2: s2 } }).then(() => { setSwid(""); setS2(""); }), "Cookies work and are saved")}>Test & save</Button>
      </section>
      <section className="mt-3 space-y-2">
        <Button disabled={busy || !data?.hasCreds} onClick={() => act(async () => {
          const r = await run({ data: { leagueId: LEAGUE, seasons: [2023, 2024, 2025] } });
          const bad = r.summary.filter((s) => s.error);
          if (bad.length) throw new Error(bad.map((b) => b.error).join("; "));
        }, "Seasons imported")}>Fetch 2023–2025 from ESPN</Button>
        <Button variant="secondary" disabled={busy || !data?.hasCreds} onClick={() => act(async () => {
          const yrs = Array.from({ length: 13 }, (_, i) => 2010 + i);
          const r = await run({ data: { leagueId: LEAGUE, seasons: yrs } });
          const got = r.summary.filter((s) => !s.error && s.games > 0).map((s) => s.season);
          toast.message(got.length ? `Found ${got.join(", ")}` : "ESPN has nothing before 2023");
        }, "Earlier seasons checked")}>Try earlier seasons (2010–2022)</Button>
        <Button variant="secondary" disabled={busy || !data?.hasCreds || !Object.keys(data?.counts ?? {}).length} onClick={() => act(async () => {
          const parts: string[] = [];
          for (const y of Object.keys(data?.counts ?? {}).map(Number)) {
            const r = await detail({ data: { leagueId: LEAGUE, season: y } });
            parts.push(`${y}: ${r.rows} player-weeks, ${r.picks} picks, ${r.trades} trades`);
          }
          toast.message(parts.join(" · "));
        }, "Box scores, drafts and trades imported")}>Fetch box scores, drafts & trades</Button>
        <p className="text-xs text-muted-foreground">Games stored: {Object.entries(data?.counts ?? {}).map(([y, n]) => `${y}: ${n}`).join(" · ") || "none"}</p>
      </section>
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
