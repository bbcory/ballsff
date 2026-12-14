import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Award, ChevronRight, Flame, Sparkles, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { headshotUrl } from "@/components/live/play-row";
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import type { SportKey } from "@/lib/sports-config";
import type { SportMoment } from "@/lib/sports-moments.server";

const sportLabel: Record<SportKey, string> = { nfl: "Football", ncaaf: "College football", nba: "Basketball", ncaam: "Men's college basketball", ncaaw: "Women's college basketball", mlb: "Baseball", nhl: "Hockey", soccer: "Soccer", ufc: "UFC", wnba: "WNBA", ncaabsb: "College baseball", nascar: "NASCAR", f1: "Formula 1", golf: "Golf", tennis: "Tennis" };
const visual: Record<SportKey, string> = { nfl: "moment-football", ncaaf: "moment-football", nba: "moment-basketball", ncaam: "moment-basketball", ncaaw: "moment-basketball", mlb: "moment-baseball", nhl: "moment-hockey", soccer: "moment-soccer", ufc: "moment-ufc", wnba: "moment-basketball", ncaabsb: "moment-baseball", nascar: "moment-ufc", f1: "moment-ufc", golf: "moment-soccer", tennis: "moment-soccer" };

function iconFor(importance: number) {
  return importance >= 3 ? Trophy : importance === 2 ? Flame : Award;
}

export function MomentDetail({ moment, open, onOpenChange }: { moment: SportMoment | null; open: boolean; onOpenChange: (open: boolean) => void }) {
  if (!moment) return null;
  const Icon = iconFor(moment.importance);
  return <Drawer open={open} onOpenChange={onOpenChange} shouldScaleBackground={false}>
    <DrawerContent className="max-h-[82dvh]">
      <DrawerHeader className="border-b border-border text-left">
        <div className={`mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-primary/15 text-primary ${visual[moment.sport]}`}><Icon className="h-6 w-6" /></div>
        <DrawerTitle className="font-display text-2xl uppercase">{moment.title}</DrawerTitle>
        <DrawerDescription>{moment.summary}</DrawerDescription>
      </DrawerHeader>
      <div className="overflow-y-auto px-4 pb-[max(1.5rem,var(--safe-bottom))]">
        <div className="grid grid-cols-2 border-b border-border py-2 text-[12px]">
          <span className="text-muted-foreground">Game</span><span className="text-right font-semibold">{[moment.teamCode, moment.opponentCode ? `vs ${moment.opponentCode}` : ""].filter(Boolean).join(" ")}</span>
          <span className="text-muted-foreground">When</span><span className="text-right font-semibold">{[moment.periodLabel, moment.clock].filter(Boolean).join(" · ") || moment.gameDate}</span>
          {moment.statLabel ? <><span className="text-muted-foreground">{moment.statLabel}</span><span className="text-right font-semibold text-primary">{moment.statValue}</span></> : null}
        </div>
        {moment.detail ? <p className="py-3 text-sm leading-relaxed">{moment.detail}</p> : null}
        {moment.contributingGames.length > 0 ? <div className="py-2"><p className="mb-2 text-[10px] font-semibold uppercase text-muted-foreground">Games in this streak</p>{moment.contributingGames.map((game) => <div key={`${game.gameId}-${game.date}`} className="flex justify-between border-t border-border/60 py-2 text-xs"><span>{game.date}</span><span className="font-semibold">{game.value} {moment.statLabel.toLowerCase()}</span></div>)}</div> : null}
        <div className="flex gap-2 pt-2">
          <Button asChild size="sm" className="flex-1"><Link to="/live/$gameId" params={{ gameId: moment.gameId }} search={{ sport: moment.sport, date: moment.gameDate, ...(moment.competition ? { competition: moment.competition } : {}) }}>View game</Link></Button>
          {moment.athleteId ? <Button asChild size="sm" variant="outline" className="flex-1"><Link to="/live/player/$sport/$playerId" params={{ sport: moment.sport, playerId: moment.athleteId }} search={{ date: moment.gameDate }}>View player</Link></Button> : null}
        </div>
      </div>
    </DrawerContent>
  </Drawer>;
}

export function MomentCard({ moment, compact = false, onOpen }: { moment: SportMoment; compact?: boolean; onOpen: (moment: SportMoment) => void }) {
  const Icon = iconFor(moment.importance);
  return <button type="button" onClick={() => onOpen(moment)} className={`group flex min-w-0 items-center gap-2 border-l-[3px] border-primary bg-card text-left ${compact ? "w-[17rem] shrink-0 px-2 py-2" : "w-full px-2.5 py-2.5"}`}>
    <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary ${visual[moment.sport]}`}><Icon className="h-4 w-4" /></span>
    <span className="min-w-0 flex-1"><span className="flex items-center gap-1 text-[9px] font-bold uppercase text-primary"><Sparkles className="h-3 w-3" /> {sportLabel[moment.sport]} moment</span><span className="block truncate text-[12px] font-bold">{moment.title}</span><span className="block truncate text-[10px] text-muted-foreground">{moment.summary}</span></span>
    <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
  </button>;
}

export function InlineMoment({ moment, teamLogo = "" }: { moment: SportMoment; teamLogo?: string }) {
  const [selected, setSelected] = useState<SportMoment | null>(null);
  const [imageFailed, setImageFailed] = useState(false);
  const Icon = iconFor(moment.importance);
  const image = !imageFailed ? (moment.athleteId ? headshotUrl(moment.sport, moment.athleteId) : teamLogo) : "";
  return <>
    <li className={`mb-2 overflow-hidden rounded-md border border-primary/35 bg-primary/5 ${visual[moment.sport]}`}>
      <button type="button" onClick={() => setSelected(moment)} className="flex w-full items-center gap-3 px-3 py-3 text-left active:bg-primary/10">
        <span className={`flex size-[52px] shrink-0 items-center justify-center overflow-hidden bg-primary/15 text-primary ${moment.athleteId ? "rounded-full" : "rounded-md"}`}>
          {image ? <img decoding="async" src={image} alt="" width={52} height={52} loading="lazy" onError={() => setImageFailed(true)} className={`h-full w-full ${moment.athleteId ? "object-cover" : "object-contain p-1.5"}`} /> : <Icon className="h-6 w-6" />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1 text-[9px] font-bold uppercase text-primary"><Sparkles className="h-3 w-3" /> Achievement</span>
          <strong className="mt-0.5 block font-display text-lg uppercase leading-none">{moment.title}</strong>
          <span className="mt-1 block line-clamp-2 text-[12px] leading-snug text-muted-foreground">{moment.summary}</span>
        </span>
        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
      </button>
    </li>
    <MomentDetail moment={selected} open={Boolean(selected)} onOpenChange={(open) => { if (!open) setSelected(null); }} />
  </>;
}

export function MomentRail({ moments, title = "Live moments" }: { moments: SportMoment[]; title?: string }) {
  const [selected, setSelected] = useState<SportMoment | null>(null);
  if (!moments.length) return null;
  return <section className="mb-2"><div className="mb-1.5 flex items-center gap-1.5"><Sparkles className="h-3.5 w-3.5 text-primary" /><h2 className="text-[11px] font-semibold uppercase text-muted-foreground">{title}</h2></div><div className="flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">{moments.map((moment) => <MomentCard key={moment.id} moment={moment} compact onOpen={setSelected} />)}</div><MomentDetail moment={selected} open={Boolean(selected)} onOpenChange={(open) => { if (!open) setSelected(null); }} /></section>;
}

export function GameMoments({ moments, live, showRail = true }: { moments: SportMoment[]; live: boolean; showRail?: boolean }) {
  const [selected, setSelected] = useState<SportMoment | null>(null);
  const [overlay, setOverlay] = useState<SportMoment | null>(null);
  const initialIds = useRef<Set<string> | null>(null);
  const sorted = useMemo(() => [...moments].sort((a, b) => b.importance - a.importance || b.detectedAt.localeCompare(a.detectedAt)), [moments]);
  useEffect(() => {
    if (!initialIds.current) { initialIds.current = new Set(moments.map((m) => m.id)); return; }
    const fresh = moments.find((m) => !initialIds.current?.has(m.id));
    moments.forEach((m) => initialIds.current?.add(m.id));
    if (!fresh || !live) return;
    setOverlay(fresh);
    const timer = window.setTimeout(() => setOverlay(null), fresh.importance >= 3 ? 4200 : 2800);
    return () => window.clearTimeout(timer);
  }, [moments, live]);
  if (!moments.length && !overlay) return null;
  const OverlayIcon = overlay ? iconFor(overlay.importance) : Trophy;
  return <>
    {overlay ? <button type="button" onClick={() => { setOverlay(null); setSelected(overlay); }} className={`fixed inset-x-3 top-[calc(var(--safe-top)+4rem)] z-[45] mx-auto flex max-w-md items-center gap-3 overflow-hidden rounded-md border border-primary/50 bg-popover p-3 text-left shadow-[var(--shadow-glow)] animate-[momentReveal_500ms_ease-out] ${visual[overlay.sport]}`}><span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground"><OverlayIcon className="h-6 w-6" /></span><span className="min-w-0"><span className="text-[9px] font-bold uppercase text-primary">Live achievement</span><strong className="block font-display text-xl uppercase leading-none">{overlay.title}</strong><span className="mt-1 block text-[11px] text-muted-foreground">{overlay.summary}</span></span></button> : null}
     {showRail ? <MomentRail moments={sorted} title="Game moments" /> : null}
    <MomentDetail moment={selected} open={Boolean(selected)} onOpenChange={(open) => { if (!open) setSelected(null); }} />
  </>;
}