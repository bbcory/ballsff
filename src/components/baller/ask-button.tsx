import { Link } from "@tanstack/react-router";

import { BallerOrb } from "@/components/baller/orb";
import { useAuth } from "@/lib/auth";
import { useBallerOn } from "@/components/baller/use-baller-on";
import { cn } from "@/lib/utils";

/**
 * "Ask the Big Baller" button for other screens: opens him with the question
 * already typed in (you still tap send). Hidden when signed out or when the
 * Big Baller is switched off.
 */
export function AskBallerButton({ question, leagueId, label, className, variant = "pill" }: {
  question: string;
  leagueId?: string | null | undefined;
  label: string;
  className?: string;
  variant?: "pill" | "bar";
}) {
  const { user } = useAuth();
  const on = useBallerOn();
  if (!user || !on) return null;
  const search = { league: leagueId ?? undefined, q: question, chat: undefined };
  if (variant === "bar") {
    return (
      <Link to="/baller" search={search} className={cn("baller-soft baller-outline flex min-h-11 items-center gap-2 rounded-xl border border-dashed px-3 text-[13px] font-bold", className)}>
        <BallerOrb size={18} />
        {label}
      </Link>
    );
  }
  return (
    <Link to="/baller" search={search} className={cn("baller-outline inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[12px] font-bold", className)}>
      <BallerOrb size={14} />
      {label}
    </Link>
  );
}

/** Top bar entry: the small orb, clearly him, not loud. */
export function BallerTopButton({ className }: { className?: string }) {
  const on = useBallerOn();
  if (!on) return null;
  return (
    <Link to="/baller" search={{ league: undefined, q: undefined, chat: undefined }} aria-label="Ask the Big Baller" className={cn("baller-soft flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border", className)} activeProps={{ className: "!border-primary/50" }}>
      <BallerOrb size={22} />
    </Link>
  );
}
