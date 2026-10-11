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
    refetchInterval: 30000,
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
    <div className="space-y-5">
      <section>
        <h2 className="flex items-center gap-2 border-b border-border pb-3 text-sm font-bold">
          <Mail className="h-4 w-4 text-primary" />
          Message requests{" "}
          <span className="text-muted-foreground">{query.data?.requests.length ?? 0}</span>
        </h2>
        {query.isLoading ? (
          <p className="py-6 text-sm text-muted-foreground">Loading requests…</p>
        ) : query.isError ? (
          <Button variant="outline" onClick={() => void query.refetch()}>
            Retry inbox
          </Button>
        ) : query.data?.requests.length === 0 ? (
          <p className="py-6 text-sm text-muted-foreground">No message requests.</p>
        ) : (
          query.data?.requests.map((r) => {
            const p = person(r.sender_id);
            const name = p?.display_name || p?.username || "Member";
            return (
              <article key={r.id} className="space-y-3 border-b border-border py-4">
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
      </section>
      <section>
        <h2 className="border-b border-border pb-3 text-sm font-bold">Connections</h2>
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
                className="flex items-center gap-3 border-b border-border py-3"
              >
                <UserAvatar name={name} path={p?.avatar_path ?? null} />
                <span className="min-w-0 flex-1 text-sm">
                  <b>{name}</b> followed you
                </span>
                <UserPlus className="h-4 w-4 text-primary" />
                {!e.read_at && <span className="h-2 w-2 rounded-full bg-primary" />}
              </Link>
            );
          })}
      </section>
    </div>
  );
}
