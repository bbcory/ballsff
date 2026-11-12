/**
 * Share anything into chats. openShare() (or <ShareButton>) opens one sheet,
 * mounted once in the root layout: a preview of the card, your recent chats as
 * faces, search across league chats / DMs / groups / friends, an optional
 * note, then Send to one or many. "Share outside" uses the item's image when
 * it has one, otherwise the system share sheet with a link.
 */
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useRouter } from "@tanstack/react-router";
import { Check, Link2, Search, Send, Share2, Trophy, Upload, Users, X } from "lucide-react";
import { toast } from "sonner";

import { useAuth } from "@/lib/auth";
import { useChatThreads, useLeagueRooms } from "@/lib/chat-threads";
import { useFriends } from "@/lib/friends";
import { sanitizeShare, shareOutsideText, type ShareAttachment, type ShareInput } from "@/lib/chat-share";
import { sendShare, targetKey, type ShareTarget } from "@/lib/chat-share-send";
import { shareImage } from "@/lib/story-card";
import { haptic } from "@/lib/haptics";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { UserAvatar } from "@/components/league/identity";
import { ShareCard } from "@/components/chat/share-card";
import { SHARE_ORIGIN, shareLink } from "@/lib/app-links";

export type ShareRequest = {
  share: ShareInput;
  /** Builds the item's image for "Share outside" (the same art Save uses). */
  image?: (() => Promise<Blob | null>) | undefined;
  filename?: string | undefined;
};

const EVENT = "bb:share-to-chat";

export function openShare(req: ShareRequest) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<ShareRequest>(EVENT, { detail: req }));
}

/** The paper-plane button used everywhere. `share` can be built lazily at tap time. */
export function ShareButton({
  share,
  image,
  filename,
  label,
  className,
  size = "md",
}: {
  share: ShareInput | (() => ShareInput | null);
  image?: (() => Promise<Blob | null>) | undefined;
  filename?: string | undefined;
  /** Show a text label next to the icon ("Share"). */
  label?: string | undefined;
  className?: string | undefined;
  size?: "sm" | "md";
}) {
  const dims = size === "sm" ? "h-8 min-w-8" : "h-9 min-w-9";
  return (
    <button
      type="button"
      aria-label={label ?? "Share to chat"}
      title="Share to chat"
      onClick={(e) => {
        e.stopPropagation();
        e.preventDefault();
        const built = typeof share === "function" ? share() : share;
        if (!built) return;
        haptic("light");
        openShare({ share: built, image, filename });
      }}
      className={
        className ??
        `inline-flex ${dims} shrink-0 items-center justify-center gap-1.5 rounded-full border border-border bg-surface-1 px-2 text-[12.5px] font-semibold text-foreground active:bg-surface-2`
      }
    >
      <Send className={size === "sm" ? "h-3.5 w-3.5" : "h-4 w-4"} />
      {label && <span className="pr-0.5">{label}</span>}
    </button>
  );
}

type Option = { target: ShareTarget; key: string; title: string; sub: string; avatar: ReactNode; recentAt: string | null };

export function ShareHost() {
  const router = useRouter();
  const { user, profile } = useAuth();
  const [req, setReq] = useState<ShareRequest | null>(null);
  const [share, setShare] = useState<ShareAttachment | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const open = Boolean(req && share);

  useEffect(() => {
    const on = (e: Event) => {
      const next = (e as CustomEvent<ShareRequest>).detail;
      // "u=me" in a path means the sender (e.g. their binder) — filled in here, where we know who that is.
      const withMe = user ? { ...next.share, path: next.share.path.replace(/([?&]u=)me(?=&|$)/, `$1${user.id}`) } : next.share;
      const clean = sanitizeShare(withMe);
      if (!clean) {
        toast.error("This one can't be shared.");
        return;
      }
      if (!user) {
        toast("Sign in to share to chats.");
        return;
      }
      setReq(next);
      setShare(clean);
      setPicked([]);
      setNote("");
      setQ("");
    };
    window.addEventListener(EVENT, on);
    return () => window.removeEventListener(EVENT, on);
  }, [user]);

  const uid = open ? (user?.id ?? null) : null;
  const rooms = useLeagueRooms(uid);
  const threads = useChatThreads(uid);
  const friendsQuery = useFriends(uid);

  const options: Option[] = useMemo(() => {
    const out: Option[] = [];
    for (const r of rooms.data ?? []) {
      const target: ShareTarget = { kind: "league", leagueId: r.leagueId, name: r.name };
      out.push({
        target,
        key: targetKey(target),
        title: r.name,
        sub: "League chat",
        recentAt: r.lastMessageAt,
        avatar: (
          <span className="flex h-full w-full items-center justify-center rounded-full bg-primary/15 text-primary">
            <Trophy className="h-[45%] w-[45%]" />
          </span>
        ),
      });
    }
    const dmWith = new Set<string>();
    for (const t of threads.data ?? []) {
      const target: ShareTarget = { kind: "dm", threadId: t.id, name: t.title };
      if (t.kind === "dm" && t.members[0]) dmWith.add(t.members[0].userId);
      out.push({
        target,
        key: targetKey(target),
        title: t.title,
        sub: t.kind === "group" ? `Group · ${t.members.length + 1} people` : t.members[0]?.username ? `@${t.members[0].username}` : "Direct message",
        recentAt: t.lastMessageAt,
        avatar:
          t.kind === "group" ? (
            <span className="flex h-full w-full items-center justify-center rounded-full bg-surface-2 text-muted-foreground">
              <Users className="h-[45%] w-[45%]" />
            </span>
          ) : (
            <UserAvatar name={t.title} path={t.members[0]?.avatarPath ?? null} size={48} className="h-full w-full" />
          ),
      });
    }
    for (const f of friendsQuery.data?.friends ?? []) {
      if (dmWith.has(f.userId)) continue;
      const target: ShareTarget = { kind: "person", userId: f.userId, name: f.name };
      out.push({
        target,
        key: targetKey(target),
        title: f.name,
        sub: f.username ? `@${f.username}` : "Friend",
        recentAt: null,
        avatar: <UserAvatar name={f.name} path={f.avatarPath} size={48} className="h-full w-full" />,
      });
    }
    return out;
  }, [rooms.data, threads.data, friendsQuery.data]);

  const recent = useMemo(
    () => options.filter((o) => o.recentAt).sort((a, b) => (b.recentAt ?? "").localeCompare(a.recentAt ?? "")).slice(0, 8),
    [options],
  );
  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return term ? options.filter((o) => `${o.title} ${o.sub}`.toLowerCase().includes(term)) : options;
  }, [options, q]);

  const toggle = (key: string) => {
    haptic("light");
    setPicked((cur) => (cur.includes(key) ? cur.filter((k) => k !== key) : [...cur, key]));
  };

  const close = () => {
    setReq(null);
    setShare(null);
  };

  const send = async () => {
    if (!share || !user || picked.length === 0 || busy) return;
    setBusy(true);
    const me = {
      userId: user.id,
      displayName: profile?.display_name ?? profile?.username ?? "Member",
      teamNameFor: () => "",
    };
    const chosen = options.filter((o) => picked.includes(o.key));
    let landed: string | null = null;
    let ok = 0;
    for (const o of chosen) {
      const path = await sendShare(o.target, share, note, me);
      if (path) {
        ok += 1;
        landed = path;
      }
    }
    setBusy(false);
    if (ok === 0) {
      toast.error("Couldn't send that. Try again.");
      return;
    }
    haptic("success");
    const where = ok === 1 ? (chosen.find((o) => o.key === picked[0])?.title ?? "chat") : `${ok} chats`;
    const go = ok === 1 ? landed : null;
    toast.success(`Sent to ${where}`, go ? { action: { label: "View", onClick: () => router.history.push(go) } } : undefined);
    if (ok < chosen.length) toast.error(`${chosen.length - ok} didn't send.`);
    close();
  };

  const shareOutside = async () => {
    if (!share) return;
    const url = shareLink(share.path);
    try {
      if (req?.image) {
        const blob = await req.image();
        if (blob) {
          await shareImage(blob, req.filename ?? "bb-sports.png", share.title, url);
          return;
        }
      }
      const nav = navigator as Navigator & { share?: (d: ShareData) => Promise<void> };
      if (nav.share) {
        await nav.share({ title: share.title, text: [share.title, share.subtitle].filter(Boolean).join("\n"), url });
        return;
      }
      await navigator.clipboard.writeText(shareOutsideText(share, SHARE_ORIGIN));
      toast.success("Copied.");
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return;
      toast.error("Couldn't share that.");
    }
  };

  const copyLink = async () => {
    if (!share) return;
    try {
      await navigator.clipboard.writeText(shareLink(share.path));
      toast.success("Link copied.");
    } catch {
      toast.error("Couldn't copy the link.");
    }
  };

  const loading = rooms.isLoading || threads.isLoading;

  return (
    <Sheet open={open} onOpenChange={(v) => { if (!v) close(); }}>
      <SheetContent side="bottom" className="flex max-h-[92dvh] flex-col gap-0 rounded-t-3xl p-0">
        <SheetHeader className="flex-row items-center gap-2 space-y-0 border-b border-border px-4 pb-3 pt-4 text-left">
          <Share2 className="h-4 w-4 text-primary" />
          <SheetTitle className="flex-1 text-[16px]">Share</SheetTitle>
        </SheetHeader>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-3">
          {share && (
            <div className="flex justify-center py-3">
              <ShareCard share={share} preview />
            </div>
          )}

          {recent.length > 0 && !q && (
            <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-2">
              {recent.map((o) => {
                const on = picked.includes(o.key);
                return (
                  <button key={o.key} type="button" onClick={() => toggle(o.key)} className="flex w-16 shrink-0 flex-col items-center gap-1">
                    <span className={`relative h-14 w-14 rounded-full ${on ? "ring-2 ring-primary ring-offset-2 ring-offset-background" : ""}`}>
                      <span className="block h-full w-full overflow-hidden rounded-full">{o.avatar}</span>
                      {on && (
                        <span className="absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full border-2 border-background bg-primary text-primary-foreground">
                          <Check className="h-3 w-3" strokeWidth={3} />
                        </span>
                      )}
                    </span>
                    <span className="w-full truncate text-center text-[11px]">{o.title}</span>
                  </button>
                );
              })}
            </div>
          )}

          <div className="mt-2 flex h-10 items-center gap-2 rounded-full border border-border bg-surface-1 px-3.5">
            <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search chats and friends" className="min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-muted-foreground" />
            {q && (
              <button type="button" aria-label="Clear search" onClick={() => setQ("")}>
                <X className="h-4 w-4 text-muted-foreground" />
              </button>
            )}
          </div>

          <div className="mt-2 divide-y divide-border/60">
            {filtered.map((o) => {
              const on = picked.includes(o.key);
              return (
                <button key={o.key} type="button" onClick={() => toggle(o.key)} className="flex w-full items-center gap-3 py-2 text-left">
                  <span className="h-11 w-11 shrink-0 overflow-hidden rounded-full">{o.avatar}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14.5px] font-semibold">{o.title}</span>
                    <span className="block truncate text-[12px] text-muted-foreground">{o.sub}</span>
                  </span>
                  <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 ${on ? "border-primary bg-primary text-primary-foreground" : "border-border"}`}>
                    {on && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                  </span>
                </button>
              );
            })}
            {loading && options.length === 0 && <p className="py-6 text-center text-sm text-muted-foreground">Loading chats…</p>}
            {!loading && options.length === 0 && <p className="py-6 text-center text-sm text-muted-foreground">No chats yet. Join a league or add friends to share.</p>}
            {options.length > 0 && filtered.length === 0 && <p className="py-6 text-center text-sm text-muted-foreground">No chats match.</p>}
          </div>
        </div>

        <div className="shrink-0 space-y-2 border-t border-border bg-background px-4 pb-[max(0.75rem,var(--safe-bottom))] pt-3">
          {picked.length > 0 ? (
            <div className="flex items-center gap-2">
              <input
                value={note}
                onChange={(e) => setNote(e.target.value.slice(0, 500))}
                placeholder="Add a message…"
                className="h-11 min-w-0 flex-1 rounded-full border border-border bg-surface-1 px-4 text-[16px] outline-none placeholder:text-muted-foreground focus:border-primary/50"
              />
              <button
                type="button"
                onClick={() => void send()}
                disabled={busy}
                className="flex h-11 shrink-0 items-center gap-1.5 rounded-full bg-primary px-4 text-[14px] font-semibold text-primary-foreground disabled:opacity-60"
              >
                <Send className="h-4 w-4" />
                {busy ? "Sending…" : picked.length > 1 ? `Send (${picked.length})` : "Send"}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => void shareOutside()} className="flex h-11 items-center justify-center gap-2 rounded-full border border-border bg-surface-1 text-[13.5px] font-semibold">
                <Upload className="h-4 w-4" /> Share outside
              </button>
              <button type="button" onClick={() => void copyLink()} className="flex h-11 items-center justify-center gap-2 rounded-full border border-border bg-surface-1 text-[13.5px] font-semibold">
                <Link2 className="h-4 w-4" /> Copy link
              </button>
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
