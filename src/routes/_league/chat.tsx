import { useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { ImagePlus, Send, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { useMyLeagueTeam } from "@/lib/league-hooks";
import { useLeaguePresence } from "@/lib/presence";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/league/page-header";

export const Route = createFileRoute("/_league/chat")({
  head: () => ({
    meta: [
      { title: "League Chat — BB Fantasy" },
      { name: "description", content: "Talk trash with the BB Fantasy group chat." },
      { property: "og:title", content: "League Chat — BB Fantasy" },
      { property: "og:description", content: "The BB Fantasy group chat." },
    ],
  }),
  component: ChatPage,
});

type Message = {
  id: string;
  user_id: string;
  display_name: string;
  team_name: string;
  body: string;
  image_path: string | null;
  created_at: string;
};

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

function ChatPage() {
  const { user, profile, isCommish } = useAuth();
  const { isOnline } = useLeaguePresence();
  const myTeam = useMyLeagueTeam();
  const [messages, setMessages] = useState<Message[]>([]);
  const [imageUrls, setImageUrls] = useState<Record<string, string>>({});
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const teamName = myTeam.team?.name ?? "";

  useEffect(() => {
    let active = true;
    void supabase
      .from("chat_messages")
      .select("*")
      .order("created_at", { ascending: true })
      .limit(200)
      .then(({ data }) => {
        if (active) setMessages((data ?? []) as Message[]);
      });

    const channel = supabase
      .channel("league-chat")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "chat_messages" },
        (payload) => setMessages((prev) => [...prev, payload.new as Message]),
      )
      .on(
        "postgres_changes",
        { event: "DELETE", schema: "public", table: "chat_messages" },
        (payload) =>
          setMessages((prev) => prev.filter((m) => m.id !== (payload.old as Message).id)),
      )
      .subscribe();

    return () => {
      active = false;
      void supabase.removeChannel(channel);
    };
  }, []);

  const pendingPaths = useMemo(
    () => messages.map((m) => m.image_path).filter((p): p is string => !!p && !imageUrls[p]),
    [messages, imageUrls],
  );

  useEffect(() => {
    if (pendingPaths.length === 0) return;
    let active = true;
    void supabase.storage
      .from("chat-images")
      .createSignedUrls(pendingPaths, 60 * 60)
      .then(({ data }) => {
        if (!active || !data) return;
        setImageUrls((prev) => {
          const next = { ...prev };
          data.forEach((d) => {
            if (d.path && d.signedUrl) next[d.path] = d.signedUrl;
          });
          return next;
        });
      });
    return () => {
      active = false;
    };
  }, [pendingPaths]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [messages.length]);

  const send = async (imagePath?: string) => {
    const text = body.trim();
    if (!user || (!text && !imagePath)) return;
    setSending(true);
    const { error } = await supabase.from("chat_messages").insert({
      user_id: user.id,
      display_name: profile?.display_name ?? profile?.username ?? "Member",
      team_name: teamName,
      body: text,
      image_path: imagePath ?? null,
    });
    if (error) toast.error("Message didn't send.");
    else setBody("");
    setSending(false);
  };

  const onPickImage = async (file: File) => {
    if (!user) return;
    if (file.size > MAX_IMAGE_BYTES) {
      toast.error("That photo is too big (10 MB max).");
      return;
    }
    setSending(true);
    const ext = file.name.split(".").pop()?.toLowerCase() ?? "jpg";
    const path = `${user.id}/${crypto.randomUUID()}.${ext}`;
    const { error } = await supabase.storage.from("chat-images").upload(path, file, {
      contentType: file.type || "image/jpeg",
    });
    setSending(false);
    if (error) {
      toast.error("Photo upload failed.");
      return;
    }
    await send(path);
  };

  const remove = async (id: string) => {
    const { error } = await supabase.from("chat_messages").delete().eq("id", id);
    if (error) toast.error("Couldn't delete that.");
    else setMessages((prev) => prev.filter((m) => m.id !== id));
  };

  return (
    <div className="flex min-h-[70vh] flex-col">
      <PageHeader title="League Chat" description="Everyone in the league can see this." />

      <div className="mt-4 flex-1 space-y-3">
        {messages.length === 0 && (
          <p className="rounded-xl border border-border bg-surface-1 p-4 text-sm text-muted-foreground">
            Nothing here yet. Say something.
          </p>
        )}
        {messages.map((m) => {
          const mine = m.user_id === user?.id;
          return (
            <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
              <div
                className={`max-w-[80%] rounded-2xl border px-3 py-2 ${
                  mine ? "border-primary/40 bg-primary/15" : "border-border bg-surface-1"
                }`}
              >
                <div className="flex items-center gap-2">
                  <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                    {isOnline(m.user_id) && (
                      <span
                        aria-label="Online now"
                        className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500"
                      />
                    )}
                    {m.display_name}
                    {m.team_name ? ` · ${m.team_name}` : ""}
                  </span>
                  {(mine || isCommish) && (
                    <button
                      type="button"
                      aria-label="Delete message"
                      onClick={() => void remove(m.id)}
                      className="text-muted-foreground"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  )}
                </div>
                {m.image_path && imageUrls[m.image_path] && (
                  <img
                    src={imageUrls[m.image_path]}
                    alt="Shared by a league member"
                    loading="lazy"
                    className="mt-2 max-h-64 w-full rounded-lg object-cover"
                  />
                )}
                {m.body && <p className="mt-1 whitespace-pre-wrap text-sm">{m.body}</p>}
                <span className="mt-1 block text-[10px] text-muted-foreground">
                  {new Date(m.created_at).toLocaleString([], {
                    month: "short",
                    day: "numeric",
                    hour: "numeric",
                    minute: "2-digit",
                  })}
                </span>
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      <div className="sticky bottom-[calc(4.25rem+env(safe-area-inset-bottom))] mt-4 flex items-end gap-2 rounded-2xl border border-border bg-surface-1 p-2">
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void onPickImage(file);
            e.target.value = "";
          }}
        />
        <button
          type="button"
          aria-label="Add a photo"
          onClick={() => fileRef.current?.click()}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border bg-surface-2 text-muted-foreground"
        >
          <ImagePlus className="h-4 w-4" />
        </button>
        <textarea
          value={body}
          rows={1}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Message the league…"
          className="max-h-32 min-h-10 flex-1 resize-none rounded-xl border border-border bg-surface-2 px-3 py-2 text-sm outline-none"
        />
        <Button
          size="icon"
          className="h-10 w-10 shrink-0"
          disabled={sending || !body.trim()}
          onClick={() => void send()}
          aria-label="Send message"
        >
          <Send className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
