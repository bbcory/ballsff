import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { AdminShell } from "@/components/admin/admin-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { askConfirm } from "@/components/confirm-host";
import { useAuth } from "@/lib/auth";
import { BRACKET_NAMES, BRACKET_SPORTS, roundName, totalRounds, type BracketSport, type BracketStructure, type BracketTeam } from "@/lib/brackets";
import { adminImportProspects, adminSaveProspects } from "@/lib/growth.functions";
import { MOCK_LABEL, MOCK_SPORTS, type MockSport } from "@/lib/real-mock";
import { adminBracketTeams, adminCreateBracket, adminEnsureBowls, adminFillBracket, adminGetBracket, adminListBrackets, adminRefreshBracket, adminSaveBracket } from "@/lib/brackets.functions";

export const Route = createFileRoute("/_league/admin_/brackets")({
  head: () => ({
    meta: [
      { title: "Brackets — BB Sports Admin" },
      { name: "description", content: "Build, open and score bracket challenges." },
      { property: "og:title", content: "Brackets — BB Sports Admin" },
      { property: "og:description", content: "Build, open and score bracket challenges." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AdminBrackets,
});

function AdminBrackets() {
  const { ready, isSiteAdmin } = useAuth();
  const qc = useQueryClient();
  const list = useQuery({ queryKey: ["admin", "brackets"], queryFn: () => adminListBrackets(), enabled: ready && isSiteAdmin });
  const [sport, setSport] = useState<BracketSport>("ncaam");
  const [season, setSeason] = useState(String(new Date().getFullYear() + (new Date().getMonth() >= 7 ? 1 : 0)));
  const [editing, setEditing] = useState<string | null>(null);

  const create = async () => {
    try {
      const r = await adminCreateBracket({ data: { sport, season: Number(season) } });
      await qc.invalidateQueries({ queryKey: ["admin", "brackets"] });
      setEditing(r.id);
    } catch (e) { toast.error(e instanceof Error ? e.message : "Couldn't create it."); }
  };

  return (
    <AdminShell title="Brackets" description="Build a bracket, open it, and it scores itself from the postseason feed.">
      <section className="panel space-y-2 p-3">
        <p className="text-sm font-bold">New bracket</p>
        <div className="flex gap-2">
          <select value={sport} onChange={(e) => setSport(e.target.value as BracketSport)} className="h-9 flex-1 rounded-md border border-border bg-surface-2 px-2 text-sm">
            {BRACKET_SPORTS.map((s) => <option key={s} value={s}>{BRACKET_NAMES[s]}</option>)}
          </select>
          <Input value={season} onChange={(e) => setSeason(e.target.value.replace(/\D/g, "").slice(0, 4))} className="h-9 w-20" />
          <Button size="sm" onClick={() => void create()}>Create</Button>
        </div>
        <p className="text-[11px] text-muted-foreground">Season = the year the postseason is played (March Madness 2027 → 2027; NFL playoffs in Jan 2027 → 2026). Bowl pick'em creates itself in December once bowls have teams.</p>
        <Button size="sm" variant="outline" onClick={async () => { const r = await adminEnsureBowls().catch(() => null); toast.message(r?.created ? "Bowl pick'em created." : "No new bowl pick'em (needs December and 8+ bowls with teams).") ; await qc.invalidateQueries({ queryKey: ["admin", "brackets"] }); }}>Check bowl pick'em now</Button>
      </section>

      <section className="panel divide-y divide-border">
        {(list.data ?? []).length === 0 && <p className="px-3 py-4 text-sm text-muted-foreground">No brackets yet.</p>}
        {(list.data ?? []).map((e) => (
          <div key={e.id} className="flex w-full items-center gap-2 px-3 py-2.5 text-left">
            <button type="button" onClick={() => setEditing(e.id === editing ? null : e.id)} className="min-w-0 flex-1 text-left"><span className="block truncate text-sm font-semibold">{e.name}</span><span className="text-[11px] text-muted-foreground">{e.status} · {e.entries} entries{e.lockAt ? ` · locks ${new Date(e.lockAt).toLocaleString()}` : ""}</span></button>
            <Link to="/brackets/$slug" params={{ slug: e.slug }} className="text-[12px] font-semibold text-primary">Open</Link>
          </div>
        ))}
      </section>

      {editing && <BracketEditor id={editing} onSaved={() => void qc.invalidateQueries({ queryKey: ["admin", "brackets"] })} />}

      <ProspectBoards />
    </AdminShell>
  );
}

function toLocal(iso: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function BracketEditor({ id, onSaved }: { id: string; onSaved: () => void }) {
  const q = useQuery({ queryKey: ["admin", "bracket", id], queryFn: () => adminGetBracket({ data: { id } }) });
  const ev = q.data;
  const isBracket = ev?.kind === "bracket";
  const teams = useQuery({ queryKey: ["admin", "bracket-teams", ev?.sport], queryFn: () => adminBracketTeams({ data: { sport: ev!.sport as BracketSport } }), enabled: !!ev && isBracket, staleTime: 3_600_000 });
  const [st, setSt] = useState<BracketStructure | null>(null);
  const [lock, setLock] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!ev) return;
    setSt(isBracket ? (structuredClone(ev.structure) as BracketStructure) : null);
    setLock(toLocal(ev.lock_at));
    setName(ev.name);
  }, [ev, isBracket]);

  if (!ev) return <p className="text-sm text-muted-foreground">Loading…</p>;
  const run = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true);
    try { await fn(); toast.success(ok); await q.refetch(); onSaved(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Didn't work."); }
    finally { setBusy(false); }
  };
  const save = (extra: Record<string, unknown> = {}) => run(() => adminSaveBracket({ data: {
    id, name, lockAt: lock ? new Date(lock).toISOString() : null,
    ...(st ? { regions: st.regions.map((r) => ({ name: r.name, slots: r.slots })) } : {}), ...extra,
  } as never }), "Saved.");

  return (
    <section className="panel space-y-3 p-3">
      <div className="flex items-center gap-2"><p className="flex-1 text-sm font-bold">{ev.name}</p><span className="rounded bg-surface-2 px-2 py-0.5 text-[11px] font-semibold">{ev.status}</span></div>
      <label className="block text-[11px] text-muted-foreground">Name<Input value={name} onChange={(e) => setName(e.target.value)} className="mt-1 h-9" /></label>
      {isBracket && <label className="block text-[11px] text-muted-foreground">Picks lock at (your time)<Input type="datetime-local" value={lock} onChange={(e) => setLock(e.target.value)} className="mt-1 h-9" /></label>}
      <label className="flex items-center gap-2 text-[12px]"><input type="checkbox" checked={ev.promo} onChange={(e) => void run(() => adminSaveBracket({ data: { id, promo: e.target.checked } }), "Updated.")} />Feature it (pop-up when people open the app)</label>

      {isBracket && st && (
        <>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" disabled={busy} onClick={() => void run(() => adminFillBracket({ data: { id } }), "Filled what the feed has.")}>Fill from ESPN</Button>
            <Button size="sm" disabled={busy} onClick={() => void save()}>Save teams</Button>
          </div>
          {st.regions.map((r, ri) => (
            <div key={ri} className="rounded-lg border border-border p-2">
              <Input value={r.name} onChange={(e) => setSt((cur) => { if (!cur) return cur; const n = structuredClone(cur); n.regions[ri]!.name = e.target.value; return n; })} className="mb-2 h-8 text-sm font-bold" />
              <div className="grid gap-1.5">
                {r.slots.map((t, si) => {
                  const seed = r.seeds?.[si] ?? null;
                  if (seed === null) return <p key={si} className="px-1 text-[11px] text-muted-foreground">— bye —</p>;
                  return <SlotPicker key={si} seed={seed} team={t} teams={teams.data ?? []} onChange={(team) => setSt((cur) => { if (!cur) return cur; const n = structuredClone(cur); n.regions[ri]!.slots[si] = team ? { ...team, seed } : null; return n; })} />;
                })}
              </div>
            </div>
          ))}
        </>
      )}
      {!isBracket && <p className="text-[12px] text-muted-foreground">{(ev.structure?.games ?? []).length} bowl games. New bowls are added automatically each night.</p>}

      <div className="flex flex-wrap gap-2 border-t border-border pt-3">
        {ev.status === "draft" && <Button size="sm" disabled={busy} onClick={() => void save({ status: "open" })}>Open it</Button>}
        {ev.status !== "draft" && <Button size="sm" variant="outline" disabled={busy} onClick={() => void run(() => adminRefreshBracket({ data: { id } }), "Scores refreshed.")}>Refresh scores now</Button>}
        {ev.status === "open" && isBracket && <Button size="sm" variant="outline" disabled={busy} onClick={async () => { if (await askConfirm({ title: "Lock picks now?", description: "Nobody can change their bracket after this." })) void save({ status: "locked" }); }}>Lock now</Button>}
        {ev.status !== "draft" && ev.status !== "final" && <Button size="sm" variant="outline" disabled={busy} onClick={async () => { if (await askConfirm({ title: "Mark final?", description: "Use this only if the feed didn't." })) void save({ status: "final" }); }}>Mark final</Button>}
      </div>

      {isBracket && st && ev.status !== "draft" && <ManualResults st={st} manual={ev.manual_results} onSave={(manual) => void run(() => adminSaveBracket({ data: { id, manual } as never }), "Results saved.")} />}
    </section>
  );
}

function SlotPicker({ seed, team, teams, onChange }: { seed: number; team: BracketTeam | null; teams: BracketTeam[]; onChange: (t: BracketTeam | null) => void }) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const hits = useMemo(() => {
    const n = q.trim().toLowerCase();
    return (n ? teams.filter((t) => t.name.toLowerCase().includes(n) || t.code.toLowerCase().startsWith(n)) : teams).slice(0, 8);
  }, [q, teams]);
  return (
    <div className="relative">
      <button type="button" onClick={() => setOpen((o) => !o)} className="flex w-full items-center gap-2 rounded-md bg-surface-2 px-2 py-1.5 text-left text-[12px]">
        <span className="num w-5 font-bold text-primary">{seed}</span>
        {team?.logo ? <img loading="lazy" decoding="async" src={team.logo} alt="" className="h-4 w-4 object-contain" /> : null}
        <span className={team ? "font-semibold" : "text-muted-foreground"}>{team ? `${team.name} (${team.code})` : "Pick a team"}</span>
      </button>
      {open && (
        <div className="absolute left-0 right-0 top-full z-20 mt-1 rounded-md border border-border bg-surface p-1 shadow-lg">
          <Input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search teams" className="h-8 text-sm" />
          {hits.map((t) => <button key={t.code} type="button" onClick={() => { onChange(t); setOpen(false); setQ(""); }} className="block w-full truncate px-2 py-1.5 text-left text-[12px] hover:bg-surface-2">{t.name} <span className="text-muted-foreground">{t.code}</span></button>)}
          {team && <button type="button" onClick={() => { onChange(null); setOpen(false); }} className="block w-full px-2 py-1.5 text-left text-[12px] text-destructive">Clear</button>}
        </div>
      )}
    </div>
  );
}

/** Manual override: for each team, still alive / out in round N / champion. */
function ManualResults({ st, manual, onSave }: { st: BracketStructure; manual: { won?: Record<string, string[]>; out?: Record<string, number> }; onSave: (m: { won: Record<string, string[]>; out: Record<string, number> }) => void }) {
  const teams = st.regions.flatMap((r) => r.slots.filter((t): t is BracketTeam => !!t));
  const total = totalRounds(st);
  const initial = (code: string) => {
    if (manual.out?.[code] !== undefined) return String(manual.out[code]);
    if ((manual.won?.[String(total - 1)] ?? []).includes(code)) return "champ";
    return "";
  };
  const [state, setState] = useState<Record<string, string>>(() => Object.fromEntries(teams.map((t) => [t.code, initial(t.code)])));
  const submit = () => {
    const won: Record<string, string[]> = {}, out: Record<string, number> = {};
    for (const [code, v] of Object.entries(state)) {
      if (!v) continue;
      const lastWon = v === "champ" ? total : Number(v);
      if (v !== "champ") out[code] = Number(v);
      for (let r = 0; r < lastWon; r++) (won[String(r)] ??= []).push(code);
    }
    onSave({ won, out });
  };
  return (
    <details className="rounded-lg border border-border p-2">
      <summary className="cursor-pointer text-[12px] font-semibold">Fix results by hand (only if the feed gets one wrong)</summary>
      <div className="mt-2 grid gap-1">
        {teams.map((t) => (
          <label key={t.code} className="flex items-center gap-2 text-[12px]">
            <span className="min-w-0 flex-1 truncate">{t.seed} · {t.name}</span>
            <select value={state[t.code] ?? ""} onChange={(e) => setState((s) => ({ ...s, [t.code]: e.target.value }))} className="h-7 rounded border border-border bg-surface-2 px-1 text-[11px]">
              <option value="">From the feed</option>
              {Array.from({ length: total }, (_, r) => <option key={r} value={String(r)}>Out in {roundName(st, r)}</option>)}
              <option value="champ">Champion</option>
            </select>
          </label>
        ))}
      </div>
      <Button size="sm" className="mt-2" onClick={submit}>Save results</Button>
    </details>
  );
}

/** Real-draft prospect boards for Mock the draft: ESPN import, or paste your own. */
function ProspectBoards() {
  const [sport, setSport] = useState<MockSport>("nfl");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<{ imported?: number; saved?: number }>) => {
    setBusy(true);
    try { const r = await fn(); toast.success(`${r.imported ?? r.saved ?? 0} prospects saved.`); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Didn't work."); }
    finally { setBusy(false); }
  };
  return (
    <section className="panel space-y-2 p-3">
      <p className="text-sm font-bold">Mock the draft — prospect boards</p>
      <p className="text-[11px] text-muted-foreground">The app pulls ESPN's board on its own when someone opens a mock. If ESPN doesn't have one yet, paste a board here: one prospect per line, best first, as "Name, POS, School".</p>
      <div className="flex gap-2">
        <select value={sport} onChange={(e) => setSport(e.target.value as MockSport)} className="h-9 flex-1 rounded-md border border-border bg-surface-2 px-2 text-sm">
          {MOCK_SPORTS.map((s) => <option key={s} value={s}>{MOCK_LABEL[s]}</option>)}
        </select>
        <Button size="sm" variant="outline" disabled={busy} onClick={() => void run(() => adminImportProspects({ data: { sport } }))}>Pull from ESPN</Button>
      </div>
      <textarea value={text} onChange={(e) => setText(e.target.value)} rows={6} placeholder={"Arch Manning, QB, Texas\nJeremiah Smith, WR, Ohio State"} className="w-full rounded-md border border-border bg-surface-2 p-2 font-mono text-[12px]" />
      <Button size="sm" disabled={busy || text.trim().length < 10} onClick={() => void run(() => adminSaveProspects({ data: { sport, text } }))}>Save pasted board</Button>
    </section>
  );
}
