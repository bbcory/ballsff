import { useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Camera, Skull } from "lucide-react";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { PageHeader } from "@/components/league/page-header";
import { Button } from "@/components/ui/button";
import { useActiveLeague } from "@/lib/active-league";
import { useAuth } from "@/lib/auth";
import { shrinkImage } from "@/lib/images";
import { completePunishment, punishmentQuery, setPunishment, setPunishmentLoser, submitPunishmentProof } from "@/lib/punishment.functions";
import { LoadingLine } from "@/components/loading";

export const Route = createFileRoute("/_league/punishment")({
  head: () => ({
    meta: [
      { title: "Last Place — BB Sports" },
      { name: "description", content: "Your league's last-place punishment, who's in danger, and the Hall of Shame." },
      { property: "og:title", content: "Last Place — BB Sports" },
      { property: "og:description", content: "The punishment, the danger zone and the Hall of Shame." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PunishmentPage,
});

function PunishmentPage() {
  const { activeLeagueId } = useActiveLeague();
  const { user } = useAuth();
  const qc = useQueryClient();
  const q = useQuery(punishmentQuery(activeLeagueId));
  const save = useServerFn(setPunishment);
  const name = useServerFn(setPunishmentLoser);
  const proof = useServerFn(submitPunishmentProof);
  const complete = useServerFn(completePunishment);
  const [text, setText] = useState("");
  const [editing, setEditing] = useState(false);
  const [caption, setCaption] = useState("");
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);

  async function run(fn: () => Promise<unknown>, done: string) {
    setBusy(true);
    try {
      await fn();
      toast.success(done);
      await qc.invalidateQueries({ queryKey: ["punishment", activeLeagueId] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  async function upload(f: File) {
    if (!user || !activeLeagueId || !q.data) return;
    await run(async () => {
      const blob = await shrinkImage(f, 1280);
      const path = `${user.id}/punishment-${crypto.randomUUID()}.jpg`;
      const { error } = await supabase.storage.from("chat-images").upload(path, blob, { contentType: "image/jpeg" });
      if (error) throw new Error("Photo upload failed.");
      await proof({ data: { leagueId: activeLeagueId, season: q.data.season, path, caption } });
    }, "Proof posted");
  }

  const d = q.data;
  if (!activeLeagueId) return <PageHeader eyebrow="Last place" title="Punishment" />;
  if (q.isLoading || !d) return <><PageHeader eyebrow="Last place" title="Punishment" /><LoadingLine className="panel p-6 text-center text-sm text-muted-foreground">Loading…</LoadingLine></>;
  const cur = d.current;

  return (
    <>
      <PageHeader eyebrow={`${d.season} season`} title="Last Place" description="Finish last, pay up. The proof lives here forever." />

      <section className="panel mb-4 p-4">
        <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-muted-foreground"><Skull className="h-4 w-4" />The punishment</h2>
        {cur && !editing ? (
          <p className="mt-2 whitespace-pre-wrap text-base font-bold">{cur.description}</p>
        ) : !d.isCommish ? (
          <p className="mt-2 text-sm text-muted-foreground">The commissioner hasn't set one yet.</p>
        ) : null}
        {d.isCommish && (editing || !cur) && (
          <div className="mt-2 space-y-2">
            <textarea value={text} maxLength={500} rows={3} placeholder="e.g. Wear the other team's jersey to the draft party" onChange={(e) => setText(e.target.value)} className="w-full rounded-md border border-border bg-surface-2 p-2 text-sm" />
            <div className="flex gap-2">
              {cur && <Button variant="outline" onClick={() => setEditing(false)}>Cancel</Button>}
              <Button disabled={busy || text.trim().length < 3} onClick={() => void run(async () => { await save({ data: { leagueId: activeLeagueId, season: d.season, description: text } }); setEditing(false); }, "Punishment saved")}>Save</Button>
            </div>
          </div>
        )}
        {d.isCommish && cur && !editing && (
          <button type="button" className="mt-1 text-[11px] text-muted-foreground underline" onClick={() => { setText(cur.description); setEditing(true); }}>Edit</button>
        )}
      </section>

      {cur?.loserName ? (
        <section className="panel mb-4 border-destructive/40 p-4">
          <p className="text-xs font-bold uppercase tracking-widest text-destructive">Last place: {cur.loserName}</p>
          {cur.proofUrl ? (
            <figure className="mt-2">
              <img loading="lazy" decoding="async" src={cur.proofUrl} alt={`Proof from ${cur.loserName}`} className="max-h-96 w-full rounded-md object-contain" />
              {cur.proofCaption && <figcaption className="mt-1 text-xs text-muted-foreground">{cur.proofCaption}</figcaption>}
            </figure>
          ) : (
            <p className="mt-1 text-sm text-muted-foreground">Waiting on proof.</p>
          )}
          {cur.iAmLoser && (
            <div className="mt-3 space-y-2">
              <input value={caption} maxLength={300} placeholder="Caption (optional)" onChange={(e) => setCaption(e.target.value)} className="h-10 w-full rounded-md border border-border bg-surface-2 px-2 text-sm" />
              <input ref={file} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(f); e.target.value = ""; }} />
              <Button className="w-full" disabled={busy} onClick={() => file.current?.click()}><Camera className="mr-2 h-4 w-4" />{cur.proofUrl ? "Replace proof" : "Post proof"}</Button>
            </div>
          )}
          {d.isCommish && (
            <Button variant="outline" size="sm" className="mt-3" disabled={busy} onClick={() => void run(() => complete({ data: { leagueId: activeLeagueId, season: d.season, done: !cur.completedAt } }), cur.completedAt ? "Marked not done" : "Punishment served")}>
              {cur.completedAt ? "Served ✓ (undo)" : "Mark as served"}
            </Button>
          )}
        </section>
      ) : d.danger.length > 0 && (
        <section className="panel mb-4 p-4">
          <h2 className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Danger zone</h2>
          <ul className="mt-2 space-y-1.5">
            {d.danger.map((t, i) => (
              <li key={t.teamId} className="flex items-center gap-2 text-sm">
                <span className={`num w-6 text-xs font-bold ${i === 0 ? "text-destructive" : "text-muted-foreground"}`}>{t.seed}</span>
                <span className="min-w-0 flex-1 truncate font-semibold">{t.name}</span>
                <span className="num text-xs text-muted-foreground">{t.record} · {t.pointsFor} PF</span>
              </li>
            ))}
          </ul>
          {d.isCommish && cur && d.regularSeasonOver && (
            <Button className="mt-3 w-full" disabled={busy} onClick={() => void run(() => name({ data: { leagueId: activeLeagueId, season: d.season, teamId: d.danger[0]!.teamId } }), "Last place named")}>
              Name {d.danger[0]!.name} last place
            </Button>
          )}
        </section>
      )}

      {d.past.length > 0 && (
        <section className="panel p-4">
          <h2 className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Hall of Shame</h2>
          <div className="mt-2 space-y-3">
            {d.past.map((p) => (
              <article key={p.season} className="border-t border-border pt-3 first:border-0 first:pt-0">
                <p className="text-sm font-bold">{p.season}: {p.loserName}</p>
                <p className="text-xs text-muted-foreground">{p.description}{p.completedAt ? " · served" : ""}</p>
                {p.proofUrl && <img loading="lazy" decoding="async" src={p.proofUrl} alt={`${p.season} proof`} className="mt-2 max-h-64 rounded-md object-contain" />}
                {p.proofCaption && <p className="mt-1 text-[11px] text-muted-foreground">{p.proofCaption}</p>}
              </article>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
