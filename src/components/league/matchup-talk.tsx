import { askConfirm } from "@/components/confirm-host";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { MessageCircle, Send, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/lib/auth";
import { deleteMatchupTalk, listMatchupTalk, postMatchupTalk } from "@/lib/matchup-talk.functions";
import { LoadingLine } from "@/components/loading";

function ago(iso: string) {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 1) return "now";
  if (m < 60) return `${m}m`;
  const h = Math.round(m / 60);
  return h < 24 ? `${h}h` : `${Math.round(h / 24)}d`;
}

/** Head-to-head banter thread under a matchup. Visible to the league. */
export function MatchupTalk({ leagueId, week, homeTeamId }: { leagueId: string | null; week: number; homeTeamId: string }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [body, setBody] = useState("");
  const key = ["matchup-talk", leagueId, week, homeTeamId];
  const q = useQuery({
    queryKey: key,
    enabled: Boolean(leagueId && user),
    queryFn: () => listMatchupTalk({ data: { leagueId: leagueId!, week, homeTeamId } }),
    refetchInterval: 15_000,
    refetchIntervalInBackground: false,
  });
  const post = useMutation({
    mutationFn: (text: string) => postMatchupTalk({ data: { leagueId: leagueId!, week, homeTeamId, body: text } }),
    onSuccess: () => { setBody(""); void qc.invalidateQueries({ queryKey: key }); },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Could not post."),
  });
  const del = useMutation({
    mutationFn: (id: string) => deleteMatchupTalk({ data: { id } }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: key }),
  });
  if (!leagueId || !user) return null;
  const rows = q.data?.rows ?? [];

  return (
    <section className="mt-3 rounded-lg border border-border bg-surface-1 p-3">
      <h2 className="mb-2 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
        <MessageCircle className="h-3.5 w-3.5" /> Matchup talk
      </h2>
      {q.isLoading ? (
        <LoadingLine className="py-3 text-center text-xs text-muted-foreground">Loading…</LoadingLine>
      ) : rows.length === 0 ? (
        <p className="py-3 text-center text-xs text-muted-foreground">No talk yet. Say something to your opponent.</p>
      ) : (
        <ul className="max-h-72 space-y-1.5 overflow-y-auto">
          {rows.map((r) => (
            <li key={r.id} className={`flex ${r.user_id === q.data?.me ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[80%] rounded-xl px-2.5 py-1.5 ${r.user_id === q.data?.me ? "bg-primary/15" : "bg-surface-2"}`}>
                <p className="text-[10px] font-semibold text-muted-foreground">
                  {r.name} · {ago(r.created_at)}
                  {r.user_id === q.data?.me && (
                    <button type="button" aria-label="Delete message" className="ml-1.5 align-middle" onClick={async () => { if (await askConfirm({ title: "Delete this message?", confirmLabel: "Delete message", cancelLabel: "Keep it", destructive: true })) del.mutate(r.id); }}>
                      <Trash2 className="inline h-3 w-3" />
                    </button>
                  )}
                </p>
                <p className="whitespace-pre-wrap break-words text-sm">{r.body}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
      <form
        className="mt-2 flex gap-1.5"
        onSubmit={(e) => { e.preventDefault(); if (body.trim()) post.mutate(body.trim()); }}
      >
        <Input value={body} onChange={(e) => setBody(e.target.value)} maxLength={500} placeholder="Talk your talk…" className="h-9 text-sm" />
        <Button type="submit" size="icon" className="h-9 w-9 shrink-0" disabled={post.isPending || !body.trim()} aria-label="Send">
          <Send className="h-4 w-4" />
        </Button>
      </form>
    </section>
  );
}
