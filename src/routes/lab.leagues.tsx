import { said } from "@/lib/shown-toasts";
import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Input } from "@/components/ui/input";
import { useLab } from "@/components/lab/lab-context";
import { Card, PageTitle, PlayerLine, PlayerPicker, Segmented, providerLabel } from "@/components/lab/lab-ui";
import { askConfirm } from "@/components/confirm-host";
import { getManualTeam, lookupSleeper, previewLeague, removeLabTeam, saveImportedLeague, saveManualTeam } from "@/lib/lab.functions";
import { DEFAULT_LAB_SCORING, SCORING_PRESETS, scoringKey, normalizeScoring, type LabPlayer, type LabScoring } from "@/lib/lab";

export const Route = createFileRoute("/lab/leagues")({
  head: () => ({
    meta: [
      { title: "My Leagues — Lab | BB Sports" },
      { name: "description", content: "Connect Sleeper, ESPN or MyFantasyLeague leagues, or type in your team, to get advice for your roster." },
      { property: "og:title", content: "My Leagues — Lab" },
      { property: "og:description", content: "Connect Sleeper, ESPN, MyFantasyLeague or a manual team." },
    ],
  }),
  component: LeaguesPage,
});

type Preview = { provider: "sleeper" | "espn" | "mfl"; leagueId: string; name: string; teams: { id: string; name: string; owner: string; size: number }[]; suggestedTeamId: string | null; unmatched: number; swid?: string | undefined; espnS2?: string | undefined; scoring?: LabScoring | undefined };

function LeaguesPage() {
  const { leagues, leagueKey, setLeagueKey } = useLab();
  const qc = useQueryClient();
  const remove = useServerFn(removeLabTeam);
  const [tab, setTab] = useState<"sleeper" | "espn" | "mfl" | "manual">("sleeper");
  const [editing, setEditing] = useState<string | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const done = (key: string, edited = false) => {
    void qc.invalidateQueries({ queryKey: ["lab", "leagues"] });
    void qc.invalidateQueries({ queryKey: ["lab", "league", key] });
    setLeagueKey(key);
    setEditing(null);
    toast.success(edited ? "Team updated" : "Team added — the Lab is now using it");
  };
  const removeLeague = async (key: string, name: string) => {
    const ok = await askConfirm({ title: `Remove ${name}?`, description: "It comes off your Lab leagues. Saved trades stay. You can add it again any time.", confirmLabel: "Remove", destructive: true });
    if (!ok) return;
    setRemoving(key);
    try {
      await remove({ data: { id: key.slice(4) } });
      if (leagueKey === key) setLeagueKey(null);
      await qc.invalidateQueries({ queryKey: ["lab", "leagues"] });
      toast.success(`${name} removed`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't remove that league.");
    } finally {
      setRemoving(null);
    }
  };
  return (
    <div>
      <PageTitle title="My leagues" sub="Your BB leagues show up automatically. Add outside leagues or a manual team here." />
      <Card title="Connected">
        {leagues.length === 0 && <p className="text-sm text-muted-foreground">Nothing yet.</p>}
        <div className="divide-y divide-border">
          {leagues.map((l) => (
            <div key={l.key} className="flex min-h-12 items-center gap-2">
              <button type="button" onClick={() => setLeagueKey(l.key)} className="min-w-0 flex-1 text-left">
                <span className="block truncate text-sm font-semibold">{l.name}</span>
                <span className="text-[11px] text-muted-foreground">{providerLabel(l.provider)}{l.teamName ? ` · ${l.teamName}` : ""}</span>
              </button>
              {l.provider === "manual" && (
                <button type="button" aria-label={`Edit ${l.name}`} onClick={() => { setEditing(l.key); setTab("manual"); }} className="flex h-9 w-9 items-center justify-center text-muted-foreground"><Pencil className="h-4 w-4" /></button>
              )}
              {l.key.startsWith("lab:") && (
                <button type="button" aria-label={`Remove ${l.name}`} disabled={removing === l.key} onClick={() => void removeLeague(l.key, l.name)} className="flex h-9 w-9 items-center justify-center text-muted-foreground disabled:opacity-50">{removing === l.key ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}</button>
              )}
            </div>
          ))}
        </div>
      </Card>
      <Segmented value={tab} onChange={(t) => { setTab(t); if (t !== "manual") setEditing(null); }} options={[{ value: "sleeper", label: "Sleeper" }, { value: "espn", label: "ESPN" }, { value: "mfl", label: "MFL" }, { value: "manual", label: editing ? "Edit team" : "Type it in" }]} />
      {tab === "sleeper" ? <SleeperImport onDone={done} /> : tab === "espn" ? <EspnImport onDone={done} /> : tab === "mfl" ? <MflImport onDone={done} /> : <ManualTeam key={editing ?? "new"} editKey={editing} onCancel={() => setEditing(null)} onDone={done} />}
      <p className="mt-2 text-[11px] text-muted-foreground">Outside leagues are private to you and refresh when you open them (at most every 15 minutes). We never ask for your passwords. Private ESPN leagues use two ESPN login cookies, kept in a locked table only our server can read and used only to read that league.</p>
      <p className="mt-1 text-[11px] text-muted-foreground">Yahoo and NFL.com aren't supported: Yahoo needs a sign-in approval BB Sports doesn't have yet, and NFL.com has no league data feed. Use "Type it in" for those teams.</p>
    </div>
  );
}

function PickTeam({ preview, onDone }: { preview: Preview; onDone: (key: string) => void }) {
  const save = useServerFn(saveImportedLeague);
  const [team, setTeam] = useState(preview.suggestedTeamId ?? "");
  const [busy, setBusy] = useState(false);
  return (
    <Card title={`Which team is yours? · ${preview.name}`}>
      <div className="grid gap-1">
        {preview.teams.map((t) => (
          <button key={t.id} type="button" onClick={() => setTeam(t.id)} className={`flex min-h-11 items-center justify-between rounded-xl px-3 text-left ${team === t.id ? "bg-lab/15 ring-1 ring-lab" : "bg-surface-2"}`}>
            <span className="min-w-0"><span className="block truncate text-sm font-semibold">{t.name}</span>{t.owner && <span className="text-[11px] text-muted-foreground">{t.owner}</span>}</span>
            <span className="text-[11px] text-muted-foreground">{t.size} players</span>
          </button>
        ))}
      </div>
      {preview.unmatched > 0 && <p className="mt-2 text-[11px] text-warning">{preview.unmatched} roster entries couldn't be matched (usually empty slots or retired players).</p>}
      <button type="button" disabled={!team || busy} onClick={() => { setBusy(true); void save({ data: { provider: preview.provider, leagueId: preview.leagueId, myTeamId: team, swid: preview.swid ?? null, espnS2: preview.espnS2 ?? null, scoring: preview.scoring ?? null } }).then((r) => onDone(r.key)).catch((e: Error) => toast.error(e.message)).finally(() => setBusy(false)); }} className="mt-3 flex h-11 w-full items-center justify-center rounded-xl bg-lab text-sm font-semibold text-lab-foreground disabled:opacity-50">
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Use this team"}
      </button>
    </Card>
  );
}

function SleeperImport({ onDone }: { onDone: (key: string) => void }) {
  const lookup = useServerFn(lookupSleeper);
  const prev = useServerFn(previewLeague);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [found, setFound] = useState<{ userId: string; leagues: { id: string; name: string; teams: number; dynasty: boolean }[] } | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const open = (id: string, userId: string | null) => { setBusy(true); void prev({ data: { provider: "sleeper", leagueId: id, sleeperUserId: userId } }).then((p) => setPreview({ ...p, provider: "sleeper" })).catch((e: Error) => toast.error(e.message)).finally(() => setBusy(false)); };
  if (preview) return <PickTeam preview={preview} onDone={onDone} />;
  return (
    <Card title="Connect Sleeper">
      <form onSubmit={(e) => { e.preventDefault(); if (/^\d{8,}$/.test(name.trim())) { open(name.trim(), null); return; } setBusy(true); void lookup({ data: { username: name } }).then(setFound).catch((e: Error) => toast.error(e.message)).finally(() => setBusy(false)); }} className="flex gap-2">
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Sleeper username or league ID" className="h-11" />
        <button type="submit" disabled={busy || !name.trim()} className="h-11 shrink-0 rounded-xl bg-lab px-4 text-sm font-semibold text-lab-foreground disabled:opacity-50">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Find"}</button>
      </form>
      {found && (
        <div className="mt-3 grid gap-1">
          {found.leagues.length === 0 && <p className="text-sm text-muted-foreground">No football leagues this season.</p>}
          {found.leagues.map((l) => (
            <button key={l.id} type="button" onClick={() => open(l.id, found.userId)} className="flex min-h-11 items-center justify-between rounded-xl bg-surface-2 px-3 text-left">
              <span className="truncate text-sm font-semibold">{l.name}</span>
              <span className="text-[11px] text-muted-foreground">{l.teams} teams{l.dynasty ? " · dynasty" : ""}</span>
            </button>
          ))}
        </div>
      )}
    </Card>
  );
}

function EspnImport({ onDone }: { onDone: (key: string) => void }) {
  const prev = useServerFn(previewLeague);
  const [val, setVal] = useState("");
  const [swid, setSwid] = useState("");
  const [s2, setS2] = useState("");
  const [cookies, setCookies] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  if (preview) return <PickTeam preview={preview} onDone={onDone} />;
  const withCookies = cookies && swid.trim() && s2.trim();
  return (
    <Card title="Connect ESPN">
      <form onSubmit={(e) => {
        e.preventDefault(); setBusy(true); setErr(null);
        const cred = withCookies ? { swid: swid.trim(), espnS2: s2.trim() } : {};
        void prev({ data: { provider: "espn", leagueId: val, ...cred } })
          .then((p) => setPreview({ ...p, provider: "espn", ...(withCookies ? { swid: swid.trim(), espnS2: s2.trim() } : {}) }))
          .catch((e: Error) => { setErr((said(e.message) as string)); if (/private|cookies/i.test(e.message)) setCookies(true); })
          .finally(() => setBusy(false));
      }} className="grid gap-2">
        <div className="flex gap-2">
          <Input value={val} onChange={(e) => setVal(e.target.value)} placeholder="ESPN league link or ID" className="h-11" />
          <button type="submit" disabled={busy || !val.trim() || (cookies && !withCookies)} className="h-11 shrink-0 rounded-xl bg-lab px-4 text-sm font-semibold text-lab-foreground disabled:opacity-50">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Find"}</button>
        </div>
        {cookies && (
          <div className="grid gap-2 rounded-xl border border-border bg-surface-2/50 p-2.5">
            <p className="text-[12px] font-semibold">Private league: ESPN login cookies</p>
            <Input type="password" autoComplete="off" value={swid} onChange={(e) => setSwid(e.target.value)} placeholder="SWID {XXXXXXXX-...}" className="h-10" />
            <Input type="password" autoComplete="off" value={s2} onChange={(e) => setS2(e.target.value)} placeholder="espn_s2" className="h-10" />
            <p className="text-[11px] text-muted-foreground">On a computer, sign in at espn.com, open your browser's developer tools → Application (or Storage) → Cookies → espn.com, and copy the values named <b>SWID</b> and <b>espn_s2</b>. They're kept in a locked table only our server can read, used only to read this league, and deleted when you remove it.</p>
          </div>
        )}
      </form>
      {err && <p className="mt-2 text-sm text-destructive">{err}</p>}
      <p className="mt-2 text-[11px] text-muted-foreground">Open your league on ESPN and copy the link (it contains <b>leagueId=</b>). {!cookies && <button type="button" onClick={() => setCookies(true)} className="font-semibold text-lab">Private league?</button>}</p>
    </Card>
  );
}

function MflImport({ onDone }: { onDone: (key: string) => void }) {
  const prev = useServerFn(previewLeague);
  const [val, setVal] = useState("");
  const [preset, setPreset] = useState("ppr");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  if (preview) return <PickTeam preview={preview} onDone={onDone} />;
  const scoring = normalizeScoring({ ...DEFAULT_LAB_SCORING, ...(SCORING_PRESETS.find((s) => s.key === preset)?.scoring ?? {}) });
  return (
    <Card title="Connect MyFantasyLeague">
      <form onSubmit={(e) => { e.preventDefault(); setBusy(true); setErr(null); void prev({ data: { provider: "mfl", leagueId: val, scoring } }).then((p) => setPreview({ ...p, provider: "mfl", scoring })).catch((e: Error) => setErr((said(e.message) as string))).finally(() => setBusy(false)); }} className="grid gap-2">
        <div className="flex gap-2">
          <Input value={val} onChange={(e) => setVal(e.target.value)} placeholder="MFL league link or ID" className="h-11" />
          <button type="submit" disabled={busy || !val.trim()} className="h-11 shrink-0 rounded-xl bg-lab px-4 text-sm font-semibold text-lab-foreground disabled:opacity-50">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Find"}</button>
        </div>
        <div className="flex gap-1 overflow-x-auto">{SCORING_PRESETS.map((s) => <button key={s.key} type="button" onClick={() => setPreset(s.key)} className={`h-8 shrink-0 rounded-full border px-3 text-xs font-semibold ${preset === s.key ? "border-lab bg-lab/15 text-lab" : "border-border text-muted-foreground"}`}>{s.label}</button>)}</div>
      </form>
      {err && <p className="mt-2 text-sm text-destructive">{err}</p>}
      <p className="mt-2 text-[11px] text-muted-foreground">Copy your league's link from MyFantasyLeague (it contains <b>L=</b> and a 5-digit number). Pick the scoring closest to your league's — MFL scoring rules vary too much to read automatically. Public leagues only.</p>
    </Card>
  );
}

function ManualTeam({ onDone, editKey, onCancel }: { onDone: (key: string, edited?: boolean) => void; editKey: string | null; onCancel: () => void }) {
  const save = useServerFn(saveManualTeam);
  const load = useServerFn(getManualTeam);
  const { byId, pool } = useLab();
  const [name, setName] = useState("My team");
  const [preset, setPreset] = useState("ppr");
  const [teams, setTeams] = useState(12);
  const [players, setPlayers] = useState<LabPlayer[]>([]);
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState<{ id: string; playerIds: string[] } | null>(null);
  const editId = editKey?.startsWith("lab:") ? editKey.slice(4) : null;
  // Editing: fill the form from the saved team once the player list is in.
  useEffect(() => {
    if (!editId) return;
    let live = true;
    void load({ data: { id: editId } }).then((t) => {
      if (!live) return;
      setName(t.name);
      if (t.scoring) {
        const key = SCORING_PRESETS.find((p) => scoringKey(normalizeScoring({ ...p.scoring, teams: t.scoring!.teams })) === scoringKey(normalizeScoring(t.scoring)))?.key;
        if (key) setPreset(key);
        setTeams(t.scoring.teams);
      }
      setLoaded({ id: t.id, playerIds: t.playerIds });
    }).catch((e: Error) => toast.error(e.message));
    return () => { live = false; };
  }, [editId, load]);
  useEffect(() => {
    if (loaded && pool) setPlayers(loaded.playerIds.map((id) => byId.get(id)).filter((p): p is LabPlayer => Boolean(p)));
  }, [loaded, pool, byId]);
  const scoring = { ...DEFAULT_LAB_SCORING, ...(SCORING_PRESETS.find((s) => s.key === preset)?.scoring ?? {}), teams };
  if (editId && !loaded) return <Card title="Edit your team"><div className="flex justify-center py-6"><Loader2 className="h-5 w-5 animate-spin text-lab" /></div></Card>;
  return (
    <Card title={editId ? "Edit your team" : "Type in your team"} right={editId ? <button type="button" onClick={onCancel} className="text-[11px] font-semibold text-muted-foreground">Cancel</button> : undefined}>
      <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Team name" className="mb-2 h-11" />
      <div className="mb-2 flex gap-1 overflow-x-auto">{SCORING_PRESETS.map((s) => <button key={s.key} type="button" onClick={() => setPreset(s.key)} className={`h-8 shrink-0 rounded-full border px-3 text-xs font-semibold ${preset === s.key ? "border-lab bg-lab/15 text-lab" : "border-border text-muted-foreground"}`}>{s.label}</button>)}</div>
      <label className="mb-2 flex items-center justify-between text-sm">League size
        <select value={teams} onChange={(e) => setTeams(Number(e.target.value))} className="h-9 rounded-lg border border-border bg-surface-2 px-2 text-sm">{[8, 10, 12, 14, 16].map((n) => <option key={n} value={n}>{n} teams</option>)}</select>
      </label>
      <div className="divide-y divide-border">{players.map((p) => <PlayerLine key={p.id} p={p} onRemove={() => setPlayers(players.filter((x) => x.id !== p.id))} />)}</div>
      <div className="mt-2"><PlayerPicker label={`Add players (${players.length})`} exclude={new Set(players.map((p) => p.id))} onPick={(p) => setPlayers([...players, p])} /></div>
      <button type="button" disabled={players.length < 3 || busy} onClick={() => { setBusy(true); void save({ data: { ...(editId ? { id: editId } : {}), name, playerIds: players.map((p) => p.id), scoring } }).then((r) => onDone(r.key, Boolean(editId))).catch((e: Error) => toast.error(e.message)).finally(() => setBusy(false)); }} className="mt-3 flex h-11 w-full items-center justify-center rounded-xl bg-lab text-sm font-semibold text-lab-foreground disabled:opacity-50">
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : editId ? "Save changes" : "Save team"}
      </button>
    </Card>
  );
}
