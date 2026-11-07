import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Send } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth";
import { getDiscordChannels, postGraphicToDiscord } from "@/lib/discord.functions";
import { DISCORD_MAX_IMAGE_BYTES, DISCORD_MAX_MESSAGE, defaultDiscordMessage, type DiscordChannelKey } from "@/lib/discord-post";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const LAST_CHANNEL = "bb-discord-last-channel";
function readLast(): string | null { try { return window.localStorage.getItem(LAST_CHANNEL); } catch { return null; } }
function writeLast(key: string) { try { window.localStorage.setItem(LAST_CHANNEL, key); } catch { /* cosmetic only */ } }

function toBase64(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => { const s = String(reader.result); resolve(s.slice(s.indexOf(",") + 1)); };
    reader.onerror = () => reject(reader.error ?? new Error("Couldn't read the image"));
    reader.readAsDataURL(blob);
  });
}

/**
 * Site-admin-only "Post to Discord" for any Creator Stage graphic. Renders the
 * same PNG as Download (render is the stage's own exporter), so what posts is
 * exactly what you see.
 */
export function DiscordPostButton({ render, title, caption, disabled = false, onPosted }: { render: () => Promise<Blob | null>; title: string; caption?: string | undefined; disabled?: boolean; onPosted?: (() => void) | undefined }) {
  const { isSiteAdmin } = useAuth();
  const [open, setOpen] = useState(false), [busy, setBusy] = useState(false);
  const [channel, setChannel] = useState<string>(""), [message, setMessage] = useState("");
  const loadChannels = useServerFn(getDiscordChannels), post = useServerFn(postGraphicToDiscord);
  const channels = useQuery({ queryKey: ["admin", "discord-channels"], queryFn: () => loadChannels(), enabled: open && isSiteAdmin, staleTime: 300_000 });
  const list = channels.data?.channels ?? [];
  const selected = list.find((c) => c.key === channel) ?? list.find((c) => c.key === readLast()) ?? list[0];
  if (!isSiteAdmin) return null;

  function start() { setMessage(defaultDiscordMessage(title, caption)); setOpen(true); }
  async function send() {
    if (!selected || busy) return;
    setBusy(true);
    try {
      const blob = await render();
      if (!blob) return; // the stage already explained why (too full, images still loading)
      if (blob.size > DISCORD_MAX_IMAGE_BYTES) { toast.error("This image is too big for Discord (10 MB limit)."); return; }
      const result = await post({ data: { channel: selected.key as DiscordChannelKey, message, image: await toBase64(blob), filename: `bb-sports-${Date.now()}.png` } });
      writeLast(selected.key);
      onPosted?.();
      setOpen(false);
      toast.success(`Posted to ${result.channel}`, result.link ? { action: { label: "Open", onClick: () => window.open(result.link ?? "", "_blank", "noopener") } } : undefined);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't post to Discord.");
    } finally { setBusy(false); }
  }

  return <>
    <Button variant="outline" disabled={disabled || busy} onClick={start}><Send className="h-4 w-4" />Post to Discord</Button>
    <Dialog open={open} onOpenChange={(v) => { if (!busy) setOpen(v); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Post to Discord</DialogTitle>
          <DialogDescription>Posts this graphic exactly as it looks here, with your message, to the BB Sports server.</DialogDescription>
        </DialogHeader>
        {channels.isPending && <p className="text-sm text-muted-foreground">Checking connected channels…</p>}
        {channels.isError && <p role="alert" className="text-sm text-destructive">Couldn't check Discord channels. <Button variant="link" className="h-auto p-0" onClick={() => void channels.refetch()}>Retry</Button></p>}
        {channels.isSuccess && !list.length && <div className="space-y-2 text-sm"><p className="font-semibold">No channels connected yet.</p><p className="text-muted-foreground">In Discord, open a channel's settings → Integrations → Webhooks → New Webhook → Copy Webhook URL. Then add it in Lovable Cloud secrets, for example as <code>DISCORD_WEBHOOK_ANALYST_PICKS</code>.</p></div>}
        {list.length > 0 && <div className="space-y-3">
          <label className="block space-y-1 text-xs text-muted-foreground">Channel
            <select aria-label="Discord channel" value={selected?.key ?? ""} onChange={(e) => setChannel(e.target.value)} className="h-10 w-full rounded-md border border-border bg-surface px-2 text-sm text-foreground">
              {list.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
            </select>
          </label>
          <label className="block space-y-1 text-xs text-muted-foreground">Message
            <textarea aria-label="Discord message" value={message} maxLength={DISCORD_MAX_MESSAGE} onChange={(e) => setMessage(e.target.value)} className="min-h-28 w-full rounded-md border border-border bg-surface p-3 text-sm text-foreground" />
          </label>
          <p className="text-[11px] text-muted-foreground">{message.length}/{DISCORD_MAX_MESSAGE} · Posts never ping @everyone or anyone else.</p>
        </div>}
        <DialogFooter>
          <Button variant="ghost" disabled={busy} onClick={() => setOpen(false)}>Cancel</Button>
          <Button disabled={!selected || busy} onClick={() => void send()}><Send className="h-4 w-4" />{busy ? "Posting…" : selected ? `Post to ${selected.label}` : "Post"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </>;
}
