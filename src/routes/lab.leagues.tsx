import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Input } from "@/components/ui/input";
import { useLab } from "@/components/lab/lab-context";
import { Card, PageTitle, PlayerLine, PlayerPicker, Segmented, providerLabel } from "@/components/lab/lab-ui";
import { lookupSleeper, previewLeague, removeLabTeam, saveImportedLeague, saveManualTeam } from "@/lib/lab.functions";
import { DEFAULT_LAB_SCORING, SCORING_PRESETS, type LabPlayer } from "@/lib/lab";

export const Route = createFileRoute("/lab/leagues")({
  head: () => ({
    meta: [
      { title: "My Leagues — Lab | BB Sports" },
      { name: "description", content: "Connect Sleeper or ESPN leagues, or type in your team, to get advice for your roster." },
      { property: "og:title", content: "My Leagues — Lab" },
      { property: "og:description", content: "Connect Sleeper, ESPN or a manual team." },
    ],
  }),
  component: LeaguesPage,
});

type Preview = { provider: "sleeper" | "espn"; leagueId: string; name: string; teams: { id: string; name: string; owner: string; size: number }[]; suggestedTeamId: string | null; unmatched: number };

function LeaguesPage() {
  const { leagues, setLeagueKey } = useLab();
  const qc = useQueryClient();
  const remove = useServerFn(removeLabTeam);
  const [tab, setTab] = useState<"sleeper" | "espn" | "manual">("sleeper");
  const done = (key: string) => {
    void qc.invalidateQueries({ queryKey: ["lab", "leagues"] });
    setLeagueKey(key);
    toast.success("Team added — the Lab is now using it");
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
              {l.key.startsWith("lab:") && (
                <button type="button" aria-label="Remove" onClick={() => void remove({ data: { id: l.key.slice(4) } }).then(() => qc.invalidateQueries({ queryKey: ["lab", "leagues"] }))} className="flex h-9 w-9 items-center justify-center text-muted-foreground"><Trash2 className="h-4 w-4" /></button>
              )}
            </div>
          ))}
        </div>
      </Card>
      <Segmented value={tab} onChange={setTab} options={[{ value: "sleeper", label: "Sleeper" }, { value: "espn", label: "ESPN" }, { value: "manual", label: "Type it in" }]} />
      {tab === "sleeper" ? <SleeperImport onDone={done} /> : tab === "espn" ? <EspnImport onDone={done} /> : <ManualTeam onDone={done} />}
      <p className="mt-2 text-[11px] text-muted-foreground">Outside leagues are private to you and refresh when you open them (at most every 15 minutes). We only read public league data — never your passwords.</p>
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
      <button type="button" disabled={!team || busy} onClick={() => { setBusy(true); void save({ data: { provider: preview.provider, leagueId: preview.leagueId, myTeamId: team } }).then((r) => onDone(r.key)).catch((e: Error) => toast.error(e.message)).finally(() => setBusy(false)); }} className="mt-3 flex h-11 w-full items-center justify-center rounded-xl bg-lab text-sm font-semibold text-lab-foreground disabled:opacity-50">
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
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  if (preview) return <PickTeam preview={preview} onDone={onDone} />;
  return (
    <Card title="Connect ESPN">
      <form onSubmit={(e) => { e.preventDefault(); setBusy(true); setErr(null); void prev({ data: { provider: "espn", leagueId: val } }).then((p) => setPreview({ ...p, provider: "espn" })).catch((e: Error) => setErr(e.message)).finally(() => setBusy(false)); }} className="flex gap-2">
        <Input value={val} onChange={(e) => setVal(e.target.value)} placeholder="ESPN league link or ID" className="h-11" />
        <button type="submit" disabled={busy || !val.trim()} className="h-11 shrink-0 rounded-xl bg-lab px-4 text-sm font-semibold text-lab-foreground disabled:opacity-50">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Find"}</button>
      </form>
      {err && <p className="mt-2 text-sm text-destructive">{err}</p>}
      <p className="mt-2 text-[11px] text-muted-foreground">Open your league on ESPN and copy the link (it contains <b>leagueId=</b>). Private leagues must be set to "viewable to public" by the league manager.</p>
    </Card>
  );
}

function ManualTeam({ onDone }: { onDone: (key: string) => void }) {
  const save = useServerFn(saveManualTeam);
  const [name, setName] = useState("My team");
  const [preset, setPreset] = useState("ppr");
  const [teams, setTeams] = useState(12);
  const [players, setPlayers] = useState<LabPlayer[]>([]);
  const [busy, setBusy] = useState(false);
  const scoring = { ...DEFAULT_LAB_SCORING, ...(SCORING_PRESETS.find((s) => s.key === preset)?.scoring ?? {}), teams };
  return (
    <Card title="Type in your team">
      <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Team name" className="mb-2 h-11" />
      <div className="mb-2 flex gap-1 overflow-x-auto">{SCORING_PRESETS.map((s) => <button key={s.key} type="button" onClick={() => setPreset(s.key)} className={`h-8 shrink-0 rounded-full border px-3 text-xs font-semibold ${preset === s.key ? "border-lab bg-lab/15 text-lab" : "border-border text-muted-foreground"}`}>{s.label}</button>)}</div>
      <label className="mb-2 flex items-center justify-between text-sm">League size
        <select value={teams} onChange={(e) => setTeams(Number(e.target.value))} className="h-9 rounded-lg border border-border bg-surface-2 px-2 text-sm">{[8, 10, 12, 14, 16].map((n) => <option key={n} value={n}>{n} teams</option>)}</select>
      </label>
      <div className="divide-y divide-border">{players.map((p) => <PlayerLine key={p.id} p={p} onRemove={() => setPlayers(players.filter((x) => x.id !== p.id))} />)}</div>
      <div className="mt-2"><PlayerPicker label={`Add players (${players.length})`} exclude={new Set(players.map((p) => p.id))} onPick={(p) => setPlayers([...players, p])} /></div>
      <button type="button" disabled={players.length < 3 || busy} onClick={() => { setBusy(true); void save({ data: { name, playerIds: players.map((p) => p.id), scoring } }).then((r) => onDone(r.key)).catch((e: Error) => toast.error(e.message)).finally(() => setBusy(false)); }} className="mt-3 flex h-11 w-full items-center justify-center rounded-xl bg-lab text-sm font-semibold text-lab-foreground disabled:opacity-50">
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save team"}
      </button>
    </Card>
  );
}
