import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { Check, X, UserPlus, Mail } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth";
import { getSocialInbox, respondMessage } from "@/lib/social.functions";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/league/identity";
import { LoadingLine } from "@/components/loading";
export function SocialInbox() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const respond = useServerFn(respondMessage);
  const [busy, setBusy] = useState<string | null>(null);
  const query = useQuery({
    queryKey: ["social-inbox", user?.id],
    queryFn: () => getSocialInbox(),
    enabled: Boolean(user),
    refetchInterval: 180_000,
  });
  const person = (id: string) => query.data?.people.find((p) => p.user_id === id);
  async function answer(id: string, accept: boolean) {
    setBusy(id);
    try {
      const result = await respond({ data: { id, accept } });
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["social-inbox"] }),
        qc.invalidateQueries({ queryKey: ["chat"] }),
        qc.invalidateQueries({ queryKey: ["contact-state"] }),
      ]);
      if (result.threadId)
        await navigate({ to: "/chat/$threadId", params: { threadId: result.threadId } });
      else toast.success("Request declined.");
    } catch {
      toast.error("Could not update this request.");
    } finally {
      setBusy(null);
    }
  }
  return (
    <div className="space-y-3">
      <section className="overflow-hidden rounded-2xl border border-border bg-surface">
        <h2 className="flex items-center gap-2 px-4 py-3 text-xs font-bold uppercase tracking-wider">
          <span className="grid size-7 place-items-center rounded-full bg-primary/15 text-primary"><Mail className="size-3.5" /></span>
          Message requests
          {(query.data?.requests.length ?? 0) > 0 && <span className="ml-auto rounded-full bg-primary px-2 py-0.5 text-[10px] text-primary-foreground">{query.data?.requests.length}</span>}
        </h2>
        <div className="px-4 pb-1 [&>article:last-child]:border-b-0">
        {query.isLoading ? (
          <LoadingLine className="pb-3 text-sm text-muted-foreground">Loading…</LoadingLine>
        ) : query.isError ? (
          <Button variant="outline" onClick={() => void query.refetch()}>
            Retry inbox
          </Button>
        ) : query.data?.requests.length === 0 ? (
          <p className="pb-3 text-sm text-muted-foreground">No requests right now.</p>
        ) : (
          query.data?.requests.map((r) => {
            const p = person(r.sender_id);
            const name = p?.display_name || p?.username || "Member";
            return (
              <article key={r.id} className="space-y-3 border-b border-t border-border py-4">
                <Link
                  to="/people/$userId"
                  params={{ userId: r.sender_id }}
                  className="flex items-center gap-3"
                >
                  <UserAvatar name={name} path={p?.avatar_path ?? null} />
                  <div>
                    <p className="text-sm font-semibold">{name}</p>
                    <p className="text-xs text-muted-foreground">@{p?.username}</p>
                  </div>
                </Link>
                <p className="whitespace-pre-wrap break-words text-sm">{r.body}</p>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    disabled={busy !== null}
                    onClick={() => void answer(r.id, true)}
                  >
                    <Check />
                    Accept
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy !== null}
                    onClick={() => void answer(r.id, false)}
                  >
                    <X />
                    Decline
                  </Button>
                </div>
              </article>
            );
          })
        )}
        </div>
      </section>
      <section className="overflow-hidden rounded-2xl border border-border bg-surface">
        <h2 className="flex items-center gap-2 px-4 py-3 text-xs font-bold uppercase tracking-wider">
          <span className="grid size-7 place-items-center rounded-full bg-primary/15 text-primary"><UserPlus className="size-3.5" /></span>
          New followers
        </h2>
        {(query.data?.events.filter((e) => e.kind === "follow").length ?? 0) === 0 && (
          <p className="px-4 pb-4 text-sm text-muted-foreground">No new followers.</p>
        )}
        <div className="divide-y divide-border border-t border-border empty:hidden">
        {query.data?.events
          .filter((e) => e.kind === "follow")
          .map((e) => {
            const p = person(e.actor_id);
            const name = p?.display_name || p?.username || "Member";
            return (
              <Link
                key={e.id}
                to="/people/$userId"
                params={{ userId: e.actor_id }}
                onClick={() => {
                  void supabase
                    .from("social_events")
                    .update({ read_at: new Date().toISOString() })
                    .eq("id", e.id);
                }}
                className={`flex items-center gap-3 px-4 py-3 ${!e.read_at ? "bg-primary/5" : ""}`}
              >
                <UserAvatar name={name} path={p?.avatar_path ?? null} />
                <span className="min-w-0 flex-1 text-sm">
                  <b>{name}</b> followed you
                </span>
                {!e.read_at ? <span className="h-2 w-2 shrink-0 rounded-full bg-primary" /> : <span className="text-xs text-muted-foreground">View</span>}
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
