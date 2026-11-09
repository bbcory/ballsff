/**
 * Cards → chat shares. Each share carries the card's own art spec, so the chat
 * draws the real card (finish, serial, insert), and links to the sender's
 * binder so friends can flip through it.
 */
import type { CardArtSpec, MomentArtSpec, SetCardArtSpec } from "@/lib/card-art";
import { MOMENT_LABEL, TIER_LABEL } from "@/lib/cards";
import { CARD_TYPE_LABEL } from "@/lib/card-types";
import { FINISH_LABEL } from "@/lib/packs";
import type { ShareInput } from "@/lib/chat-share";

function binderPath(ownerId: string | null | undefined) {
  return ownerId ? `/cards?view=binder&u=${ownerId}` : "/cards?view=binder";
}

function topStats(line: Record<string, number> | undefined, n: number) {
  return Object.entries(line ?? {})
    .filter(([, v]) => typeof v === "number" && v > 0)
    .slice(0, n)
    .map(([label, v]) => ({ label: label.toUpperCase(), value: String(Math.round(v * 10) / 10) }));
}

export function setCardShare(spec: SetCardArtSpec, ownerId?: string | null): ShareInput {
  const finish = FINISH_LABEL[spec.finish] ?? spec.finish;
  const insert = spec.cardType && spec.cardType !== "base" ? CARD_TYPE_LABEL[spec.cardType] : null;
  const serial = spec.serial && spec.printRun ? `#${spec.serial}/${spec.printRun}` : null;
  return {
    kind: "card",
    path: binderPath(ownerId),
    kicker: [insert, spec.setName].filter(Boolean).join(" · ") || "Set Card",
    title: spec.name,
    subtitle: [finish, serial, spec.finalScore].filter(Boolean).join(" · "),
    badge: spec.finish === "black" ? "Black 1/1" : finish,
    accent: spec.teamColor ?? spec.setColor ?? null,
    stats: [{ label: "BB Score", value: String(Math.round(spec.bbScore)) }, ...topStats(spec.statLine, 2)],
    art: { kind: "set", spec: spec as unknown as Record<string, unknown> },
  };
}

export function playerCardShare(spec: CardArtSpec, ownerId?: string | null): ShareInput {
  return {
    kind: "card",
    path: binderPath(ownerId),
    kicker: "Player Card",
    title: spec.name,
    subtitle: `${TIER_LABEL[spec.tier]} · Mint #${spec.mint.toLocaleString()}`,
    badge: TIER_LABEL[spec.tier],
    accent: spec.teamColor ?? null,
    stats: [
      { label: "XP", value: Math.floor(spec.xp).toLocaleString() },
      { label: "Games", value: String(spec.games) },
      ...(spec.bestScore > 0 ? [{ label: "Best", value: spec.bestScore.toFixed(1) }] : []),
    ],
    art: { kind: "player", spec: spec as unknown as Record<string, unknown> },
  };
}

export function momentShare(spec: MomentArtSpec, ownerId?: string | null): ShareInput {
  return {
    kind: "moment",
    path: binderPath(ownerId),
    kicker: `${MOMENT_LABEL[spec.rarity]} Moment`,
    title: spec.name,
    subtitle: [spec.headline, spec.finalScore, spec.copyNo ? `Copy ${spec.copyNo} of ${spec.copies}` : null].filter(Boolean).join(" · "),
    badge: MOMENT_LABEL[spec.rarity],
    stats: [{ label: "BB Score", value: String(Math.round(spec.bbScore)) }, ...topStats(spec.statLine, 2)],
    art: { kind: "moment", spec: spec as unknown as Record<string, unknown> },
  };
}
