import { createFileRoute } from "@tanstack/react-router";
import { under100 } from "@/lib/percents";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { Card, Loading, PageTitle } from "@/components/lab/lab-ui";

export const Route = createFileRoute("/lab/polls")({
  head: () => ({
    meta: [
      { title: "Friend Polls — Lab | BB Sports" },
      { name: "description", content: "Vote on your friends' start/sit and trade questions, and see how they voted on yours." },
      { property: "og:title", content: "Friend Polls — Lab" },
      { property: "og:description", content: "Start/sit and trade votes with your friends." },
    ],
  }),
  component: PollsPage,
});

interface PollRow { id: string; owner_id: string; kind: string; question: string; options: string[]; closes_at: string; created_at: string }

function PollsPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["lab", "polls"],
    queryFn: async () => {
      const { data: polls } = await supabase.from("lab_polls").select("*").order("created_at", { ascending: false }).limit(40);
      const list = (polls ?? []) as unknown as PollRow[];
      const ids = list.map((p) => p.id);
      const owners = [...new Set(list.map((p) => p.owner_id))];
      const [{ data: votes }, { data: people }] = await Promise.all([
        ids.length ? supabase.from("lab_poll_votes").select("poll_id, user_id, option_index").in("poll_id", ids) : Promise.resolve({ data: [] as { poll_id: string; user_id: string; option_index: number }[] }),
        owners.length ? supabase.from("profiles").select("user_id, display_name, username").in("user_id", owners) : Promise.resolve({ data: [] as { user_id: string; display_name: string | null; username: string | null }[] }),
      ]);
      const names = new Map((people ?? []).map((p) => [p.user_id, p.display_name || p.username || "Friend"]));
      return list.map((p) => ({ ...p, owner: names.get(p.owner_id) ?? "Friend", votes: (votes ?? []).filter((v) => v.poll_id === p.id) }));
    },
    refetchInterval: 30_000,
  });
  const vote = async (pollId: string, idx: number) => {
    if (!user) return;
    const { error } = await supabase.from("lab_poll_votes").upsert({ poll_id: pollId, user_id: user.id, option_index: idx }, { onConflict: "poll_id,user_id" });
    if (error) toast.error("Voting is closed or not allowed.");
    void qc.invalidateQueries({ queryKey: ["lab", "polls"] });
  };
  if (q.isLoading) return <Loading standalone />;
  if (q.error) return <Loading error="Couldn't load polls." onRetry={() => void q.refetch()} />;
  const polls = q.data ?? [];
  return (
    <div>
      <PageTitle title="Friend polls" sub="Ask from Start/Sit or Trade. Only your friends can see and vote." />
      {polls.length === 0 && <p className="py-8 text-center text-sm text-muted-foreground">No polls yet. Use "Ask friends" on a start/sit or trade check.</p>}
      {polls.map((p) => {
        const mine = p.owner_id === user?.id;
        const open = new Date(p.closes_at).getTime() > Date.now();
        const myVote = p.votes.find((v) => v.user_id === user?.id)?.option_index;
        const total = p.votes.length;
        const showResults = mine || myVote !== undefined || !open;
        const shares = under100(p.options.map((_, i) => (total ? (p.votes.filter((v) => v.option_index === i).length / total) * 100 : 0)));
        return (
          <Card key={p.id} title={`${mine ? "You" : p.owner} · ${open ? "open" : "closed"}`} right={mine ? <button type="button" aria-label="Delete poll" onClick={() => void supabase.from("lab_polls").delete().eq("id", p.id).then(() => qc.invalidateQueries({ queryKey: ["lab", "polls"] }))} className="text-muted-foreground"><Trash2 className="h-4 w-4" /></button> : null}>
            <p className="mb-2 text-sm font-semibold">{p.question}</p>
            <div className="grid gap-1.5">
              {p.options.map((o, i) => {
                const n = p.votes.filter((v) => v.option_index === i).length;
                const pct = shares[i]!;
                return (
                  <button key={i} type="button" disabled={mine || !open} onClick={() => void vote(p.id, i)} className={`relative h-11 overflow-hidden rounded-xl border text-left ${myVote === i ? "border-lab" : "border-border"} disabled:cursor-default`}>
                    {showResults && <span className="absolute inset-y-0 left-0 bg-lab/20" style={{ width: `${pct}%` }} />}
                    <span className="relative flex h-full items-center justify-between px-3 text-sm"><span className="font-medium">{o}</span>{showResults && <span className="text-xs tabular-nums text-muted-foreground">{pct}% · {n}</span>}</span>
                  </button>
                );
              })}
            </div>
            <p className="mt-1.5 text-[11px] text-muted-foreground">{total} vote{total === 1 ? "" : "s"} · closes {new Date(p.closes_at).toLocaleString([], { weekday: "short", hour: "numeric", minute: "2-digit" })}</p>
          </Card>
        );
      })}
    </div>
  );
}
