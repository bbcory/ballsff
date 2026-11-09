/**
 * Trophy art for league awards. Five shapes by tier — the championship cup,
 * a laureled shield for the big ones, a hanging medal for skill awards, a
 * rosette for the fun ones and a dented tin plate for the ones nobody wants —
 * each stamped with the award's own emblem. Colors are theme tokens.
 */
import { useId } from "react";
import {
  ArrowDown, Armchair, Award as AwardIcon, Brain, Clover, Crown, DoorOpen, Flame, Gem, Ghost, Handshake, HeartCrack, Medal,
  Rocket, Sparkles, Star, Target, Timer, Trash2, TrendingDown, TrendingUp, Trophy, UserPlus, Wrench, Zap, Shield, Scale, Coins,
  type LucideIcon,
} from "lucide-react";

import type { CeremonyTier } from "@/lib/season-finale";

const GLYPH: Record<string, LucideIcon> = {
  low: TrendingDown, "head-in-hands": Armchair, ghost: Ghost, "worst-drop": Trash2, heartbreak: HeartCrack, basement: ArrowDown,
  tinkerer: Wrench, horseshoe: Clover, steal: Gem, "draft-genius": Brain, "best-add": UserPlus, fleece: Handshake, tactician: Target,
  clutch: Timer, surge: TrendingUp, "player-week": Star, high: Flame, juggernaut: Zap, "reg-champ": Crown, "early-exit": DoorOpen,
  cinderella: Sparkles, "playoff-high": Rocket, "playoff-mvp": Medal, "runner-up": AwardIcon, champion: Trophy,
  casualty: Scale, "waiver-wizard": UserPlus, streaming: UserPlus, moves: Wrench, overachiever: TrendingUp, disappointment: TrendingDown,
  boom: Flame, dud: TrendingDown, costly: Armchair, "bench-bomb": Armchair, "tough-luck": HeartCrack, "lucky-wins": Clover,
  "punching-bag": Shield, nailbiter: Timer, beatdown: Zap, "giant-killer": Target, steady: Scale, chaos: Zap, heater: Flame,
  dominance: Crown, floor: Shield, "qb-factory": Target, "te-premium": Gem, "empty-calories": Coins,
};

const TONE: Record<CeremonyTier, { a: string; b: string; ink: string }> = {
  champion: { a: "var(--primary)", b: "var(--warning)", ink: "var(--primary-foreground)" },
  major: { a: "var(--primary)", b: "var(--surface-2)", ink: "var(--primary-foreground)" },
  skill: { a: "var(--foreground)", b: "var(--muted-foreground)", ink: "var(--background)" },
  fun: { a: "var(--lab)", b: "var(--surface-2)", ink: "var(--background)" },
  shame: { a: "var(--muted-foreground)", b: "var(--muted)", ink: "var(--background)" },
};

export function AwardArt({ awardKey, tier, size = 96, className }: { awardKey: string; tier: CeremonyTier; size?: number; className?: string }) {
  const id = useId().replace(/:/g, "");
  const Glyph = GLYPH[awardKey] ?? Star;
  const t = TONE[tier];
  const grad = `g${id}`, shine = `s${id}`;
  const defs = (
    <defs>
      <linearGradient id={grad} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" style={{ stopColor: t.a }} />
        <stop offset="1" style={{ stopColor: t.b }} />
      </linearGradient>
      <linearGradient id={shine} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" style={{ stopColor: "var(--foreground)", stopOpacity: 0.45 }} />
        <stop offset="0.5" style={{ stopColor: "var(--foreground)", stopOpacity: 0 }} />
      </linearGradient>
    </defs>
  );
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className={className} role="img" aria-label="Award">
      {defs}
      {tier === "champion" && (
        <g>
          {/* Cup with handles, stem and a two-step base */}
          <path d="M22 18 Q12 18 12 30 Q12 44 30 48" fill="none" stroke={`url(#${grad})`} strokeWidth="5" strokeLinecap="round" />
          <path d="M78 18 Q88 18 88 30 Q88 44 70 48" fill="none" stroke={`url(#${grad})`} strokeWidth="5" strokeLinecap="round" />
          <path d="M24 12 H76 V30 Q76 56 50 60 Q24 56 24 30 Z" fill={`url(#${grad})`} />
          <path d="M24 12 H76 V22 Q60 28 24 22 Z" fill={`url(#${shine})`} />
          <rect x="45" y="60" width="10" height="12" fill={`url(#${grad})`} />
          <rect x="32" y="72" width="36" height="7" rx="2" fill={`url(#${grad})`} />
          <rect x="26" y="79" width="48" height="10" rx="2.5" fill={`url(#${grad})`} />
          <rect x="34" y="82" width="32" height="4" rx="1" style={{ fill: t.ink, opacity: 0.35 }} />
          <path d="M50 22 l3.1 6.4 7 .9 -5.1 4.9 1.3 7 -6.3-3.4 -6.3 3.4 1.3-7 -5.1-4.9 7-.9z" style={{ fill: t.ink, opacity: 0.85 }} />
        </g>
      )}
      {tier === "major" && (
        <g>
          {/* Laurels */}
          {Array.from({ length: 6 }, (_, i) => (
            <g key={i}>
              <ellipse cx={20 - i * 0.6} cy={74 - i * 9} rx="4" ry="8" transform={`rotate(${-35 + i * 9} ${20 - i * 0.6} ${74 - i * 9})`} fill={`url(#${grad})`} opacity={0.85} />
              <ellipse cx={80 + i * 0.6} cy={74 - i * 9} rx="4" ry="8" transform={`rotate(${35 - i * 9} ${80 + i * 0.6} ${74 - i * 9})`} fill={`url(#${grad})`} opacity={0.85} />
            </g>
          ))}
          <path d="M50 10 L78 20 V48 Q78 74 50 88 Q22 74 22 48 V20 Z" fill={`url(#${grad})`} />
          <path d="M50 10 L78 20 V36 Q50 44 22 36 V20 Z" fill={`url(#${shine})`} />
          <path d="M50 16 L72 24 V48 Q72 68 50 81 Q28 68 28 48 V24 Z" fill="none" style={{ stroke: t.ink, strokeOpacity: 0.3 }} strokeWidth="1.5" />
          <Glyph x={34} y={32} width={32} height={32} strokeWidth={2.4} color={t.ink} />
        </g>
      )}
      {tier === "skill" && (
        <g>
          {/* Ribbon V and hanging medal */}
          <path d="M30 6 L44 6 L56 40 L44 44 Z" style={{ fill: "var(--primary)" }} />
          <path d="M70 6 L56 6 L44 40 L56 44 Z" style={{ fill: "var(--primary)", opacity: 0.75 }} />
          <circle cx="50" cy="64" r="28" fill={`url(#${grad})`} />
          <circle cx="50" cy="64" r="22" fill="none" style={{ stroke: t.ink, strokeOpacity: 0.3 }} strokeWidth="1.5" />
          <path d="M22 64 A28 28 0 0 1 78 64 Q50 56 22 64 Z" fill={`url(#${shine})`} />
          <Glyph x={36} y={50} width={28} height={28} strokeWidth={2.4} color={t.ink} />
        </g>
      )}
      {tier === "fun" && (
        <g>
          {/* Rosette with tails */}
          <path d="M38 62 L28 96 L38 90 L44 98 L50 66 Z" fill={`url(#${grad})`} opacity={0.8} />
          <path d="M62 62 L72 96 L62 90 L56 98 L50 66 Z" fill={`url(#${grad})`} opacity={0.65} />
          <path d={rosette(50, 42, 34, 26, 16)} fill={`url(#${grad})`} />
          <circle cx="50" cy="42" r="20" style={{ fill: "var(--background)", opacity: 0.25 }} />
          <circle cx="50" cy="42" r="20" fill="none" style={{ stroke: t.ink, strokeOpacity: 0.35 }} strokeWidth="1.5" />
          <Glyph x={37} y={29} width={26} height={26} strokeWidth={2.4} color="var(--foreground)" />
        </g>
      )}
      {tier === "shame" && (
        <g transform="rotate(-8 50 50)">
          {/* Dented tin plate on a string, with a crack */}
          <path d="M50 4 L34 26 M50 4 L66 26" style={{ stroke: "var(--muted-foreground)" }} strokeWidth="1.5" fill="none" />
          <circle cx="50" cy="4" r="2" style={{ fill: "var(--muted-foreground)" }} />
          <path d="M22 30 Q50 22 78 30 L74 84 Q50 92 26 84 Z" fill={`url(#${grad})`} />
          <path d="M22 30 Q50 22 78 30 L77 40 Q50 34 23 40 Z" fill={`url(#${shine})`} opacity={0.6} />
          <path d="M60 30 L54 46 L62 54 L52 72" fill="none" style={{ stroke: "var(--background)" }} strokeWidth="2" strokeLinejoin="round" />
          <circle cx="34" cy="74" r="3" style={{ fill: "var(--background)", opacity: 0.25 }} />
          <Glyph x={36} y={44} width={26} height={26} strokeWidth={2.2} color="var(--background)" />
        </g>
      )}
    </svg>
  );
}

function rosette(cx: number, cy: number, outer: number, inner: number, points: number) {
  let d = "";
  for (let i = 0; i <= points * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = (Math.PI * i) / points - Math.PI / 2;
    d += `${i === 0 ? "M" : "L"}${(cx + r * Math.cos(a)).toFixed(2)} ${(cy + r * Math.sin(a)).toFixed(2)} `;
  }
  return `${d}Z`;
}

/** Tier for an award shown outside Awards Night (superlatives list, trophy room). */
export function tierForAward(a: { key: string; negative?: boolean | undefined; fun?: boolean | undefined }): CeremonyTier {
  if (a.key === "champion") return "champion";
  if (a.negative) return "shame";
  if (["juggernaut", "reg-champ", "cinderella", "playoff-mvp", "runner-up", "dominance"].includes(a.key)) return "major";
  if (a.fun) return "fun";
  return "skill";
}
