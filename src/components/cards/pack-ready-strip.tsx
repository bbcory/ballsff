import { useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight, Gift } from "lucide-react";

import { useAuth } from "@/lib/auth";
import { packBadgeQuery } from "@/lib/packs-queries";
import type { SetDesign } from "@/lib/packs";
import { PackArt } from "./set-card-art";
import { AUTO_OPEN_KEY } from "./cards-intro";
import { HomeTile } from "@/components/league/home/home-tile";

/** Home tile: today's free pack, while it's unopened. */
export function PackReadyTile() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const q = useQuery({ ...packBadgeQuery(), enabled: Boolean(user) });
  const set = q.data?.set;
  if (!user || !q.data?.ready || !set) return null;
  return (
    <HomeTile
      label="Free daily pack"
      value="Ready"
      tone="text-primary"
      sub={`${set.name} · tap to open`}
      onClick={() => {
        try { sessionStorage.setItem(AUTO_OPEN_KEY, "1"); } catch { /* private mode */ }
        void navigate({ to: "/cards", search: { view: "packs", u: undefined } });
      }}
    />
  );
}

/**
 * "Your free pack is ready" — shown on Fantasy home, Scores home and the Shop
 * while today's free pack is unopened. One tap opens it.
 */
export function PackReadyStrip({ className = "" }: { className?: string }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const q = useQuery({ ...packBadgeQuery(), enabled: Boolean(user) });
  const set = q.data?.set;
  if (!user || !q.data?.ready || !set) return null;
  return (
    <button
      type="button"
      onClick={() => {
        try { sessionStorage.setItem(AUTO_OPEN_KEY, "1"); } catch { /* private mode */ }
        void navigate({ to: "/cards", search: { view: "packs", u: undefined } });
      }}
      className={`relative flex w-full items-center gap-3 overflow-hidden rounded-2xl border p-3 text-left ${className}`}
      style={{ borderColor: `${set.color}99`, background: `linear-gradient(110deg, ${set.color}38, transparent 70%)` }}
    >
      <div className="w-12 shrink-0 animate-[packFloat_3.4s_ease-in-out_infinite]">
        <PackArt spec={{ design: set.design as SetDesign, setName: set.name, setNumber: set.number, setColor: set.color, tagline: set.tagline, sport: "nba" }} width={48} interactive={false} />
      </div>
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest" style={{ color: set.color }}><Gift className="h-3.5 w-3.5" /> Free daily pack</p>
        <p className="font-display text-xl uppercase leading-tight">Your {set.name} pack is ready</p>
        <p className="text-[12px] text-muted-foreground">3 Set Cards + a Multiplier. Tap to open.</p>
      </div>
      <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" />
    </button>
  );
}
