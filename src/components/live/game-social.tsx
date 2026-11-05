import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Eye, MessageCircle, Reply, Send, Trash2, Flag, UserRoundX, X } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth";
import {
  getGameSocial,
  postGameMessage,
  setGameWatching,
  reactGameMessage,
} from "@/lib/game-social.functions";
import { useBlockedUsers, submitReport } from "@/lib/moderation";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { UserAvatar } from "@/components/league/identity";
import { LoadingLine } from "@/components/loading";

export function GameSocial({
  sport,
  competition,
  gameId,
}: {
  sport: string;
  competition: string;
  gameId: string;
}) {
  const { user, profile } = useAuth();
  const qc = useQueryClient();
  const post = useServerFn(postGameMessage),
    watch = useServerFn(setGameWatching),
    react = useServerFn(reactGameMessage);
  const [expanded, setExpanded] = useState(false),
    [body, setBody] = useState(""),
    [busy, setBusy] = useState(false),
    [reply, setReply] = useState<{ id: string; name: string } | null>(null);
  const [older, setOlder] = useState<NonNullable<ReturnType<typeof queryData>>>([]);
  function queryData() {
    return query.data?.posts;
  }
  const key = ["game-social", user?.id, sport, competition, gameId];
  const scope = { sport, competition, gameId };
  const query = useQuery({
    queryKey: key,
    queryFn: () => getGameSocial({ data: scope }),
    enabled: Boolean(user),
    refetchInterval: expanded ? 10000 : 30000,
  });
  const blocked = useBlockedUsers(Boolean(user));
  const watching = query.data?.watchers.some((w) => w.user_id === user?.id) ?? false;
  const privacyAllows = profile?.activity_visibility !== "private";
  useEffect(() => {
    setOlder([]);
    setReply(null);
    setBody("");
  }, [sport, competition, gameId]);
  useEffect(() => {
    if (!watching) return;
    const timer = setInterval(() => {
      void watch({ data: { ...scope, watching: true } })
        .then(() => qc.invalidateQueries({ queryKey: key }))
        .catch(() => {});
    }, 5 * 60000);
    return () => clearInterval(timer);
  }, [watching, sport, competition, gameId, watch, qc]);
  if (!user)
    return (
      <section className="mt-4 border-t border-border py-4">
        <Button variant="outline" asChild>
          <Link to="/login">
            <MessageCircle />
            Sign in for game conversations
          </Link>
        </Button>
      </section>
    );
  const people = query.data?.people ?? [];
  const person = (id: string) => people.find((p) => p.user_id === id);
  const name = (id: string) => person(id)?.display_name || person(id)?.username || "Member";
  const posts = [...older, ...(query.data?.posts ?? [])]
    .filter(
      (p, i, all) => all.findIndex((x) => x.id === p.id) === i && !blocked.isBlocked(p.user_id),
    )
    .sort((a, b) => a.created_at.localeCompare(b.created_at));
  async function changeWatch() {
    try {
      await watch({ data: { ...scope, watching: !watching } });
      await qc.invalidateQueries({ queryKey: key });
    } catch {
      toast.error("Could not update watching status.");
    }
  }
  return (
    <section className="mt-4 border-t border-border pt-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button
          variant={expanded ? "secondary" : "ghost"}
          size="sm"
          onClick={() => setExpanded(!expanded)}
        >
          <MessageCircle />
          Conversation
        </Button>
        <Button
          variant={watching ? "secondary" : "outline"}
          size="sm"
          disabled={query.isLoading || query.isError}
          onClick={() => void changeWatch()}
        >
          <Eye />
          {watching ? "Watching · stop" : "I’m watching"}
        </Button>
      </div>
      {watching && !privacyAllows && (
        <p className="mt-2 text-xs text-muted-foreground">
          Your watching status is private.{" "}
          <Link to="/profile-privacy" className="text-primary underline">
            Privacy settings
          </Link>
        </p>
      )}
      {(query.data?.watchers ?? []).filter((w) => w.user_id !== user.id).length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-xs text-muted-foreground">Friends watching</span>
          {query.data?.watchers
            .filter((w) => w.user_id !== user.id)
            .map((w) => (
              <Link
                key={w.user_id}
                to="/people/$userId"
                params={{ userId: w.user_id }}
                title={name(w.user_id)}
              >
                <UserAvatar
                  name={name(w.user_id)}
                  path={person(w.user_id)?.avatar_path ?? null}
                  size={28}
                />
              </Link>
            ))}
        </div>
      )}
      {expanded && (
        <div className="mt-3">
          {query.isLoading ? (
            <LoadingLine className="py-4 text-sm text-muted-foreground">Loading conversation…</LoadingLine>
          ) : query.isError ? (
            <Button variant="outline" onClick={() => void query.refetch()}>
              Retry conversation
            </Button>
          ) : (
            <>
              {query.data?.posts.length === 30 && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={async () => {
                    const first = posts[0];
                    if (!first) return;
                    try {
                      const result = await getGameSocial({
                        data: { ...scope, before: first.created_at },
                      });
                      setOlder((current) => [...result.posts, ...current]);
                      qc.setQueryData(key, (current: typeof query.data) =>
                        current
                          ? {
                              ...current,
                              people: [
                                ...current.people,
                                ...result.people.filter(
                                  (p) => !current.people.some((x) => x.user_id === p.user_id),
                                ),
                              ],
                              reactions: [...current.reactions, ...result.reactions],
                            }
                          : current,
                      );
                    } catch {
                      toast.error("Could not load earlier messages.");
                    }
                  }}
                >
                  Earlier messages
                </Button>
              )}
              <div className="divide-y divide-border">
                {posts.length === 0 && (
                  <p className="py-6 text-center text-sm text-muted-foreground">
                    No conversation yet.
                  </p>
                )}
                {posts.map((p) => {
                  const reactions =
                    query.data?.reactions.filter((r) => r.message_id === p.id) ?? [];
                  const parent = posts.find((x) => x.id === p.reply_to_id);
                  return (
                    <article key={p.id} className="py-3">
                      <div className="flex items-center justify-between gap-2">
                        <Link
                          to="/people/$userId"
                          params={{ userId: p.user_id }}
                          className="flex min-w-0 items-center gap-2"
                        >
                          <UserAvatar
                            name={name(p.user_id)}
                            path={person(p.user_id)?.avatar_path ?? null}
                            size={30}
                          />
                          <span className="truncate text-xs font-semibold">{name(p.user_id)}</span>
                        </Link>
                        <time className="shrink-0 text-[10px] text-muted-foreground">
                          {new Date(p.created_at).toLocaleTimeString([], {
                            hour: "numeric",
                            minute: "2-digit",
                          })}
                        </time>
                      </div>
                      {parent && (
                        <p className="mt-2 truncate border-l-2 border-primary pl-2 text-xs text-muted-foreground">
                          {name(parent.user_id)}: {parent.body}
                        </p>
                      )}
                      <p className="mt-2 whitespace-pre-wrap break-words text-sm">{p.body}</p>
                      <div className="mt-2 flex flex-wrap items-center gap-1">
                        {["🔥", "👏", "😂", "👍"].map((emoji) => {
                          const mine = reactions.some(
                            (r) => r.emoji === emoji && r.user_id === user.id,
                          );
                          return (
                            <Button
                              key={emoji}
                              size="sm"
                              variant={mine ? "secondary" : "ghost"}
                              className="h-7 px-2 text-xs"
                              aria-label={`React ${emoji}`}
                              onClick={async () => {
                                try {
                                  await react({ data: { id: p.id, emoji, remove: mine } });
                                  await qc.invalidateQueries({ queryKey: key });
                                } catch {
                                  toast.error("Could not react.");
                                }
                              }}
                            >
                              {emoji}
                              <span>{reactions.filter((r) => r.emoji === emoji).length || ""}</span>
                            </Button>
                          );
                        })}
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-8 w-8"
                          title="Reply"
                          aria-label="Reply"
                          onClick={() => setReply({ id: p.id, name: name(p.user_id) })}
                        >
                          <Reply className="h-3.5 w-3.5" />
                        </Button>
                        {p.user_id === user.id ? (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            title="Delete message"
                            aria-label="Delete message"
                            onClick={async () => {
                              const { error } = await supabase
                                .from("game_conversations")
                                .delete()
                                .eq("id", p.id);
                              if (error) toast.error("Could not delete message.");
                              else {
                                setOlder((old) => old.filter((x) => x.id !== p.id));
                                await qc.invalidateQueries({ queryKey: key });
                              }
                            }}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        ) : (
                          <>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8"
                              title="Report spam or inappropriate content"
                              aria-label="Report message"
                              onClick={async () => {
                                try {
                                  await submitReport({
                                    reportedUserId: p.user_id,
                                    bodySnapshot: p.body,
                                    reason: "Something else",
                                    note: `Game conversation ${sport}/${competition}/${gameId}`,
                                  });
                                  toast.success("Report sent.");
                                } catch {
                                  toast.error("Could not send report.");
                                }
                              }}
                            >
                              <Flag className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8"
                              title="Block member"
                              aria-label="Block member"
                              onClick={() =>
                                blocked.block.mutate(p.user_id, {
                                  onSuccess: () => {
                                    void qc.invalidateQueries({ queryKey: ["game-social"] });
                                    toast.success("Member blocked.");
                                  },
                                })
                              }
                            >
                              <UserRoundX className="h-3.5 w-3.5" />
                            </Button>
                          </>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            </>
          )}
          <form
            className="mt-3 space-y-2 border-t border-border pt-3"
            onSubmit={async (e) => {
              e.preventDefault();
              if (busy || !body.trim()) return;
              setBusy(true);
              try {
                await post({ data: { ...scope, body, ...(reply ? { replyTo: reply.id } : {}) } });
                setBody("");
                setReply(null);
                await qc.invalidateQueries({ queryKey: key });
              } catch (e) {
                toast.error(e instanceof Error ? e.message : "Could not post.");
              } finally {
                setBusy(false);
              }
            }}
          >
            {reply && (
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                Replying to {reply.name}
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Cancel reply"
                  onClick={() => setReply(null)}
                >
                  <X />
                </Button>
              </div>
            )}
            <Textarea
              aria-label="Game message"
              placeholder="Join the conversation…"
              value={body}
              onChange={(e) => setBody(e.target.value)}
              maxLength={1000}
              className="min-h-20"
            />
            <div className="flex items-center justify-between">
              <span className="text-[10px] tabular-nums text-muted-foreground">
                {body.length}/1000
              </span>
              <Button size="sm" disabled={busy || !body.trim()} type="submit">
                <Send />
                Send
              </Button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
