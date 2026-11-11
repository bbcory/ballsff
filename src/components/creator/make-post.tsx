import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Sparkles, ThumbsDown, ThumbsUp, Info, Wand2 } from "lucide-react";
import type { LabPlayer } from "@/lib/lab";
import { Button } from "@/components/ui/button";
import { GRAPHIC_TEMPLATES, type GraphicTemplate } from "./graphic-model";
import { PlayerPhoto } from "./player-photo";
import type { TalkingPoints } from "./stat-sheet";
import { parseRequest, playersFor, type NameMatch, type SelectionBrief } from "./post-request";

/**
 * "Make a post" box: type the kind of post and the players, get the finished
 * post. Names that could be two players come back as choices to tap; a missing
 * topic comes back as topic chips. Nothing is saved or posted by itself.
 */
export function MakePost({ players, disabled, onBuild, initialText }: { players: LabPlayer[]; disabled: boolean; onBuild: (template: GraphicTemplate, chosen: LabPlayer[]) => void; initialText?: string | undefined }) {
  const [text, setText] = useState(initialText ?? "");
  const ran = useRef(false);
  const [topic, setTopic] = useState<GraphicTemplate | null>(null);
  const [matches, setMatches] = useState<NameMatch[] | null>(null);
  const [asked, setAsked] = useState(false);

  // A request typed on the studio's front box runs as soon as the player pool is in.
  useEffect(() => {
    if (ran.current || disabled || !initialText?.trim() || !players.length) return;
    ran.current = true;
    read(initialText);
  }, [disabled, initialText, players.length]); // eslint-disable-line react-hooks/exhaustive-deps

  function read(from = text) {
    const req = parseRequest(from, players);
    setTopic(req.template);
    setMatches(req.matches);
    setAsked(true);
    finish(req.template, req.matches);
  }
  function finish(t: GraphicTemplate | null, list: NameMatch[]) {
    if (!t || !list.length || list.some((m) => !m.player)) return;
    const seen = new Set<string>();
    const chosen = list.map((m) => m.player!).filter((p) => !seen.has(p.id) && seen.add(p.id)).slice(0, playersFor(t));
    onBuild(t, chosen);
    setText(""); setMatches(null); setTopic(null); setAsked(false);
  }
  function pick(i: number, p: LabPlayer) {
    const next = (matches ?? []).map((m, j) => (j === i ? { ...m, player: p, options: [] } : m));
    setMatches(next);
    finish(topic, next);
  }
  function drop(i: number) {
    const next = (matches ?? []).filter((_, j) => j !== i);
    setMatches(next);
    finish(topic, next);
  }
  function chooseTopic(t: GraphicTemplate) { setTopic(t); finish(t, matches ?? []); }

  const unclear = (matches ?? []).map((m, i) => ({ m, i })).filter(({ m }) => !m.player);
  return <section aria-label="Make a post from a message" className="space-y-2 rounded-md border border-dynasty/50 bg-dynasty/5 p-3">
    <p className="flex items-center gap-2 font-semibold"><Wand2 className="h-4 w-4 text-dynasty" />Make a post</p>
    <textarea aria-label="Describe the post" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && text.trim()) { e.preventDefault(); read(); } }}
      placeholder={'e.g. "waiver post Estime, Kaleb Johnson, Kiner" or "start/sit Chase vs Nacua"'} rows={2} className="w-full rounded-md border border-border bg-surface p-2 text-sm" />
    <Button className="w-full" disabled={disabled || !text.trim()} onClick={() => read()}><Sparkles className="h-4 w-4" />Make it</Button>
    {asked && !topic && <div className="space-y-1"><p className="text-xs font-semibold">What kind of post?</p><div className="flex flex-wrap gap-1">{GRAPHIC_TEMPLATES.map((t) => <Button key={t.key} size="sm" variant="outline" className="h-7 px-2 text-[11px]" onClick={() => chooseTopic(t.key)}>{t.title}</Button>)}</div></div>}
    {asked && matches && !matches.length && <p className="text-xs text-muted-foreground">No player names found in that. Add who you want on it.</p>}
    {unclear.map(({ m, i }) => <div key={`${m.query}-${i}`} className="space-y-1">
      <p className="text-xs"><b>"{m.query}"</b> {m.options.length ? "— which one?" : "— no player found."}</p>
      <div className="flex flex-wrap gap-1">{m.options.map((p) => <Button key={p.id} size="sm" variant="outline" className="h-10 gap-2" onClick={() => pick(i, p)}><PlayerPhoto player={p} className="h-7 w-7" />{p.name} <span className="text-muted-foreground">{p.pos} · {p.team}</span></Button>)}<Button size="sm" variant="ghost" className="h-10" onClick={() => drop(i)}>Skip</Button></div>
    </div>)}
  </section>;
}

const TONE = {
  for: { Icon: ThumbsUp, cls: "text-success", label: "For" },
  context: { Icon: Info, cls: "text-muted-foreground", label: "Context" },
  against: { Icon: ThumbsDown, cls: "text-destructive", label: "Against" },
} as const;

/** Why these picks: every point for, the context, and what cuts against each player. */
export function SelectionCase({ briefs }: { briefs: SelectionBrief[] }) {
  const [open, setOpen] = useState<string | null>(briefs[0]?.id ?? null);
  if (!briefs.length) return null;
  return <section aria-label="Why these picks" className="space-y-2 rounded-md border border-border p-3">
    <p className="flex items-center gap-2 font-semibold"><Check className="h-4 w-4 text-dynasty" />Why these picks</p>
    {briefs.map((b) => {
      const on = open === b.id;
      const counts = { for: b.points.filter((p) => p.tone === "for").length, against: b.points.filter((p) => p.tone === "against").length };
      return <div key={b.id} className="rounded-md border border-border bg-surface">
        <button type="button" className="flex w-full items-center gap-2 px-3 py-2 text-left" aria-expanded={on} onClick={() => setOpen(on ? null : b.id)}>
          <span className="rounded bg-dynasty px-1.5 py-0.5 text-[10px] font-bold text-background">{b.call}</span>
          <span className="min-w-0 flex-1 truncate text-sm font-semibold">{b.name}</span>
          <span className={`text-[11px] font-semibold ${b.modelAgrees ? "text-success" : "text-warning"}`}>{b.modelAgrees ? "Model agrees" : "Your call"}</span>
          <span className="text-[11px] text-muted-foreground">{counts.for}↑ {counts.against}↓</span>
          <ChevronDown className={`h-4 w-4 shrink-0 transition ${on ? "rotate-180" : ""}`} />
        </button>
        {on && <ul className="space-y-1.5 border-t border-border px-3 py-2">{b.points.map((p, i) => { const t = TONE[p.tone]; return <li key={i} className="flex gap-2 text-xs"><t.Icon className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${t.cls}`} aria-label={t.label} /><span>{p.text}</span></li>; })}</ul>}
      </div>;
    })}
  </section>;
}

/**
 * Talking points for the chosen players: free stats with how they rank, then
 * PFF charting (routes, per-route rates, grades) marked as "say it, don't post
 * it" — PFF is licensed, so it never goes on the image.
 */
export function TalkingPointsPanel({ players, points }: { players: LabPlayer[]; points: Map<string, TalkingPoints> }) {
  const [open, setOpen] = useState<string | null>(players[0]?.id ?? null);
  if (!players.length) return null;
  return <section aria-label="Talking points" className="space-y-2 rounded-md border border-border p-3">
    <p className="flex items-center gap-2 font-semibold"><Info className="h-4 w-4 text-dynasty" />Talking points</p>
    <p className="text-[11px] text-muted-foreground">For you to say, not on the graphic. PFF numbers stay off posted images.</p>
    {players.map((p) => {
      const tp = points.get(p.id); const on = open === p.id;
      if (!tp || (!tp.free.length && !tp.pff.length)) return null;
      return <div key={p.id} className="rounded-md border border-border bg-surface">
        <button type="button" className="flex w-full items-center gap-2 px-3 py-2 text-left" aria-expanded={on} onClick={() => setOpen(on ? null : p.id)}>
          <PlayerPhoto player={p} className="h-7 w-7" /><span className="min-w-0 flex-1 truncate text-sm font-semibold">{p.name}</span>
          <span className="text-[11px] text-muted-foreground">{tp.free.length + tp.pff.length} points</span><ChevronDown className={`h-4 w-4 shrink-0 transition ${on ? "rotate-180" : ""}`} />
        </button>
        {on && <div className="space-y-2 border-t border-border px-3 py-2">
          {tp.free.length > 0 && <ul className="space-y-1.5">{tp.free.map((t, i) => <li key={i} className="text-xs">• {t}</li>)}</ul>}
          {tp.pff.length > 0 && <div><p className="text-[10px] font-bold uppercase text-warning">PFF · say it, don't post it</p><ul className="mt-1 space-y-1.5">{tp.pff.map((t, i) => <li key={i} className="text-xs">• {t}</li>)}</ul></div>}
          {!tp.hasPff && <p className="text-[11px] text-muted-foreground">No PFF charting for him yet (or the PFF switch in Site Admin is off).</p>}
        </div>}
      </div>;
    })}
  </section>;
}

/** The front "Make a post" box (Creator home, every studio tab): hands the typed request to the Social cards builder. */
export function MakePostBox({ onMake, className = "" }: { onMake: (text: string) => void; className?: string }) {
  const [text, setText] = useState("");
  const go = () => { const t = text.trim(); if (t) { onMake(t); setText(""); } };
  return <form className={`space-y-2 rounded-md border border-dynasty/50 bg-dynasty/5 p-3 ${className}`} onSubmit={(e) => { e.preventDefault(); go(); }}>
    <p className="flex items-center gap-2 font-semibold"><Wand2 className="h-4 w-4 text-dynasty" />Make a post</p>
    <textarea aria-label="Describe the post" value={text} maxLength={300} rows={2} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); go(); } }}
      placeholder={'e.g. "waiver post Estime, Kaleb Johnson, Kiner" or "stat sheet Puka"'} className="w-full rounded-md border border-border bg-surface p-2 text-sm" />
    <Button type="submit" className="w-full" disabled={!text.trim()}><Sparkles className="h-4 w-4" />Make it</Button>
  </form>;
}
