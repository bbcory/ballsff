/**
 * League creator: "Move a league from Sleeper" (sleeper-import.server). Type a Sleeper username,
 * pick the league, confirm, and the new league opens with its settings, rosters, taxi squads, FAAB
 * and traded picks already in. Shows exactly what came over and what didn't.
 */
import { NOT_LOADED } from "@/lib/shown-error";
import { said } from "@/lib/shown-toasts";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowRightLeft } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { askConfirm } from "@/components/confirm-host";
import { importSleeperLeague } from "@/lib/engine.functions";
import { lookupSleeper } from "@/lib/lab.functions";

type Found = Awaited<ReturnType<typeof lookupSleeper>>;
type Done = Awaited<ReturnType<typeof importSleeperLeague>>;

export function SleeperImport({ onOpen }: { onOpen: (leagueId: string) => void }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [username, setUsername] = useState("");
  const [found, setFound] = useState<Found | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [done, setDone] = useState<Done | null>(null);

  const search = async () => {
    setBusy("search"); setError(""); setFound(null);
    try { setFound(await lookupSleeper({ data: { username } })); }
    catch (e) { setError(e instanceof Error ? (said(e.message, NOT_LOADED) as string) : "Couldn't reach Sleeper."); }
    finally { setBusy(null); }
  };
  const bring = async (id: string, name: string) => {
    if (!found) return;
    const ok = await askConfirm({ title: `Move ${name} over?`, description: "This makes a new league here with the same settings, teams and rosters. Nothing changes on Sleeper. You'll be commissioner.", confirmLabel: "Move it" });
    if (!ok) return;
    setBusy(id); setError("");
    try {
      const res = await importSleeperLeague({ data: { sleeperLeagueId: id, sleeperUserId: found.userId } });
      await qc.invalidateQueries({ queryKey: ["engine"] });
      setDone(res);
    } catch (e) { setError(e instanceof Error ? (said(e.message, NOT_LOADED) as string) : "The import didn't finish."); }
    finally { setBusy(null); }
  };

  if (done) {
    return (
      <div className="panel space-y-3 border-primary/40 p-4">
        <h2 className="text-sm font-bold uppercase tracking-wide">{done.name} is here</h2>
        <ul className="space-y-1 text-[13px]">
          <li>{done.teams} teams and {done.players} players copied over</li>
          {done.taxi > 0 && <li>{done.taxi} taxi squad players</li>}
          {done.picksMoved > 0 && <li>{done.picksMoved} traded rookie picks moved to their new owners</li>}
          <li>{done.state === "in_season" ? "Playing from this week" : "Came in after the regular season"}</li>
        </ul>
        {done.notes.length > 0 && (
          <div className="space-y-1.5 rounded-xl bg-surface-2 p-3 text-[12px] leading-snug text-muted-foreground">
            <p className="font-semibold text-foreground">Check these</p>
            {done.notes.map((n) => <p key={n}>{n}</p>)}
          </div>
        )}
        <p className="text-[12px] text-muted-foreground">Next: send your league the invite link. Each manager joins and claims his own team.</p>
        <Button className="h-11 w-full" onClick={() => onOpen(done.leagueId)}>Open the league</Button>
      </div>
    );
  }

  return (
    <div className="panel p-4">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex w-full items-center gap-3 text-left">
        <ArrowRightLeft className="h-4 w-4 shrink-0 text-primary" />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-bold uppercase tracking-wide">Move a league from Sleeper</span>
          <span className="block text-[12px] text-muted-foreground">Settings, rosters, taxi squads and traded picks come with it.</span>
        </span>
      </button>
      {open && (
        <div className="mt-3 space-y-3">
          <form onSubmit={(e) => { e.preventDefault(); void search(); }} className="flex gap-2">
            <Input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="Your Sleeper username" autoCapitalize="none" autoCorrect="off" className="h-11 flex-1" aria-label="Sleeper username" />
            <Button type="submit" className="h-11" disabled={busy === "search" || username.trim().length < 2}>{busy === "search" ? "Looking…" : "Find"}</Button>
          </form>
          {error && <p className="rounded-lg bg-destructive/10 px-3 py-2 text-xs text-destructive">{error}</p>}
          {found && found.leagues.length === 0 && <p className="text-xs text-muted-foreground">{found.displayName} isn't in any football leagues on Sleeper this season.</p>}
          {found && found.leagues.length > 0 && (
            <ul className="overflow-hidden rounded-xl border border-border">
              {found.leagues.map((l) => (
                <li key={l.id} className="flex items-center gap-2 border-b border-border/60 px-3 py-2.5 last:border-0">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-semibold">{l.name}</span>
                    <span className="block text-[11px] text-muted-foreground">{l.teams} teams{l.dynasty ? " · dynasty" : ""}</span>
                  </span>
                  <Button size="sm" variant="outline" className="h-9 text-xs" disabled={Boolean(busy)} onClick={() => void bring(l.id, l.name)}>{busy === l.id ? "Moving…" : "Move it"}</Button>
                </li>
              ))}
            </ul>
          )}
          <p className="text-[11px] leading-snug text-muted-foreground">Reads your public Sleeper league. No Sleeper password needed, and nothing is changed there. Past seasons and finished games don't come over.</p>
        </div>
      )}
    </div>
  );
}
