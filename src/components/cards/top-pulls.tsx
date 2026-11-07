/**
 * Top pulls of the day: the rarest Set Cards anyone pulled from a pack today
 * (Eastern day), with the username, the card, its serial and how rare it is.
 * Tap one to open it. People with "Hide my pulls" on never appear.
 * TopPullAlerts slides in a short note while you're in Cards when someone pulls
 * a Black 1/1, Superfractor, Moment or Molten.
 */
import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Crown, Flame } from "lucide-react";
import { toast } from "sonner";
import { getTopPulls } from "@/lib/packs.functions";
import { FINISH_LABEL, finishRarity } from "@/lib/packs";
import { CARD_TYPE_LABEL } from "@/lib/card-types";
import { FOILS } from "@/lib/card-materials";
import { useAuth } from "@/lib/auth";
import type { SetCardView } from "@/lib/packs.server";
import { SetCardArt, specFromSetCard } from "./set-card-art";
import { SetCardSheet } from "./binder";

export const topPullsQuery = () => ({ queryKey: ["cards", "top-pulls"], queryFn: () => getTopPulls(), staleTime: 30_000, refetchInterval: 60_000 });

function ago(iso: string) {
  const m = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60_000));
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  return `${Math.floor(m / 60)}h ago`;
}

function rarity(card: SetCardView) {
  const r = finishRarity(card.finish);
  return r.oneInCards <= 1 ? "Common" : `1 in ${r.oneInCards.toLocaleString()}`;
}

function cardTitle(card: SetCardView) {
  const type = card.cardType && card.cardType !== "base" ? `${CARD_TYPE_LABEL[card.cardType]} · ` : "";
  return `${type}${FINISH_LABEL[card.finish]}`;
}

function serialText(card: SetCardView) {
  if (card.finish === "black") return "1 of 1";
  return card.serial && card.printRun ? `#${card.serial} / ${card.printRun}` : "";
}

export function TopPulls({ compact = false }: { compact?: boolean }) {
  const q = useQuery(topPullsQuery());
  const [open, setOpen] = useState<SetCardView | null>(null);
  const pulls = q.data?.pulls ?? [];
  if (q.isLoading) return null;
  const [top, ...rest] = pulls;
  return (
    <section className="space-y-2">
      <h2 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground"><Flame className="h-3.5 w-3.5 text-primary" /> Top pulls today</h2>
      {!top && <p className="rounded-xl bg-surface-2 p-3 text-[12px] text-muted-foreground">No big pulls yet today. Cracked Ice and up land here.</p>}
      {top && (
        <button type="button" onClick={() => setOpen(top.card)} className="flex w-full items-center gap-3 rounded-2xl border p-3 text-left" style={{ borderColor: `${FOILS[top.card.finish].glow}88`, background: `radial-gradient(circle at 15% 30%, ${FOILS[top.card.finish].glow}2e, transparent 65%)` }}>
          <SetCardArt spec={specFromSetCard(top.card)} width={compact ? 72 : 88} interactive={false} />
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.24em]" style={{ color: FOILS[top.card.finish].glow }}><Crown className="h-3 w-3" /> Pull of the day</p>
            <p className="mt-1 truncate font-display text-xl uppercase leading-none">@{top.username || "collector"}</p>
            <p className="mt-1 truncate text-[12px] font-semibold">{top.card.name}</p>
            <p className="truncate text-[11px] text-muted-foreground">{cardTitle(top.card)}{serialText(top.card) ? ` · ${serialText(top.card)}` : ""} · {rarity(top.card)} cards</p>
          </div>
        </button>
      )}
      {!compact && rest.length > 0 && (
        <ol className="space-y-1.5">
          {rest.map((p, i) => (
            <li key={p.id}>
              <button type="button" onClick={() => setOpen(p.card)} className="flex w-full items-center gap-2.5 rounded-xl bg-surface-2 p-2 text-left">
                <span className="w-5 text-center font-display text-lg text-muted-foreground">{i + 2}</span>
                <SetCardArt spec={specFromSetCard(p.card)} width={40} interactive={false} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-bold">@{p.username || "collector"} <span className="font-medium text-muted-foreground">· {ago(p.card.acquiredAt)}</span></span>
                  <span className="block truncate text-[12px]">{p.card.name}</span>
                  <span className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                    <span className="rounded-full px-1.5 py-px text-[9px] font-bold uppercase tracking-wide text-black" style={{ background: FOILS[p.card.finish].glow }}>{cardTitle(p.card)}</span>
                    {serialText(p.card)}
                  </span>
                </span>
                <span className="shrink-0 text-right text-[12px] font-bold tabular-nums">{rarity(p.card)}<span className="block text-[9px] font-semibold uppercase tracking-wide text-muted-foreground">cards</span></span>
              </button>
            </li>
          ))}
        </ol>
      )}
      <SetCardSheet card={open} open={open != null} onOpenChange={(o) => { if (!o) setOpen(null); }} owned={false} />
    </section>
  );
}

const SEEN_KEY = "bb-top-pull-alerts";

/** A short note at the top while you're in Cards when someone pulls something huge. Never a push notification. */
export function TopPullAlerts() {
  const { user } = useAuth();
  const q = useQuery(topPullsQuery());
  const first = useRef(true);
  useEffect(() => {
    const pulls = q.data?.pulls ?? [];
    if (!pulls.length) return;
    let seen: string[] = [];
    try { seen = JSON.parse(localStorage.getItem(SEEN_KEY) ?? "[]") as string[]; } catch { seen = []; }
    const fresh = pulls.filter((p) => p.alert && !seen.includes(p.id) && Date.now() - Date.parse(p.card.acquiredAt) < 15 * 60_000);
    // The first load only remembers what's already there, so opening Cards doesn't replay old pulls.
    if (!first.current) {
      for (const p of fresh.slice(0, 2)) {
        const me = user && p.username && (user.user_metadata as { username?: string } | undefined)?.username === p.username;
        if (me) continue;
        toast(`@${p.username || "Someone"} just pulled a ${cardTitle(p.card)}`, { description: `${p.card.name}${serialText(p.card) ? ` · ${serialText(p.card)}` : ""} · ${rarity(p.card)} cards`, duration: 6000 });
      }
    }
    first.current = false;
    try { localStorage.setItem(SEEN_KEY, JSON.stringify([...new Set([...pulls.map((p) => p.id), ...seen])].slice(0, 200))); } catch { /* storage off */ }
  }, [q.data]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}
