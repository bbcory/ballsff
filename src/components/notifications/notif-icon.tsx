/** The round, tinted category icon used by the banner, the Activity list and pop-ups. */
import { ArrowLeftRight, Bell, Clock, Gamepad2, Gift, Layers, ListOrdered, MessageCircle, Newspaper, Radio, Trophy, Users, type LucideIcon } from "lucide-react";
import type { NotifIconKey, NotifTone } from "@/lib/notification-style";

const ICONS: Record<NotifIconKey, LucideIcon> = {
  trophy: Trophy, list: ListOrdered, trade: ArrowLeftRight, chat: MessageCircle, game: Gamepad2,
  news: Newspaper, cards: Layers, radio: Radio, clock: Clock, bell: Bell, gift: Gift, users: Users,
};

export const TONE_CLASS: Record<NotifTone, { chip: string; ring: string; bar: string; text: string }> = {
  gold: { chip: "bg-primary/15 text-primary", ring: "ring-primary/40", bar: "bg-primary", text: "text-primary" },
  live: { chip: "bg-destructive/15 text-destructive", ring: "ring-destructive/40", bar: "bg-destructive", text: "text-destructive" },
  win: { chip: "bg-success/15 text-success", ring: "ring-success/40", bar: "bg-success", text: "text-success" },
  info: { chip: "bg-lab/15 text-lab", ring: "ring-lab/40", bar: "bg-lab", text: "text-lab" },
  chat: { chip: "bg-games/15 text-games", ring: "ring-games/40", bar: "bg-games", text: "text-games" },
  cards: { chip: "bg-cards/15 text-cards", ring: "ring-cards/40", bar: "bg-cards", text: "text-cards" },
};

export function NotifIcon({ icon, tone, size = 36, pulse = false }: { icon: NotifIconKey; tone: NotifTone; size?: number; pulse?: boolean }) {
  const Icon = ICONS[icon] ?? Bell;
  const t = TONE_CLASS[tone] ?? TONE_CLASS.gold;
  return (
    <span className={`relative grid shrink-0 place-items-center rounded-full ring-1 ${t.chip} ${t.ring}`} style={{ width: size, height: size }}>
      <Icon style={{ width: size * 0.46, height: size * 0.46 }} />
      {pulse && <span className={`absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-background ${t.bar} bb-pulse`} />}
    </span>
  );
}
