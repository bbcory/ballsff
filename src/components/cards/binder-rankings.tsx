/**
 * Binder rankings: everyone's Binder Value, highest first. Tap someone to open
 * their binder (read-only). Private binders show as private and can't be opened.
 */
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Lock, Trophy } from "lucide-react";
import { getBinderRankings } from "@/lib/packs.functions";
import { FINISH_LABEL } from "@/lib/packs";
import { CARD_TYPE_LABEL } from "@/lib/card-types";
import { FOILS } from "@/lib/card-materials";
import { useAuth } from "@/lib/auth";
import { LoadingLine } from "@/components/loading";

export const binderRankingsQuery = () => ({ queryKey: ["cards", "binder-rankings"], queryFn: () => getBinderRankings(), staleTime: 60_000 });

type Rank = Awaited<ReturnType<typeof getBinderRankings>>["ranks"][number];

function bestText(r: Rank) {
  if (!r.best) return "";
  const type = r.best.cardType && r.best.cardType !== "base" ? `${CARD_TYPE_LABEL[r.best.cardType]} ` : "";
  const serial = r.best.finish === "black" ? " 1/1" : r.best.serial ? ` #${r.best.serial}` : "";
  return `${r.best.name} · ${type}${FINISH_LABEL[r.best.finish]}${serial}`;
}

function Row({ r, me }: { r: Rank; me: boolean }) {
  const body = (
    <>
      <span className={`w-8 text-center font-display text-xl ${r.rank <= 3 ? "text-primary" : "text-muted-foreground"}`}>{r.rank}</span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1 truncate text-[14px] font-bold">{r.username ? `@${r.username}` : r.displayName || "Collector"}{me && <span className="text-[10px] font-semibold uppercase text-primary">you</span>}{r.private && <Lock className="h-3 w-3 text-muted-foreground" />}</span>
        <span className="block truncate text-[11px] text-muted-foreground">{r.cards} cards · {r.players} players{r.best ? ` · ` : ""}{r.best && <span style={{ color: FOILS[r.best.finish].glow }}>{bestText(r)}</span>}</span>
      </span>
      <span className="shrink-0 text-right"><span className="block font-display text-xl tabular-nums leading-none">{r.value.toLocaleString()}</span><span className="text-[9px] font-semibold uppercase tracking-wide text-muted-foreground">value</span></span>
    </>
  );
  const cls = `flex items-center gap-2.5 rounded-xl px-2.5 py-2 ${me ? "border border-primary/50 bg-primary/5" : "bg-surface-2"}`;
  return r.private && !me ? <div className={`${cls} opacity-80`}>{body}</div> : (
    <Link to="/cards" search={me ? { view: "binder", u: undefined } : { view: "binder", u: r.userId }} className={cls}>{body}</Link>
  );
}

export function BinderRankings() {
  const { user } = useAuth();
  const q = useQuery(binderRankingsQuery());
  if (q.isLoading) return <LoadingLine className="py-10 text-center text-sm text-muted-foreground">Ranking binders…</LoadingLine>;
  const ranks = q.data?.ranks ?? [];
  const mine = user ? ranks.find((r) => r.userId === user.id) : undefined;
  return (
    <div className="space-y-3">
      <section className="rounded-3xl bg-gradient-to-b from-surface-2/90 to-surface-1 shadow-[0_18px_40px_-24px_rgba(0,0,0,0.9)] ring-1 ring-inset ring-border/70 p-3">
        <p className="flex items-center gap-1.5 font-display text-2xl uppercase leading-none"><Trophy className="h-5 w-5 text-primary" /> Binder rankings</p>
        <p className="mt-1 text-[12px] text-muted-foreground">Binder Value adds up every Set Card: rarer finishes count far more (a Black 1/1 is worth 1,000 Base cards), inserts and low serials count extra, and every different player adds a little. Tap someone to see their binder.</p>
      </section>
      {mine && <Row r={mine} me />}
      {ranks.length === 0 && <p className="py-6 text-center text-sm text-muted-foreground">No binders yet. Open a pack to get on the board.</p>}
      <ol className="space-y-1.5">
        {ranks.slice(0, 100).map((r) => <li key={r.userId}><Row r={r} me={r.userId === user?.id} /></li>)}
      </ol>
    </div>
  );
}
