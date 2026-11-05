import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Lock, Pencil, Search, X } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/league/page-header";
import { BadgeCard, BadgeMark } from "@/components/badges/badge-bits";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { badgeCaseQuery } from "@/lib/predict-queries";
import { setShowcase } from "@/lib/badges.functions";
import { SOURCE_LABEL, sortByPrestige, tierStyle, type BadgeSource, type BadgeView } from "@/lib/badges";
import { LoadingLine } from "@/components/loading";

export const Route = createFileRoute("/_league/badges")({
  validateSearch: (search: Record<string, unknown>): { source?: BadgeSource } => {
    const source = search['source'];
    return source === "stubs" || source === "fantasy" || source === "scores" || source === "predict" ? { source } : {};
  },
  head: () => ({ meta: [
    { title: "Badge Case — BB Sports" },
    { name: "description", content: "Collect, explore and equip Fantasy, Scores and Stubs achievements." },
    { property: "og:title", content: "Badge Case — BB Sports" },
    { property: "og:description", content: "Your earned badges, achievement progress and profile showcase." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }), component: BadgeCasePage,
});

function BadgeCasePage() {
  const qc = useQueryClient();
  const { data, isLoading, isError, refetch } = useQuery(badgeCaseQuery());
  const initial = Route.useSearch();
  const [source, setSource] = useState<BadgeSource | "all">(initial.source ?? "all");
  const [ownership, setOwnership] = useState<"all" | "owned" | "locked">("all");
  const [search, setSearch] = useState("");
  const [picking, setPicking] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [detail, setDetail] = useState<BadgeView | null>(null);
  const badges = data?.badges ?? [];
  const earned = useMemo(() => badges.filter(b => b.earnedAt).sort(sortByPrestige), [badges]);
  const slugs = picking ? picked : (data?.showcase ?? []).map(s => s.slug);
  const sources: (BadgeSource | "all")[] = ["all", "fantasy", "scores", "stubs", ...(badges.some(b => b.source === "predict") ? ["predict" as const] : [])];
  const list = badges.filter(b => (source === "all" || b.source === source) && `${b.name} ${b.description}`.toLowerCase().includes(search.toLowerCase())).sort(sortByPrestige);
  const owned = list.filter(b => b.earnedAt);
  const locked = list.filter(b => !b.earnedAt);
  const save = useMutation({
    mutationFn: () => setShowcase({ data: { slugs: picked } }),
    onSuccess: () => { toast.success("Showcase updated."); setPicking(false); void qc.invalidateQueries({ queryKey: ["badges"] }); },
    onError: (error: Error) => toast.error(error.message),
  });
  const toggle = (badge: BadgeView) => {
    if (!picking) { setDetail(badge); return; }
    if (!badge.earnedAt) return;
    setPicked(current => current.includes(badge.slug) ? current.filter(s => s !== badge.slug) : current.length < 3 ? [...current, badge.slug] : current);
  };
  const section = (title: string, items: BadgeView[], isOwned: boolean) => (
    <section className="space-y-2">
      <h2 className="flex items-center gap-2 text-sm font-sans font-semibold">{isOwned ? <Check className="h-4 w-4 text-success" /> : <Lock className="h-3.5 w-3.5 text-muted-foreground" />}{title}<span className="text-xs text-muted-foreground">{items.length}</span></h2>
      {!items.length && <p className="py-3 text-xs text-muted-foreground">{isOwned ? "No owned badges match these filters yet." : "No locked badges match these filters."}</p>}
      {items.map(b => <BadgeCard key={b.slug} badge={b} selecting={picking} selected={slugs.includes(b.slug)} selectionFull={picked.length >= 3} onPick={() => toggle(b)} />)}
    </section>
  );
  return <div className="mx-auto max-w-2xl space-y-4 pb-5">
    <PageHeader title="Badge case" description={`${earned.length} owned · ${badges.length - earned.length} to unlock`} />
    <section className="border-y border-border py-3">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div><h2 className="text-lg">Your showcase</h2><p className="text-[11px] text-muted-foreground">{slugs.length} / 3 equipped</p></div>
        {picking ? <div className="flex gap-1"><Button size="sm" variant="ghost" disabled={save.isPending} onClick={() => setPicking(false)}>Cancel</Button><Button size="sm" disabled={save.isPending} onClick={() => save.mutate()}><Check className="h-3.5 w-3.5" />{save.isPending ? "Saving…" : "Save"}</Button></div> : <Button variant="outline" size="sm" disabled={isLoading || isError} onClick={() => { setPicked(slugs); setPicking(true); setOwnership("owned"); }}><Pencil className="h-3.5 w-3.5" />Equip</Button>}
      </div>
      <div className="grid grid-cols-3 gap-2">
        {[0, 1, 2].map(slot => {
          const badge = earned.find(b => b.slug === slugs[slot]);
          return <div key={slot} className={`relative flex min-h-32 min-w-0 flex-col items-center justify-center gap-1 rounded-lg border px-2 py-3 ${badge ? "border-border bg-surface" : "border-dashed border-border"}`}>
            {badge ? <><BadgeMark name={badge.name} tier={badge.tier} source={badge.source} icon={badge.icon} /><p className="text-center text-[11px] font-semibold leading-tight">{badge.name}</p><p className={`text-[9px] uppercase ${tierStyle(badge.tier).text}`}>{SOURCE_LABEL[badge.source]}</p>{picking && <Button size="icon" variant="ghost" className="absolute right-0 top-0 h-7 w-7" aria-label={`Remove ${badge.name}`} disabled={save.isPending} onClick={() => setPicked(p => p.filter(s => s !== badge.slug))}><X className="h-3 w-3" /></Button>}</> : <><span className="font-display text-2xl text-muted-foreground">0{slot + 1}</span><span className="text-[10px] text-muted-foreground">Empty slot</span></>}
          </div>;
        })}
      </div>
    </section>
    <div className="flex gap-1" role="group" aria-label="Badge source">
      {sources.map(s => <Button key={s} variant={source === s ? "default" : "secondary"} className="h-10 min-w-0 flex-1 gap-1 px-1 text-[10px]" aria-pressed={source === s} onClick={() => setSource(s)}>{s !== "all" && <BadgeMark name={SOURCE_LABEL[s]} tier="common" source={s} size="chip" />}<span>{s === "all" ? "All" : SOURCE_LABEL[s]}</span></Button>)}
    </div>
    <div className="flex gap-1" role="group" aria-label="Badge ownership">{(["all", "owned", "locked"] as const).map(o => <Button key={o} variant={ownership === o ? "outline" : "ghost"} size="sm" aria-pressed={ownership === o} onClick={() => setOwnership(o)}>{o === "all" ? "All badges" : o === "owned" ? "Owned" : "Locked"}</Button>)}</div>
    <div className="relative"><Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" /><Input aria-label="Search badges" placeholder="Search badges" value={search} onChange={e => setSearch(e.target.value)} className="pl-9" /></div>
    {isLoading ? <LoadingLine className="py-8 text-center text-xs text-muted-foreground">Loading your badges…</LoadingLine> : isError ? <div className="py-6 text-center"><p className="mb-2 text-xs text-muted-foreground">Your badges couldn't load.</p><Button size="sm" variant="outline" onClick={() => void refetch()}>Try again</Button></div> : <div className={`space-y-5 ${save.isPending ? "pointer-events-none opacity-70" : ""}`}>{ownership !== "locked" && section("Owned", owned, true)}{ownership !== "owned" && section("To unlock", locked, false)}</div>}
    <Sheet open={Boolean(detail)} onOpenChange={open => { if (!open) setDetail(null); }}><SheetContent side="bottom" className="max-h-[80dvh] overflow-y-auto pb-[max(1.5rem,var(--safe-bottom))]">
      {detail && <><SheetHeader><SheetTitle>{detail.name}</SheetTitle></SheetHeader><div className="mt-4 flex flex-col items-center gap-3"><BadgeMark name={detail.name} tier={detail.tier} source={detail.source} icon={detail.icon} size="large" locked={!detail.earnedAt} /><p className={`text-xs font-bold uppercase ${tierStyle(detail.tier).text}`}>{tierStyle(detail.tier).label} · {SOURCE_LABEL[detail.source]}</p><p className={detail.earnedAt ? "text-sm text-success" : "text-sm text-muted-foreground"}>{detail.earnedAt ? "Owned" : "Locked"}</p><p className="max-w-md text-center text-sm text-foreground">{detail.description}</p>{detail.detail && <p className="text-center text-xs text-muted-foreground">{detail.detail}</p>}{!detail.earnedAt && <><p className="text-center text-xs text-muted-foreground">{detail.hint}</p>{detail.goal > 1 && <p className="num text-sm">{detail.progress} / {detail.goal}</p>}</>}{detail.earnedAt && <p className="text-xs text-muted-foreground">Earned {new Date(detail.earnedAt).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}</p>}</div></>}
    </SheetContent></Sheet>
  </div>;
}
